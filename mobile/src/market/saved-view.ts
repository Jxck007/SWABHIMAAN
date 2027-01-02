/** What the saved list shows for each entry, and how it is filtered and ordered. Nothing here is guessed. */
import type { BuyerBid, ProduceLot } from './buyer-data';
import type { SavedEntry } from './saved-lots';

export type OfferState = 'awaiting' | 'counteroffer' | 'accepted' | 'rejected' | 'withdrawn' | 'expired';
export type SavedItem = { entry: SavedEntry; lot?: ProduceLot; bid?: BuyerBid; state: OfferState | null; category: string };
export type SavedSort = 'newest' | 'oldest' | 'price_asc' | 'price_desc';
export type SavedFilter = { category: string; availability: 'all' | 'available' | 'unavailable'; status: 'all' | 'none' | OfferState; sort: SavedSort };
export const defaultSavedFilter: SavedFilter = { category: 'All', availability: 'all', status: 'all', sort: 'newest' };

const OPEN = ['counteroffer', 'awaiting', 'top_bidder', 'accepted'];
export function offerState(bid: BuyerBid): OfferState {
  if (bid.status === 'top_bidder') return 'awaiting';
  return bid.status === 'declined' ? 'rejected' : bid.status;
}
/** The offer that matters for a lot: a live one first, otherwise the latest. Bids arrive newest first. */
export const bidForLot = (bids: readonly BuyerBid[], lotId: string) =>
  bids.find(bid => bid.lotId === lotId && OPEN.includes(bid.status)) ?? bids.find(bid => bid.lotId === lotId);
export const canOfferAgain = (state: OfferState | null) => state === null || state === 'rejected' || state === 'withdrawn' || state === 'expired';

export function savedItems(entries: readonly SavedEntry[], lots: readonly ProduceLot[], bids: readonly BuyerBid[]): SavedItem[] {
  return entries.map(entry => {
    const lot = lots.find(item => item.id === entry.id && item.availableKg > 0), bid = bidForLot(bids, entry.id);
    return { entry, lot, bid, state: bid ? offerState(bid) : null, category: lot?.category ?? entry.seen?.category ?? 'Other' };
  });
}
export function filterSaved(items: readonly SavedItem[], filter: SavedFilter): SavedItem[] {
  const byDate = filter.sort === 'newest' || filter.sort === 'oldest';
  return items.filter(item => (filter.category === 'All' || item.category === filter.category)
    && (filter.availability === 'all' || Boolean(item.lot) === (filter.availability === 'available'))
    && (filter.status === 'all' || (filter.status === 'none' ? item.state === null : item.state === filter.status)))
    // Undated entries and lots with no price go last either way.
    .map((item, order) => ({ item, order, key: byDate ? item.entry.savedAt : item.lot?.askingRate ?? null }))
    .sort((a, b) => {
      if (a.key === null || b.key === null) return Number(a.key === null) - Number(b.key === null) || (byDate && filter.sort === 'newest' ? b.order - a.order : a.order - b.order);
      const down = filter.sort === 'newest' || filter.sort === 'price_desc';
      return (down ? b.key - a.key : a.key - b.key) || a.order - b.order;
    }).map(row => row.item);
}
