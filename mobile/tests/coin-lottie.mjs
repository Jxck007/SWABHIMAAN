// The coin animations: every coin ends inside the glass, moments are in order, the count is exact.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { countAt, momentsOf } from '../src/rewards/coin-lottie.ts';

const read = name => JSON.parse(readFileSync(new URL(`../assets/rewards/lottie/${name}.json`, import.meta.url)));
let shown = 0;
for (const amount of [25, 50, 100, 200]) {
  const file = read('jar-' + amount), coins = file.layers.filter(l => l.nm.startsWith('Coin ')), at = momentsOf(file);
  assert.ok(coins.length > shown, 'a bigger top-up looks fuller'); shown = coins.length;
  for (const coin of coins) {
    const path = coin.ks.p.k, [x, y] = path.at(-1).s;
    assert.ok(x >= 104 && x <= 416 && y >= 300 && y <= 712, `${coin.nm} rests inside the glass (${x}, ${y})`);
    for (const { s } of path) if (s[1] < 296) assert.ok(Math.abs(s[0] - 260) <= 72, 'it falls through the neck');
  }
  assert.ok(at.first < at.full && at.full < at.closed && at.closed < 4000 && file.op > at.closed / 1000 * file.fr, 'short and in order');
  let last = 0;
  for (let ms = 0; ms <= at.full; ms += 20) { const n = countAt(amount, ms, at); assert.ok(n >= last && n <= amount); last = n; }
  assert.equal(countAt(amount, 0, at), 0); assert.equal(countAt(12345, at.full, at), 12345);
}
const contact = read('contact-unlock'), at = momentsOf(contact);
assert.ok(at.paid < at.open && at.open < 2500 && contact.op > at.open / 1000 * contact.fr, 'the lock opens after the coins arrive');
console.log('PASS coin animations: coins stay in the glass, count is exact');
