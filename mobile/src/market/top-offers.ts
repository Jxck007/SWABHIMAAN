/** Competing offers on a lot, cut down to what another buyer may see: rate and quantity, never who. */
export type TopOffer = { id: string; rate: number; quantityKg: number; rating?: { score: number; deals: number }; mine?: boolean };

const whole = (value: unknown): value is number => Number.isSafeInteger(value) && (value as number) > 0;

/** The three highest open offers per listing. Names and places in the server rows are dropped here. */
export function topOffersByListing(rows: unknown[], nowMs = Date.now()): Record<string, TopOffer[]> {
  const out: Record<string, TopOffer[]> = {};
  for (const row of rows) {
    const bid = row as { id?: unknown; listingId?: unknown; status?: unknown; offeredPricePerKg?: unknown; requestedQtyKg?: unknown; expiresAtMs?: unknown; createdAtMs?: unknown } | null;
    if (!bid || typeof bid.id !== 'string' || typeof bid.listingId !== 'string' || (bid.status !== 'pending' && bid.status !== 'countered')) continue;
    if (!whole(bid.offeredPricePerKg) || !whole(bid.requestedQtyKg) || (typeof bid.expiresAtMs === 'number' && bid.expiresAtMs <= nowMs)) continue;
    (out[bid.listingId] ??= []).push({ id: bid.id, rate: bid.offeredPricePerKg, quantityKg: bid.requestedQtyKg, at: typeof bid.createdAtMs === 'number' ? bid.createdAtMs : 0 } as TopOffer & { at: number });
  }
  // Highest rate first; at the same rate, the one that arrived first.
  for (const key of Object.keys(out)) out[key] = (out[key] as (TopOffer & { at: number })[]).sort((a, b) => b.rate - a.rate || a.at - b.at).slice(0, 3).map(({ at: _at, ...offer }) => offer);
  return out;
}

/** Where a typed rate would stand among the other buyers' offers; 1 is the highest. Ties go to the earlier offer. */
export function offerPlace(offers: TopOffer[], rate: number): number {
  return 1 + offers.filter(offer => !offer.mine && offer.rate >= rate).length;
}
