import fs from "node:fs";
import path from "node:path";

const DATA = path.join(process.cwd(), "data", "store.json");
const KV_KEY = "store";

function empty() {
  return { events: {}, attendees: {}, orders: {}, samples: [], referrals: [], referralAccounts: {} };
}

function ensureShape(s) {
  if (!s.events) s.events = {};
  if (!s.attendees) s.attendees = {};
  if (!s.orders) s.orders = {};
  if (!s.samples) s.samples = [];
  if (!s.referrals) s.referrals = [];
  if (!s.referralAccounts) s.referralAccounts = {};
  return s;
}

function loadFs() {
  try {
    return ensureShape(JSON.parse(fs.readFileSync(DATA, "utf8")));
  } catch {
    return empty();
  }
}

let state = loadFs();
let writing = Promise.resolve();
let kv = null;
let hydrated = false;

export function bindWorkerEnv(env) {
  if (!env) return;
  const nextKv = env.PULSEDJ_STORE || null;
  if (nextKv !== kv) {
    kv = nextKv;
    hydrated = false;
  }
  if (env.SITE_URL && !process.env.SITE_URL) process.env.SITE_URL = env.SITE_URL;
  if (env.BTC_RECEIVE_ADDRESS && !process.env.BTC_RECEIVE_ADDRESS) {
    process.env.BTC_RECEIVE_ADDRESS = env.BTC_RECEIVE_ADDRESS;
  }
  if (env.PULSEDJ_DEV != null && process.env.PULSEDJ_DEV == null) {
    process.env.PULSEDJ_DEV = String(env.PULSEDJ_DEV);
  }
  for (const k of ["SPOTIFY_CLIENT_ID", "SPOTIFY_CLIENT_SECRET", "SPOTIFY_REDIRECT_URI"]) {
    if (env[k] && !process.env[k]) process.env[k] = env[k];
  }
}

export async function ensureLoaded() {
  if (hydrated) return;
  if (kv) {
    const raw = await kv.get(KV_KEY);
    state = raw ? JSON.parse(raw) : empty();
  } else if (process.env.PULSEDJ_WORKER === "1") {
    state = empty();
  } else {
    state = loadFs();
  }
  ensureShape(state);
  hydrated = true;
}

function persistFs() {
  writing = writing.then(() => {
    fs.mkdirSync(path.dirname(DATA), { recursive: true });
    const tmp = `${DATA}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(state, null, 2));
    fs.renameSync(tmp, DATA);
  });
  return writing;
}

function persist() {
  if (kv) {
    writing = writing.then(() => kv.put(KV_KEY, JSON.stringify(state)));
    return writing;
  }
  if (process.env.PULSEDJ_WORKER === "1") {
    return Promise.resolve();
  }
  return persistFs();
}

export function db() {
  return state;
}

export function save() {
  return persist();
}

export function nowSec() {
  return Math.floor(Date.now() / 1000);
}
