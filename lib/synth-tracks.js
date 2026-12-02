/** Original synthesized booth samples (local WAV, no Spotify). */

export const SYNTH_TRACKS = [
  {
    id: "av-atc-exchange",
    name: "ATC Radio Exchange",
    artists: "PulseDJ Synth · Aviation",
    album: "Aviation FX",
    uri: "/audio/aviation/atc-exchange.wav",
    externalUrl: "/audio/aviation/atc-exchange.wav",
    bpm: 90,
    durationMs: 11000,
    popularity: 50,
    phase: "aviation",
    energyTag: "mid",
  },
  {
    id: "av-pilot-callout",
    name: "Pilot Callouts",
    artists: "PulseDJ Synth · Aviation",
    album: "Aviation FX",
    uri: "/audio/aviation/pilot-callout.wav",
    externalUrl: "/audio/aviation/pilot-callout.wav",
    bpm: 88,
    durationMs: 8000,
    popularity: 50,
    phase: "aviation",
    energyTag: "mid",
  },
  {
    id: "av-jet-takeoff",
    name: "Jet Takeoff Roar",
    artists: "PulseDJ Synth · Aviation",
    album: "Aviation FX",
    uri: "/audio/aviation/jet-takeoff.wav",
    externalUrl: "/audio/aviation/jet-takeoff.wav",
    bpm: 130,
    durationMs: 14000,
    popularity: 55,
    phase: "aviation",
    energyTag: "high",
  },
  {
    id: "av-jet-idle",
    name: "Jet Engine Idle",
    artists: "PulseDJ Synth · Aviation",
    album: "Aviation FX",
    uri: "/audio/aviation/jet-idle-hum.wav",
    externalUrl: "/audio/aviation/jet-idle-hum.wav",
    bpm: 92,
    durationMs: 12000,
    popularity: 48,
    phase: "aviation",
    energyTag: "low",
  },
  {
    id: "av-deep-rumble",
    name: "Deep Cabin Rumble",
    artists: "PulseDJ Synth · Aviation",
    album: "Aviation FX",
    uri: "/audio/aviation/deep-rumble.wav",
    externalUrl: "/audio/aviation/deep-rumble.wav",
    bpm: 72,
    durationMs: 20000,
    popularity: 45,
    phase: "aviation",
    energyTag: "low",
  },
  {
    id: "lofi-midnight-taxi",
    name: "Midnight Taxi",
    artists: "PulseDJ Synth · Lo-Fi House",
    album: "Booth Loops",
    uri: "/audio/lofi-house/midnight-taxi.wav",
    externalUrl: "/audio/lofi-house/midnight-taxi.wav",
    bpm: 82,
    durationMs: 23400,
    popularity: 60,
    phase: "lofi",
    energyTag: "mid",
  },
  {
    id: "lofi-amber-circuit",
    name: "Amber Circuit",
    artists: "PulseDJ Synth · Lo-Fi House",
    album: "Booth Loops",
    uri: "/audio/lofi-house/amber-circuit.wav",
    externalUrl: "/audio/lofi-house/amber-circuit.wav",
    bpm: 84,
    durationMs: 22800,
    popularity: 60,
    phase: "lofi",
    energyTag: "mid",
  },
  {
    id: "lofi-bus-stop",
    name: "Bus Stop Groove",
    artists: "PulseDJ Synth · Lo-Fi House",
    album: "Booth Loops",
    uri: "/audio/lofi-house/bus-stop-groove.wav",
    externalUrl: "/audio/lofi-house/bus-stop-groove.wav",
    bpm: 80,
    durationMs: 24000,
    popularity: 58,
    phase: "lofi",
    energyTag: "low",
  },
  {
    id: "lofi-neon-drift",
    name: "Neon Drift",
    artists: "PulseDJ Synth · Lo-Fi House",
    album: "Booth Loops",
    uri: "/audio/lofi-house/neon-drift.wav",
    externalUrl: "/audio/lofi-house/neon-drift.wav",
    bpm: 86,
    durationMs: 22300,
    popularity: 62,
    phase: "lofi",
    energyTag: "mid",
  },
];

const BY_ID = new Map(SYNTH_TRACKS.map((t) => [t.id, t]));

export function synthTrackById(id) {
  return BY_ID.get(id) || null;
}

export function isLocalSampleUri(uri) {
  return typeof uri === "string" && (uri.startsWith("/audio/") || uri.startsWith("pulsedj:audio/"));
}

export function synthCratePlaylist() {
  return SYNTH_TRACKS.map((t) => ({
    ...t,
    voteCount: 0,
    contributorIds: [],
    localSample: true,
  }));
}
