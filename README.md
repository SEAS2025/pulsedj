# PulseDJ — Halloween School Bus (Columbia, SC)

QR check-in for a **mobile DJ night on a school bus** in downtown Columbia: guests pay a **$5 Bitcoin door**, pick at least three songs, and can share random heart-rate vibe samples. The booth sorts the crowd crate by BPM.

Forked from the PulseDJ zip (previously on `pulsedj.southeastaerialsystems.workers.dev`). BTC checkout uses unique-satoshi matching like [Scope Link / ATN X-Sight](https://github.com/SEAS2025/atn-xsight-scope): one native SegWit address, exact amount, one confirmation, no account.

## Default night

| Field | Value |
|--------|--------|
| Event | Halloween School Bus — Downtown Columbia |
| Venue | Mobile DJ · School bus · Downtown Columbia, SC |
| Window | Fri **Oct 31, 2026** · **8 PM–2 AM Eastern** (editable on create) |

Config lives in `lib/night-defaults.js` (keep `public/js/night-defaults.js` in sync).

## Run locally

```bash
cp env.example .env       # set BTC_RECEIVE_ADDRESS=bc1…
npm install
PULSEDJ_DEV=1 npm start
```

Open [http://127.0.0.1:4748](http://127.0.0.1:4748).

`PULSEDJ_DEV=1` enables **Mark paid (local dev)** on the join gate so you can test without broadcasting BTC. **Turn it off** at the real bus door.

## Host checklist (party night)

1. **Create event** on `/` — save **host key**, **booth URL**, and **join URL**.
2. Print or display a **QR** for `/join/:id` at the bus door (use `/api/qr?text=` with the full join URL if needed).
3. Open **DJ booth** on the laptop: `/booth/:id?key=…` — connect **Spotify Premium**, reorder the crate (↑↓), **▶** play rows, **Next track**.
4. Set `SITE_URL` in `.env` to your public URL so QR links work off-LAN (see deploy below).
5. Confirm **`BTC_RECEIVE_ADDRESS`** is the wallet you monitor for door pay.

## Guest flow

1. Scan join QR → pay **exact** invoice sats (~$5), or redeem a free cover with your PulseDJ code.
2. After 1 confirmation, a cover, or dev unlock → alias, **3+ songs**, optional friend’s invite code, consents.
3. `/floor/:id` — copy your invite code/link (each successful join credits you a free $5 door) and optional heart-rate samples.
4. Booth sees crate sorted by BPM + room pulse.

## Built-in crate

`lib/catalog.js` seeds **dance + Halloween** tracks (Oct 2026 chart-informed) so search works offline; iTunes fills gaps when online.

## Deploy (decision needed)

This app is **Node + Express + JSON file storage** (`data/store.json`). Options:

| Target | Notes |
|--------|--------|
| **VPS / Railway / Fly / Render** | Straightforward: `npm start`, persistent disk for `data/`, set `PORT`, `SITE_URL`, `BTC_RECEIVE_ADDRESS`. |
| **Cloudflare Workers** | Previous hostname was `*.workers.dev`; this codebase expects Node unless you add a Worker adapter or proxy to a Node host. |
| **Same machine as DJ** | Run on booth laptop; join URL is LAN-only unless you tunnel (ngrok, Cloudflare Tunnel). |

Set in production (never commit `.env`):

```env
SITE_URL=https://pulsedj.southeastaerialsystems.workers.dev
BTC_RECEIVE_ADDRESS=bc1…your receive address…
PULSEDJ_DEV=0
```

Deploy with secrets:

```bash
export CLOUDFLARE_API_TOKEN=…
export CLOUDFLARE_ACCOUNT_ID=…
cp env.example .env   # add BTC_RECEIVE_ADDRESS
chmod +x scripts/deploy-production.sh
./scripts/deploy-production.sh
```

Or add `BTC_RECEIVE_ADDRESS` as a GitHub repo secret and run **Deploy PulseDJ Worker** workflow.

## API

| Method | Path | Notes |
|--------|------|--------|
| GET | `/api/health` | Receive address, BTC/USD, `$5` sku |
| GET | `/api/night` | Halloween default name/venue/times |
| POST | `/api/events` | Create night |
| GET | `/api/config` | Public `siteUrl` for booth QR |
| GET | `/api/events/:id` | Event, attendees, playlist (opening → Synergy → crowd), vibe, tempo |
| POST | `/api/events/:id/order` | $5 BTC invoice, or `{ "coverCode": "ABC123" }` to redeem a free cover |
| GET | `/api/order?id=&key=` | Poll + mempool scan |
| POST | `/api/order/simulate` | Dev only — mark paid |
| POST | `/api/events/:id/checkin` | Requires `ready` invoice. Optional `referralCode` records the inviter and grants them a cover. |
| GET | `/api/events/:id/referral?guest=` | Guest invite code, share link, successful referrals, covers earned/used |
| GET | `/api/music/search?q=` | Local crate + iTunes fallback |
| POST | `/api/events/:id/hr` | Guest BPM sample |

Heart-rate is a **vibe meter**, not a medical device.

## Referrals · earn a cover

Each checked-in guest gets a 6-character invite code and a link `/join/:eventId?ref=CODE`. When someone pays (or redeems a cover) and completes check-in with that code, the inviter earns **one $5 door cover**. Covers sit on the inviter's code; they redeem at the door with **Use a free cover**. Self-referrals and unknown codes are ignored.
