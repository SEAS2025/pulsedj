/** Per-guest invite codes. Each completed join grants the inviter one door cover. */

import crypto from "node:crypto";
import { newId } from "./ids.js";

const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

export function normalizeReferralCode(raw) {
  return String(raw || "")
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "")
    .slice(0, 12);
}

export function mintReferralCode(taken) {
  for (let n = 0; n < 40; n++) {
    const bytes = crypto.randomBytes(6);
    let code = "";
    for (let i = 0; i < 6; i++) code += ALPHABET[bytes[i] % ALPHABET.length];
    if (!taken.has(code)) return code;
  }
  throw new Error("could not mint a unique referral code");
}

export function ensureReferralStore(store) {
  if (!store.referrals) store.referrals = [];
  if (!store.referralAccounts) store.referralAccounts = {};
  return store;
}

export function takenCodes(store) {
  ensureReferralStore(store);
  return new Set(Object.keys(store.referralAccounts));
}

export function coverAvailable(account) {
  if (!account) return 0;
  return Math.max(0, Number(account.coverEarned || 0) - Number(account.coverUsed || 0));
}

export function attachReferralAccount(store, attendee) {
  ensureReferralStore(store);
  if (attendee.referralCode && store.referralAccounts[attendee.referralCode]) {
    const existing = store.referralAccounts[attendee.referralCode];
    existing.ownerAttendeeId = attendee.id;
    existing.displayName = attendee.displayName;
    return existing;
  }
  const code = mintReferralCode(takenCodes(store));
  attendee.referralCode = code;
  const account = {
    code,
    ownerAttendeeId: attendee.id,
    displayName: attendee.displayName,
    eventId: attendee.eventId,
    coverEarned: 0,
    coverUsed: 0,
    createdAt: attendee.checkedInAt || new Date().toISOString(),
  };
  store.referralAccounts[code] = account;
  return account;
}

export function findAccount(store, rawCode) {
  ensureReferralStore(store);
  const code = normalizeReferralCode(rawCode);
  if (!code) return null;
  return store.referralAccounts[code] || null;
}

/**
 * Record a completed signup against the inviter and grant one cover credit.
 * Invalid / self / duplicate refs are ignored (signup still succeeds).
 */
export function completeReferral(store, invitee, rawCode) {
  ensureReferralStore(store);
  const code = normalizeReferralCode(rawCode);
  if (!code || invitee.referredBy) return { ok: false, reason: "none" };
  const account = store.referralAccounts[code];
  if (!account) return { ok: false, reason: "unknown" };
  if (account.ownerAttendeeId === invitee.id) return { ok: false, reason: "self" };
  if (invitee.referralCode && invitee.referralCode === code) return { ok: false, reason: "self" };
  const already = store.referrals.some((r) => r.inviteeId === invitee.id);
  if (already) return { ok: false, reason: "duplicate" };

  invitee.referredBy = code;
  account.coverEarned = Number(account.coverEarned || 0) + 1;
  const row = {
    id: newId(),
    eventId: invitee.eventId,
    inviterCode: code,
    inviterAttendeeId: account.ownerAttendeeId,
    inviteeId: invitee.id,
    inviteeName: invitee.displayName,
    coverGranted: true,
    at: invitee.checkedInAt || new Date().toISOString(),
  };
  store.referrals.push(row);
  return { ok: true, referral: row, account };
}

export function redeemCover(store, rawCode) {
  const account = findAccount(store, rawCode);
  if (!account) {
    const err = new Error("Referral code not found.");
    err.status = 404;
    throw err;
  }
  if (coverAvailable(account) < 1) {
    const err = new Error("No cover credits left on this code.");
    err.status = 402;
    throw err;
  }
  account.coverUsed = Number(account.coverUsed || 0) + 1;
  return account;
}

export function referralPublic(store, attendee, origin = "") {
  ensureReferralStore(store);
  const account = attendee.referralCode ? store.referralAccounts[attendee.referralCode] : null;
  const invites = store.referrals.filter((r) => r.inviterCode === attendee.referralCode);
  const joinPath = attendee.eventId && attendee.referralCode ? `/join/${attendee.eventId}?ref=${attendee.referralCode}` : "";
  return {
    code: attendee.referralCode || null,
    link: origin && joinPath ? `${origin}${joinPath}` : joinPath || null,
    referredBy: attendee.referredBy || null,
    coverEarned: account ? Number(account.coverEarned || 0) : 0,
    coverUsed: account ? Number(account.coverUsed || 0) : 0,
    coverAvailable: coverAvailable(account),
    successfulReferrals: invites.length,
    invitees: invites.map((r) => ({
      displayName: r.inviteeName,
      at: r.at,
    })),
  };
}
