#!/usr/bin/env bash
# Deploy pulsedj Worker. Requires: CLOUDFLARE_API_TOKEN, CLOUDFLARE_ACCOUNT_ID
# Optional: load BTC_RECEIVE_ADDRESS from .env (not committed)
set -euo pipefail
cd "$(dirname "$0")/.."

if [[ -z "${CLOUDFLARE_API_TOKEN:-}" ]]; then
  echo "Set CLOUDFLARE_API_TOKEN (and CLOUDFLARE_ACCOUNT_ID) then re-run." >&2
  exit 1
fi

if ! grep -q 'binding = "PULSEDJ_STORE"' wrangler.toml 2>/dev/null || grep -q 'YOUR_KV_NAMESPACE_ID' wrangler.toml 2>/dev/null; then
  echo "Provisioning KV namespace PULSEDJ_STORE (requires Workers KV Storage Edit on API token)…" >&2
  set +e
  LIST_JSON=$(npx wrangler kv namespace list 2>/dev/null)
  LIST_EXIT=$?
  set -e
  if [[ $LIST_EXIT -ne 0 ]]; then
    echo "KV API failed (wrangler kv namespace list). Token needs Account → Workers KV Storage → Edit." >&2
    echo "Create PULSEDJ_STORE in Cloudflare dashboard, set id in wrangler.toml [[kv_namespaces]], redeploy." >&2
  else
    ID=$(echo "$LIST_JSON" | node -e "let d='';process.stdin.on('data',c=>d+=c);process.stdin.on('end',()=>{try{const j=JSON.parse(d);const n=j.find(x=>x.title==='PULSEDJ_STORE');console.log(n?n.id:'');}catch{}});")
    if [[ -z "$ID" ]]; then
      ID=$(npx wrangler kv namespace create PULSEDJ_STORE 2>/dev/null | sed -n 's/.*id = "\([^"]*\)".*/\1/p')
    fi
    if [[ -n "$ID" ]]; then
      sed -i "s/id = \"YOUR_KV_NAMESPACE_ID\"/id = \"$ID\"/" wrangler.toml
      sed -i 's/^# \[\[kv_namespaces\]\]/[[kv_namespaces]]/' wrangler.toml
      sed -i 's/^# binding = "PULSEDJ_STORE"/binding = "PULSEDJ_STORE"/' wrangler.toml
      sed -i 's/^# id = /id = /' wrangler.toml
      echo "KV namespace id: $ID" >&2
    fi
  fi
fi

if [[ -f .env ]]; then
  set -a
  # shellcheck disable=SC1091
  source .env
  set +a
fi

if [[ -n "${BTC_RECEIVE_ADDRESS:-}" ]]; then
  echo "$BTC_RECEIVE_ADDRESS" | npx wrangler secret put BTC_RECEIVE_ADDRESS
else
  echo "Warning: BTC_RECEIVE_ADDRESS not set; door pay will fail until wrangler secret put BTC_RECEIVE_ADDRESS" >&2
fi

npx wrangler deploy
echo "Live: ${SITE_URL:-https://pulsedj.southeastaerialsystems.workers.dev}"
