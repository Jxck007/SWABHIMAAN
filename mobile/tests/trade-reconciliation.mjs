import {test} from 'node:test';
import assert from 'node:assert/strict';
import {validateBidSubmission} from '../src/market/bid-domain.ts';
import {reconcileBuyerBid,canUnlockConfirmedContact,tradeTotal} from '../src/market/trade-reconciliation.ts';
import {validTradeTerms,canApplyBuyerAction,buyerActionReceipt,syncedBidStatuses} from '../../grower/src/domain/bridgeDomain.ts';

const now=100000, expiresAtMs=now+10000;
const bid={id:'b1',bridgeListingId:'lot1',unit:'box',quantityKg:10,offerPrice:200,counterPrice:220,status:'counteroffer',expiresAtMs,pendingAction:{id:'req1',action:'accept'}};
const proof={id:'b1',listingId:'lot1',unit:'box',requestedQtyKg:10,offeredPricePerKg:200,status:'accepted',acceptedPricePerKg:220,acceptedAtMs:now,sellerContact:{name:'Example',phone:'0000000000'}};
const growerBid={id:'b1',listingId:'lot1',originRole:'incoming',unit:'box',requestedQtyKg:10,offeredPricePerKg:200,counterPricePerKg:220,status:'countered',expiresAtMs};
const request={id:'b1',requestId:'req1',unit:'box',quantity:10,expectedRate:220,action:'accept'};
test('buyer and grower validate exact listed box unit, rate, stock and step',()=>{
  const lot={status:'active',unit:'box',availableStockKg:15,reservedStockKg:5};
  assert.equal(validTradeTerms(lot,'box',10,200),true);
  assert.equal(validTradeTerms(lot,'kg',10,200),false);
  assert.equal(validTradeTerms(lot,'box',15,200),false);
  assert.equal(validTradeTerms(lot,'box',6,200),false);
  assert.equal(validTradeTerms(lot,'box',5,200.5),false);
  assert.equal(validateBidSubmission({availableKg:10,quantityRaw:'10',rateRaw:'200',step:5,unit:'box'}).ok,true);
  assert.equal(validateBidSubmission({availableKg:10,quantityRaw:'6',rateRaw:'200',step:5,unit:'box'}).ok,false);
  assert.equal(tradeTotal(10,200),2000);
});
test('pending and malformed acknowledgements cannot unlock; only exact committed agreement',()=>{
  assert.equal(canUnlockConfirmedContact(bid),false);
  for(const mismatch of [{unit:'kg'},{listingId:'wrong'},{requestedQtyKg:50},{acceptedPricePerKg:200},{acceptedAtMs:expiresAtMs+1},{acceptedAtMs:undefined}]){
    assert.equal(reconcileBuyerBid(bid,{...proof,...mismatch},now),bid);
  }
  const confirmed=reconcileBuyerBid(bid,proof,now);
  assert.equal(confirmed.status,'accepted');
  assert.equal(confirmed.offerPrice,200);
  assert.equal(confirmed.acceptedRate,220);
  assert.equal(confirmed.pendingAction,undefined);
  assert.equal(canUnlockConfirmedContact(confirmed),true);
  assert.equal(reconcileBuyerBid(confirmed,proof,now),confirmed);
  assert.equal(reconcileBuyerBid({...bid,status:'withdrawn'},proof,now).status,'withdrawn');
  assert.equal(reconcileBuyerBid(bid,{...proof,sellerContact:undefined},now).status,'accepted');
  assert.equal(canUnlockConfirmedContact(reconcileBuyerBid(bid,{...proof,sellerContact:undefined},now)),false);
});
test('grower verifies expected terms and committed order before accepting or acknowledging',()=>{
  assert.equal(canApplyBuyerAction(growerBid,request,now),true);
  assert.equal(canApplyBuyerAction(growerBid,{...request,expectedRate:200},now),false);
  assert.equal(canApplyBuyerAction(growerBid,request,expiresAtMs),false);
  assert.equal(canApplyBuyerAction({...growerBid,status:'withdrawn'},request,now),false);
  assert.equal(buyerActionReceipt({bids:[growerBid],orders:[]},request).ok,false);
  const accepted={...growerBid,status:'accepted',acceptedPricePerKg:220,acceptedAtMs:now,sellerName:'Example'};
  assert.equal(buyerActionReceipt({bids:[accepted],orders:[]},request).ok,false);
  const order={bidId:'b1',unit:'box',confirmedQtyKg:10,acceptedPricePerKg:220};
  assert.equal(buyerActionReceipt({bids:[accepted],orders:[order]},request).ok,true);
  assert.equal(buyerActionReceipt({bids:[accepted],orders:[{...order,unit:'kg'}]},request).ok,false);
  assert.equal(syncedBidStatuses({bids:[growerBid]})[0].sellerContact,undefined);
});
