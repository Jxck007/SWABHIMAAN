import assert from 'node:assert/strict';
import { test } from 'node:test';
import { formatINRCompact } from '../src/data/seedData.ts';
import { filterCounts, harvestAgeDays, lotRows, lotState, matchesFilter, sortRows, stockStep, stockValue, summaryRows, visibleFilters } from '../src/components/inventory/inventory-logic.ts';

const lot = (id, extra = {}) => ({ id, lotCode: id.toUpperCase(), name: id, category: 'Fruit', grade: 'Grade A', pricePerUnit: 40, unit: 'kg', availableStockKg: 100, status: 'active', imageUrl: '', sellerName: '', sellerLocation: '', sellerPhone: '', isOwnFarm: true, listedForBids: true, harvestDate: 'Dec 17, 2026', ...extra });
const bid = (listingId, qty, status = 'pending') => ({ id: listingId + qty + status, listingId, requestedQtyKg: qty, status });

test('compact rupees start at one lakh and say lakh or crore in the reader\'s language', () => {
  assert.equal(formatINRCompact(99999), '₹99,999');
  assert.equal(formatINRCompact(123456), '₹1.2 L');
  assert.equal(formatINRCompact(12345678), '₹1.2 Cr');
  assert.equal(formatINRCompact(1234567890), '₹123 Cr');
  assert.equal(formatINRCompact(500000, 'ta'), '₹5 லட்சம்');
  assert.equal(formatINRCompact(25000000, 'hi'), '₹2.5 करोड़');
});

test('each lot has one state and offers come first', () => {
  assert.equal(lotState(lot('a'), 2), 'offers');
  assert.equal(lotState(lot('a', { availableStockKg: 0 }), 0), 'soldout');
  assert.equal(lotState(lot('a', { listedForBids: false }), 0), 'unlisted');
  assert.equal(lotState(lot('a'), 0), 'listed');
  const rows = lotRows([lot('sold', { availableStockKg: 0 }), lot('off', { listedForBids: false }), lot('live'), lot('hot')], [bid('hot', 20), bid('hot', 5, 'rejected')]);
  assert.deepEqual(sortRows(rows).map(r => r.listing.id), ['hot', 'live', 'off', 'sold']);
  assert.equal(rows[3].offers, 1);
  assert.equal(rows[3].offeredQty, 20);
  const counts = filterCounts(rows);
  assert.deepEqual(counts, { all: 4, listed: 2, unlisted: 1, offers: 1, soldout: 1 });
  assert.ok(matchesFilter(rows[3], 'listed'));
  assert.deepEqual(visibleFilters({ all: 2, listed: 2, unlisted: 0, offers: 0, soldout: 0 }), ['all']);
  assert.deepEqual(visibleFilters({ all: 4, listed: 2, unlisted: 1, offers: 1, soldout: 1 }), ['all', 'listed', 'unlisted', 'offers', 'soldout']);
});

test('the summary never shows a unit with nothing in it', () => {
  assert.deepEqual(summaryRows([], []), []);
  const boxesOnly = summaryRows([lot('b', { unit: 'box', availableStockKg: 30 })], [bid('b', 40)]);
  assert.equal(boxesOnly.length, 1);
  assert.deepEqual(boxesOnly[0], { measure: 'box', ready: 30, offered: 40, held: 30, free: 0, overAsked: true });
  assert.deepEqual(summaryRows([lot('z', { availableStockKg: 0 })], []), []);
  assert.equal(stockValue([lot('a'), lot('b', { availableStockKg: -5 })]), 4000);
});

test('harvest age and stepper size', () => {
  const now = Date.parse('2027-01-02T12:00:00Z');
  assert.equal(harvestAgeDays('Dec 17, 2026', now), 16);
  assert.equal(harvestAgeDays('Jan 2, 2027', now), 0);
  assert.equal(harvestAgeDays('next week', now), null);
  assert.equal(harvestAgeDays('Feb 1, 2027', now), null);
  assert.equal(stockStep('box', 500), 1);
  assert.equal(stockStep('kg', 40), 1);
  assert.equal(stockStep('kg', 500), 10);
  assert.equal(stockStep('kg', 2500), 50);
});
