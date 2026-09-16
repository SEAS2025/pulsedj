import crypto from "node:crypto";

export function newId(bytes = 9) {
  return crypto
    .randomBytes(bytes)
    .toString("base64url")
    .replace(/[-_]/g, "")
    .slice(0, 12);
}

export function accessKey() {
  return crypto.randomBytes(24).toString("base64url");
}
