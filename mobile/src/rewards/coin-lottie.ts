/** The coin animations and the moments marked inside them. Rebuild with tools/reward/export-coins.mjs. */
export type LottieFile = { fr: number; op: number; markers: { cm: string; tm: number }[] };

/** Where things sit in the jar file: glass width, lid top and floor. */
export const JAR = { width: 520, height: 780, glass: 388, top: 183, floor: 754 } as const;
export const CARD = { width: 640, height: 900, card: 416, cardHeight: 252 } as const;

/** A bigger top-up leaves a fuller jar. */
export function jarFile(amount: number): LottieFile {
  if (amount <= 25) return require('../../assets/rewards/lottie/jar-25.json');
  if (amount <= 50) return require('../../assets/rewards/lottie/jar-50.json');
  if (amount <= 100) return require('../../assets/rewards/lottie/jar-100.json');
  return require('../../assets/rewards/lottie/jar-200.json');
}
export const contactFile = (): LottieFile => require('../../assets/rewards/lottie/contact-unlock.json');

/** Marker times in milliseconds. */
export function momentsOf(file: LottieFile): Record<string, number> {
  return Object.fromEntries(file.markers.map(({ cm, tm }) => [cm, (tm / file.fr) * 1000]));
}
/** The number on screen climbs while coins land and always ends on the exact credit. */
export function countAt(amount: number, ms: number, { first, full }: Record<string, number>) {
  return Math.floor(amount * Math.min(1, Math.max(0, (ms - first) / (full - first))));
}
