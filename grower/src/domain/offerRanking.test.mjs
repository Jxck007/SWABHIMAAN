import assert from 'node:assert/strict';
import test from 'node:test';
// Node strips the types itself.
import { rankOffers, bestMix } from './offerRanking.ts';

const bid = (id, rate, qty, createdAtMs, extra) => ({ id, listingId: 'a', status: 'pending', offeredPricePerKg: rate, requestedQtyKg: qty, createdAtMs, ...extra });

test('rank by rate, then arrival; skip closed and expired', () => {
  const ranked = rankOffers([bid('late', 30, 100, 5), bid('early', 30, 100, 1), bid('low', 20, 100, 0), bid('no', 99, 1, 0, { status: 'rejected' }), bid('old', 99, 1, 0, { expiresAtMs: 1 })], 'a', 10);
  assert.deepEqual(ranked.map(o => o.bid.id), ['early', 'late', 'low']);
});

test('best mix beats taking the highest rate first', () => {
  const ranked = rankOffers([bid('big-rate', 30, 600, 1), bid('b', 29, 500, 2), bid('c', 28, 500, 3)], 'a', 10);
  assert.deepEqual(bestMix(ranked, 1000).map(o => o.bid.id), ['b', 'c']);
  assert.deepEqual(bestMix(ranked, 100), []);
});
