# PulseDJ

QR check-in for live sets: guests pay a **$5 Bitcoin door**, pick at least three songs, and can stream random heart-rate vibe samples. The booth sorts the crowd crate by BPM.

This is a recreation of the PulseDJ night that used to live on `pulsedj.southeastaerialsystems.workers.dev`. The original git remote was not on this machine. Bitcoin checkout follows the same unique-satoshi matching as [Scope Link / ATN X-Sight](https://github.com/SEAS2025/atn-xsight-scope): one native SegWit address, exact amount, one confirmation, no account.

## Run

```bash
cd ~/Projects/pulsedj
cp .env.example .env   # set BTC_RECEIVE_ADDRESS to your bc1… wallet
npm install
PULSEDJ_DEV=1 npm start
```

Open [http://127.0.0.1:4748](http://127.0.0.1:4748).

`PULSEDJ_DEV=1` shows **Mark paid (local dev)** on the join gate so you can walk the door without broadcasting a transaction. Leave it off in production.

## Guest flow

1. Host creates a night on `/` → booth URL + join QR.
2. Guest opens `/join/:id` and pays **exactly** the invoice (unique sats ≈ $5).
3. After 1 on-chain confirmation (or the local unlock), they alias, pick 3+ tracks, and consent.
4. `/floor/:id` samples heart rate on a random 45–180s cadence.
5. `/booth/:id` shows crate by BPM, check-ins, and room pulse.

## Pay the exact amount

Each invoice adds a unique satoshi suffix so mempool.space can match payments to tickets automatically. Wrong amount does not unlock the door. Save the access key — there is no email recovery.

Set `BTC_RECEIVE_ADDRESS` to the same kind of `bc1` address you use on the ATN store.

## API

| Method | Path | Notes |
|---|---|---|
| GET | `/api/health` | Receive address, BTC/USD, `$5` sku |
| POST | `/api/events` | Create night |
| GET | `/api/events/:id` | Event, attendees, playlist, vibe |
| POST | `/api/events/:id/order` | $5 BTC invoice |
| GET | `/api/order?id=&key=` | Poll + mempool scan |
| POST | `/api/events/:id/checkin` | Requires a `ready` invoice |
| GET | `/api/music/search?q=` | Local crate + iTunes fallback |
| POST | `/api/events/:id/hr` | Guest BPM sample |

Heart-rate is a **vibe meter**, not a medical device.
