import express from "express";
import path from "node:path";
import fs from "node:fs";
import QRCode from "qrcode";
import { db, save, nowSec, ensureLoaded } from "./lib/db.js";
import { newId, accessKey } from "./lib/ids.js";
import { searchTracks, searchItunes, estimateBpm } from "./lib/catalog.js";
import { openingPlaylist, openingTrackIdSet } from "./lib/opening.js";
import { synergyPeakPlaylist, synergyTrackIdSet } from "./lib/synergy.js";
import { tempoForEvent, annotateSynergyForTempo } from "./lib/tempo.js";
import {
  deckPublic,
  deckQueueOrAuto,
  ensureDeck,
  normalizeDeckQueue,
  defaultDeck,
} from "./lib/deck.js";
import {
  annotatePlaylistEnergy,
  arcPublic,
  ensureEnergyState,
  suggestNextTrack,
  sortPlaylistByMode,
} from "./lib/energy.js";
import { BOOTH_STEMS, DEMO_STEM_MIX, MIXTAPE_30M } from "./lib/booth-stems.js";
import { requireHostEvent } from "./lib/host.js";
import {
  spotifyConfigured,
  redirectUri,
  authorizeUrl,
  exchangeCode,
  accessTokenForEvent,
  spotifyUriFromTrack,
  searchTrack,
} from "./lib/spotify.js";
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
import { NIGHT } from "./lib/night-defaults.js";
import {
  attachReferralAccount,
  completeReferral,
  redeemCover,
  referralPublic,
} from "./lib/referrals.js";

export const app = express();
export const PORT = Number(process.env.PORT || 4748);
const PUBLIC = path.join(process.cwd(), "public");

app.use(express.json({ limit: "200kb" }));
app.use(async (_req, _res, next) => {
  try {
    await ensureLoaded();
    next();
  } catch (err) {
    next(err);
  }
});
app.use(express.static(PUBLIC));
app.use("/deploy", express.static(path.join(process.cwd(), "deploy")));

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

function parseEventTime(value, fallbackIso) {
  if (value == null || value === "") return fallbackIso;
  const d = new Date(value);
  if (!Number.isFinite(d.getTime())) return fallbackIso;
  return d.toISOString();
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

function fixedCrateIdSet() {
  return new Set([...openingTrackIdSet(), ...synergyTrackIdSet()]);
}

function crowdPlaylistFor(eventId) {
  const reservedIds = fixedCrateIdSet();
  const votes = {};
  for (const a of Object.values(db().attendees).filter((x) => x.eventId === eventId)) {
    for (const track of a.tracks || []) {
      const key = track.id;
      if (reservedIds.has(key)) continue;
      if (!votes[key]) {
        votes[key] = { ...track, voteCount: 0, contributorIds: [], phase: "crowd" };
      }
      votes[key].voteCount += 1;
      votes[key].contributorIds.push(a.id);
    }
  }
  return Object.values(votes).sort((a, b) => a.bpm - b.bpm || b.voteCount - a.voteCount);
}

function autoPlaylistFor(eventId) {
  const vibe = vibeFor(eventId);
  const tempo = tempoForEvent(vibe);
  const synergy = annotateSynergyForTempo(synergyPeakPlaylist(), tempo);
  return [...openingPlaylist(), ...synergy, ...crowdPlaylistFor(eventId)];
}

function rawPlaylistFor(eventId) {
  const ev = db().events[eventId];
  const auto = autoPlaylistFor(eventId);
  if (!ev) return auto;
  return deckQueueOrAuto(ev, auto);
}

function playlistFor(eventId) {
  const ev = db().events[eventId];
  const raw = rawPlaylistFor(eventId);
  if (!ev) return raw;
  ensureEnergyState(ev);
  return annotatePlaylistEnergy(raw, ev.energyTags);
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

app.get("/api/night", (_req, res) => {
  json(res, { night: NIGHT, entryUsd: ENTRY_USD });
});

app.get("/api/config", (req, res) => {
  const siteUrl = (process.env.SITE_URL || `${req.protocol}://${req.get("host")}`).replace(/\/$/, "");
  json(res, { siteUrl, dev: isDev() });
});

app.get("/api/booth/stems", (_req, res) => {
  json(res, {
    stems: BOOTH_STEMS,
    engine: "web-audio",
    masterMute: true,
    demoMix: DEMO_STEM_MIX,
    mixtape30m: MIXTAPE_30M,
  });
});

app.post("/api/events", async (req, res) => {
  const name = String(req.body?.name || NIGHT.name).trim().slice(0, 80);
  const venue = String(req.body?.venue || NIGHT.venue).trim().slice(0, 80);
  if (name.length < 2) return json(res, { error: "name required" }, 400);
  const id = newId();
  const hostKey = accessKey();
  const now = new Date();
  const ev = {
    id,
    name,
    venue: venue || NIGHT.venue,
    hostKey,
    createdAt: now.toISOString(),
    startsAt: parseEventTime(req.body?.startsAt, NIGHT.startsAt),
    endsAt: parseEventTime(req.body?.endsAt, NIGHT.endsAt),
    sampleConfig: { minIntervalSec: 45, maxIntervalSec: 180, sampleSize: 3 },
    theme: "halloween-bus",
    deck: defaultDeck(),
    spotify: null,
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
  const vibe = vibeFor(ev.id);
  ensureEnergyState(ev);
  const playlist = playlistFor(ev.id);
  const deck = deckPublic(ev);
  const energyArc = arcPublic(ev);
  const suggest = suggestNextTrack(playlist, deck.cursor, ev, ev.energyTags);
  json(res, {
    event: eventPublic(ev),
    attendees: attendeesPublic(ev.id),
    playlist,
    vibe,
    tempo: tempoForEvent(vibe),
    deck,
    spotify: { connected: Boolean(ev.spotify?.refreshToken) },
    energyArc,
    energySuggest: suggest,
  });
});

function handleHostErr(res, err) {
  const status = err.status || 500;
  json(res, { error: err.message || String(err) }, status);
}

app.get("/api/spotify/config", (req, res) => {
  const clientId = process.env.SPOTIFY_CLIENT_ID?.trim() || "";
  json(res, {
    configured: spotifyConfigured(),
    clientId: clientId || null,
    redirectUri: redirectUri(req),
  });
});

app.get("/api/spotify/login", (req, res) => {
  try {
    const eventId = String(req.query.eventId || "");
    const ev = requireHostEvent(eventId, req);
    if (!spotifyConfigured()) return json(res, { error: "Spotify app not configured on server." }, 503);
    const state = Buffer.from(JSON.stringify({ eventId: ev.id, hostKey: ev.hostKey }), "utf8").toString(
      "base64url",
    );
    const url = authorizeUrl({
      clientId: process.env.SPOTIFY_CLIENT_ID.trim(),
      redirectUri: redirectUri(req),
      state,
    });
    res.redirect(url);
  } catch (err) {
    handleHostErr(res, err);
  }
});

async function spotifyOAuthCallback(req, res) {
  try {
    const code = String(req.query.code || "");
    const stateRaw = String(req.query.state || "");
    if (!code) return json(res, { error: "missing code" }, 400);
    let state;
    try {
      state = JSON.parse(Buffer.from(stateRaw, "base64url").toString("utf8"));
    } catch {
      return json(res, { error: "invalid state" }, 400);
    }
    const ev = db().events[state.eventId];
    if (!ev || ev.hostKey !== state.hostKey) return json(res, { error: "invalid session" }, 403);
    const redir = redirectUri(req);
    const tokens = await exchangeCode(code, redir);
    ev.spotify = {
      refreshToken: tokens.refresh_token,
      accessToken: tokens.access_token,
      expiresAt: Date.now() + (tokens.expires_in || 3600) * 1000,
      scope: tokens.scope,
      connectedAt: new Date().toISOString(),
    };
    await save();
    const origin = (process.env.SITE_URL || `${req.protocol}://${req.get("host")}`).replace(/\/$/, "");
    res.redirect(`${origin}/booth/${ev.id}?key=${encodeURIComponent(ev.hostKey)}&spotify=connected`);
  } catch (err) {
    json(res, { error: err.message || String(err) }, 500);
  }
}

app.get("/api/spotify/callback", spotifyOAuthCallback);
app.get("/api/auth/spotify/callback", spotifyOAuthCallback);

app.get("/api/spotify/session", async (req, res) => {
  try {
    const eventId = String(req.query.eventId || "");
    const ev = requireHostEvent(eventId, req);
    if (!ev.spotify?.refreshToken) return json(res, { connected: false }, 200);
    const accessToken = await accessTokenForEvent(ev);
    await save();
    json(res, { connected: true, accessToken, expiresAt: ev.spotify.expiresAt });
  } catch (err) {
    handleHostErr(res, err);
  }
});

app.get("/api/spotify/resolve", async (req, res) => {
  try {
    const eventId = String(req.query.eventId || "");
    const ev = requireHostEvent(eventId, req);
    const q = String(req.query.q || "").trim();
    if (q.length < 2) return json(res, { error: "q required" }, 400);
    const accessToken = await accessTokenForEvent(ev);
    if (!accessToken) return json(res, { error: "Connect Spotify first" }, 401);
    const track = await searchTrack(accessToken, q);
    await save();
    if (!track) return json(res, { error: "no match" }, 404);
    json(res, { track });
  } catch (err) {
    handleHostErr(res, err);
  }
});

app.post("/api/events/:id/deck", async (req, res) => {
  try {
    const ev = requireHostEvent(req.params.id, req);
    const body = req.body || {};
    const deck = ensureDeck(ev);
    if (body.resetAuto) {
      deck.queue = null;
      deck.cursor = 0;
    } else {
      if (body.queue != null) {
        deck.queue = normalizeDeckQueue(body.queue);
      }
      if (Number.isFinite(body.cursor)) {
        deck.cursor = Math.max(0, Math.min(Number(body.cursor), (deck.queue?.length || 999) - 1));
      }
    }
    deck.updatedAt = new Date().toISOString();
    await save();
    json(res, { deck: deckPublic(ev), playlist: playlistFor(ev.id) });
  } catch (err) {
    handleHostErr(res, err);
  }
});

app.post("/api/events/:id/deck/import-auto", async (req, res) => {
  try {
    const ev = requireHostEvent(req.params.id, req);
    const deck = ensureDeck(ev);
    deck.queue = autoPlaylistFor(ev.id);
    deck.cursor = 0;
    deck.updatedAt = new Date().toISOString();
    await save();
    json(res, { deck: deckPublic(ev), playlist: playlistFor(ev.id) });
  } catch (err) {
    handleHostErr(res, err);
  }
});

app.post("/api/events/:id/deck/move", async (req, res) => {
  try {
    const ev = requireHostEvent(req.params.id, req);
    const deck = ensureDeck(ev);
    let list = deck.queue?.length ? [...deck.queue] : [...autoPlaylistFor(ev.id)];
    const from = Number(req.body?.from);
    const to = Number(req.body?.to);
    if (!Number.isFinite(from) || !Number.isFinite(to) || from < 0 || from >= list.length) {
      return json(res, { error: "invalid from/to" }, 400);
    }
    const [item] = list.splice(from, 1);
    list.splice(Math.max(0, Math.min(to, list.length)), 0, item);
    deck.queue = list;
    deck.cursor = Math.max(0, Math.min(deck.cursor || 0, list.length - 1));
    deck.updatedAt = new Date().toISOString();
    await save();
    json(res, { deck: deckPublic(ev), playlist: playlistFor(ev.id) });
  } catch (err) {
    handleHostErr(res, err);
  }
});

app.post("/api/events/:id/energy/tag", async (req, res) => {
  try {
    const ev = requireHostEvent(req.params.id, req);
    ensureEnergyState(ev);
    const trackId = String(req.body?.trackId || "").trim();
    const level = req.body?.level;
    if (!trackId) return json(res, { error: "trackId required" }, 400);
    if (level == null || level === "") {
      delete ev.energyTags[trackId];
    } else if (!["low", "mid", "high"].includes(level)) {
      return json(res, { error: "level must be low, mid, high, or null" }, 400);
    } else {
      ev.energyTags[trackId] = level;
    }
    await save();
    const playlist = playlistFor(ev.id);
    const deck = deckPublic(ev);
    json(res, {
      energyTags: ev.energyTags,
      playlist,
      energyArc: arcPublic(ev),
      energySuggest: suggestNextTrack(playlist, deck.cursor, ev, ev.energyTags),
    });
  } catch (err) {
    handleHostErr(res, err);
  }
});

app.post("/api/events/:id/energy/organize", async (req, res) => {
  try {
    const ev = requireHostEvent(req.params.id, req);
    ensureEnergyState(ev);
    const mode = String(req.body?.mode || "build");
    if (!["build", "low", "mid", "high"].includes(mode)) {
      return json(res, { error: "invalid mode" }, 400);
    }
    const deck = ensureDeck(ev);
    let list = deck.queue?.length ? [...deck.queue] : [...rawPlaylistFor(ev.id)];
    const cursor = deck.cursor || 0;
    const head = list.slice(0, cursor + 1);
    const tail = sortPlaylistByMode(list.slice(cursor + 1), mode, ev.energyTags);
    list = [...head, ...tail];
    deck.queue = normalizeDeckQueue(list);
    deck.updatedAt = new Date().toISOString();
    await save();
    const playlist = playlistFor(ev.id);
    json(res, {
      deck: deckPublic(ev),
      playlist,
      energyArc: arcPublic(ev),
      energySuggest: suggestNextTrack(playlist, deck.cursor, ev, ev.energyTags),
      organized: mode,
    });
  } catch (err) {
    handleHostErr(res, err);
  }
});

app.post("/api/events/:id/deck/play-index", async (req, res) => {
  try {
    const ev = requireHostEvent(req.params.id, req);
    const deck = ensureDeck(ev);
    const index = Number(req.body?.index);
    const list = playlistFor(ev.id);
    if (!Number.isFinite(index) || index < 0 || index >= list.length) {
      return json(res, { error: "invalid index" }, 400);
    }
    if (!deck.queue?.length) deck.queue = list;
    deck.cursor = index;
    deck.updatedAt = new Date().toISOString();
    await save();
    const track = list[index];
    const uri = spotifyUriFromTrack(track);
    json(res, { deck: deckPublic(ev), track, spotifyUri: uri });
  } catch (err) {
    handleHostErr(res, err);
  }
});

app.post("/api/events/:id/deck/skip", async (req, res) => {
  try {
    const ev = requireHostEvent(req.params.id, req);
    const deck = ensureDeck(ev);
    const list = playlistFor(ev.id);
    if (!list.length) return json(res, { error: "empty queue" }, 400);
    if (!deck.queue?.length) deck.queue = list;
    const delta = Number(req.body?.delta) || 1;
    deck.cursor = Math.max(0, Math.min((deck.cursor || 0) + delta, list.length - 1));
    deck.updatedAt = new Date().toISOString();
    await save();
    const track = list[deck.cursor];
    json(res, { deck: deckPublic(ev), track, spotifyUri: spotifyUriFromTrack(track) });
  } catch (err) {
    handleHostErr(res, err);
  }
});

app.post("/api/events/:id/order", async (req, res) => {
  const ev = db().events[req.params.id];
  if (!ev) return json(res, { error: "event not found" }, 404);
  const coverCode = String(req.body?.coverCode || "").trim();
  if (coverCode) {
    let account;
    try {
      account = redeemCover(db(), coverCode);
    } catch (err) {
      return json(res, { error: err.message }, err.status || 400);
    }
    const oid = newId();
    const akey = accessKey();
    const now = nowSec();
    const row = {
      id: oid,
      sku: "entry",
      usd: 0,
      event_id: ev.id,
      amount_sats: 0,
      access_key: akey,
      status: "ready",
      txid: null,
      confirmations: CONFIRMATIONS,
      created_at: now,
      expires_at: now + INVOICE_TTL_SEC,
      paid_at: now,
      ready_at: now,
      attendee_id: null,
      paidVia: "cover",
      coverCode: account.code,
    };
    db().orders[oid] = row;
    await save();
    return json(res, {
      ...publicOrder(row, true),
      address: "",
      uri: "",
      qr_svg: "",
      btc_usd: null,
      paidVia: "cover",
      coverCode: account.code,
      dev: isDev(),
    });
  }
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
  let address = "";
  if (fresh.paidVia !== "cover") {
    try {
      address = requireAddress();
    } catch {
      address = "";
    }
  }
  json(res, { ...publicOrder(fresh, false), address, ready: fresh.status === "ready" });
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
    referredBy: null,
    referralCode: null,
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
  const guest = db().attendees[aid];
  attachReferralAccount(db(), guest);
  completeReferral(db(), guest, body.referralCode || body.ref);
  await save();
  const origin = process.env.SITE_URL || `${req.protocol}://${req.get("host")}`;
  json(res, {
    redirectTo: `${origin}/floor/${ev.id}?guest=${aid}`,
    attendee: { id: aid, displayName, referralCode: guest.referralCode },
    referral: referralPublic(db(), guest, origin),
  });
});

app.get("/api/events/:id/referral", async (req, res) => {
  const ev = db().events[req.params.id];
  if (!ev) return json(res, { error: "event not found" }, 404);
  const guestId = String(req.query.guest || "");
  const guest = db().attendees[guestId];
  if (!guest || guest.eventId !== ev.id) return json(res, { error: "guest not found" }, 404);
  const minted = !guest.referralCode;
  attachReferralAccount(db(), guest);
  if (minted) await save();
  const origin = process.env.SITE_URL || `${req.protocol}://${req.get("host")}`;
  json(res, referralPublic(db(), guest, origin));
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
  const source = String(req.body?.source || "manual").slice(0, 24);
  db().samples.push({
    eventId: ev.id,
    guestId,
    bpm: Math.round(bpm),
    source,
    at: new Date().toISOString(),
  });
  if (db().samples.length > 2000) db().samples.splice(0, db().samples.length - 2000);
  await save();
  const vibe = vibeFor(ev.id);
  json(res, { ok: true, vibe, tempo: tempoForEvent(vibe) });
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

if (process.env.PULSEDJ_WORKER !== "1") {
  app.listen(PORT, "0.0.0.0", () => {
    console.log(`PulseDJ (${NIGHT.name}) http://127.0.0.1:${PORT}  entry $${ENTRY_USD} BTC  dev=${isDev()}`);
  });
}
