// Crop, variety, order and search rules of the Market. Run from mobile: node tests/market-crops.mjs
import assert from 'node:assert/strict';
import { readFileSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import ts from 'typescript';
const file = join(mkdtempSync(join(tmpdir(), 'crops-')), 'crops.mjs');
writeFileSync(file, ts.transpileModule(readFileSync(new URL('../src/market/crops.ts', import.meta.url), 'utf8'), { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } }).outputText);
const { cropOf, cropName, varietyOf, cropsInMarket, groupByVariety, lotMatches } = await import(pathToFileURL(file));
const lot = (title, more = {}) => ({ id: title, title, growerCode: 'Grower #G-118', image: 1, ...more });

assert.equal(cropOf(lot('Queen Pineapple')), 'pineapple');
assert.equal(cropOf(lot('Fresh Shimla Apples')), 'apple');
assert.equal(cropOf(lot('மாம்பழம் 20 கிலோ')), 'mango');
assert.equal(cropOf(lot('Nellore Dragon Fruit')), 'Nellore Dragon Fruit', 'a place is not a crop');
assert.equal(cropOf(lot('Dragon Fruit')), 'Dragon Fruit', 'an unknown crop keeps its own name');
assert.equal(cropName('mango', 'hi'), 'आम');
assert.equal(varietyOf(lot('Golden Alphonso Mangoes')), 'Alphonso');
assert.equal(varietyOf(lot('Mango', { variety: 'Imam Pasand' })), 'Imam Pasand', 'the grower’s own variety wins');

const market = ['Alphonso Mangoes', 'Robusta Banana', 'Shimla Apples', 'Dragon Fruit'].map(title => lot(title));
assert.deepEqual(cropsInMarket(market, 5).map(c => c.key), ['mango', 'banana', 'apple', 'Dragon Fruit'], 'June opens with mango');
assert.equal(cropsInMarket(market, 0)[0].key, 'banana', 'January opens with banana');
assert.deepEqual(groupByVariety([lot('Mango'), lot('Neelum Mango'), lot('Alphonso Mango 3'), lot('Alphonso Mango 1'), lot('Alphonso Mango 2')]).map(g => [g.variety, g.lots.length]), [['Alphonso', 3], ['Neelum', 1], ['', 1]]);

const mango = lot('Golden Alphonso Mangoes');
for (const q of ['man', 'aam', 'आम', 'மாம்', 'alph', 'G-118', '#g-118', 'golden man']) assert.ok(lotMatches(mango, q), q);
for (const q of ['apple', 'angoes', 'mango tomato']) assert.ok(!lotMatches(mango, q), q);
console.log('market crops: ok');
