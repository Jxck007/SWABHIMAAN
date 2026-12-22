import type { AppState, BidRecord, ProduceListing } from '../types';
import { canTransitionBidStatus, getMinimumBidQuantity, getUnitStep, isBidExpired } from './bidDomain.ts';

export type ListedUnit = 'kg'|'box';
export const isListedUnit=(v:unknown):v is ListedUnit=>v==='kg'||v==='box';
export const validTradeInteger=(v:unknown):v is number=>typeof v==='number'&&Number.isSafeInteger(v)&&v>0&&v<=999999;
const validQuantity=(v:unknown):v is number=>typeof v==='number'&&Number.isSafeInteger(v)&&v>0;
export interface BuyerActionRequest {id:string;requestId:string;action:'accept'|'decline'|'withdraw';unit:ListedUnit;quantity:number;expectedRate:number}
export function validTradeTerms(listing:ProduceListing,unit:unknown,quantity:unknown,rate:unknown,extraReserved=0):boolean {
  if(!isListedUnit(unit)||unit!==listing.unit||!validQuantity(quantity)||!validTradeInteger(rate)||
    listing.status!=='active')return false;
  const remaining=listing.availableStockKg-listing.reservedStockKg-extraReserved;
  const minimum=getMinimumBidQuantity(remaining,unit);
  return remaining>0 && quantity>=minimum && quantity<=remaining &&
    (quantity===remaining||quantity%getUnitStep(unit)===0) && Number.isSafeInteger(quantity*rate);
}
export function validBuyerAction(value:unknown):value is BuyerActionRequest{
  const x=value as BuyerActionRequest;
  return !!x&&typeof x.id==='string'&&!!x.id&&typeof x.requestId==='string'&&!!x.requestId&&
    ['accept','decline','withdraw'].includes(x.action)&&isListedUnit(x.unit)&&validQuantity(x.quantity)&&validTradeInteger(x.expectedRate);
}
export function canApplyBuyerAction(bid:BidRecord|undefined,request:BuyerActionRequest,now=Date.now()):boolean {
  if(!bid||bid.originRole!=='incoming'||bid.unit!==request.unit||bid.requestedQtyKg!==request.quantity||
    (bid.counterPricePerKg??bid.offeredPricePerKg)!==request.expectedRate||isBidExpired(bid.expiresAtMs,now))return false;
  if(request.action==='accept')return bid.status==='countered'&&canTransitionBidStatus(bid.status,'accepted',bid.expiresAtMs,now);
  return canTransitionBidStatus(bid.status,request.action==='withdraw'?'withdrawn':'rejected',bid.expiresAtMs,now);
}
export function buyerActionReceipt(state:AppState,request:BuyerActionRequest){
  const bid=state.bids.find(b=>b.id===request.id);
  const status=bid?.status??'unknown';
  const expected=request.action==='accept'?'accepted':request.action==='decline'?'rejected':'withdrawn';
  const exact=!!bid && bid.unit===request.unit&&bid.requestedQtyKg===request.quantity&&(bid.counterPricePerKg??bid.offeredPricePerKg)===request.expectedRate;
  const proof=request.action!=='accept'||(bid?.acceptedPricePerKg===request.expectedRate&&typeof bid.acceptedAtMs==='number'&&
    typeof bid.expiresAtMs==='number'&&bid.acceptedAtMs<=bid.expiresAtMs&&
    state.orders.some(o=>o.bidId===bid.id&&o.acceptedPricePerKg===request.expectedRate&&o.unit===request.unit&&o.confirmedQtyKg===request.quantity));
  const ok=status===expected&&exact&&proof;
  return {id:request.id,requestId:request.requestId,status,ok,...(!ok?{reason:'Offer was not confirmed. Check the current bid status and terms.'}:{})};
}
/** Only the test bridge's committed state is serialized. Pending seller contact stays hidden. */
export function syncedBidStatuses(state:AppState){
  return state.bids.map(b=>({
    id:b.id,listingId:b.listingId,status:b.status,unit:b.unit,requestedQtyKg:b.requestedQtyKg,
    offeredPricePerKg:b.offeredPricePerKg,counterPricePerKg:b.counterPricePerKg,expiresAtMs:b.expiresAtMs,
    ...(b.status==='accepted'?{acceptedPricePerKg:b.acceptedPricePerKg,acceptedAtMs:b.acceptedAtMs,
      sellerContact:{name:b.sellerName,address:b.sellerLocation,phone:b.sellerPhone||undefined}}:{})
  }));
}
