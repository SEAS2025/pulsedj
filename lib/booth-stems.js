/** Booth Web Audio stem manifest (served to clients). */

export const DEMO_STEM_MIX = {
  id: "ceokny9-stem-demo",
  title: "PulseDJ stem demo (2 min)",
  url: "/audio/mixes/ceokny9-stem-demo-mix.wav",
  durationSec: 120,
  eventId: "CeOKNY9HsEx",
};

export const MIXTAPE_30M = {
  id: "ceokny9-stem-mixtape-30m",
  title: "PulseDJ aviation × lo-fi → Synergy → Drunk Love lift (30 min)",
  mp3Url: "/audio/mixes/ceokny9-stem-mixtape-30m.mp3",
  durationSec: 1800,
  eventId: "CeOKNY9HsEx",
  synergyBpm: 98,
  liftBpm: 118,
};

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
