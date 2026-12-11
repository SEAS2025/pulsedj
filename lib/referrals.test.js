import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  attachReferralAccount,
  completeReferral,
  coverAvailable,
  mintReferralCode,
  normalizeReferralCode,
  redeemCover,
  referralPublic,
} from "./referrals.js";

function store() {
  return { referralAccounts: {}, referrals: [] };
}

describe("referrals", () => {
  it("mints unique codes", () => {
    const taken = new Set();
    const a = mintReferralCode(taken);
    taken.add(a);
    const b = mintReferralCode(taken);
    assert.notEqual(a, b);
    assert.match(a, /^[A-Z2-9]{6}$/);
  });

  it("records a successful invite and grants a cover", () => {
    const s = store();
    const host = { id: "host1", eventId: "ev", displayName: "Maya", checkedInAt: "2026-12-31T00:00:00Z" };
    const guest = { id: "g1", eventId: "ev", displayName: "Kai", checkedInAt: "2026-12-31T01:00:00Z" };
    const acct = attachReferralAccount(s, host);
    const result = completeReferral(s, guest, acct.code);
    assert.equal(result.ok, true);
    assert.equal(guest.referredBy, acct.code);
    assert.equal(acct.coverEarned, 1);
    assert.equal(coverAvailable(acct), 1);
    assert.equal(s.referrals.length, 1);
  });

  it("rejects self-referral and unknown codes without granting", () => {
    const s = store();
    const host = { id: "host1", eventId: "ev", displayName: "Maya" };
    attachReferralAccount(s, host);
    const self = completeReferral(s, host, host.referralCode);
    assert.equal(self.ok, false);
    assert.equal(s.referralAccounts[host.referralCode].coverEarned, 0);
    const miss = completeReferral(s, { id: "g2", eventId: "ev", displayName: "Bo" }, "ZZZZZZ");
    assert.equal(miss.reason, "unknown");
  });

  it("redeems one cover per completed referral", () => {
    const s = store();
    const host = { id: "host1", eventId: "ev", displayName: "Maya" };
    attachReferralAccount(s, host);
    completeReferral(s, { id: "g1", eventId: "ev", displayName: "Kai" }, host.referralCode);
    const used = redeemCover(s, host.referralCode.toLowerCase());
    assert.equal(coverAvailable(used), 0);
    assert.throws(() => redeemCover(s, host.referralCode), /No cover credits/);
  });

  it("grants one cover per completed referral", () => {
    const s = store();
    const host = { id: "host1", eventId: "ev", displayName: "Maya" };
    attachReferralAccount(s, host);
    completeReferral(s, { id: "g1", eventId: "ev", displayName: "Kai" }, host.referralCode);
    completeReferral(s, { id: "g2", eventId: "ev", displayName: "Bo" }, host.referralCode);
    completeReferral(s, { id: "g2", eventId: "ev", displayName: "Bo" }, host.referralCode);
    assert.equal(s.referralAccounts[host.referralCode].coverEarned, 2);
    assert.equal(s.referrals.length, 2);
  });

  it("exposes share link and counts", () => {
    const s = store();
    const host = { id: "host1", eventId: "night1", displayName: "Maya" };
    attachReferralAccount(s, host);
    completeReferral(s, { id: "g1", eventId: "night1", displayName: "Kai" }, host.referralCode);
    const pub = referralPublic(s, host, "https://pulsedj.example");
    assert.equal(pub.successfulReferrals, 1);
    assert.equal(pub.coverAvailable, 1);
    assert.equal(pub.link, `https://pulsedj.example/join/night1?ref=${host.referralCode}`);
    assert.equal(normalizeReferralCode(" ab-cd "), "ABCD");
  });
});
