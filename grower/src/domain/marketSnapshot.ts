import { STOCK_GONE_REASON } from './bidDomain.ts';
import type { BidRecord, ProduceListing } from '../types';

/** Only send public market fields and bid state across the host bridge.
 * No private contact, profile, exact location or business identity is required to display a listing.
 * An authenticated service must authorize and return contact details separately after acceptance.
 */
export function projectMarketSnapshot(listings: ProduceListing[], bids: BidRecord[]) {
  return {
    listings: listings.filter(l => l.listedForBids !== false && l.status === 'active').map(l => ({
      id: l.id,
      lotCode: l.lotCode,
      name: l.name,
      category: l.category,
      grade: l.grade,
      pricePerUnit: l.pricePerUnit,
      unit: l.unit,
      availableStockKg: l.availableStockKg,
      status: l.status,
      imageUrl: l.imageUrl,
      imageUrls: l.imageUrls?.slice(0, 3),
      isOwnFarm: l.isOwnFarm,
      listedForBids: l.listedForBids,
    })),
    bids: bids.map(b => ({
      id: b.id,
      status: b.status,
      ...(b.rejectionReason === STOCK_GONE_REASON ? { closedForStock: true } : {}),
      counterPricePerKg: b.counterPricePerKg,
      expiresAtMs: b.expiresAtMs,
    }))
  };
}
