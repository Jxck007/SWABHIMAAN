import { isTerminalBuyerStatus } from './bid-domain.ts';
import type { BuyerBid } from './buyer-data';
import type { SyncedGrowerBidStatus } from './grower-sync';

/** A receipt ack is not an accepted deal; only a matching canonical state settles it. */
export function reconcileBuyerBid(bid: BuyerBid, incoming: SyncedGrowerBidStatus, source: 'bridge' | 'server'): BuyerBid {
  if (bid.id !== incoming.id || isTerminalBuyerStatus(bid.status)) return bid;
  // An old pending/countered snapshot may arrive before an action has committed.
  if (bid.pendingOperation && bid.pendingOperation !== 'submission' &&
      (incoming.status === 'pending' || incoming.status === 'countered')) return bid;
  if (incoming.status === 'pending') {
    if (bid.pendingOperation === 'submission') return {...bid, pendingOperation: undefined, confirmationSource: source};
    return bid;
  }
  if (incoming.status === 'countered') {
    if (!Number.isSafeInteger(incoming.counterPricePerKg) || (incoming.counterPricePerKg ?? 0) < 1) return bid;
    if (bid.status === 'counteroffer' && !bid.pendingOperation && bid.counterPrice === incoming.counterPricePerKg) return bid;
    return {...bid, status: 'counteroffer', counterPrice: incoming.counterPricePerKg, expiresAtMs: incoming.expiresAtMs ?? bid.expiresAtMs, pendingOperation: undefined, confirmationSource: source, updatedAt: 'Updated'};
  }
  if (incoming.status === 'accepted') {
    // The sync contract has no verified contact entitlement or ledger receipt.
    const rate = incoming.counterPricePerKg ?? bid.counterPrice ?? bid.offerPrice;
    if (!Number.isSafeInteger(rate) || rate < 1) return bid;
    return {...bid, status: 'accepted', offerPrice: rate, counterPrice: undefined, pendingOperation: undefined, confirmationSource: source, contactConfirmed: false, sellerContact: undefined, updatedAt: 'Accepted'};
  }
  if (incoming.status === 'rejected' || incoming.status === 'withdrawn') {
    return {...bid, status: incoming.status === 'withdrawn' || bid.pendingOperation === 'withdraw' ? 'withdrawn' : 'declined', pendingOperation: undefined, confirmationSource: source, closedForStock: incoming.closedForStock, updatedAt: 'Declined'};
  }
  if (incoming.status === 'expired') return {...bid, status: 'expired', pendingOperation: undefined, confirmationSource: source, updatedAt: 'Expired'};
  return bid;
}
