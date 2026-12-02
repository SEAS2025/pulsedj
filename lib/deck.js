/** DJ manual queue overrides auto playlist (opening → Synergy → crowd). */

export function defaultDeck() {
  return { cursor: 0, queue: null, updatedAt: null };
}

export function ensureDeck(ev) {
  if (!ev.deck) ev.deck = defaultDeck();
  return ev.deck;
}

export function deckQueueOrAuto(ev, autoPlaylist) {
  const deck = ensureDeck(ev);
  if (Array.isArray(deck.queue) && deck.queue.length) return deck.queue;
  return autoPlaylist;
}

export function deckPublic(ev) {
  const deck = ensureDeck(ev);
  return {
    cursor: deck.cursor || 0,
    manual: Array.isArray(deck.queue) && deck.queue.length > 0,
    queueLength: deck.queue?.length || 0,
    updatedAt: deck.updatedAt || null,
  };
}

export function normalizeDeckQueue(raw, max = 200) {
  if (!Array.isArray(raw)) return null;
  return raw.slice(0, max).map((t) => ({
    id: String(t.id || ""),
    name: String(t.name || "Untitled").slice(0, 120),
    artists: String(t.artists || "").slice(0, 120),
    album: String(t.album || "").slice(0, 120),
    uri: String(t.uri || ""),
    externalUrl: String(t.externalUrl || ""),
    bpm: Number(t.bpm) || 120,
    durationMs: Number(t.durationMs) || 180000,
    popularity: Number(t.popularity) || 50,
    phase: t.phase || "manual",
    voteCount: Number(t.voteCount) || 0,
    energyTag: t.energyTag || null,
  }));
}
