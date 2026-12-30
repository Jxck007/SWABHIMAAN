// The coin jar's choreography: coins stay in the glass, pass the neck, and the count ends on the exact credit.
import assert from 'node:assert/strict';
import { closedAt, coinAt, coinsShown, countAt, FALL_MS, filledAt, JAR, jarCoins } from '../src/rewards/jar-fill.ts';

let shown = 0;
for (const amount of [25, 50, 100, 200, 12345]) {
  const coins = jarCoins(amount);
  assert.ok(coins.length === coinsShown(amount) && coins.length >= shown, 'a bigger top-up never looks smaller'); shown = coins.length;
  for (const coin of coins) {
    const half = JAR.coin / 2;
    assert.ok(coin.x - half >= 40 && coin.x + half <= 440 && coin.y + half <= 542 && coin.y - half >= 84, 'every coin rests inside the glass');
    assert.equal(coinAt(coin, coin.start).visible, false);
    const rest = coinAt(coin, closedAt(amount) + 400);
    assert.ok(Math.abs(rest.x - coin.x) < .01 && Math.abs(rest.y - coin.y) < .01, 'it stops at its place');
    for (let ms = coin.start; ms < coin.start + FALL_MS; ms += 4) {
      const at = coinAt(coin, ms);
      if (Math.abs(at.y - JAR.neckY) < 6) assert.ok(Math.abs(at.x - 240) < 75, 'it falls through the neck');
    }
  }
  let last = 0;
  for (let ms = 0; ms <= closedAt(amount); ms += 20) { const n = countAt(amount, ms); assert.ok(n >= last && n <= amount); last = n; }
  assert.equal(countAt(amount, 0), 0); assert.equal(countAt(amount, filledAt(amount)), amount);
  assert.ok(closedAt(amount) < 3600, 'the scene stays short');
}
console.log('PASS coin jar: coins stay in the glass, count is exact');
