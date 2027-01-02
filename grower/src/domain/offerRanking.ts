import type { BidRecord } from '../types';

export type RankedOffer = { bid: BidRecord; rate: number; quantity: number; total: number };

/** Open offers on one lot: highest rate first; at the same rate, the one that arrived first. */
export function rankOffers(bids: BidRecord[], listingId: string, nowMs = Date.now()): RankedOffer[] {
  return bids
    .filter(bid => bid.listingId === listingId && (bid.status === 'pending' || bid.status === 'countered') && !(bid.expiresAtMs !== undefined && bid.expiresAtMs <= nowMs))
    // A countered offer can still be accepted at the buyer's own rate only after the buyer answers, so rank what they offered.
    .map(bid => ({ bid, rate: bid.offeredPricePerKg, quantity: bid.requestedQtyKg, total: bid.offeredPricePerKg * bid.requestedQtyKg }))
    .sort((a, b) => b.rate - a.rate || (a.bid.createdAtMs ?? 0) - (b.bid.createdAtMs ?? 0));
}

const revenue = (offers: RankedOffer[]) => offers.reduce((sum, offer) => sum + offer.total, 0);

/**
 * The whole offers that together earn the most without selling more than the stock.
 * An offer is taken in full or not at all. Checks every combination of the first 15, which are the highest rates.
 */
export function bestMix(ranked: RankedOffer[], stock: number): RankedOffer[] {
  const offers = ranked.slice(0, 15);
  let best: RankedOffer[] = [], bestValue = 0;
  for (let mask = 1; mask < 1 << offers.length; mask++) {
    const picked = offers.filter((_, i) => mask & (1 << i));
    if (picked.reduce((sum, offer) => sum + offer.quantity, 0) > stock) continue;
    const value = revenue(picked);
    if (value > bestValue) { best = picked; bestValue = value; }
  }
  return best;
}
