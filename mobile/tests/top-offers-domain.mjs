import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import ts from 'typescript';

const js = ts.transpileModule(readFileSync(new URL('../src/market/top-offers.ts', import.meta.url), 'utf8'), { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } }).outputText;
const { topOffersByListing, offerPlace } = await import('data:text/javascript,' + encodeURIComponent(js));
const bid = (id, rate, extra) => ({ id, listingId: 'a', status: 'pending', offeredPricePerKg: rate, requestedQtyKg: 100, buyerName: 'Secret Traders', buyerLocation: 'Pune', ...extra });
const top = topOffersByListing([bid('1', 20), bid('2', 26), bid('3', 24), bid('4', 22), bid('5', 99, { status: 'rejected' }), bid('6', 98, { expiresAtMs: 1 }), bid('7', 30, { listingId: 'b' })], 1000);
assert.deepEqual(top.a.map(o => o.rate), [26, 24, 22]);
assert.equal(top.b.length, 1);
assert(!JSON.stringify(top).includes('Secret') && !JSON.stringify(top).includes('Pune'), 'no buyer details');
assert.equal(offerPlace(top.a, 27), 1);
assert.equal(offerPlace(top.a, 26), 2);
assert.equal(offerPlace(top.a, 1), 4);
console.log('PASS top offers');
