/** Synergy peak phase: fixed ramp before guest crate takes over (98–100 BPM target + bus favorites). */

import { trackById } from "./catalog.js";

/** Play order: slow → peak → Drunk Love lift (118) before crowd votes. */
export const SYNERGY_PEAK_IDS = [
  "synergy-about-damn-time",
  "synergy-dont-cha",
  "synergy-say-my-name",
  "synergy-femme-like-you",
  "synergy-temperature",
  "synergy-rock-your-body",
  "synergy-crazy-in-love",
  "synergy-dancing-queen",
  "synergy-hips-dont-lie",
  "synergy-superstition",
  "synergy-drunk-love",
];

export function synergyPeakPlaylist() {
  return SYNERGY_PEAK_IDS.map((id) => {
    const t = trackById(id);
    if (!t) return null;
    return {
      ...t,
      voteCount: 0,
      contributorIds: [],
      phase: "synergy",
    };
  }).filter(Boolean);
}

export function synergyTrackIdSet() {
  return new Set(SYNERGY_PEAK_IDS);
}
