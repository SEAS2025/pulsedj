import express from "express";
import path from "node:path";
import fs from "node:fs";
import QRCode from "qrcode";
import { db, save, nowSec } from "./lib/db.js";
import { newId, accessKey } from "./lib/ids.js";
import { searchTracks, searchItunes, estimateBpm } from "./lib/catalog.js";
import {
  ENTRY_USD,
  CONFIRMATIONS,
  INVOICE_TTL_SEC,
  isDev,
  requireAddress,
  btcUsd,
  usdToSats,
  uniqueSats,
  publicOrder,
  scanPayments,
  expireStale,
  markReady,
} from "./lib/btc.js";

const app = express();
const PORT = Number(process.env.PORT || 4748);
const PUBLIC = path.join(process.cwd(), "public");

app.use(express.json({ limit: "200kb" }));
app.use(express.static(PUBLIC));

function loadEnvFile() {
  const p = path.join(process.cwd(), ".env");
  if (!fs.existsSync(p)) return;
  for (const line of fs.readFileSync(p, "utf8").split("\n")) {
    const t = line.trim();
    if (!t || t.startsWith("#")) continue;
    const i = t.indexOf("=");
    if (i < 1) continue;
    const k = t.slice(0, i).trim();
    const v = t.slice(i + 1).trim();
    if (process.env[k] == null) process.env[k] = v;
  }
}
loadEnvFile();

function json(res, data, status = 200) {
  res.status(status).json(data);
}

function eventPublic(ev, extra = {}) {
  return {
    id: ev.id,
    name: ev.name,
    venue: ev.venue,
    createdAt: ev.createdAt,
    startsAt: ev.startsAt,
    endsAt: ev.endsAt,
    status: eventStatus(ev),
    sampleConfig: ev.sampleConfig,
    entryUsd: ENTRY_USD,
    ...extra,
  };
}

function eventStatus(ev) {
  const now = Date.now();
  if (now < new Date(ev.startsAt).getTime()) return "upcoming";
  if (now > new Date(ev.endsAt).getTime()) return "ended";
  return "live";
}

function playlistFor(eventId) {
  const votes = {};
  for (const a of Object.values(db().attendees).filter((x) => x.eventId === eventId)) {
    for (const track of a.tracks || []) {
      const key = track.id;
      if (!votes[key]) {
        votes[key] = { ...track, voteCount: 0, contributorIds: [] };
      }
      votes[key].voteCount += 1;
      votes[key].contributorIds.push(a.id);
    }
  }
  return Object.values(votes).sort((a, b) => a.bpm - b.bpm || b.voteCount - a.voteCount);
}

function vibeFor(eventId) {
  const recent = db()
    .samples.filter((s) => s.eventId === eventId)
    .slice(-24);
  if (!recent.length) return { bpm: null, count: 0, samples: [] };
  const bpm = Math.round(recent.reduce((n, s) => n + s.bpm, 0) / recent.length);
  return { bpm, count: recent.length, samples: recent.slice(-8) };
}

function attendeesPublic(eventId) {
  return Object.values(db().attendees)
    .filter((a) => a.eventId === eventId)
    .map((a) => ({
      id: a.id,
      displayName: a.displayName,
      checkedInAt: a.checkedInAt,
      consents: a.consents,
      hrEnabled: a.consents?.heartRate,
      trackCount: (a.tracks || []).length,
    }));
}

async function maybeScan() {
  try {
    expireStale(db().orders);
    await scanPayments(db().orders, requireAddress());
    await save();
  } catch {
    /* mempool / missing address */
  }
}

app.get("/api/health", async (_req, res) => {
  try {
    const address = requireAddress();
    let price = null;
    try {
      price = await btcUsd();
    } catch {
      price = null;
    }
    maybeScan();
    json(res, {
      ok: true,
      address,
      btc_usd: price,
      confirmations: CONFIRMATIONS,
      entry_usd: ENTRY_USD,
      sku: "entry",
      store: "local",
      dev: isDev(),
    });
  } catch (err) {
    json(res, { ok: false, error: String(err.message || err), dev: isDev() }, 503);
  }
});

app.get("/api/events", (_req, res) => {
  const events = Object.values(db().events)
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
    .map((ev) => eventPublic(ev, { attendeeCount: attendeesPublic(ev.id).length }));
  json(res, { events });
});

app.post("/api/events", async (req, res) => {
  const name = String(req.body?.name || "").trim().slice(0, 80);
  const venue = String(req.body?.venue || "").trim().slice(0, 80);
  if (name.length < 2) return json(res, { error: "name required" }, 400);
  const id = newId();
  const hostKey = accessKey();
  const now = new Date();
  const ends = new Date(now.getTime() + 4 * 60 * 60 * 1000);
  const ev = {
    id,
    name,
    venue: venue || "Floor",
    hostKey,
    createdAt: now.toISOString(),
    startsAt: now.toISOString(),
    endsAt: ends.toISOString(),
    sampleConfig: { minIntervalSec: 45, maxIntervalSec: 180, sampleSize: 3 },
  };
  db().events[id] = ev;
  await save();
  const origin = process.env.SITE_URL || `${req.protocol}://${req.get("host")}`;
  json(res, {
    event: eventPublic(ev),
    hostKey,
    joinUrl: `${origin}/join/${id}`,
    boothUrl: `${origin}/booth/${id}?key=${encodeURIComponent(hostKey)}`,
  });
});

app.get("/api/events/:id", (req, res) => {
  const ev = db().events[req.params.id];
  if (!ev) return json(res, { error: "event not found" }, 404);
  json(res, {
    event: eventPublic(ev),
    attendees: attendeesPublic(ev.id),
    playlist: playlistFor(ev.id),
    vibe: vibeFor(ev.id),
  });
});

app.post("/api/events/:id/order", async (req, res) => {
  const ev = db().events[req.params.id];
  if (!ev) return json(res, { error: "event not found" }, 404);
  let addr;
  try {
    addr = requireAddress();
  } catch (err) {
    return json(res, { error: err.message }, 503);
  }
  let price;
  try {
    price = await btcUsd();
  } catch {
    if (isDev()) price = 100_000;
    else return json(res, { error: "rate unavailable" }, 503);
  }
  expireStale(db().orders);
  const base = usdToSats(ENTRY_USD, price);
  const amountSats = uniqueSats(db().orders, base);
  const oid = newId();
  const akey = accessKey();
  const now = nowSec();
  const row = {
    id: oid,
    sku: "entry",
    usd: ENTRY_USD,
    event_id: ev.id,
    amount_sats: amountSats,
    access_key: akey,
    status: "awaiting",
    txid: null,
    confirmations: 0,
    created_at: now,
    expires_at: now + INVOICE_TTL_SEC,
    attendee_id: null,
  };
  db().orders[oid] = row;
  await save();
  const btc = amountSats / 1e8;
  const uri = `bitcoin:${addr}?amount=${btc.toFixed(8)}&label=PulseDJ-${oid}`;
  let qr_svg = "";
  try {
    qr_svg = await QRCode.toString(uri, { type: "svg", margin: 1, width: 220, color: { dark: "#07080c", light: "#c8ff3d" } });
  } catch {
    qr_svg = "";
  }
  json(res, { ...publicOrder(row, true), address: addr, uri, qr_svg, btc_usd: price, dev: isDev() });
});

app.get("/api/order", async (req, res) => {
  const id = String(req.query.id || "");
  const key = String(req.query.key || "");
  const row = db().orders[id];
  if (!row || row.access_key !== key) return json(res, { error: "not found" }, 404);
  await maybeScan();
  const fresh = db().orders[id];
  json(res, { ...publicOrder(fresh, false), address: requireAddress(), ready: fresh.status === "ready" });
});

app.post("/api/order/simulate", async (req, res) => {
  if (!isDev()) return json(res, { error: "dev only" }, 403);
  const id = String(req.body?.id || "");
  const key = String(req.body?.key || "");
  const row = db().orders[id];
  if (!row || row.access_key !== key) return json(res, { error: "not found" }, 404);
  markReady(row);
  await save();
  json(res, { ...publicOrder(row, false), ready: true, simulated: true });
});

app.post("/api/events/:id/checkin", async (req, res) => {
  const ev = db().events[req.params.id];
  if (!ev) return json(res, { error: "event not found" }, 404);
  const body = req.body || {};
  const orderId = String(body.orderId || "").trim();
  const orderKey = String(body.orderKey || "").trim();
  const order = db().orders[orderId];
  if (!order || order.access_key !== orderKey || order.event_id !== ev.id) {
    return json(res, { error: "Pay the $5 BTC entry first." }, 402);
  }
  if (order.status !== "ready") {
    return json(res, { error: "Bitcoin payment not confirmed yet. Send the exact amount." }, 402);
  }
  if (order.attendee_id) {
    const existing = db().attendees[order.attendee_id];
    const origin = process.env.SITE_URL || `${req.protocol}://${req.get("host")}`;
    return json(res, { redirectTo: `${origin}/floor/${ev.id}?guest=${existing.id}`, attendee: { id: existing.id } });
  }
  const displayName = String(body.displayName || "").trim().slice(0, 40);
  const tracks = Array.isArray(body.tracks) ? body.tracks.slice(0, 12) : [];
  if (displayName.length < 1) return json(res, { error: "name required" }, 400);
  if (tracks.length < 3) return json(res, { error: "pick at least 3 songs" }, 400);
  if (!body.consentSpotify || !body.consentHeartRate) {
    return json(res, { error: "both consents are required" }, 400);
  }
  const aid = newId();
  const now = new Date().toISOString();
  db().attendees[aid] = {
    id: aid,
    eventId: ev.id,
    displayName,
    checkedInAt: now,
    orderId: order.id,
    consents: { spotify: true, heartRate: true, agreedAt: now },
    tracks: tracks.map((t) => ({
      id: String(t.id || newId()),
      name: String(t.name || "Untitled").slice(0, 120),
      artists: String(t.artists || "Unknown").slice(0, 120),
      album: String(t.album || "").slice(0, 120),
      uri: String(t.uri || ""),
      externalUrl: String(t.externalUrl || ""),
      bpm: Number(t.bpm) || estimateBpm(String(t.name || ""), String(t.artists || "")),
      durationMs: Number(t.durationMs) || 180000,
      popularity: Number(t.popularity) || 50,
    })),
  };
  order.attendee_id = aid;
  await save();
  const origin = process.env.SITE_URL || `${req.protocol}://${req.get("host")}`;
  json(res, { redirectTo: `${origin}/floor/${ev.id}?guest=${aid}`, attendee: { id: aid, displayName } });
});

app.post("/api/events/:id/hr", async (req, res) => {
  const ev = db().events[req.params.id];
  if (!ev) return json(res, { error: "event not found" }, 404);
  const guestId = String(req.body?.guestId || "");
  const guest = db().attendees[guestId];
  if (!guest || guest.eventId !== ev.id) return json(res, { error: "guest not found" }, 404);
  if (!guest.consents?.heartRate) return json(res, { error: "no HR consent" }, 403);
  const bpm = Number(req.body?.bpm);
  if (!Number.isFinite(bpm) || bpm < 30 || bpm > 220) return json(res, { error: "bpm out of range" }, 400);
  db().samples.push({
    eventId: ev.id,
    guestId,
    bpm: Math.round(bpm),
    at: new Date().toISOString(),
  });
  if (db().samples.length > 2000) db().samples.splice(0, db().samples.length - 2000);
  await save();
  json(res, { ok: true, vibe: vibeFor(ev.id) });
});

app.get("/api/music/search", async (req, res) => {
  const q = String(req.query.q || "");
  const local = searchTracks(q);
  let remote = [];
  if (q.trim().length >= 2 && local.length < 8) {
    try {
      remote = await searchItunes(q);
    } catch {
      remote = [];
    }
  }
  const seen = new Set(local.map((t) => t.name.toLowerCase() + t.artists.toLowerCase()));
  const merged = [...local];
  for (const t of remote) {
    const k = t.name.toLowerCase() + t.artists.toLowerCase();
    if (seen.has(k)) continue;
    seen.add(k);
    merged.push(t);
  }
  json(res, { tracks: merged.slice(0, 20) });
});

app.get("/api/qr", async (req, res) => {
  const text = String(req.query.text || "");
  if (!text) return json(res, { error: "text required" }, 400);
  try {
    const svg = await QRCode.toString(text, {
      type: "svg",
      margin: 1,
      width: 240,
      color: { dark: "#07080c", light: "#c8ff3d" },
    });
    res.type("image/svg+xml").send(svg);
  } catch {
    json(res, { error: "qr failed" }, 500);
  }
});

function sendPage(res, file) {
  res.sendFile(path.join(PUBLIC, file));
}

app.get("/join/:id", (_req, res) => sendPage(res, "join.html"));
app.get("/booth/:id", (_req, res) => sendPage(res, "booth.html"));
app.get("/floor/:id", (_req, res) => sendPage(res, "floor.html"));

app.listen(PORT, "0.0.0.0", () => {
  console.log(`PulseDJ http://127.0.0.1:${PORT}  entry $${ENTRY_USD} BTC  dev=${isDev()}`);
});
