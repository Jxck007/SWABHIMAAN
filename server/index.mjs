import crypto from 'node:crypto';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createOtpHandler } from './otp.mjs';
import { AuthoritativeStore } from './store.mjs';

try {
  process.loadEnvFile(fileURLToPath(new URL('./.env', import.meta.url)));
} catch (error) {
  if (error.code !== 'ENOENT') throw error;
}

const DEFAULT_PORT = Number(process.env.PORT || 4000);
const DEFAULT_HOST = process.env.HOST || '127.0.0.1';
const ALLOWED_ORIGINS = (process.env.SWABHIMAAN_ALLOWED_ORIGINS || '')
  .split(',')
  .map((s) => s.trim())
  .filter(Boolean);
const API_TOKEN = process.env.SWABHIMAAN_API_TOKEN || '';
const BILLING_WEBHOOK_SECRET = process.env.SWABHIMAAN_BILLING_WEBHOOK_SECRET || '';
const LIVE_BILLING_CONFIGURED = process.env.SWABHIMAAN_LIVE_BILLING_CONFIGURED === '1';
const LIVE_KYC_CONFIGURED = Boolean(
  process.env.SWABHIMAAN_KYC_PROVIDER_URL && process.env.SWABHIMAAN_KYC_API_KEY
);

function resolveCorsOrigin(req) {
  const origin = req.headers.origin;
  if (!origin) return null;
  if (ALLOWED_ORIGINS.length > 0) {
    return ALLOWED_ORIGINS.includes(origin) ? origin : null;
  }
  // Dev default: allow localhost / 127.0.0.1 origins only.
  if (/^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(origin)) {
    return origin;
  }
  return null;
}

function sendJson(res, req, status, payload) {
  const body = JSON.stringify(payload);
  const headers = {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
  };
  const cors = resolveCorsOrigin(req);
  if (cors) {
    headers['Access-Control-Allow-Origin'] = cors;
    headers['Access-Control-Allow-Methods'] = 'GET,POST,PATCH,OPTIONS';
    headers['Access-Control-Allow-Headers'] =
      'Content-Type,Authorization,Idempotency-Key,X-Swabhimaan-Signature';
    headers['Vary'] = 'Origin';
  }
  res.writeHead(status, headers);
  res.end(body);
}

function readRawBody(req, limitBytes = 256 * 1024) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > limitBytes) {
        reject(Object.assign(new Error('Payload too large'), { status: 413 }));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
    req.on('error', reject);
  });
}

function verifyBearerIfConfigured(req) {
  if (!API_TOKEN) return true;
  const auth = req.headers.authorization || '';
  const expected = `Bearer ${API_TOKEN}`;
  const a = Buffer.from(auth);
  const b = Buffer.from(expected);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

export function verifyWebhookSignature(rawBody, signatureHeader, secret) {
  if (!secret || !signatureHeader) return false;
  const expected = crypto.createHmac('sha256', secret).update(rawBody, 'utf8').digest('hex');
  const provided = String(signatureHeader).replace(/^sha256=/i, '').trim();
  const a = Buffer.from(expected, 'utf8');
  const b = Buffer.from(provided, 'utf8');
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

export function createSwabhimaanServer(options = {}) {
  const otp = createOtpHandler(options);
  const store = options.store ?? new AuthoritativeStore(process.env.SWABHIMAAN_DATA_FILE || null);
  const webhookSecret = options.webhookSecret ?? BILLING_WEBHOOK_SECRET;
  const liveBilling = options.liveBilling ?? LIVE_BILLING_CONFIGURED;
  const liveKyc = options.liveKyc ?? LIVE_KYC_CONFIGURED;

  const server = http.createServer(async (req, res) => {
    if (req.method === 'OPTIONS') {
      const headers = { 'Content-Length': '0' };
      const cors = resolveCorsOrigin(req);
      if (cors) {
        headers['Access-Control-Allow-Origin'] = cors;
        headers['Access-Control-Allow-Methods'] = 'GET,POST,PATCH,OPTIONS';
        headers['Access-Control-Allow-Headers'] =
          'Content-Type,Authorization,Idempotency-Key,X-Swabhimaan-Signature';
        headers['Vary'] = 'Origin';
      }
      res.writeHead(204, headers);
      res.end();
      return;
    }

    const url = new URL(req.url || '/', 'http://127.0.0.1');
    const pathname = url.pathname;

    try {
      const otpRoute = pathname.match(/^\/api\/auth\/otp\/(request|resend|verify)$/);
      if (req.method === 'POST' && otpRoute) {
        if (req.headers.origin && !resolveCorsOrigin(req)) {
          return sendJson(res, req, 403, { error: 'forbidden' });
        }
        const raw = await readRawBody(req);
        const body = JSON.parse(raw || '{}');
        const [status, payload] = await otp(otpRoute[1], body);
        return sendJson(res, req, status, payload);
      }

      if (req.method === 'GET' && pathname === '/api/health') {
        sendJson(res, req, 200, {
          ok: true,
          service: 'swabhimaan-sync-api',
          version: store.state.version,
          serverTimeMs: Date.now(),
          capabilities: {
            authoritativeSync: true,
            liveBillingConfigured: liveBilling,
            liveBillingWebhookConfigured: Boolean(webhookSecret),
            liveBusinessVerificationConfigured: liveKyc,
            personalAadhaarPolicy: 'retired-personal-id',
          },
        });
        return;
      }

      // Webhook route uses HMAC signature instead of user Bearer token.
      if (req.method === 'POST' && pathname === '/api/billing/webhooks/provider') {
        if (!webhookSecret) {
          sendJson(res, req, 503, { error: 'Billing webhook secret is not configured.' });
          return;
        }
        const raw = await readRawBody(req);
        const sig = req.headers['x-swabhimaan-signature'];
        if (!verifyWebhookSignature(raw, sig, webhookSecret)) {
          sendJson(res, req, 401, { error: 'Invalid webhook signature.' });
          return;
        }
        const parsed = JSON.parse(raw || '{}');
        const result = store.applyWebhookOutcome(parsed);
        sendJson(res, req, result.status, result.ok ? result.data : { error: result.error });
        return;
      }

      if (!verifyBearerIfConfigured(req)) {
        sendJson(res, req, 401, { error: 'Unauthorized.' });
        return;
      }

      if (req.method === 'GET' && pathname === '/api/sync') {
        sendJson(res, req, 200, store.getSnapshot());
        return;
      }

      if (req.method === 'POST' && pathname === '/api/listings') {
        const raw = await readRawBody(req);
        const body = JSON.parse(raw || '{}');
        const result = store.upsertListing(body);
        sendJson(res, req, result.status, result.ok ? result.data : { error: result.error });
        return;
      }

      const listingMatch = pathname.match(/^\/api\/listings\/([^/]+)$/);
      if (req.method === 'PATCH' && listingMatch) {
        const raw = await readRawBody(req);
        const body = JSON.parse(raw || '{}');
        const result = store.updateListing(decodeURIComponent(listingMatch[1]), body);
        sendJson(res, req, result.status, result.ok ? result.data : { error: result.error });
        return;
      }

      if (req.method === 'POST' && pathname === '/api/bids') {
        const raw = await readRawBody(req);
        const body = JSON.parse(raw || '{}');
        const idempotencyKey = req.headers['idempotency-key'] || body?.idempotencyKey;
        const result = store.placeBid(body, idempotencyKey);
        sendJson(res, req, result.status, result.ok ? result.data : { error: result.error });
        return;
      }

      const bidActionMatch = pathname.match(/^\/api\/bids\/([^/]+)\/action$/);
      if (req.method === 'POST' && bidActionMatch) {
        const raw = await readRawBody(req);
        const body = JSON.parse(raw || '{}');
        const result = store.applyBidAction(decodeURIComponent(bidActionMatch[1]), body);
        sendJson(res, req, result.status, result.ok ? result.data : { error: result.error });
        return;
      }

      if (req.method === 'POST' && pathname === '/api/billing/quotes') {
        if (!liveBilling) {
          sendJson(res, req, 503, {
            error: 'Live billing pricing is not approved or configured on this server.',
            code: 'BILLING_UNAVAILABLE',
          });
          return;
        }
        sendJson(res, req, 501, {
          error: 'Connect an approved payment provider adapter before issuing live quotes.',
          code: 'PROVIDER_NOT_CONNECTED',
        });
        return;
      }

      if (req.method === 'POST' && pathname === '/api/billing/orders') {
        if (!liveBilling) {
          sendJson(res, req, 503, {
            state: 'rejected',
            reason: 'unavailable',
            error: 'Live payment orders are disabled until a provider is approved and configured.',
          });
          return;
        }
        sendJson(res, req, 501, {
          state: 'rejected',
          reason: 'unavailable',
          error: 'Connect an approved payment provider adapter before creating live orders.',
        });
        return;
      }

      const orderReconcileMatch = pathname.match(/^\/api\/billing\/orders\/([^/]+)$/);
      if (req.method === 'GET' && orderReconcileMatch) {
        const outcome = store.reconcileBillingOrder(decodeURIComponent(orderReconcileMatch[1]));
        if (!outcome) {
          sendJson(res, req, 404, { error: 'Order not found for idempotency key.' });
          return;
        }
        sendJson(res, req, 200, outcome);
        return;
      }

      if (req.method === 'POST' && pathname === '/api/verification/business') {
        if (!liveKyc) {
          sendJson(res, req, 503, {
            status: 'unavailable',
            error: 'Live business verification provider is not configured.',
          });
          return;
        }
        sendJson(res, req, 501, {
          status: 'unavailable',
          error: 'Implement the approved GST/business KYC provider call with server credentials.',
        });
        return;
      }

      if (req.method === 'GET' && pathname === '/api/verification/kyc/status') {
        sendJson(res, req, 200, {
          policy: 'retired-personal-id',
          aadhaarRequired: false,
          businessVerificationConfigured: liveKyc,
        });
        return;
      }

      sendJson(res, req, 404, { error: 'Route not found.' });
    } catch (err) {
      const status = err?.status === 413 ? 413 : err instanceof SyntaxError ? 400 : 500;
      sendJson(res, req, status, {
        error:
          status === 413
            ? 'Request payload too large.'
            : status === 400
              ? 'Malformed JSON request body.'
              : 'Internal server error.',
      });
    }
  });

  return server;
}

const isEntrypoint =
  process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isEntrypoint) {
  const server = createSwabhimaanServer();
  server.listen(DEFAULT_PORT, DEFAULT_HOST, () => {
    console.log(
      `SWABHIMAAN sync API listening on http://${DEFAULT_HOST}:${DEFAULT_PORT} ` +
        `(liveBilling=${LIVE_BILLING_CONFIGURED}, liveKyc=${LIVE_KYC_CONFIGURED})`
    );
  });
}
