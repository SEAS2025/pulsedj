/** Unique-satoshi Bitcoin invoices — same matching idea as Scope Link / ATN. */

const MEMPOOL = "https://mempool.space/api";

export const ENTRY_USD = 5;
export const CONFIRMATIONS = 1;
export const INVOICE_TTL_SEC = 14400;

export function isDev() {
  return process.env.PULSEDJ_DEV === "1" || process.env.PULSEDJ_DEV === "true";
}

export function requireAddress() {
  const addr = (process.env.BTC_RECEIVE_ADDRESS || "").trim();
  if (addr.startsWith("bc1")) return addr;
  if (isDev()) return "bc1qxy2kgdygjrsqtzq2n0yrf2493p83kkfjhx0wlh";
  throw new Error("BTC_RECEIVE_ADDRESS secret not set");
}

export async function btcUsd() {
  const res = await fetch(`${MEMPOOL}/v1/prices`, {
    headers: { "User-Agent": "pulsedj/1.0" },
  });
  if (!res.ok) throw new Error("rate unavailable");
  const data = await res.json();
  const usd = Number(data.USD);
  if (!usd) throw new Error("rate unavailable");
  return usd;
}

export function usdToSats(usd, btcPrice) {
  const btc = usd / btcPrice;
  return Math.max(Math.floor(btc * 100_000_000), 1_000);
}

export function uniqueSats(orders, baseSats) {
  const now = Math.floor(Date.now() / 1000);
  const taken = new Set(
    Object.values(orders)
      .filter((o) => ["awaiting", "seen"].includes(o.status) && o.expires_at > now)
      .map((o) => o.amount_sats),
  );
  for (let suffix = 0; suffix < 1000; suffix++) {
    const amount = baseSats + suffix;
    if (!taken.has(amount)) return amount;
  }
  throw new Error("no unique satoshi amount");
}

export function formatBtc(sats) {
  let amountBtc = (sats / 1e8).toFixed(8);
  amountBtc = amountBtc.replace(/\.?0+$/, "") || "0";
  return amountBtc;
}

export function publicOrder(row, includeKey = false) {
  const out = {
    id: row.id,
    sku: row.sku,
    usd: row.usd,
    event_id: row.event_id,
    amount_sats: row.amount_sats,
    amount_btc: formatBtc(row.amount_sats),
    status: row.status,
    txid: row.txid || null,
    confirmations: row.confirmations || 0,
    created_at: row.created_at,
    expires_at: row.expires_at,
    ready: row.status === "ready",
    paidVia: row.paidVia || null,
  };
  if (includeKey) out.access_key = row.access_key;
  return out;
}

export async function paymentsTo(address) {
  const res = await fetch(`${MEMPOOL}/address/${address}/txs`, {
    headers: { "User-Agent": "pulsedj/1.0" },
  });
  if (res.status === 404) return [];
  if (!res.ok) throw new Error(`mempool ${res.status}`);
  const txs = await res.json();
  if (!Array.isArray(txs)) return [];
  const found = [];
  for (const tx of txs) {
    const txid = tx.txid || "";
    const status = tx.status || {};
    const confirmed = Boolean(status.confirmed);
    const conf = confirmed ? 1 : 0;
    for (const vout of tx.vout || []) {
      if (vout.scriptpubkey_address !== address) continue;
      const sats = Number(vout.value || 0);
      if (sats > 0) found.push({ txid, sats, confirmations: conf, confirmed });
    }
  }
  return found;
}

export function expireStale(orders) {
  const now = Math.floor(Date.now() / 1000);
  for (const row of Object.values(orders)) {
    if (["awaiting", "seen"].includes(row.status) && row.expires_at < now) {
      row.status = "expired";
    }
  }
}

export async function scanPayments(orders, address) {
  expireStale(orders);
  let incoming = [];
  try {
    incoming = await paymentsTo(address);
  } catch {
    return [];
  }
  const paid = [];
  const now = Math.floor(Date.now() / 1000);
  for (const pay of incoming) {
    const row = Object.values(orders)
      .filter((o) => o.amount_sats === pay.sats && ["awaiting", "seen"].includes(o.status) && o.expires_at > now)
      .sort((a, b) => b.created_at - a.created_at)[0];
    if (!row) continue;
    const conf = pay.confirmations || 0;
    row.txid = pay.txid;
    row.confirmations = conf;
    if (row.status === "awaiting") row.status = "seen";
    if (conf >= CONFIRMATIONS) {
      row.status = "ready";
      row.paid_at = now;
      row.ready_at = now;
      paid.push(row.id);
    }
  }
  return paid;
}

export function markReady(row) {
  const now = Math.floor(Date.now() / 1000);
  row.status = "ready";
  row.confirmations = CONFIRMATIONS;
  row.paid_at = now;
  row.ready_at = now;
  row.txid = row.txid || "dev-simulate";
}
