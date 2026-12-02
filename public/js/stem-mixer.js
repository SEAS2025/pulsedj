/** Web Audio stem layers — independent faders + master mute (runs alongside Spotify decks). */

export const BOOTH_STEMS = [
  {
    id: "jet-engine",
    label: "Jet engine",
    url: "/audio/stems/jet-engine.wav",
    loop: true,
    defaultVol: 0.35,
  },
  {
    id: "radio-chatter",
    label: "Radio chatter",
    url: "/audio/stems/radio-chatter.wav",
    loop: true,
    defaultVol: 0.45,
  },
  {
    id: "cabin-noise",
    label: "Cabin noise",
    url: "/audio/stems/cabin-noise.wav",
    loop: true,
    defaultVol: 0.4,
  },
  {
    id: "lofi-beat",
    label: "Lo-fi beat",
    url: "/audio/stems/lofi-beat.wav",
    loop: true,
    defaultVol: 0.55,
  },
];

function dbFromKnob(v) {
  return (v - 0.5) * 20;
}

export function initStemMixer({ onStatus } = {}) {
  let ctx = null;
  let masterGain = null;
  let masterMuted = false;
  let started = false;
  const stemState = new Map();

  async function ensureContext() {
    if (!ctx) {
      ctx = new AudioContext();
      masterGain = ctx.createGain();
      masterGain.gain.value = 1;
      masterGain.connect(ctx.destination);
    }
    if (ctx.state === "suspended") await ctx.resume();
    return ctx;
  }

  function createStemChain(stemId) {
    const low = ctx.createBiquadFilter();
    low.type = "lowshelf";
    low.frequency.value = 320;
    const mid = ctx.createBiquadFilter();
    mid.type = "peaking";
    mid.frequency.value = 1200;
    mid.Q.value = 0.9;
    const high = ctx.createBiquadFilter();
    high.type = "highshelf";
    high.frequency.value = 6000;
    const gain = ctx.createGain();
    low.connect(mid);
    mid.connect(high);
    high.connect(gain);
    gain.connect(masterGain);
    return { low, mid, high, gain, source: null, buffer: null, vol: 0.5, eq: { low: 0.5, mid: 0.5, high: 0.5 } };
  }

  function applyStemLevels(st) {
    if (!st.chain) return;
    const effective = masterMuted ? 0 : st.vol;
    st.chain.gain.gain.setTargetAtTime(effective, ctx.currentTime, 0.02);
    st.chain.low.gain.setTargetAtTime(dbFromKnob(st.eq.low), ctx.currentTime, 0.02);
    st.chain.mid.gain.setTargetAtTime(dbFromKnob(st.eq.mid), ctx.currentTime, 0.02);
    st.chain.high.gain.setTargetAtTime(dbFromKnob(st.eq.high), ctx.currentTime, 0.02);
  }

  async function loadStem(def) {
    await ensureContext();
    const res = await fetch(def.url);
    if (!res.ok) throw new Error(`Could not load ${def.label}`);
    const buf = await res.arrayBuffer();
    const audio = await ctx.decodeAudioData(buf);
    const chain = createStemChain(def.id);
    stemState.set(def.id, {
      def,
      chain,
      vol: def.defaultVol ?? 0.5,
      eq: { low: 0.5, mid: 0.5, high: 0.5 },
    });
    stemState.get(def.id).chain.buffer = audio;
    applyStemLevels(stemState.get(def.id));
  }

  function startStemLoop(st) {
    if (!st.chain?.buffer || st.chain.source) return;
    const src = ctx.createBufferSource();
    src.buffer = st.chain.buffer;
    src.loop = st.def.loop;
    src.connect(st.chain.low);
    src.start(0);
    st.chain.source = src;
  }

  async function startAll() {
    await ensureContext();
    for (const def of BOOTH_STEMS) {
      if (!stemState.has(def.id)) await loadStem(def);
      startStemLoop(stemState.get(def.id));
    }
    started = true;
    onStatus?.("Stem layers playing — use faders or master mute.");
  }

  function setStemVolume(id, vol) {
    const st = stemState.get(id);
    if (!st) return;
    st.vol = Math.max(0, Math.min(1, vol));
    applyStemLevels(st);
  }

  function setStemEq(id, band, val) {
    const st = stemState.get(id);
    if (!st || !st.eq[band]) return;
    st.eq[band] = Math.max(0, Math.min(1, val));
    applyStemLevels(st);
  }

  function setMasterMuted(muted) {
    masterMuted = Boolean(muted);
    for (const st of stemState.values()) applyStemLevels(st);
  }

  function isMasterMuted() {
    return masterMuted;
  }

  function isStarted() {
    return started;
  }

  function bindUi(root = document) {
    const masterBtn = root.getElementById("stemMasterMute");
    const startBtn = root.getElementById("stemStartLayers");

    masterBtn?.addEventListener("click", async () => {
      if (!started) await startAll().catch((e) => onStatus?.(e.message));
      setMasterMuted(!masterMuted);
      masterBtn.textContent = masterMuted ? "Unmute all stems" : "Mute all stems";
      masterBtn.setAttribute("aria-pressed", masterMuted ? "true" : "false");
      masterBtn.classList.toggle("is-muted", masterMuted);
    });

    startBtn?.addEventListener("click", () => {
      startAll().catch((e) => onStatus?.(e.message));
    });

    for (const def of BOOTH_STEMS) {
      const vol = root.getElementById(`stemVol-${def.id}`);
      vol?.addEventListener("input", async () => {
        if (!started) await startAll().catch(() => {});
        setStemVolume(def.id, Number(vol.value));
      });
      for (const band of ["low", "mid", "high"]) {
        const eq = root.getElementById(`stemEq-${def.id}-${band}`);
        eq?.addEventListener("input", async () => {
          if (!started) await startAll().catch(() => {});
          setStemEq(def.id, band, Number(eq.value));
        });
      }
    }
  }

  bindUi();

  return {
    startAll,
    setStemVolume,
    setStemEq,
    setMasterMuted,
    isMasterMuted,
    isStarted,
  };
}
