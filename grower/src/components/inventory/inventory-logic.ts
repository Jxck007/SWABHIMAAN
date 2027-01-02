import type { BidRecord, ProduceListing } from '../../types';

/** What a lot card says about itself. One state per lot, in the order the list shows them. */
export type LotState = 'offers' | 'listed' | 'unlisted' | 'soldout';
export type LotFilter = 'all' | LotState;
export const LOT_FILTERS: LotFilter[] = ['all', 'listed', 'unlisted', 'offers', 'soldout'];
const ORDER: Record<LotState, number> = { offers: 0, listed: 1, unlisted: 2, soldout: 3 };

const openBid = (b: BidRecord) => b.status === 'pending' || b.status === 'countered';

export function openOffersFor(listingId: string, bids: BidRecord[]) {
  let count = 0, qty = 0;
  for (const b of bids) if (b.listingId === listingId && openBid(b)) { count++; qty += b.requestedQtyKg; }
  return { count, qty };
}

/** Open offers win over every other state: they are the thing to act on. A lot with nothing left is sold out. */
export function lotState(listing: ProduceListing, offerCount: number): LotState {
  if (offerCount > 0) return 'offers';
  if (listing.availableStockKg <= 0) return 'soldout';
  return listing.listedForBids === false ? 'unlisted' : 'listed';
}

export interface LotRow { listing: ProduceListing; state: LotState; offers: number; offeredQty: number; index: number }

export function lotRows(listings: ProduceListing[], bids: BidRecord[]): LotRow[] {
  return listings.map((listing, index) => {
    const { count, qty } = openOffersFor(listing.id, bids);
    return { listing, state: lotState(listing, count), offers: count, offeredQty: qty, index };
  });
}

/** With offers first, then listed, not listed and sold out. The grower's own order is kept inside a group. */
export function sortRows(rows: LotRow[]): LotRow[] {
  return [...rows].sort((a, b) => ORDER[a.state] - ORDER[b.state] || a.index - b.index);
}

export function filterCounts(rows: LotRow[]): Record<LotFilter, number> {
  const counts: Record<LotFilter, number> = { all: rows.length, listed: 0, unlisted: 0, offers: 0, soldout: 0 };
  for (const row of rows) {
    counts[row.state]++;
    // A lot with offers is also listed: the Listed chip counts every lot buyers can see.
    if (row.state === 'offers' && row.listing.listedForBids !== false) counts.listed++;
  }
  return counts;
}

export function matchesFilter(row: LotRow, filter: LotFilter) {
  if (filter === 'all') return true;
  if (filter === 'listed') return row.state === 'listed' || (row.state === 'offers' && row.listing.listedForBids !== false);
  return row.state === filter;
}

/** A chip that would show nothing, or the same lots as All, is hidden; All always stays so there is a way back. */
export function visibleFilters(counts: Record<LotFilter, number>): LotFilter[] {
  return LOT_FILTERS.filter(filter => filter === 'all' || (counts[filter] > 0 && counts[filter] < counts.all));
}

export interface SummaryRow { measure: 'kg' | 'box'; ready: number; offered: number; held: number; free: number; overAsked: boolean }

/** One row per unit that has stock or offers. A unit with neither gets no row, so no stat reads 0. */
export function summaryRows(listings: ProduceListing[], bids: BidRecord[]): SummaryRow[] {
  return (['kg', 'box'] as const).flatMap(measure => {
    const lots = listings.filter(l => l.unit === measure);
    if (!lots.length) return [];
    const ready = lots.reduce((sum, l) => sum + Math.max(0, l.availableStockKg), 0);
    const offered = lots.reduce((sum, l) => sum + openOffersFor(l.id, bids).qty, 0);
    if (ready + offered <= 0) return [];
    const held = Math.min(offered, ready);
    return [{ measure, ready, offered, held, free: ready - held, overAsked: offered > ready }];
  });
}

export function stockValue(listings: ProduceListing[]) {
  return listings.reduce((sum, l) => sum + Math.max(0, l.availableStockKg) * l.pricePerUnit, 0);
}

/** Whole days since a harvest date such as "Dec 17, 2026". Unknown or future dates give null, so nothing is shown. */
export function harvestAgeDays(harvestDate: string, now = Date.now()): number | null {
  if (!/^[A-Z][a-z]{2} \d{1,2}, \d{4}$/.test(harvestDate ?? '')) return null;
  const at = Date.parse(harvestDate + ' 12:00:00 UTC');
  if (Number.isNaN(at)) return null;
  const days = Math.floor((now - at) / 86_400_000);
  return days >= 0 && days < 3650 ? days : null;
}

/** The − / + step grows with the lot so 2,500 kg does not take 2,500 taps. */
export function stockStep(unit: string, current: number) {
  if (unit !== 'kg' || current < 50) return 1;
  return current < 1000 ? 10 : 50;
}

export function quickAdds(unit: string): number[] {
  return unit === 'kg' ? [10, 50, 100] : [1, 5, 10];
}
