/** Spotify OAuth + Web API helpers for DJ booth playback. */

const ACCOUNTS = "https://accounts.spotify.com";
const API = "https://api.spotify.com/v1";

export const SPOTIFY_SCOPES = [
  "streaming",
  "user-read-email",
  "user-read-private",
  "user-modify-playback-state",
  "user-read-playback-state",
].join(" ");

export function spotifyConfigured() {
  return Boolean(process.env.SPOTIFY_CLIENT_ID?.trim() && process.env.SPOTIFY_CLIENT_SECRET?.trim());
}

export function redirectUri(req) {
  const fromEnv = (process.env.SPOTIFY_REDIRECT_URI || "").trim();
  if (fromEnv) return fromEnv;
  const site = (process.env.SITE_URL || "").replace(/\/$/, "");
  if (site) return `${site}/api/spotify/callback`;
  if (req) return `${req.protocol}://${req.get("host")}/api/spotify/callback`;
  return "http://127.0.0.1:4748/api/spotify/callback";
}

export function spotifyUriFromTrack(track) {
  const uri = track?.uri || "";
  if (uri.startsWith("spotify:track:")) return uri;
  const url = track?.externalUrl || "";
  const m = url.match(/track\/([a-zA-Z0-9]+)/);
  return m ? `spotify:track:${m[1]}` : null;
}

export function authorizeUrl({ clientId, redirectUri: redir, state }) {
  const params = new URLSearchParams({
    client_id: clientId,
    response_type: "code",
    redirect_uri: redir,
    scope: SPOTIFY_SCOPES,
    state,
    show_dialog: "true",
  });
  return `${ACCOUNTS}/authorize?${params}`;
}

export async function exchangeCode(code, redirectUriValue) {
  const clientId = process.env.SPOTIFY_CLIENT_ID?.trim();
  const clientSecret = process.env.SPOTIFY_CLIENT_SECRET?.trim();
  if (!clientId || !clientSecret) throw new Error("Spotify app not configured");
  const body = new URLSearchParams({
    grant_type: "authorization_code",
    code,
    redirect_uri: redirectUriValue,
  });
  const auth = Buffer.from(`${clientId}:${clientSecret}`).toString("base64");
  const res = await fetch(`${ACCOUNTS}/api/token`, {
    method: "POST",
    headers: {
      Authorization: `Basic ${auth}`,
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body,
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error_description || data.error || "token exchange failed");
  return data;
}

export async function refreshAccessToken(refreshToken) {
  const clientId = process.env.SPOTIFY_CLIENT_ID?.trim();
  const clientSecret = process.env.SPOTIFY_CLIENT_SECRET?.trim();
  if (!clientId || !clientSecret) throw new Error("Spotify app not configured");
  const body = new URLSearchParams({
    grant_type: "refresh_token",
    refresh_token: refreshToken,
  });
  const auth = Buffer.from(`${clientId}:${clientSecret}`).toString("base64");
  const res = await fetch(`${ACCOUNTS}/api/token`, {
    method: "POST",
    headers: {
      Authorization: `Basic ${auth}`,
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body,
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error_description || data.error || "refresh failed");
  return data;
}

export async function accessTokenForEvent(ev) {
  const spotify = ev.spotify;
  if (!spotify?.refreshToken) return null;
  const now = Date.now();
  if (spotify.accessToken && spotify.expiresAt && spotify.expiresAt > now + 60_000) {
    return spotify.accessToken;
  }
  const data = await refreshAccessToken(spotify.refreshToken);
  spotify.accessToken = data.access_token;
  spotify.expiresAt = now + (data.expires_in || 3600) * 1000;
  if (data.refresh_token) spotify.refreshToken = data.refresh_token;
  return spotify.accessToken;
}

export async function spotifyFetch(accessToken, path, opts = {}) {
  const res = await fetch(`${API}${path}`, {
    ...opts,
    headers: {
      Authorization: `Bearer ${accessToken}`,
      "Content-Type": "application/json",
      ...(opts.headers || {}),
    },
  });
  if (res.status === 204) return null;
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error?.message || `Spotify ${res.status}`);
  return data;
}

export async function searchTrack(accessToken, q) {
  const params = new URLSearchParams({ q, type: "track", limit: "5" });
  const data = await spotifyFetch(accessToken, `/search?${params}`);
  const item = data?.tracks?.items?.[0];
  if (!item) return null;
  return {
    id: item.id,
    uri: item.uri,
    name: item.name,
    artists: item.artists.map((a) => a.name).join(", "),
    externalUrl: item.external_url,
    durationMs: item.duration_ms,
  };
}
