# SWABHIMAAN Sync API

Zero-dependency Node.js server providing server-authoritative Buyer–Grower synchronization, atomic stock reservation locking, idempotent bid placement, fail-closed billing/webhook verification, and business verification boundaries.

## Run locally

```powershell
node server/index.mjs
```

Environment variables:

- `PORT` (default `4000`)
- `HOST` (default `127.0.0.1`)
- `SWABHIMAAN_DATA_FILE` — optional JSON snapshot path (atomic temp-write + rename)
- `SWABHIMAAN_ALLOWED_ORIGINS` — comma-separated origins for CORS (defaults to `localhost` / `127.0.0.1`)
- `SWABHIMAAN_API_TOKEN` — optional Bearer token for non-loopback deployments
- `SWABHIMAAN_BILLING_WEBHOOK_SECRET` — HMAC-SHA256 secret for `POST /api/billing/webhooks/provider`
- `SWABHIMAAN_LIVE_BILLING_CONFIGURED` — set to `1` only after a real payment provider is wired
- `SWABHIMAAN_KYC_PROVIDER_URL` / `SWABHIMAAN_KYC_API_KEY` — live GST/business KYC provider credentials (personal Aadhaar remains retired by design)

## Test

```powershell
node --test server/tests/server.test.mjs
```
