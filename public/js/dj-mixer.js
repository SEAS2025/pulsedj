/** Two-deck touch mixer UI (Spotify outputs one stream; crossfader blends & switches decks). */

import {
  playUri,
  setPlayerVolume,
  toggleSpotifyPlayback,
  seekPlayer,
  getPlayerState,
  initSpotifyPlayer,
} from "./spotify-player.js";

function deckState() {
  return {
    track: null,
    uri: null,
    volume: 0.85,
    eq: { low: 0.5, mid: 0.5, high: 0.5 },
    playing: false,
    cueMs: 0,
    jogAngle: 0,
  };
}

export function initVirtualMixer({ getAccessToken, onStatus }) {
  const state = {
    a: deckState(),
    b: deckState(),
    crossfader: 0.5,
    master: 0.85,
    active: "a",
    lastLoadedIndex: null,
  };

  const el = {
    deckA: document.querySelector('.vd-deck[data-deck="a"]'),
    deckB: document.querySelector('.vd-deck[data-deck="b"]'),
    platterA: document.getElementById("jogPlatterA"),
    platterB: document.getElementById("jogPlatterB"),
    xfader: document.getElementById("mixerXfader"),
    master: document.getElementById("mixerMaster"),
  };

  function status(msg) {
    onStatus?.(msg);
  }

  function deckEl(id) {
    return id === "a" ? el.deckA : el.deckB;
  }

  function platterEl(id) {
    return id === "a" ? el.platterA : el.platterB;
  }

  function updateDeckUI(id) {
    const d = state[id];
    const title = document.getElementById(`trackTitle${id.toUpperCase()}`);
    const meta = document.getElementById(`trackMeta${id.toUpperCase()}`);
    if (title) title.textContent = d.track?.name || "— load a track —";
    if (meta) meta.textContent = d.track ? `${d.track.artists || ""} · ${d.track.bpm || "—"} BPM` : "Tap Load A/B on crate row";
    deckEl(id)?.classList.toggle("is-active", state.active === id);
    platterEl(id)?.classList.toggle("spinning", state.active === id && d.playing);
    platterEl(id).style.transform = `rotate(${d.jogAngle}deg)`;
  }

  function effectiveVolume() {
    const xf = state.crossfader;
    const aGain = (1 - xf) * state.a.volume;
    const bGain = xf * state.b.volume;
    const mix = state.active === "a" ? aGain : bGain;
    return state.master * Math.max(0.05, mix);
  }

  async function applyVolume() {
    try {
      await setPlayerVolume(effectiveVolume());
    } catch {
      /* player not ready */
    }
  }

  async function playDeck(id) {
    const d = state[id];
    if (!d.uri) {
      status(`Deck ${id.toUpperCase()}: load a track first.`);
      return;
    }
    const token = await getAccessToken();
    await initSpotifyPlayer(getAccessToken);
    state.active = id;
    state.a.playing = id === "a";
    state.b.playing = id === "b";
    await playUri(token, d.uri);
    if (d.cueMs > 0) await seekPlayer(token, d.cueMs);
    await applyVolume();
    updateDeckUI("a");
    updateDeckUI("b");
    status(`Playing deck ${id.toUpperCase()}: ${d.track?.name || ""}`);
  }

  async function cueDeck(id) {
    const d = state[id];
    if (!d.uri) return;
    const token = await getAccessToken();
    await initSpotifyPlayer(getAccessToken);
    d.cueMs = 0;
    state.active = id;
    await playUri(token, d.uri);
    await seekPlayer(token, 0);
    await setPlayerVolume(0);
    d.playing = false;
    status(`Cue deck ${id.toUpperCase()} at start (volume 0 — raise fader / crossfader).`);
    updateDeckUI(id);
  }

  async function togglePause() {
    const token = await getAccessToken();
    await toggleSpotifyPlayback(token);
    const d = state[state.active];
    d.playing = !d.playing;
    updateDeckUI("a");
    updateDeckUI("b");
  }

  function loadTrackToDeck(id, track, uri) {
    const d = state[id];
    d.track = track;
    d.uri = uri;
    d.cueMs = 0;
    d.playing = false;
    updateDeckUI(id);
    status(`Loaded ${track.name} → deck ${id.toUpperCase()}`);
  }

  function bindJog(platter, deckId) {
    if (!platter) return;
    let lastAngle = null;
    let lastTouch = null;

    const angleFromTouch = (e) => {
      const rect = platter.getBoundingClientRect();
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      const t = e.touches?.[0] || e;
      return (Math.atan2(t.clientY - cy, t.clientX - cx) * 180) / Math.PI;
    };

    const onMove = async (e) => {
      e.preventDefault();
      const ang = angleFromTouch(e);
      if (lastAngle != null) {
        let delta = ang - lastAngle;
        if (delta > 180) delta -= 360;
        if (delta < -180) delta += 360;
        state[deckId].jogAngle += delta;
        platter.style.transform = `rotate(${state[deckId].jogAngle}deg)`;
        if (state.active === deckId && Math.abs(delta) > 0.5) {
          try {
            const ps = await getPlayerState();
            if (ps?.position != null && ps?.duration) {
              const token = await getAccessToken();
              const jump = (delta / 360) * ps.duration * 0.15;
              await seekPlayer(token, ps.position + jump);
            }
          } catch {
            /* ignore seek while idle */
          }
        }
      }
      lastAngle = ang;
    };

    platter.addEventListener("touchstart", (e) => {
      lastAngle = angleFromTouch(e);
      lastTouch = Date.now();
    }, { passive: false });
    platter.addEventListener("touchmove", onMove, { passive: false });
    platter.addEventListener("touchend", () => {
      lastAngle = null;
    });
  }

  el.xfader?.addEventListener("input", async () => {
    state.crossfader = Number(el.xfader.value);
    const prev = state.active;
    if (state.crossfader < 0.35) state.active = "a";
    else if (state.crossfader > 0.65) state.active = "b";
    if (state.active !== prev && state[state.active].uri) {
      await playDeck(state.active);
    } else {
      await applyVolume();
    }
    updateDeckUI("a");
    updateDeckUI("b");
  });

  el.master?.addEventListener("input", async () => {
    state.master = Number(el.master.value);
    await applyVolume();
  });

  for (const id of ["a", "b"]) {
    const vol = document.getElementById(`vol${id.toUpperCase()}`);
    vol?.addEventListener("input", async () => {
      state[id].volume = Number(vol.value);
      await applyVolume();
    });
    for (const band of ["low", "mid", "high"]) {
      const knob = document.getElementById(`eq${id.toUpperCase()}${band.toUpperCase()}`);
      knob?.addEventListener("input", () => {
        state[id].eq[band] = Number(knob.value);
        /* Visual EQ — Spotify SDK has no per-band EQ; stored for future / display */
      });
    }
    document.getElementById(`play${id.toUpperCase()}`)?.addEventListener("click", () => playDeck(id).catch((e) => status(e.message)));
    document.getElementById(`cue${id.toUpperCase()}`)?.addEventListener("click", () => cueDeck(id).catch((e) => status(e.message)));
  }

  document.getElementById("mixerPause")?.addEventListener("click", () => togglePause().catch((e) => status(e.message)));

  bindJog(el.platterA, "a");
  bindJog(el.platterB, "b");

  updateDeckUI("a");
  updateDeckUI("b");

  return {
    loadTrackToDeck,
    playDeck,
    getState: () => state,
    setLastCrateIndex: (i) => {
      state.lastLoadedIndex = i;
    },
    getLastCrateIndex: () => state.lastLoadedIndex,
  };
}
