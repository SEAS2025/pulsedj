/** Spotify Web Playback SDK wrapper for DJ booth (Premium account required). */

let player = null;
let deviceId = null;
let getTokenFn = null;
let readyPromise = null;

function loadSdk() {
  if (window.Spotify) return Promise.resolve();
  return new Promise((resolve, reject) => {
    const existing = document.querySelector('script[data-spotify-sdk]');
    if (existing) {
      existing.addEventListener("load", () => resolve());
      return;
    }
    window.onSpotifyWebPlaybackSDKReady = () => resolve();
    const s = document.createElement("script");
    s.src = "https://sdk.scdn.co/spotify-player.js";
    s.dataset.spotifySdk = "1";
    s.onerror = () => reject(new Error("Could not load Spotify SDK"));
    document.head.appendChild(s);
  });
}

export function waitForSpotifyDevice(ms = 12000) {
  if (deviceId) return Promise.resolve(deviceId);
  if (!readyPromise) {
    readyPromise = new Promise((resolve, reject) => {
      const start = Date.now();
      const tick = () => {
        if (deviceId) return resolve(deviceId);
        if (Date.now() - start > ms) return reject(new Error("Spotify player not ready — try Connect Spotify again."));
        setTimeout(tick, 200);
      };
      tick();
    });
  }
  return readyPromise;
}

async function transferPlayback(accessToken) {
  const id = await waitForSpotifyDevice();
  const res = await fetch("https://api.spotify.com/v1/me/player", {
    method: "PUT",
    headers: {
      Authorization: `Bearer ${accessToken}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ device_ids: [id], play: false }),
  });
  if (!res.ok && res.status !== 204) {
    const data = await res.json().catch(() => ({}));
    throw new Error(data.error?.message || `Transfer playback failed (${res.status})`);
  }
}

export async function initSpotifyPlayer(getOAuthToken) {
  getTokenFn = getOAuthToken;
  await loadSdk();
  if (!player) {
    player = new window.Spotify.Player({
      name: "PulseDJ Booth",
      getOAuthToken: (cb) => {
        getOAuthToken()
          .then((t) => cb(t))
          .catch(() => cb(""));
      },
      volume: 0.85,
    });
    player.addListener("ready", ({ device_id }) => {
      deviceId = device_id;
    });
    player.addListener("not_ready", () => {
      deviceId = null;
      readyPromise = null;
    });
    player.addListener("initialization_error", ({ message }) => {
      console.error("Spotify init", message);
    });
    player.addListener("authentication_error", ({ message }) => {
      deviceId = null;
      readyPromise = null;
      console.error("Spotify auth", message);
    });
    await player.connect();
  }
  const token = await getOAuthToken();
  await waitForSpotifyDevice();
  await transferPlayback(token);
  return player;
}

export function spotifyDeviceId() {
  return deviceId;
}

async function apiPlay(accessToken, body) {
  await transferPlayback(accessToken);
  const q = deviceId ? `?device_id=${encodeURIComponent(deviceId)}` : "";
  const res = await fetch(`https://api.spotify.com/v1/me/player/play${q}`, {
    method: "PUT",
    headers: {
      Authorization: `Bearer ${accessToken}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
  });
  if (res.status === 204) return;
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new Error(data.error?.message || `Spotify play ${res.status}`);
  }
}

export async function playUri(accessToken, uri) {
  if (!uri?.startsWith("spotify:track:")) throw new Error("No Spotify track URI for this row.");
  await waitForSpotifyDevice();
  await apiPlay(accessToken, { uris: [uri] });
}

export async function playUriList(accessToken, uris, offset = 0) {
  const list = uris.filter((u) => u?.startsWith("spotify:track:"));
  if (!list.length) throw new Error("No playable Spotify URIs in queue.");
  await waitForSpotifyDevice();
  await apiPlay(accessToken, { uris: list, offset: Math.max(0, offset) });
}

export function getSpotifyPlayer() {
  return player;
}

export async function setPlayerVolume(vol) {
  if (!player) return;
  await player.setVolume(Math.max(0, Math.min(1, vol)));
}

export async function toggleSpotifyPlayback(accessToken) {
  await waitForSpotifyDevice();
  const stateRes = await fetch("https://api.spotify.com/v1/me/player", {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  const playing = stateRes.ok ? (await stateRes.json()).is_playing : true;
  const endpoint = playing ? "pause" : "play";
  const res = await fetch(`https://api.spotify.com/v1/me/player/${endpoint}`, {
    method: "PUT",
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  if (!res.ok && res.status !== 204) {
    const data = await res.json().catch(() => ({}));
    throw new Error(data.error?.message || `Playback ${endpoint} failed`);
  }
}

export async function seekPlayer(accessToken, positionMs) {
  await waitForSpotifyDevice();
  const q = deviceId ? `?device_id=${encodeURIComponent(deviceId)}` : "";
  const sep = deviceId ? `${q}&` : "?";
  const res = await fetch(`https://api.spotify.com/v1/me/player/seek${sep}position_ms=${Math.max(0, Math.floor(positionMs))}`, {
    method: "PUT",
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  if (!res.ok && res.status !== 204) {
    const data = await res.json().catch(() => ({}));
    throw new Error(data.error?.message || "Seek failed");
  }
}

export async function getPlayerState() {
  if (!player) return null;
  return player.getCurrentState();
}
