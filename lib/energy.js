/** Night energy arc: low → mid → high toward peak (midnight / event climax). */

export const ENERGY = {
  low: { score: 0, label: "Low" },
  mid: { score: 0.5, label: "Mid" },
  high: { score: 1, label: "High" },
};

export function inferEnergyLevel(track) {
  const tag = track?.energyTag;
  if (tag && ENERGY[tag]) return tag;
  const phase = track?.phase;
  if (phase === "opening") return "low";
  if (phase === "synergy") return "mid";
  const bpm = Number(track?.bpm) || 120;
  if (bpm < 100) return "low";
  if (bpm < 126) return "mid";
  return "high";
}

export function energyScore(track, tags = {}) {
  const id = track?.id;
  const tagged = id && tags[id];
  const level = tagged && ENERGY[tagged] ? tagged : inferEnergyLevel(track);
  return ENERGY[level].score;
}

export function peakTimeMs(ev) {
  if (ev?.energyArc?.peakAt) return new Date(ev.energyArc.peakAt).getTime();
  const start = new Date(ev.startsAt).getTime();
  const end = new Date(ev.endsAt).getTime();
  if (!Number.isFinite(start) || !Number.isFinite(end) || end <= start) return Date.now();
  return start + (end - start) * 0.88;
}

/** 0 = start of night (chill), 1 = peak / midnight crescendo. */
export function arcTarget(ev, nowMs = Date.now()) {
  const start = new Date(ev.startsAt).getTime();
  const peak = peakTimeMs(ev);
  if (nowMs <= start) return 0;
  if (nowMs >= peak) return 1;
  return (nowMs - start) / (peak - start);
}

export function arcPublic(ev, nowMs = Date.now()) {
  const target = arcTarget(ev, nowMs);
  const label =
    target < 0.33 ? "Warm-up · keep it easy" : target < 0.66 ? "Building · push mid energy" : "Peak · ride the crescendo";
  const peakAt = new Date(peakTimeMs(ev)).toISOString();
  return {
    target: Math.round(target * 100) / 100,
    targetPercent: Math.round(target * 100),
    phaseLabel: label,
    peakAt,
    startsAt: ev.startsAt,
    endsAt: ev.endsAt,
  };
}

export function annotatePlaylistEnergy(playlist, tags = {}) {
  return playlist.map((t) => {
    const level = tags[t.id] && ENERGY[tags[t.id]] ? tags[t.id] : inferEnergyLevel(t);
    return {
      ...t,
      energyTag: tags[t.id] || null,
      energyLevel: level,
      energyLabel: ENERGY[level].label,
      energyScore: ENERGY[level].score,
    };
  });
}

export function suggestNextTrack(playlist, cursor, ev, tags = {}, nowMs = Date.now()) {
  if (!playlist?.length) return null;
  const idx = Math.max(0, Math.min(cursor ?? 0, playlist.length - 1));
  const target = arcTarget(ev, nowMs);
  const current = playlist[idx];
  const currentScore = energyScore(current, tags);
  const desired = Math.min(1, Math.max(currentScore + 0.12, target - 0.05));

  const candidates = [];
  for (let i = idx + 1; i < playlist.length; i++) {
    const t = playlist[i];
    const score = energyScore(t, tags);
    candidates.push({ index: i, track: t, score, delta: Math.abs(score - desired) });
  }
  if (!candidates.length) {
    for (let i = 0; i < idx; i++) {
      const t = playlist[i];
      const score = energyScore(t, tags);
      candidates.push({ index: i, track: t, score, delta: Math.abs(score - desired) + 0.2 });
    }
  }
  if (!candidates.length) return null;

  candidates.sort((a, b) => a.delta - b.delta || a.score - b.score || a.index - b.index);
  const pick = candidates[0];
  const level = tags[pick.track.id] || inferEnergyLevel(pick.track);
  return {
    index: pick.index,
    track: pick.track,
    energyLevel: level,
    reason: `Arc ${Math.round(target * 100)}% · step toward ${ENERGY[level].label} energy`,
    desiredScore: Math.round(desired * 100) / 100,
  };
}

export function sortPlaylistByMode(playlist, mode, tags = {}) {
  const list = [...playlist];
  if (mode === "low") {
    list.sort((a, b) => energyScore(a, tags) - energyScore(b, tags) || a.bpm - b.bpm);
  } else if (mode === "high") {
    list.sort((a, b) => energyScore(b, tags) - energyScore(a, tags) || b.bpm - a.bpm);
  } else if (mode === "mid") {
    list.sort(
      (a, b) =>
        Math.abs(energyScore(a, tags) - 0.5) - Math.abs(energyScore(b, tags) - 0.5) || a.bpm - b.bpm,
    );
  } else if (mode === "build") {
    list.sort((a, b) => energyScore(a, tags) - energyScore(b, tags) || a.bpm - b.bpm);
  }
  return list;
}

export function ensureEnergyState(ev) {
  if (!ev.energyTags || typeof ev.energyTags !== "object") ev.energyTags = {};
  if (!ev.energyArc || typeof ev.energyArc !== "object") ev.energyArc = {};
}
