import { api, copyText, param, pathId } from "./common.js";

const eventId = pathId();
const ORDER_KEY = `pulsedj-order-${eventId}`;

const eventName = document.getElementById("eventName");
const eventVenue = document.getElementById("eventVenue");
const payStatus = document.getElementById("payStatus");
const invoiceBox = document.getElementById("invoice");
const checkin = document.getElementById("checkin");
const payGate = document.getElementById("payGate");
const simPay = document.getElementById("simPay");
const results = document.getElementById("results");
const picksEl = document.getElementById("picks");
const search = document.getElementById("search");
const pickCount = document.getElementById("pickCount");
const gateHint = document.getElementById("gateHint");

let picks = [];
let tracks = [];
let order = currentOrder();

function currentOrder() {
  try {
    return JSON.parse(sessionStorage.getItem(ORDER_KEY) || "null");
  } catch {
    return null;
  }
}

function saveOrder(row) {
  order = row;
  sessionStorage.setItem(ORDER_KEY, JSON.stringify(row));
}

function showInvoice(row) {
  invoiceBox.hidden = false;
  document.getElementById("invBtc").textContent = row.amount_btc;
  document.getElementById("invSats").textContent = `${row.amount_sats} sats · $${row.usd} USD`;
  document.getElementById("invAddr").textContent = row.address;
  document.getElementById("invId").textContent = row.id;
  document.getElementById("invKey").textContent = row.access_key;
  document.getElementById("invQr").innerHTML = row.qr_svg || "";
  const st = document.getElementById("invStatus");
  const map = {
    awaiting: "Waiting for the exact amount…",
    seen: "Seen in mempool. Waiting for 1 confirmation.",
    ready: "Paid. Door is open.",
    expired: "Invoice expired. Create a new one.",
  };
  st.textContent = map[row.status] || row.status;
  st.className = row.status === "ready" ? "status ok" : "status";
  if (row.dev || row.simulated) simPay.hidden = false;
  if (row.status === "ready") unlockCheckin();
}

function unlockCheckin() {
  checkin.hidden = false;
  const viaCover = order?.paidVia === "cover" || currentOrder()?.paidVia === "cover";
  payGate.querySelector("h3").textContent = viaCover
    ? "Cover applied · door is open"
    : "Door paid · $5 BTC confirmed";
}

async function createInvoice() {
  payStatus.hidden = false;
  payStatus.textContent = "Creating invoice…";
  try {
    const data = await api(`/api/events/${eventId}/order`, { method: "POST", body: "{}" });
    saveOrder(data);
    payStatus.hidden = true;
    if (data.dev) simPay.hidden = false;
    showInvoice(data);
  } catch (err) {
    payStatus.textContent = err.message;
  }
}

async function redeemCover() {
  const coverCode = document.getElementById("coverCode").value.trim();
  payStatus.hidden = false;
  if (!coverCode) {
    payStatus.textContent = "Enter your PulseDJ code to use a free cover.";
    return;
  }
  payStatus.textContent = "Checking cover credit…";
  try {
    const data = await api(`/api/events/${eventId}/order`, {
      method: "POST",
      body: JSON.stringify({ coverCode }),
    });
    saveOrder(data);
    payStatus.className = "status ok";
    payStatus.textContent = "Cover applied — $5 door is on us.";
    showInvoice({
      ...data,
      amount_btc: "0",
      amount_sats: 0,
      usd: 0,
      address: "cover credit",
      status: "ready",
    });
  } catch (err) {
    payStatus.className = "status";
    payStatus.textContent = err.message;
  }
}

async function pollOrder() {
  const row = currentOrder();
  if (!row?.id || !row.access_key) return;
  if (row.status === "ready") {
    showInvoice(row);
    return;
  }
  try {
    const data = await api(`/api/order?id=${encodeURIComponent(row.id)}&key=${encodeURIComponent(row.access_key)}`);
    const merged = { ...row, ...data, access_key: row.access_key, qr_svg: row.qr_svg, dev: row.dev };
    saveOrder(merged);
    showInvoice(merged);
  } catch {
    /* ignore */
  }
}

function renderPicks() {
  pickCount.textContent = String(picks.length);
  picksEl.innerHTML = picks
    .map((t, i) => `<button type="button" data-i="${i}">${t.name} ×</button>`)
    .join("");
  renderResults();
  updateHint();
}

function renderResults() {
  if (!tracks.length) {
    results.innerHTML = `<li><span class="fog" style="display:block;padding:0.8rem">No matches yet — try another search or Add custom song.</span></li>`;
    return;
  }
  results.innerHTML = tracks
    .map((t) => {
      const on = picks.some((p) => p.id === t.id) ? "on" : "";
      return `<li><button type="button" class="${on}" data-id="${t.id}">
        <span><strong>${t.name}</strong><br><span class="fog">${t.artists}</span></span>
        <span class="bpm">${on ? "ADDED" : `${t.bpm} BPM`}</span>
      </button></li>`;
    })
    .join("");
}

function toggleTrack(t) {
  const i = picks.findIndex((p) => p.id === t.id);
  if (i >= 0) picks.splice(i, 1);
  else if (picks.length < 12) picks.push(t);
  renderPicks();
}

function addCustom() {
  const raw = search.value.trim();
  const parts = raw.split(" - ");
  const artists = parts.length > 1 ? parts[0].trim() : "Unknown";
  const name = parts.length > 1 ? parts.slice(1).join(" - ").trim() : raw;
  if (name.length < 2) {
    gateHint.textContent = 'Type a song name, or "Artist - Song", then tap Add custom song';
    return;
  }
  toggleTrack({
    id: `custom-${encodeURIComponent(`${artists}|${name}`).slice(0, 40)}`,
    name,
    artists,
    album: "Guest pick",
    uri: "",
    externalUrl: "",
    bpm: 95 + ((7 * name.length + 3 * artists.length) % 81),
    durationMs: 180000,
    popularity: 50,
  });
}

function updateHint() {
  const need = [];
  if (!document.getElementById("displayName").value.trim()) need.push("enter your name");
  if (picks.length < 3) need.push(`pick ${3 - picks.length} more song${3 - picks.length === 1 ? "" : "s"}`);
  if (!document.getElementById("consentSongs").checked) need.push("agree to share song picks");
  if (!document.getElementById("consentHr").checked) need.push("agree to heart-rate sampling");
  gateHint.textContent = need.length ? `To enter: ${need.join(" · ")}` : "";
  document.getElementById("enterBtn").disabled = need.length > 0;
}

async function loadSearch(q) {
  const data = await api(`/api/music/search?q=${encodeURIComponent(q)}`);
  tracks = data.tracks || [];
  renderResults();
}

document.getElementById("payBtn").addEventListener("click", createInvoice);
document.getElementById("coverBtn")?.addEventListener("click", () => redeemCover());
document.getElementById("copyInv").addEventListener("click", (e) => {
  copyText(document.getElementById("invAddr").textContent.trim(), e.currentTarget);
});
simPay.addEventListener("click", async () => {
  const row = currentOrder();
  if (!row) return;
  const data = await api("/api/order/simulate", {
    method: "POST",
    body: JSON.stringify({ id: row.id, key: row.access_key }),
  });
  saveOrder({ ...row, ...data, access_key: row.access_key, qr_svg: row.qr_svg, dev: true });
  showInvoice(currentOrder());
});

search.addEventListener("input", () => {
  const q = search.value.trim();
  clearTimeout(search._t);
  search._t = setTimeout(() => loadSearch(q.length < 2 ? "punk" : q), 280);
});
search.addEventListener("keydown", (e) => {
  if (e.key === "Enter") {
    e.preventDefault();
    addCustom();
  }
});
document.getElementById("customBtn").addEventListener("click", addCustom);
results.addEventListener("click", (e) => {
  const btn = e.target.closest("button[data-id]");
  if (!btn) return;
  const t = tracks.find((x) => x.id === btn.dataset.id);
  if (t) toggleTrack(t);
});
picksEl.addEventListener("click", (e) => {
  const btn = e.target.closest("button[data-i]");
  if (!btn) return;
  picks.splice(Number(btn.dataset.i), 1);
  renderPicks();
});
checkin.addEventListener("input", updateHint);
checkin.addEventListener("submit", async (e) => {
  e.preventDefault();
  updateHint();
  if (document.getElementById("enterBtn").disabled) return;
  const row = currentOrder();
  try {
    const data = await api(`/api/events/${eventId}/checkin`, {
      method: "POST",
      body: JSON.stringify({
        orderId: row.id,
        orderKey: row.access_key,
        displayName: document.getElementById("displayName").value.trim(),
        consentSpotify: document.getElementById("consentSongs").checked,
        consentHeartRate: document.getElementById("consentHr").checked,
        mode: "picks",
        tracks: picks,
        referralCode: document.getElementById("referralCode")?.value.trim() || "",
      }),
    });
    window.location.href = data.redirectTo;
  } catch (err) {
    gateHint.textContent = err.message;
  }
});

async function boot() {
  try {
    const data = await api(`/api/events/${eventId}`);
    eventName.textContent = data.event.name;
    eventVenue.textContent = data.event.venue;
  } catch (err) {
    eventName.textContent = "Event not found";
    gateHint.textContent = err.message;
  }
  const health = await api("/api/health").catch(() => ({ dev: false }));
  if (health.dev) simPay.hidden = false;
  if (order) {
    showInvoice(order);
    pollOrder();
  }
  const ref = param("ref");
  const refInput = document.getElementById("referralCode");
  const refHint = document.getElementById("refHint");
  if (ref && refInput) {
    refInput.value = ref;
    if (refHint) refHint.textContent = `Invited with code ${ref.toUpperCase()}`;
  }
  loadSearch("punk");
  updateHint();
}

boot();
setInterval(pollOrder, 8000);
