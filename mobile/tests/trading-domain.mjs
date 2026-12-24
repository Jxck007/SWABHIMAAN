import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  canTransitionBuyerStatus,
  getMinimumLotQuantity,
  isBidExpired,
  isTerminalBuyerStatus,
  validateBidSubmission,
  validateWholeRupeeRate,
} from '../src/market/bid-domain.ts';

test('state machine blocks terminal reopening and accepting expired bids', () => {
  const future = Date.now() + 60_000;
  const past = Date.now() - 1_000;

  assert.equal(canTransitionBuyerStatus('awaiting', 'counteroffer', future), true);
  assert.equal(canTransitionBuyerStatus('counteroffer', 'accepted', future), true);
  assert.equal(canTransitionBuyerStatus('counteroffer', 'accepted', past), false);

  for (const terminal of ['accepted', 'declined', 'withdrawn', 'expired']) {
    assert.equal(isTerminalBuyerStatus(terminal), true);
    assert.equal(canTransitionBuyerStatus(terminal, 'awaiting', future), false);
    assert.equal(canTransitionBuyerStatus(terminal, 'accepted', future), false);
  }
  assert.equal(isBidExpired(past), true);
  assert.equal(isBidExpired(future), false);
});

test('rate validation never converts decimals like 12.5 into 125', () => {
  const dec = validateWholeRupeeRate('12.5');
  assert.equal(dec.ok, false);

  const ok = validateWholeRupeeRate('28');
  assert.deepEqual(ok, { ok: true, value: 28 });

  const invalid = validateBidSubmission({
    availableKg: 500,
    quantityRaw: '100',
    rateRaw: '12.5',
  });
  assert.equal(invalid.ok, false);
});

test('stock < 50 does not default to 50 and over-stock or own-listing bids are rejected', () => {
  assert.equal(getMinimumLotQuantity(30, 50), 30);
  assert.equal(getMinimumLotQuantity(500, 50), 50);

  const smallLotValid = validateBidSubmission({
    availableKg: 30,
    quantityRaw: '30',
    rateRaw: '40',
  });
  assert.deepEqual(smallLotValid, { ok: true, price: 40, quantityKg: 30 });

  const overStock = validateBidSubmission({
    availableKg: 30,
    quantityRaw: '50',
    rateRaw: '40',
  });
  assert.equal(overStock.ok, false);

  const ownLot = validateBidSubmission({
    availableKg: 500,
    quantityRaw: '100',
    rateRaw: '40',
    isOwnListing: true,
  });
  assert.equal(ownLot.ok, false);
});

import { validateExactStockQuantity } from '../../grower/src/domain/bidDomain.ts';
test('inventory updates preserve exact kg and small box quantities without rounding', () => {
  for (const qty of [1,2,3,4,49,74,500]) {
    assert.equal(validateExactStockQuantity(String(qty),0),qty);
    assert.equal(validateExactStockQuantity(qty,0),qty);
  }
  assert.equal(validateExactStockQuantity('74', 73),74);
  assert.equal(validateExactStockQuantity('74', 75),null);
  assert.equal(validateExactStockQuantity('1.5',0),null);
  assert.equal(validateExactStockQuantity('',0),null);
  assert.equal(validateExactStockQuantity(0,0),0);
});
