# PulseDJ production deploy (Cloudflare Worker)

The hostname `https://pulsedj.southeastaerialsystems.workers.dev` currently serves an **older Next.js PulseDJ Worker** until this Express-based Worker is deployed successfully.

## Why production showed the wrong app

- This repository is the Worker. Deploy it with **`wrangler deploy`** (see `worker.js`, `wrangler.toml`).
- GitHub Actions workflow **Deploy PulseDJ Worker** (`.github/workflows/deploy-pulsedj-worker.yml`) pushes that Worker to Cloudflare on `master`.
- The workflow needs repository secrets **`CLOUDFLARE_API_TOKEN`** and **`CLOUDFLARE_ACCOUNT_ID`**. Without them the deploy stops before it touches Cloudflare.

## Required GitHub secrets

| Secret | Purpose |
|--------|---------|
| `CLOUDFLARE_API_TOKEN` | API token with **Workers Scripts Edit** + **Workers KV Storage Edit** (Account → Workers KV Storage → Edit). Without KV permission, deploy works but check-in data is **ephemeral** until you add a namespace id to `wrangler.toml`. |
| `CLOUDFLARE_ACCOUNT_ID` | Cloudflare account id |
| `BTC_RECEIVE_ADDRESS` | (recommended) `bc1q…` door wallet — set as Worker secret on deploy |
| `SPOTIFY_CLIENT_ID` | Spotify Developer app (DJ booth playback) |
| `SPOTIFY_CLIENT_SECRET` | Spotify app secret |
| `SPOTIFY_REDIRECT_URI` | Optional; defaults to `{SITE_URL}/api/spotify/callback` |

Set Worker secrets after deploy:

```bash
echo 'YOUR_CLIENT_ID' | npx wrangler secret put SPOTIFY_CLIENT_ID
echo 'YOUR_CLIENT_SECRET' | npx wrangler secret put SPOTIFY_CLIENT_SECRET
```

In [Spotify Developer Dashboard](https://developer.spotify.com/dashboard), add redirect URI  
`https://pulsedj.southeastaerialsystems.workers.dev/api/spotify/callback`.

Create token: https://developers.cloudflare.com/fundamentals/api/get-started/create-token/

## Deploy from CI

Push to `master`, or run **Deploy PulseDJ Worker** manually from the Actions tab.

### KV persistence (manual if token lacks KV)

If `wrangler kv namespace list` or `POST …/storage/kv/namespaces` returns **Authentication error (10000)**, the token cannot manage KV. Either:

1. Edit the token at [Cloudflare API Tokens](https://dash.cloudflare.com/profile/api-tokens) and add **Workers KV Storage → Edit**, then re-run `./scripts/deploy-production.sh`, or  
2. Dashboard → **Workers KV** → Create namespace **`PULSEDJ_STORE`** → copy id → uncomment `[[kv_namespaces]]` in `wrangler.toml` → `npx wrangler deploy`.

`lib/db.js` already reads/writes `env.PULSEDJ_STORE` key `store` when the binding is present.

After a green deploy, verify:

```bash
curl -s https://pulsedj.southeastaerialsystems.workers.dev/api/health
```

Expect JSON with `"ok": true` and your receive address — not a Next.js HTML 404 page.

## Deploy from your laptop

```bash
export CLOUDFLARE_API_TOKEN=…
export CLOUDFLARE_ACCOUNT_ID=…
cp env.example .env   # BTC_RECEIVE_ADDRESS=bc1…
./scripts/deploy-production.sh
```

The script creates the `PULSEDJ_STORE` KV namespace if needed and runs `wrangler secret put BTC_RECEIVE_ADDRESS`.

## Custom domain note

`wrangler.toml` sets `name = "pulsedj"`, which updates the **`pulsedj.<account>.workers.dev`** route. If `pulsedj.southeastaerialsystems.workers.dev` is a **custom workers.dev subdomain** on your account, it should attach to the same script after deploy; if not, add the route in Cloudflare **Workers & Pages → pulsedj → Settings → Domains & Routes**.
