import { api, param, pathId } from "./common.js";
import { initSpotifyPlayer, playUri, playUriList } from "./spotify-player.js";
import { initVirtualMixer } from "./dj-mixer.js";
import { initStemMixer } from "./stem-mixer.js";

const eventId = pathId();
const hostKey = param("key") || localStorage.getItem(`pulsedj-host-${eventId}`) || "";

let publicSiteUrl = null;
let spotifyConfig = null;
let accessToken = null;
let state = {
  playlist: [],
  deck: { cursor: 0, manual: false },
  spotify: { connected: false },
  energyArc: null,
  energySuggest: null,
  suggestHighlightIndex: null,
};
let mixer = null;

async function siteOrigin() {
  if (publicSiteUrl) return publicSiteUrl;
  try {
    const cfg = await api("/api/config");
    publicSiteUrl = cfg.siteUrl || location.origin;
  } catch {
    publicSiteUrl = location.origin;
  }
  return publicSiteUrl;
}

function hostHeaders() {
  return { "X-PulseDJ-Host-Key": hostKey };
}

async function hostApi(path, opts = {}) {
  if (!hostKey) throw new Error("Missing booth host key (?key= from create event).");
  const bodyObj =
    opts.body == null ? {} : typeof opts.body === "string" ? JSON.parse(opts.body) : { ...opts.body };
  bodyObj.hostKey = hostKey;
  return api(path, {
    ...opts,
    headers: { ...hostHeaders(), ...(opts.headers || {}) },
    body: JSON.stringify(bodyObj),
  });
}

async function fetchSpotifyToken() {
  const data = await api(
    `/api/spotify/session?eventId=${encodeURIComponent(eventId)}&key=${encodeURIComponent(hostKey)}`,
  );
  if (!data.connected || !data.accessToken) throw new Error("Connect Spotify first.");
  accessToken = data.accessToken;
  return accessToken;
}

async function ensureSpotifyConfig() {
  if (spotifyConfig) return spotifyConfig;
  spotifyConfig = await api("/api/spotify/config");
  return spotifyConfig;
}

async function connectSpotify() {
  if (!hostKey) {
    document.getElementById("spotifyStatus").textContent = "Open booth with ?key= from create event.";
    return;
  }
  location.href = `/api/spotify/login?eventId=${encodeURIComponent(eventId)}&key=${encodeURIComponent(hostKey)}`;
}

async function initSpotifyIfConnected() {
  const cfg = await ensureSpotifyConfig();
  if (!cfg.configured) {
    document.getElementById("spotifyStatus").textContent = "Add SPOTIFY_CLIENT_ID/SECRET on server.";
    document.getElementById("btnSpotifyConnect").disabled = true;
    return;
  }
  try {
    await fetchSpotifyToken();
    await initSpotifyPlayer(fetchSpotifyToken);
    document.getElementById("spotifyStatus").textContent = "Spotify connected · Premium playback in this browser.";
  } catch {
    document.getElementById("spotifyStatus").textContent = "Connect Spotify (Premium) to play from the booth.";
  }
}

async function playAtIndex(index) {
  const data = await hostApi(`/api/events/${eventId}/deck/play-index`, {
    method: "POST",
    body: JSON.stringify({ index, hostKey }),
  });
  state.deck = data.deck;
  state.playlist = data.playlist;
  renderPlaylist();
  let uri = data.spotifyUri;
  if (!uri && data.track) {
    const q = `${data.track.name} ${data.track.artists}`.trim();
    const resolved = await api(
      `/api/spotify/resolve?eventId=${encodeURIComponent(eventId)}&key=${encodeURIComponent(hostKey)}&q=${encodeURIComponent(q)}`,
    );
    uri = resolved.track?.uri;
  }
  if (!uri) throw new Error("Could not resolve Spotify URI — open in Spotify manually.");
  await fetchSpotifyToken();
  await initSpotifyPlayer(fetchSpotifyToken);
  await playUri(accessToken, uri);
  document.getElementById("nowPlaying").textContent = `${data.track.name} · ${data.track.artists}`;
}

async function skip(delta) {
  const data = await hostApi(`/api/events/${eventId}/deck/skip`, {
    method: "POST",
    body: JSON.stringify({ delta, hostKey }),
  });
  state.deck = data.deck;
  renderPlaylist();
  if (data.spotifyUri) {
    await fetchSpotifyToken();
    await initSpotifyPlayer(fetchSpotifyToken);
    await playUri(accessToken, data.spotifyUri);
    document.getElementById("nowPlaying").textContent = `${data.track.name} · ${data.track.artists}`;
  }
}

async function moveTrack(from, to) {
  const data = await hostApi(`/api/events/${eventId}/deck/move`, {
    method: "POST",
    body: JSON.stringify({ from, to, hostKey }),
  });
  state.playlist = data.playlist;
  state.deck = data.deck;
  renderPlaylist();
}

async function importAutoCrate() {
  const data = await hostApi(`/api/events/${eventId}/deck/import-auto`, { method: "POST", body: "{}" });
  state.playlist = data.playlist;
  state.deck = data.deck;
  renderPlaylist();
}

async function resetAutoCrate() {
  const data = await hostApi(`/api/events/${eventId}/deck`, {
    method: "POST",
    body: JSON.stringify({ resetAuto: true, hostKey }),
  });
  state.playlist = data.playlist;
  state.deck = data.deck;
  renderPlaylist();
}

async function uriForTrack(t) {
  if (t.uri?.startsWith("spotify:track:")) return t.uri;
  const q = `${t.name} ${t.artists}`.trim();
  const resolved = await api(
    `/api/spotify/resolve?eventId=${encodeURIComponent(eventId)}&key=${encodeURIComponent(hostKey)}&q=${encodeURIComponent(q)}`,
  );
  return resolved.track?.uri || null;
}

async function tagTrackEnergy(trackId, level) {
  const data = await hostApi(`/api/events/${eventId}/energy/tag`, {
    method: "POST",
    body: JSON.stringify({ trackId, level, hostKey }),
  });
  state.playlist = data.playlist || state.playlist;
  state.energyArc = data.energyArc || state.energyArc;
  state.energySuggest = data.energySuggest || state.energySuggest;
  renderEnergyArc();
  renderPlaylist();
}

async function organizeByEnergy(mode) {
  const data = await hostApi(`/api/events/${eventId}/energy/organize`, {
    method: "POST",
    body: JSON.stringify({ mode, hostKey }),
  });
  state.playlist = data.playlist || state.playlist;
  state.deck = data.deck || state.deck;
  state.energyArc = data.energyArc || state.energyArc;
  state.energySuggest = data.energySuggest || state.energySuggest;
  renderEnergyArc();
  renderPlaylist();
}

function renderEnergyArc() {
  const arc = state.energyArc;
  const fill = document.getElementById("arcMeterFill");
  const meta = document.getElementById("arcMeta");
  const card = document.getElementById("suggestCard");
  if (!arc || !fill) return;
  fill.style.width = `${arc.targetPercent ?? Math.round((arc.target || 0) * 100)}%`;
  if (meta) {
    meta.textContent = `${arc.phaseLabel || "Energy arc"} · target ${arc.targetPercent ?? 0}% toward peak`;
  }
  const s = state.energySuggest;
  if (card) {
    if (!s?.track) {
      card.innerHTML = "No upcoming tracks — add guest requests or lock the crate.";
    } else {
      card.innerHTML = `<strong>Suggested:</strong> ${s.track.name} · ${s.track.artists} <span class="badge-energy ${s.energyLevel}">${s.energyLevel}</span><br><span class="fog">${s.reason || ""}</span>`;
    }
  }
}

async function applyEnergySuggest() {
  const s = state.energySuggest;
  if (!s?.track || s.index == null) {
    showErr(new Error("No suggestion available."));
    return;
  }
  state.suggestHighlightIndex = s.index;
  renderPlaylist();
  const el = document.querySelector(`article[data-idx="${s.index}"]`);
  el?.scrollIntoView({ behavior: "smooth", block: "center" });
  const inactive = mixer?.getState()?.active === "a" ? "b" : "a";
  await loadCrateRowToDeck(inactive, s.index);
  document.getElementById("suggestCard").innerHTML += `<br><span class="fog">Loaded on deck ${inactive.toUpperCase()} — hit PLAY when ready.</span>`;
}

function energyPillClass(level, active) {
  return `energy-pill on-${level}${active ? "" : ""}`;
}

async function loadCrateRowToDeck(deckId, index) {
  const t = state.playlist[index];
  if (!t) return;
  const uri = await uriForTrack(t);
  if (!uri) throw new Error("No Spotify match for this track.");
  if (!mixer) throw new Error("Mixer not ready.");
  mixer.loadTrackToDeck(deckId, t, uri);
  document.getElementById("nowPlaying").textContent = `Loaded · ${t.name} → deck ${deckId.toUpperCase()}`;
}

async function playQueueFromCursor() {
  await fetchSpotifyToken();
  await initSpotifyPlayer(fetchSpotifyToken);
  const cursor = state.deck?.cursor || 0;
  const uris = [];
  for (let i = cursor; i < state.playlist.length && uris.length < 50; i++) {
    const u = await uriForTrack(state.playlist[i]);
    if (u) uris.push(u);
  }
  if (!uris.length) throw new Error("No Spotify matches in queue — try ▶ on a single row.");
  await playUriList(accessToken, uris, 0);
  const t = state.playlist[cursor];
  document.getElementById("nowPlaying").textContent = t ? `${t.name} · ${t.artists}` : "Playing queue";
}

function renderPlaylist() {
  const pl = document.getElementById("playlist");
  const cursor = state.deck?.cursor ?? 0;
  if (!state.playlist.length) {
    pl.innerHTML = `<article><span class="bpm">—</span><div><strong>Empty crate</strong><p class="fog">Share the QR.</p></div></article>`;
    return;
  }
  pl.innerHTML = state.playlist
    .map((t, i) => {
      const phase = t.phase || "crowd";
      const dim = t.rampUnlocked === false ? "opacity:0.45" : "";
      const now = i === cursor ? "deck-now" : "";
      const tag = t.rampRecommended ? " · ▶ ramp" : phase === "opening" ? " · open" : phase === "synergy" ? " · syn" : "";
      const el = t.energyLevel || "mid";
      const hi = state.suggestHighlightIndex === i ? " suggest-highlight" : "";
      const tid = t.id || `row-${i}`;
      return `<article class="${now}${hi}" style="${dim}" data-idx="${i}" data-track-id="${tid}">
        <span class="bpm">${t.bpm}<br>BPM</span>
        <div><strong>${t.name}</strong><p class="fog">${t.artists}${tag}</p>
          <p class="pl-row-energy"><span class="badge-energy ${el}">${t.energyLabel || el}</span></p>
          <div class="energy-pills">
            <button type="button" class="energy-pill ${t.energyTag === "low" || (!t.energyTag && el === "low") ? "on-low" : ""}" data-energy-low="${tid}">LOW</button>
            <button type="button" class="energy-pill ${t.energyTag === "mid" || (!t.energyTag && el === "mid") ? "on-mid" : ""}" data-energy-mid="${tid}">MID</button>
            <button type="button" class="energy-pill ${t.energyTag === "high" || (!t.energyTag && el === "high") ? "on-high" : ""}" data-energy-high="${tid}">HI</button>
          </div>
        </div>
        <span class="deck-actions">
          <button type="button" class="btn btn-sm btn-ghost" data-play="${i}">▶</button>
          <button type="button" class="btn btn-sm btn-ghost" data-load-a="${i}">A</button>
          <button type="button" class="btn btn-sm btn-ghost" data-load-b="${i}">B</button>
          <button type="button" class="btn btn-sm btn-ghost" data-up="${i}">↑</button>
          <button type="button" class="btn btn-sm btn-ghost" data-down="${i}">↓</button>
        </span>
      </article>`;
    })
    .join("");

  pl.querySelectorAll("[data-play]").forEach((btn) => {
    btn.addEventListener("click", () => playAtIndex(Number(btn.dataset.play)).catch(showErr));
  });
  pl.querySelectorAll("[data-load-a]").forEach((btn) => {
    btn.addEventListener("click", () => loadCrateRowToDeck("a", Number(btn.dataset.loadA)).catch(showErr));
  });
  pl.querySelectorAll("[data-load-b]").forEach((btn) => {
    btn.addEventListener("click", () => loadCrateRowToDeck("b", Number(btn.dataset.loadB)).catch(showErr));
  });
  pl.querySelectorAll("[data-up]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const i = Number(btn.dataset.up);
      if (i > 0) moveTrack(i, i - 1).catch(showErr);
    });
  });
  pl.querySelectorAll("[data-down]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const i = Number(btn.dataset.down);
      if (i < state.playlist.length - 1) moveTrack(i, i + 1).catch(showErr);
    });
  });
  pl.querySelectorAll("[data-energy-low]").forEach((btn) => {
    btn.addEventListener("click", () => tagTrackEnergy(btn.dataset.energyLow, "low").catch(showErr));
  });
  pl.querySelectorAll("[data-energy-mid]").forEach((btn) => {
    btn.addEventListener("click", () => tagTrackEnergy(btn.dataset.energyMid, "mid").catch(showErr));
  });
  pl.querySelectorAll("[data-energy-high]").forEach((btn) => {
    btn.addEventListener("click", () => tagTrackEnergy(btn.dataset.energyHigh, "high").catch(showErr));
  });
}

function showErr(err) {
  document.getElementById("spotifyStatus").textContent = err.message || String(err);
}

async function refresh() {
  const data = await api(`/api/events/${eventId}`);
  document.getElementById("eventName").textContent = data.event.name;
  document.getElementById("eventVenue").textContent = `${data.event.venue} · ${data.event.status} · $${data.event.entryUsd} BTC door`;
  document.getElementById("statusLine").textContent = `${data.attendees.length} in · ${data.playlist.length} tracks`;

  const origin = await siteOrigin();
  const joinUrl = `${origin}/join/${eventId}`;
  document.getElementById("joinUrl").textContent = joinUrl;
  document.getElementById("joinQr").innerHTML = `<img alt="Join QR" src="/api/qr?text=${encodeURIComponent(joinUrl)}">`;

  const vibe = data.vibe || {};
  const tempo = data.tempo || {};
  document.getElementById("vibeBpm").textContent = vibe.bpm ?? "—";
  let vibeMeta = vibe.count
    ? `${vibe.count} samples · last ${vibe.samples.slice(-1)[0]?.bpm || "—"} bpm`
    : "Waiting for watch samples";
  if (tempo.flowing) vibeMeta += ` · ramp → ${tempo.synergyActiveTrackName || "Synergy"}`;
  document.getElementById("vibeMeta").textContent = vibeMeta;

  document.getElementById("guests").innerHTML = data.attendees.length
    ? data.attendees.map((a) => `<div>${a.displayName} · ${a.trackCount} songs</div>`).join("")
    : "Nobody through the door yet.";

  state.playlist = data.playlist || [];
  state.deck = data.deck || state.deck;
  state.spotify = data.spotify || state.spotify;
  state.energyArc = data.energyArc || state.energyArc;
  state.energySuggest = data.energySuggest ?? state.energySuggest;
  renderEnergyArc();
  renderPlaylist();
}

document.getElementById("btnSpotifyConnect")?.addEventListener("click", () => connectSpotify().catch(showErr));
document.getElementById("btnPlayQueue")?.addEventListener("click", () => playQueueFromCursor().catch(showErr));
document.getElementById("btnSkip")?.addEventListener("click", () => skip(1).catch(showErr));
document.getElementById("btnImportAuto")?.addEventListener("click", () => importAutoCrate().catch(showErr));
document.getElementById("btnResetAuto")?.addEventListener("click", () => resetAutoCrate().catch(showErr));
document.getElementById("btnSuggestNext")?.addEventListener("click", () => applyEnergySuggest().catch(showErr));
document.querySelectorAll(".btn-energy-sort").forEach((btn) => {
  btn.addEventListener("click", () => {
    document.querySelectorAll(".btn-energy-sort").forEach((b) => b.classList.remove("is-active"));
    btn.classList.add("is-active");
    organizeByEnergy(btn.dataset.sort).catch(showErr);
  });
});

if (param("spotify") === "connected") {
  history.replaceState({}, "", location.pathname + location.search.replace(/[?&]spotify=[^&]+/, "").replace(/\?$/, ""));
}

const stemStatus = (msg) => {
  const el = document.getElementById("spotifyStatus");
  if (el && msg) el.textContent = msg;
};

mixer = initVirtualMixer({
  getAccessToken: fetchSpotifyToken,
  onStatus: stemStatus,
});

initStemMixer({ onStatus: stemStatus });

const demoAudio = document.getElementById("demoMixAudio");
const demoStatus = document.getElementById("demoMixStatus");
const mixtapeAudio = document.getElementById("mixtapeAudio");
const mixtapeStatus = document.getElementById("mixtapeStatus");

function wireMixPlayer(audio, statusEl, stopOthers = []) {
  return {
    async play(label) {
      if (!audio) return;
      stopOthers.forEach((a) => {
        a?.pause();
      });
      try {
        audio.currentTime = 0;
        await audio.play();
        if (statusEl) statusEl.textContent = `Playing ${label}…`;
      } catch (err) {
        if (statusEl) statusEl.textContent = err.message || "Tap play after interacting with the page.";
      }
    },
    stop() {
      if (!audio) return;
      audio.pause();
      audio.currentTime = 0;
    },
  };
}

const mixtape = wireMixPlayer(mixtapeAudio, mixtapeStatus, [demoAudio]);
const demo = wireMixPlayer(demoAudio, demoStatus, [mixtapeAudio]);

document.getElementById("btnPlayMixtape")?.addEventListener("click", () => mixtape.play("30‑min mixtape (Synergy cardio finish)"));
document.getElementById("btnStopMixtape")?.addEventListener("click", () => {
  mixtape.stop();
  if (mixtapeStatus) mixtapeStatus.textContent = "Mixtape stopped.";
});
mixtapeAudio?.addEventListener("ended", () => {
  if (mixtapeStatus) mixtapeStatus.textContent = "Mixtape finished.";
});

document.getElementById("btnPlayDemoMix")?.addEventListener("click", () => demo.play("2:00 stem demo"));
document.getElementById("btnStopDemoMix")?.addEventListener("click", () => {
  demo.stop();
  if (demoStatus) demoStatus.textContent = "Demo mix stopped.";
});
demoAudio?.addEventListener("ended", () => {
  if (demoStatus) demoStatus.textContent = "Demo mix finished.";
});

refresh()
  .then(() => initSpotifyIfConnected())
  .catch((err) => {
    document.getElementById("eventName").textContent = "Booth offline";
    document.getElementById("eventVenue").textContent = err.message;
  });
setInterval(() => refresh().catch(() => {}), 8000);
