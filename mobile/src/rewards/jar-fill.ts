/** Pure choreography for the coin jar, in the units of its art (480 x 560). Covered by tests/jar-fill.mjs. */
export const JAR = { width: 480, height: 560, coin: 96, neckY: 84 } as const;
export const FALL_MS = 620, STEP_MS = 72, FIRST_MS = 420, LID_MS = 380;
export type JarCoin = { x: number; y: number; fromX: number; turn: number; spins: number; start: number; glint: boolean };

/** A bigger top-up leaves a visibly fuller jar. */
export function coinsShown(amount: number) {
  return amount <= 25 ? 11 : amount <= 50 ? 17 : amount <= 100 ? 24 : 27;
}
/** Fixed resting places, bottom row first, nudged so the pile looks dropped rather than stacked. */
export function jarCoins(amount: number): JarCoin[] {
  return Array.from({ length: coinsShown(amount) }, (_, index) => {
    const row = Math.floor(index / 4), size = row === 6 ? 3 : 4;
    // Middle first, then the sides, the way a pile spreads.
    const place = size === 4 ? [1, 2, 0, 3][index % 4] : [1, 0, 2][index % 4];
    return {
      x: 240 + (place - (size - 1) / 2) * (row % 2 ? 79 : 89) + (((row * 7 + place * 5) % 9) - 4) * 2,
      y: 488 - row * 57 + (((place * 3 + row) % 5) - 2) * 3,
      fromX: 240 + (index % 2 ? 1 : -1) * (60 + ((index * 37) % 110)),
      turn: ((row * 37 + place * 53) % 80) - 40, spins: 1 + (index % 2), start: FIRST_MS + index * STEP_MS, glint: index % 3 === 0,
    };
  });
}
export const filledAt = (amount: number) => FIRST_MS + (coinsShown(amount) - 1) * STEP_MS + FALL_MS;
export const closedAt = (amount: number) => filledAt(amount) + LID_MS;
/** The number on screen follows the coins that have landed and always ends on the exact credit. */
export function countAt(amount: number, ms: number) {
  const total = coinsShown(amount), landed = Math.min(total, Math.max(0, Math.floor((ms - FIRST_MS - FALL_MS) / STEP_MS) + 1));
  return landed === total ? amount : Math.floor((amount * landed) / total);
}
/** Where a coin is `ms` into the scene: it arcs to the neck, drops through it, then bounces once. */
export function coinAt(coin: JarCoin, ms: number) {
  'worklet';
  const k = Math.min(1, Math.max(0, (ms - coin.start) / FALL_MS)), fromY = -150;
  const y = fromY + (coin.y - fromY) * k * k;
  const mouth = 84, neckX = 240 + (coin.x - 240) * 0.35;
  const over = Math.min(1, Math.max(0, (y - fromY) / (mouth - fromY))), under = Math.min(1, Math.max(0, (y - mouth) / Math.max(1, coin.y - mouth)));
  const x = y < mouth ? coin.fromX + (neckX - coin.fromX) * Math.sin(over * Math.PI / 2) : neckX + (coin.x - neckX) * (1 - (1 - under) * (1 - under));
  const after = Math.min(1, Math.max(0, (ms - coin.start - FALL_MS) / 240));
  return { x, y: y - Math.sin(after * Math.PI) * 13 * (1 - after), k, after, visible: ms > coin.start };
}
