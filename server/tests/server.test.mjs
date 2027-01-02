import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import test from 'node:test';
import { createSwabhimaanServer, verifyWebhookSignature } from '../index.mjs';
import { AuthoritativeStore } from '../store.mjs';

async function withServer(options, fn) {
  const store = new AuthoritativeStore(null);
  const server = createSwabhimaanServer({ store, ...options });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const addr = server.address();
  const baseUrl = `http://127.0.0.1:${addr.port}`;
  try {
    await fn({ baseUrl, store });
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
}

test('health endpoint reports honest capabilities and retired personal Aadhaar policy', async () => {
  await withServer({}, async ({ baseUrl }) => {
    const res = await fetch(`${baseUrl}/api/health`);
    assert.equal(res.status, 200);
    const body = await res.json();
    assert.equal(body.ok, true);
    assert.equal(body.capabilities.authoritativeSync, true);
    assert.equal(body.capabilities.liveBillingConfigured, false);
    assert.equal(body.capabilities.liveBusinessVerificationConfigured, false);
    assert.equal(body.capabilities.personalAadhaarPolicy, 'retired-personal-id');
  });
});

test('offers hold no stock, accept takes it and closes offers that no longer fit', async () => {
  await withServer({}, async ({ baseUrl }) => {
    const sync0 = await (await fetch(`${baseUrl}/api/sync`)).json();
    const mangoLot = sync0.listings.find((l) => l.id === 'srv-lot-mangoes');
    assert.equal(mangoLot.availableStockKg, 800);

    // First offer is for 500 kg and holds nothing
    const bidRes1 = await fetch(`${baseUrl}/api/bids`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Idempotency-Key': 'idem-bid-1' },
      body: JSON.stringify({
        listingId: 'srv-lot-mangoes',
        offeredPricePerKg: 118,
        requestedQtyKg: 500,
        buyerId: 'buyer-a',
        buyerName: 'Buyer A',
      }),
    });
    assert.equal(bidRes1.status, 201);
    const bidBody1 = await bidRes1.json();
    assert.equal(bidBody1.listing.availableStockKg, 800);

    // Replaying identical idempotency key returns the same offer
    const replayRes = await fetch(`${baseUrl}/api/bids`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Idempotency-Key': 'idem-bid-1' },
      body: JSON.stringify({
        listingId: 'srv-lot-mangoes',
        offeredPricePerKg: 118,
        requestedQtyKg: 500,
        buyerId: 'buyer-a',
        buyerName: 'Buyer A',
      }),
    });
    assert.equal(replayRes.status, 200);
    const replayBody = await replayRes.json();
    assert.equal(replayBody.replayed, true);
    assert.equal(replayBody.bid.id, bidBody1.bid.id);

    // Offers can add up to more than the lot. None can ask for more than the lot.
    const offer = (key, requestedQtyKg) => fetch(`${baseUrl}/api/bids`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Idempotency-Key': key },
      body: JSON.stringify({ listingId: 'srv-lot-mangoes', offeredPricePerKg: 122, requestedQtyKg, buyerId: key, buyerName: key }),
    });
    const bigRes = await offer('idem-bid-2', 400);
    assert.equal(bigRes.status, 201);
    const fitsRes = await offer('idem-bid-3', 300);
    assert.equal(fitsRes.status, 201);
    assert.equal((await offer('idem-bid-4', 900)).status, 409);
    const big = (await bigRes.json()).bid;
    const fits = (await fitsRes.json()).bid;

    // Accepting the 500 kg bid deducts stock and creates an order
    const acceptRes = await fetch(`${baseUrl}/api/bids/${bidBody1.bid.id}/action`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'accept' }),
    });
    assert.equal(acceptRes.status, 200);
    const acceptBody = await acceptRes.json();
    assert.equal(acceptBody.bid.status, 'accepted');
    assert.equal(acceptBody.listing.availableStockKg, 300);
    assert.equal(acceptBody.order.confirmedQtyKg, 500);

    const after = await (await fetch(`${baseUrl}/api/sync`)).json();
    const byId = (id) => after.bids.find((b) => b.id === id);
    assert.equal(byId(big.id).status, 'rejected');
    assert.match(byId(big.id).rejectionReason, /Not enough stock/);
    assert.equal(byId(fits.id).status, 'pending');
  });
});

test('billing and business verification fail closed when live provider credentials are absent', async () => {
  await withServer({}, async ({ baseUrl }) => {
    const quoteRes = await fetch(`${baseUrl}/api/billing/quotes`, { method: 'POST' });
    assert.equal(quoteRes.status, 503);

    const orderRes = await fetch(`${baseUrl}/api/billing/orders`, { method: 'POST' });
    assert.equal(orderRes.status, 503);

    const verifyRes = await fetch(`${baseUrl}/api/verification/business`, { method: 'POST' });
    assert.equal(verifyRes.status, 503);
    const verifyBody = await verifyRes.json();
    assert.equal(verifyBody.status, 'unavailable');

    const webhookRes = await fetch(`${baseUrl}/api/billing/webhooks/provider`, {
      method: 'POST',
      body: JSON.stringify({ orderId: 'ord-1', revision: 1, status: 'successful' }),
    });
    assert.equal(webhookRes.status, 503);
  });
});

test('billing webhook verifies HMAC signature and enforces monotonic revisions', async () => {
  const secret = 'test-webhook-secret-value';
  const sign = (raw) => 'sha256=' + crypto.createHmac('sha256', secret).update(raw, 'utf8').digest('hex');

  assert.equal(verifyWebhookSignature('{"a":1}', sign('{"a":1}'), secret), true);
  assert.equal(verifyWebhookSignature('{"a":1}', sign('{"a":2}'), secret), false);

  await withServer({ webhookSecret: secret }, async ({ baseUrl }) => {
    // Reject bad signature
    const badRes = await fetch(`${baseUrl}/api/billing/webhooks/provider`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Swabhimaan-Signature': 'sha256=deadbeef' },
      body: JSON.stringify({ orderId: 'ord-wh-1', revision: 1, status: 'pending' }),
    });
    assert.equal(badRes.status, 401);

    // Apply revision 2: successful
    const raw1 = JSON.stringify({
      orderId: 'ord-wh-1',
      revision: 2,
      status: 'successful',
      confirmedAmountPaise: 65000,
    });
    const okRes = await fetch(`${baseUrl}/api/billing/webhooks/provider`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Swabhimaan-Signature': sign(raw1) },
      body: raw1,
    });
    assert.equal(okRes.status, 200);
    assert.equal((await okRes.json()).ignored, false);

    // Out-of-order revision 1 must be ignored
    const staleRaw = JSON.stringify({ orderId: 'ord-wh-1', revision: 1, status: 'failed', noPayment: true });
    const staleRes = await fetch(`${baseUrl}/api/billing/webhooks/provider`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Swabhimaan-Signature': sign(staleRaw) },
      body: staleRaw,
    });
    assert.equal(staleRes.status, 200);
    const staleBody = await staleRes.json();
    assert.equal(staleBody.ignored, true);
    assert.equal(staleBody.order.status, 'successful');

    // Attempt to regress successful -> failed with higher revision must also be ignored
    const regressRaw = JSON.stringify({ orderId: 'ord-wh-1', revision: 3, status: 'failed', noPayment: true });
    const regressRes = await fetch(`${baseUrl}/api/billing/webhooks/provider`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Swabhimaan-Signature': sign(regressRaw) },
      body: regressRaw,
    });
    assert.equal(regressRes.status, 200);
    const regressBody = await regressRes.json();
    assert.equal(regressBody.ignored, true);
    assert.equal(regressBody.order.status, 'successful');
  });
});

test('expired offers leave stock untouched', async () => {
  await withServer({}, async ({ store }) => {
    const placed = store.placeBid(
      {
        listingId: 'srv-lot-onions',
        offeredPricePerKg: 23,
        requestedQtyKg: 600,
        buyerId: 'buyer-c',
      },
      'idem-expire-1',
      1_000
    );
    assert.equal(placed.ok, true);
    assert.equal(placed.data.listing.availableStockKg, 2400);

    // After 12h + 1ms, the lazy sweep expires it
    const snap = store.getSnapshot(1_000 + 12 * 60 * 60 * 1000 + 1);
    const onion = snap.listings.find((l) => l.id === 'srv-lot-onions');
    const bid = snap.bids.find((b) => b.id === placed.data.bid.id);
    assert.equal(bid.status, 'expired');
    assert.equal(onion.availableStockKg, 2400);
  });
});
