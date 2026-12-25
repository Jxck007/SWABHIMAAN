import type { BuyerBid } from './buyer-data';
export function validAckIds(value: unknown): string[] {
  return Array.isArray(value) ? [...new Set(value.filter((id): id is string=>typeof id==='string'&&id.length>0&&id.length<=180))].slice(0,500):[];
}
/** Reconcile only a queued operation; an ACK never proves contact or a trade. */
export function applyBridgeAcknowledgement(
  bids:BuyerBid[],kind:'submission'|'action',acceptedIds:string[],rejectedIds:string[],
):BuyerBid[]{
  const accepted=new Set(acceptedIds), rejected=new Set(rejectedIds);
  return bids.map(bid=>{
    if(!bid.pendingOperation||['accepted','declined','withdrawn','expired'].includes(bid.status))return bid;
    if(kind==='submission'&&bid.pendingOperation==='submission'){
      if(rejected.has(bid.id))return {...bid,status:'declined',pendingOperation:undefined,updatedAt:'Rejected'};
      if(accepted.has(bid.id))return {...bid,pendingOperation:undefined,confirmationSource:'bridge'};
    }
    if(kind==='action'&&bid.pendingOperation!=='submission'&&rejected.has(bid.id))return {...bid,pendingOperation:undefined};
    return bid;
  });
}
