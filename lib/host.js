import { db } from "./db.js";

export function hostKeyFromRequest(req) {
  return String(
    req.query?.key || req.body?.hostKey || req.headers["x-pulsedj-host-key"] || "",
  ).trim();
}

export function requireHostEvent(eventId, req) {
  const ev = db().events[eventId];
  const key = hostKeyFromRequest(req);
  if (!ev || !key || ev.hostKey !== key) {
    const err = new Error("Invalid booth host key.");
    err.status = 403;
    throw err;
  }
  return ev;
}
