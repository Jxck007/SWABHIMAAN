import type { BuyerBid } from './buyer-data';
import type { SyncedGrowerBidStatus } from './grower-sync';
import { canTransitionBuyerStatus, isTerminalBuyerStatus } from './bid-domain.ts';

export type ListedUnit = 'kg' | 'box';
export const isListedUnit = (value: unknown): value is ListedUnit => value === 'kg' || value === 'box';
export const validTradeNumber = (value: unknown): value is number =>
  typeof value === 'number' && Number.isSafeInteger(value) && value > 0 && value <= 999999;
const validQuantity = (value: unknown): value is number => typeof value === 'number' && Number.isSafeInteger(value) && value > 0;
export const tradeTotal = (quantity: number, rate: number): number|null =>
  validQuantity(quantity) && validTradeNumber(rate) && Number.isSafeInteger(quantity*rate) ? quantity*rate : null;

/** The browser bridge is a test-only source of committed Grower state, not a production authority. */
export function reconcileBuyerBid(bid: BuyerBid, match: SyncedGrowerBidStatus, now=Date.now()): BuyerBid {
  if (!bid.bridgeListingId || match.id!==bid.id || match.listingId!==bid.bridgeListingId ||
      !isListedUnit(match.unit) || match.unit!==(bid.unit??'kg') || match.requestedQtyKg!==bid.quantityKg ||
      match.offeredPricePerKg!==bid.offerPrice) return bid;
  if (match.status==='accepted') {
    if (bid.status==='accepted' || bid.status==='declined' || bid.status==='withdrawn') return bid;
    const rate=bid.counterPrice??bid.offerPrice;
    if (!validTradeNumber(match.acceptedPricePerKg) || match.acceptedPricePerKg!==rate ||
        !Number.isFinite(match.acceptedAtMs) || !bid.expiresAtMs ||
        match.acceptedAtMs!>bid.expiresAtMs || match.acceptedAtMs!>now+5000 ||
        tradeTotal(bid.quantityKg,rate)===null) return bid;
    return {...bid,status:'accepted',acceptedRate:rate,confirmedAtMs:match.acceptedAtMs,
      sellerContact:match.sellerContact, pendingAction:undefined, submissionStatus:'confirmed', updatedAt:'Accepted'};
  }
  if(isTerminalBuyerStatus(bid.status))return bid;
  if(match.status==='countered') {
    if(!validTradeNumber(match.counterPricePerKg) || (bid.expiresAtMs??0)<=now ||
      (bid.status!=='counteroffer'&&!canTransitionBuyerStatus(bid.status,'counteroffer',bid.expiresAtMs,now))) return bid;
    if(bid.status==='counteroffer' && bid.counterPrice===match.counterPricePerKg && bid.submissionStatus==='confirmed')return bid;
    return {...bid,status:'counteroffer',counterPrice:match.counterPricePerKg,submissionStatus:'confirmed',updatedAt:'Updated'};
  }
  if(match.status==='pending') return bid.submissionStatus==='confirmed'?bid:{...bid,submissionStatus:'confirmed'};
  const terminal=match.status==='rejected'?'declined':match.status==='withdrawn'?'withdrawn':match.status==='expired'?'expired':null;
  if(!terminal || !canTransitionBuyerStatus(bid.status,terminal,bid.expiresAtMs,now))return bid;
  return {...bid,status:terminal,pendingAction:undefined,updatedAt:terminal==='declined'?'Declined':terminal==='withdrawn'?'Withdrawn':'Expired'};
}

export function canUnlockConfirmedContact(bid:BuyerBid): boolean {
  return bid.status==='accepted' && typeof bid.confirmedAtMs==='number' &&
    validTradeNumber(bid.acceptedRate) && !!bid.sellerContact?.name &&
    (!!bid.sellerContact.phone || !!bid.sellerContact.address);
}
export const agreedRate=(bid:BuyerBid)=>bid.acceptedRate??bid.counterPrice??bid.offerPrice;
