// The coin animations: every coin goes through the slot, moments are in order, the count is exact.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { countAt, momentsOf } from '../src/rewards/coin-lottie.ts';

const read = name => JSON.parse(readFileSync(new URL(`../assets/rewards/lottie/${name}.json`, import.meta.url)));
let shown = 0;
for (const amount of [25, 50, 100, 200]) {
  const file = read('bank-' + amount), coins = file.assets.find(a => a.id === 'rain').layers, at = momentsOf(file);
  assert.ok(coins.length > shown, 'a bigger top-up drops more coins'); shown = coins.length;
  for (const coin of coins) {
    const path = coin.ks.p.k, [x, y] = path.at(-1).s;
    assert.ok(Math.abs(x - 222) < 2 && y > 350, `${coin.nm} ends inside the pig (${x}, ${y})`);
    for (const { s } of path) if (s[1] > 270) assert.ok(Math.abs(s[0] - 222) <= 12, 'it goes through the slot');
  }
  assert.ok(at.first < at.full && at.full < at.closed && at.closed < 4000 && file.op > at.closed / 1000 * file.fr, 'short and in order');
  let last = 0;
  for (let ms = 0; ms <= at.full; ms += 20) { const n = countAt(amount, ms, at); assert.ok(n >= last && n <= amount); last = n; }
  assert.equal(countAt(amount, 0, at), 0); assert.equal(countAt(12345, at.full, at), 12345);
}
const contact = read('contact-unlock'), at = momentsOf(contact);
assert.ok(at.paid < at.open && at.open < 2500 && contact.op > at.open / 1000 * contact.fr, 'the lock opens after the coins arrive');
console.log('PASS coin animations: coins go through the slot, count is exact');
