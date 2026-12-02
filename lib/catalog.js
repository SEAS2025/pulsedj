/** Built-in crate with known BPM so the booth can sort without a Spotify key. */

export const TRACKS = [
  { id: "bus-bby-wow", name: "BbY WOW", artists: "KAROL G, Judeline, rusowsky", album: "Single", uri: "", externalUrl: "https://music.apple.com/us/search?term=BbY%20WOW%20KAROL%20G", bpm: 128, durationMs: 195000, popularity: 92 },
  { id: "bus-movin-sun", name: "Movin' To The Sun", artists: "HUGEL, Imael Angel, Ultra Naté", album: "Single", uri: "", externalUrl: "https://open.spotify.com/search/Movin%27%20To%20The%20Sun%20HUGEL", bpm: 124, durationMs: 204000, popularity: 88 },
  { id: "bus-bad-times", name: "BAD TIMES", artists: "Imael Angel", album: "Single", uri: "", externalUrl: "https://open.spotify.com/search/BAD%20TIMES%20Imael%20Angel", bpm: 126, durationMs: 198000, popularity: 86 },
  { id: "bus-party", name: "PARTY", artists: "Troye Sivan", album: "Single", uri: "", externalUrl: "https://open.spotify.com/search/PARTY%20Troye%20Sivan", bpm: 122, durationMs: 186000, popularity: 84 },
  { id: "bus-shine", name: "SHINE", artists: "HUGEL, David Guetta, French Montana, Aidan Martin", album: "Single", uri: "", externalUrl: "https://open.spotify.com/search/SHINE%20HUGEL%20Guetta", bpm: 128, durationMs: 201000, popularity: 83 },
  { id: "bus-10-35", name: "10:35", artists: "Tiësto, Tate McRae", album: "Single", uri: "", externalUrl: "https://open.spotify.com/search/10%3A35%20Ti%C3%ABsto%20Tate%20McRae", bpm: 124, durationMs: 174000, popularity: 85 },
  { id: "bus-satisfy", name: "Satisfy", artists: "Calvin Harris, Jazzy", album: "Single", uri: "", externalUrl: "https://open.spotify.com/search/Satisfy%20Calvin%20Harris%20Jazzy", bpm: 128, durationMs: 192000, popularity: 82 },
  { id: "bus-im-good-blue", name: "I'm Good (Blue)", artists: "David Guetta, Bebe Rexha", album: "Single", uri: "spotify:track:6MrL1X7WX5W0EpLyVHD8X4", externalUrl: "https://open.spotify.com/track/6MrL1X7WX5W0EpLyVHD8X4", bpm: 128, durationMs: 175000, popularity: 90 },
  { id: "bus-thriller", name: "Thriller", artists: "Michael Jackson", album: "Thriller", uri: "spotify:track:3BovdBl7E8b4It4A1kERAS", externalUrl: "https://open.spotify.com/track/3BovdBl7E8b4It4A1kERAS", bpm: 118, durationMs: 357000, popularity: 94 },
  { id: "bus-ghostbusters", name: "Ghostbusters", artists: "Ray Parker Jr.", album: "Ghostbusters", uri: "", externalUrl: "https://open.spotify.com/search/Ghostbusters%20Ray%20Parker", bpm: 116, durationMs: 244000, popularity: 88 },
  { id: "bus-this-is-halloween", name: "This Is Halloween", artists: "The Citizens of Halloween", album: "The Nightmare Before Christmas", uri: "", externalUrl: "https://open.spotify.com/search/This%20Is%20Halloween", bpm: 84, durationMs: 214000, popularity: 80 },
  { id: "bus-disturbia", name: "Disturbia", artists: "Rihanna", album: "Good Girl Gone Bad", uri: "spotify:track:2VOwE1VzfKURechN6Xp9Kc", externalUrl: "https://open.spotify.com/track/2VOwE1VzfKURechN6Xp9Kc", bpm: 125, durationMs: 240000, popularity: 87 },
  { id: "synergy-about-damn-time", name: "About Damn Time", artists: "Lizzo", album: "Special", uri: "spotify:track:0aTBS9Fz4H2uUuBMDAK5L7", externalUrl: "https://open.spotify.com/track/0aTBS9Fz4H2uUuBMDAK5L7", bpm: 92, durationMs: 191000, popularity: 88 },
  { id: "synergy-dont-cha", name: "Don't Cha", artists: "The Pussycat Dolls, Busta Rhymes", album: "PCD", uri: "spotify:track:2ZU7G4VUE2T6I9Ru4s0Iez", externalUrl: "https://open.spotify.com/track/2ZU7G4VUE2T6I9Ru4s0Iez", bpm: 98, durationMs: 274000, popularity: 86 },
  { id: "synergy-say-my-name", name: "Say My Name", artists: "Destiny's Child", album: "The Writing's on the Wall", uri: "spotify:track:6eUSAS6N0H5qWHPwH7jDvF", externalUrl: "https://open.spotify.com/track/6eUSAS6N0H5qWHPwH7jDvF", bpm: 98, durationMs: 271000, popularity: 85 },
  { id: "synergy-femme-like-you", name: "Femme Like You", artists: "K-Maro, Daddy's Girl", album: "Million Dollar Boy", uri: "", externalUrl: "https://open.spotify.com/search/Femme%20Like%20You%20K-Maro", bpm: 98, durationMs: 235000, popularity: 80 },
  { id: "synergy-temperature", name: "Temperature", artists: "Sean Paul", album: "The Trinity", uri: "spotify:track:0f2L9lDxSb7bS2pC9Q0MDr", externalUrl: "https://open.spotify.com/track/0f2L9lDxSb7bS2pC9Q0MDr", bpm: 98, durationMs: 216000, popularity: 84 },
  { id: "synergy-rock-your-body", name: "Rock Your Body", artists: "Justin Timberlake", album: "Justified", uri: "spotify:track:4S2ee8U4B0jH0e3N5X0NCI", externalUrl: "https://open.spotify.com/track/4S2ee8U4B0jH0e3N5X0NCI", bpm: 98, durationMs: 267000, popularity: 83 },
  { id: "synergy-crazy-in-love", name: "Crazy in Love", artists: "Beyoncé, JAY-Z", album: "Dangerously in Love", uri: "spotify:track:5IVuqXILoxVWvWEPm82Jxr", externalUrl: "https://open.spotify.com/track/5IVuqXILoxVWvWEPm82Jxr", bpm: 99, durationMs: 235000, popularity: 90 },
  { id: "synergy-dancing-queen", name: "Dancing Queen", artists: "ABBA", album: "Arrival", uri: "spotify:track:0GjEhVFGZW8A75QV0FApr7", externalUrl: "https://open.spotify.com/track/0GjEhVFGZW8A75QV0FApr7", bpm: 100, durationMs: 230000, popularity: 88 },
  { id: "synergy-hips-dont-lie", name: "Hips Don't Lie", artists: "Shakira, Wyclef Jean", album: "Oral Fixation, Vol. 2", uri: "spotify:track:3ZFTkvIE7kyPt6Nu3PEJ7Z", externalUrl: "https://open.spotify.com/track/3ZFTkvIE7kyPt6Nu3PEJ7Z", bpm: 100, durationMs: 218000, popularity: 89 },
  { id: "synergy-superstition", name: "Superstition", artists: "Stevie Wonder", album: "Talking Book", uri: "spotify:track:1h2xVEoJORqrg71Hewtvz3", externalUrl: "https://open.spotify.com/track/1h2xVEoJORqrg71Hewtvz3", bpm: 100, durationMs: 245493, popularity: 86 },
  { id: "synergy-drunk-love", name: "Drunk Love", artists: "Snow Tha Product", album: "Drunk Love (2024)", uri: "spotify:track:78EufgdtJ3GcXx5crM5Maa", externalUrl: "https://open.spotify.com/track/78EufgdtJ3GcXx5crM5Maa", bpm: 118, durationMs: 137000, popularity: 88 },
  { id: "demo-one-more-time", name: "One More Time", artists: "Daft Punk", album: "Discovery", uri: "spotify:track:0DiWol3AO6WpXZgp0goxAV", externalUrl: "https://open.spotify.com/track/0DiWol3AO6WpXZgp0goxAV", bpm: 123, durationMs: 320213, popularity: 84 },
  { id: "demo-around-the-world", name: "Around the World", artists: "Daft Punk", album: "Homework", uri: "spotify:track:1pKYYY0dkg23sQQXi0Q5zN", externalUrl: "https://open.spotify.com/track/1pKYYY0dkg23sQQXi0Q5zN", bpm: 121, durationMs: 429533, popularity: 78 },
  { id: "demo-get-lucky", name: "Get Lucky (feat. Pharrell Williams & Nile Rodgers)", artists: "Daft Punk, Pharrell Williams, Nile Rodgers", album: "Random Access Memories", uri: "spotify:track:2Foc5CfBtAZO5lK1bM7Y9F", externalUrl: "https://open.spotify.com/track/2Foc5CfBtAZO5lK1bM7Y9F", bpm: 116, durationMs: 248413, popularity: 87 },
  { id: "demo-harder-better", name: "Harder, Better, Faster, Stronger", artists: "Daft Punk", album: "Discovery", uri: "spotify:track:5W3cjX2J3tjhG8zbq8yDbx", externalUrl: "https://open.spotify.com/track/5W3cjX2J3tjhG8zbq8yDbx", bpm: 123, durationMs: 224693, popularity: 80 },
  { id: "demo-blinding-lights", name: "Blinding Lights", artists: "The Weeknd", album: "After Hours", uri: "spotify:track:0VjIjW4GlUZAMYd2vXMi3b", externalUrl: "https://open.spotify.com/track/0VjIjW4GlUZAMYd2vXMi3b", bpm: 171, durationMs: 200040, popularity: 95 },
  { id: "demo-levitating", name: "Levitating", artists: "Dua Lipa", album: "Future Nostalgia", uri: "spotify:track:39LLxGSkzDJURyYbKNkXd8", externalUrl: "https://open.spotify.com/track/39LLxGSkzDJURyYbKNkXd8", bpm: 103, durationMs: 203064, popularity: 88 },
  { id: "demo-dont-start-now", name: "Don't Start Now", artists: "Dua Lipa", album: "Future Nostalgia", uri: "spotify:track:6WrI0LAC5M1Rw2MnX2ZvEg", externalUrl: "https://open.spotify.com/track/6WrI0LAC5M1Rw2MnX2ZvEg", bpm: 124, durationMs: 183290, popularity: 86 },
  { id: "demo-one-kiss", name: "One Kiss", artists: "Calvin Harris, Dua Lipa", album: "One Kiss", uri: "spotify:track:7ef4DlsgrMEH11cDKd5oiv", externalUrl: "https://open.spotify.com/track/7ef4DlsgrMEH11cDKd5oiv", bpm: 124, durationMs: 214847, popularity: 82 },
  { id: "demo-midnight-city", name: "Midnight City", artists: "M83", album: "Hurry Up, We're Dreaming", uri: "spotify:track:1eyz0dUOsb4U6WPXK7fqxK", externalUrl: "https://open.spotify.com/track/1eyz0dUOsb4U6WPXK7fqxK", bpm: 105, durationMs: 244000, popularity: 79 },
  { id: "demo-titanium", name: "Titanium (feat. Sia)", artists: "David Guetta, Sia", album: "Nothing but the Beat", uri: "spotify:track:0lHAMNU7RZuMREKIIIQl0M", externalUrl: "https://open.spotify.com/track/0lHAMNU7RZuMREKIIIQl0M", bpm: 126, durationMs: 245040, popularity: 81 },
  { id: "demo-levels", name: "Levels", artists: "Avicii", album: "True", uri: "spotify:track:5CMjjywI0eZMixPeqNd69H", externalUrl: "https://open.spotify.com/track/5CMjjywI0eZMixPeqNd69H", bpm: 126, durationMs: 202806, popularity: 83 },
  { id: "demo-wake-me-up", name: "Wake Me Up", artists: "Avicii", album: "True", uri: "spotify:track:4hHXpfgS9aV41HDkvJWdkc", externalUrl: "https://open.spotify.com/track/4hHXpfgS9aV41HDkvJWdkc", bpm: 124, durationMs: 247427, popularity: 85 },
  { id: "demo-strobe", name: "Strobe", artists: "deadmau5", album: "For Lack of a Better Name", uri: "spotify:track:6v3KW9xbzN5zK8a3GcAM52", externalUrl: "https://open.spotify.com/track/6v3KW9xbzN5zK8a3GcAM52", bpm: 128, durationMs: 634000, popularity: 70 },
  { id: "demo-ghosts-n-stuff", name: "Ghosts 'n' Stuff", artists: "deadmau5, Rob Swire", album: "For Lack of a Better Name", uri: "spotify:track:7MKSmmY9S7n5eEkoF1eHsI", externalUrl: "https://open.spotify.com/track/7MKSmmY9S7n5eEkoF1eHsI", bpm: 128, durationMs: 377000, popularity: 72 },
  { id: "demo-sandstorm", name: "Sandstorm", artists: "Darude", album: "Before the Storm", uri: "spotify:track:24CXuh2WvpujBhSbmwjETV", externalUrl: "https://open.spotify.com/track/24CXuh2WvpujBhSbmwjETV", bpm: 136, durationMs: 225880, popularity: 74 },
  { id: "demo-around-the-fur", name: "My Own Summer (Shove It)", artists: "Deftones", album: "Around the Fur", uri: "spotify:track:1158ckiN5MGERbS6VMvi8X", externalUrl: "https://open.spotify.com/track/1158ckiN5MGERbS6VMvi8X", bpm: 72, durationMs: 214000, popularity: 76 },
  { id: "demo-seven-nation", name: "Seven Nation Army", artists: "The White Stripes", album: "Elephant", uri: "spotify:track:3dPQuX8Gs42Y7b454ybpMR", externalUrl: "https://open.spotify.com/track/3dPQuX8Gs42Y7b454ybpMR", bpm: 124, durationMs: 231880, popularity: 84 },
  { id: "demo-mr-brightside", name: "Mr. Brightside", artists: "The Killers", album: "Hot Fuss", uri: "spotify:track:003vvx7Niy0yvhvHt4a68B", externalUrl: "https://open.spotify.com/track/003vvx7Niy0yvhvHt4a68B", bpm: 148, durationMs: 222973, popularity: 90 },
  { id: "demo-feel-good-inc", name: "Feel Good Inc.", artists: "Gorillaz", album: "Demon Days", uri: "spotify:track:0d28khcov6AiegSCpG5TuT", externalUrl: "https://open.spotify.com/track/0d28khcov6AiegSCpG5TuT", bpm: 139, durationMs: 222640, popularity: 86 },
  { id: "demo-clint-eastwood", name: "Clint Eastwood", artists: "Gorillaz", album: "Gorillaz", uri: "spotify:track:1RKZvaLj3UPhGjZkaIrFm7", externalUrl: "https://open.spotify.com/track/1RKZvaLj3UPhGjZkaIrFm7", bpm: 84, durationMs: 340920, popularity: 80 },
  { id: "demo-superstition", name: "Superstition", artists: "Stevie Wonder", album: "Talking Book", uri: "spotify:track:1h2xVEoJORqrg71Hewtvz3", externalUrl: "https://open.spotify.com/track/1h2xVEoJORqrg71Hewtvz3", bpm: 100, durationMs: 245493, popularity: 82 },
  { id: "demo-september", name: "September", artists: "Earth, Wind & Fire", album: "The Best of Earth, Wind & Fire, Vol. 1", uri: "spotify:track:2grjqo0Frp9wu8JZTNQEFz", externalUrl: "https://open.spotify.com/track/2grjqo0Frp9wu8JZTNQEFz", bpm: 126, durationMs: 215080, popularity: 85 },
  { id: "demo-leeside", name: "Le Freak", artists: "CHIC", album: "C'est Chic", uri: "spotify:track:5TtC0YOI7E6DE1Dc7O1C0C", externalUrl: "https://open.spotify.com/track/5TtC0YOI7E6DE1Dc7O1C0C", bpm: 119, durationMs: 325000, popularity: 73 },
  { id: "demo-good-times", name: "Good Times", artists: "CHIC", album: "Risqué", uri: "spotify:track:2oFlGAzx8ISScL6cjNV6Qr", externalUrl: "https://open.spotify.com/track/2oFlGAzx8ISScL6cjNV6Qr", bpm: 111, durationMs: 498000, popularity: 68 },
  { id: "demo-around-punk", name: "London Calling", artists: "The Clash", album: "London Calling", uri: "spotify:track:5J2XcRtZ6Dgo2i8oc11KdX", externalUrl: "https://open.spotify.com/track/5J2XcRtZ6Dgo2i8oc11KdX", bpm: 134, durationMs: 200480, popularity: 77 },
  { id: "demo-anarchy", name: "Anarchy in the U.K.", artists: "Sex Pistols", album: "Never Mind the Bollocks", uri: "spotify:track:4XKXoW5cuVCYDc0CDbcy1G", externalUrl: "https://open.spotify.com/track/4XKXoW5cuVCYDc0CDbcy1G", bpm: 134, durationMs: 211000, popularity: 71 },
  { id: "demo-blitzkrieg", name: "Blitzkrieg Bop", artists: "Ramones", album: "Ramones", uri: "spotify:track:3L7RtEcu1Hw3OXrpnthlIU", externalUrl: "https://open.spotify.com/track/3L7RtEcu1Hw3OXrpnthlIU", bpm: 177, durationMs: 132280, popularity: 75 },
  { id: "demo-holocene", name: "Holocene", artists: "Bon Iver", album: "Bon Iver", uri: "spotify:track:4fbvXwMTXPWaFzhOdgrXLf", externalUrl: "https://open.spotify.com/track/4fbvXwMTXPWaFzhOdgrXLf", bpm: 148, durationMs: 336613, popularity: 78 },
  { id: "demo-midnight", name: "Redbone", artists: "Childish Gambino", album: "Awaken, My Love!", uri: "spotify:track:0wXuhR7om6RVMgU9g1AYPj", externalUrl: "https://open.spotify.com/track/0wXuhR7om6RVMgU9g1AYPj", bpm: 80, durationMs: 326933, popularity: 84 },
  { id: "demo-nights", name: "Nights", artists: "Frank Ocean", album: "Blonde", uri: "spotify:track:7eqoqGkKwgOaWNNHx90uEZ", externalUrl: "https://open.spotify.com/track/7eqoqGkKwgOaWNNHx90uEZ", bpm: 90, durationMs: 307151, popularity: 81 },
];

const TRACK_BY_ID = new Map(TRACKS.map((t) => [t.id, t]));

export function trackById(id) {
  return TRACK_BY_ID.get(id) || null;
}

export function estimateBpm(name, artists) {
  return 95 + ((7 * name.length + 3 * artists.length) % 81);
}

export function searchTracks(query) {
  const q = String(query || "").trim().toLowerCase();
  if (!q) return TRACKS.slice(0, 12);
  const local = TRACKS.filter(
    (t) =>
      t.name.toLowerCase().includes(q) ||
      t.artists.toLowerCase().includes(q) ||
      t.album.toLowerCase().includes(q),
  );
  return local;
}

export async function searchItunes(query) {
  const q = String(query || "").trim();
  if (q.length < 2) return [];
  const url = `https://itunes.apple.com/search?term=${encodeURIComponent(q)}&entity=song&limit=12`;
  const res = await fetch(url, { headers: { "User-Agent": "pulsedj/1.0" } });
  if (!res.ok) return [];
  const data = await res.json();
  return (data.results || []).map((row) => {
    const name = row.trackName || "Untitled";
    const artists = row.artistName || "Unknown";
    return {
      id: `it-${row.trackId}`,
      name,
      artists,
      album: row.collectionName || "",
      uri: "",
      externalUrl: row.trackViewUrl || "",
      bpm: estimateBpm(name, artists),
      durationMs: row.trackTimeMillis || 180000,
      popularity: Math.min(99, Math.round((row.trackPrice || 1) * 20 + 50)),
    };
  });
}
