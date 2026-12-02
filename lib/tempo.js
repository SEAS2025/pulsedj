/** Map crowd heart-rate samples to Synergy ramp position and target song BPM. */

import { trackById } from "./catalog.js";
import { SYNERGY_PEAK_IDS } from "./synergy.js";

const HR_RAMP_MIN = 72;
const HR_RAMP_MAX = 118;
const MIN_SAMPLES_FOR_FLOW = 2;

export function tempoForEvent(vibe) {
  const count = vibe?.count || 0;
  const crowdHeartBpm = vibe?.bpm ?? null;
  const flowing = count >= MIN_SAMPLES_FOR_FLOW && crowdHeartBpm != null;

  let synergyActiveIndex = SYNERGY_PEAK_IDS.length - 1;
  if (flowing) {
    const t = (crowdHeartBpm - HR_RAMP_MIN) / (HR_RAMP_MAX - HR_RAMP_MIN);
    const clamped = Math.min(1, Math.max(0, t));
    synergyActiveIndex = Math.min(
      SYNERGY_PEAK_IDS.length - 1,
      Math.max(0, Math.floor(clamped * SYNERGY_PEAK_IDS.length)),
    );
  }

  const activeId = SYNERGY_PEAK_IDS[synergyActiveIndex];
  const activeTrack = trackById(activeId);
  const targetSongBpm = flowing
    ? activeTrack?.bpm ?? Math.round(92 + (crowdHeartBpm - HR_RAMP_MIN) * 0.35)
    : 98;

  let phaseHint = "opening";
  if (flowing && crowdHeartBpm >= 88) phaseHint = "synergy";
  if (flowing && synergyActiveIndex >= SYNERGY_PEAK_IDS.length - 1) phaseHint = "peak";

  return {
    flowing,
    sampleCount: count,
    crowdHeartBpm,
    targetSongBpm,
    synergyActiveIndex,
    synergyActiveTrackId: activeId,
    synergyActiveTrackName: activeTrack?.name ?? null,
    phaseHint,
  };
}

export function annotateSynergyForTempo(tracks, tempo) {
  return tracks.map((t, index) => ({
    ...t,
    rampUnlocked: !tempo.flowing || index <= tempo.synergyActiveIndex,
    rampRecommended: tempo.flowing && index === tempo.synergyActiveIndex,
  }));
}
