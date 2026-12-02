/** Fixed Halloween opening crate (12 tracks) before Synergy peak. */

import { trackById } from "./catalog.js";

/** Thriller-first → chart/dance lift → 10:35 (planned bus opening). */
export const OPENING_IDS = [
  "bus-thriller",
  "bus-ghostbusters",
  "bus-this-is-halloween",
  "bus-disturbia",
  "bus-bby-wow",
  "bus-movin-sun",
  "bus-bad-times",
  "bus-party",
  "bus-shine",
  "bus-satisfy",
  "bus-im-good-blue",
  "bus-10-35",
];

export function openingPlaylist() {
  return OPENING_IDS.map((id) => {
    const t = trackById(id);
    if (!t) return null;
    return {
      ...t,
      voteCount: 0,
      contributorIds: [],
      phase: "opening",
    };
  }).filter(Boolean);
}

export function openingTrackIdSet() {
  return new Set(OPENING_IDS);
}
