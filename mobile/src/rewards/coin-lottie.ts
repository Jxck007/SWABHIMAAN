/** The coin animations and the moments marked inside them. Rebuild with tools/reward/export-coins.mjs. */
export type LottieFile = { fr: number; op: number; markers: { cm: string; tm: number }[] };

/** Where things sit in the piggy bank file: the pig's width, ear top and floor. Coins start at the top edge. */
export const BANK = { width: 520, height: 640, pig: 460, top: 246, floor: 600 } as const;
/** The contact card, and where its details are written once it opens. */
export const CARD = { width: 640, height: 900, card: 416, cardHeight: 252, text: { left: 276, top: 376, width: 232 }, phone: { left: 218, top: 500, width: 262, height: 50 } } as const;

/** A bigger top-up drops more coins. */
export function bankFile(amount: number): LottieFile {
  if (amount <= 25) return require('../../assets/rewards/lottie/bank-25.json');
  if (amount <= 50) return require('../../assets/rewards/lottie/bank-50.json');
  if (amount <= 100) return require('../../assets/rewards/lottie/bank-100.json');
  return require('../../assets/rewards/lottie/bank-200.json');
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
