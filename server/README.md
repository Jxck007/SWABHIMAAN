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

## WhatsApp OTP (dev)

Use Node 22.13+ or 24 locally. From the repository root, copy the settings file
with `cp server/.env.example server/.env`. Never commit the file or token.
Paste the Meta temporary access token into `WHATSAPP_TOKEN` (valid for about
24 hours), set `WHATSAPP_PHONE_NUMBER_ID=1565530799982628` and
`WHATSAPP_TEMPLATE_MODE=sample`, and set `OTP_PEPPER` to a random secret
(for example, the output of `openssl rand -hex 32`). Shell variables take
precedence over the file.

Add your own number as an allowed recipient on Meta's WhatsApp test number.
Start the local API with `node server/index.mjs`. In a second terminal,
start Expo with the preview mock unset because it takes priority.

```sh
cd mobile
unset EXPO_PUBLIC_SWABHIMAAN_AUTH_PREVIEW
EXPO_PUBLIC_SWABHIMAAN_AUTH_PROVIDER=server EXPO_PUBLIC_API_URL=http://127.0.0.1:4000 npm run web:app
```

Enter your 10-digit Indian mobile number. The six-digit code arrives on
WhatsApp in the sample order confirmation's order number field. Only set
`WHATSAPP_SAMPLE_BUTTON_PARAM` if Meta requires a URL button parameter.
Once Meta approves the authentication template, switch to
`WHATSAPP_TEMPLATE_MODE=auth` and `WHATSAPP_TEMPLATE=swabhimaan_login`
and restart the API. Language defaults to `en` and Graph API to `v25.0`.

Codes expire in 10 minutes with five verification attempts. Wait 30 seconds
between sends. Requests and resends share a five-per-hour limit per phone.
State is in memory and resets on restart. This checks phone ownership for
local testing only and does not issue a persistent login session. Keep the
API on loopback. OTP is disabled with `NODE_ENV=production`.
