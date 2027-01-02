import assert from 'node:assert/strict';
import { test } from 'node:test';
import { getMinimumBidQuantity, openOfferQty, closeOffersThatNoLongerFit, STOCK_GONE_REASON, validateBidQuantity, validateWholeRate, validateExactStockQuantity, canTransitionBidStatus } from '../src/domain/bidDomain.ts';

test('small lots and quantity steppers must stay within their actual units and lot balance',()=>{
 assert.equal(getMinimumBidQuantity(3,'box'),3);
 assert.equal(getMinimumBidQuantity(49,'kg'),49);
 assert.equal(getMinimumBidQuantity(150,'kg'),50);
 assert.equal(validateBidQuantity('3',3,'box'),3);
 assert.equal(validateBidQuantity('10',3,'box'),null);
 assert.equal(validateBidQuantity('1',3,'box'),null);
 assert.equal(validateBidQuantity('49',49,'kg'),49);
 assert.equal(validateBidQuantity('50',49,'kg'),null);
 assert.equal(validateBidQuantity('51',150,'kg'),51);
 assert.equal(validateBidQuantity('0',0,'box'),null);
});
test('raw inputs reject decimals, exponent, separators and unsafe integers without rewriting',()=>{
 for(const x of ['12.5','1e3','12a5','12,5','-50','','9007199254740992']) {
   assert.equal(validateBidQuantity(x,500,'kg'),null,x);
   assert.equal(validateWholeRate(x).ok,false,x);
   assert.equal(validateExactStockQuantity(x,0),null,x);
 }
 assert.equal(validateBidQuantity(50.5,500,'kg'),null);
 assert.deepEqual(validateWholeRate('999999'),{ok:true,value:999999});
 assert.equal(validateWholeRate('1000000').ok,false);
});
test('ready stock excludes reservations and successive reserve batches cannot exceed gross',()=>{
 // Open offers hold no stock: two can ask for more than the lot, and accepting closes what no longer fits.
 const offer=(id,listingId,qty,status='pending')=>({id,listingId,requestedQtyKg:qty,status});
 const offers=[offer('a','lot',4),offer('b','lot',3,'countered'),offer('c','lot',1),offer('d','other',9),offer('e','lot',9,'expired')];
 assert.equal(openOfferQty(offers,['lot']),8);
 const closed=closeOffersThatNoLongerFit(offers,'lot',2);
 assert.deepEqual(closed.map(b=>b.status),['rejected','rejected','pending','pending','expired']);
 assert.equal(closed[0].rejectionReason,STOCK_GONE_REASON);
});
test('terminal state cannot reopen; expired acceptance must be denied',()=>{
 for(const status of ['accepted','rejected','expired']) assert.equal(canTransitionBidStatus(status,'accepted'),false);
 assert.equal(canTransitionBidStatus('pending','accepted',100,101),false);
 assert.equal(canTransitionBidStatus('pending','countered',200,101),true);
});

import { projectMarketSnapshot } from '../src/domain/marketSnapshot.ts';
test('host projection contains only market data and bid status, not contact or profile details',()=>{
 const privateData={sellerName:'private name',sellerPhone:'private phone',sellerLocation:'private address',storageNote:'private note',buyerName:'private buyer',buyerPhone:'private buyer phone',buyerLocation:'private buyer address'};
 const snapshot=projectMarketSnapshot([
   {...privateData,id:'test',lotCode:'SYN-1',name:'Synthetic apples',category:'Fruit',grade:'Grade A',unit:'box',pricePerUnit:100,availableStockKg:5,reservedStockKg:2,status:'active',listedForBids:true,isOwnFarm:true,imageUrl:'',harvestDate:'2026-12-24'},
   {...privateData,id:'do-not-display',status:'paused',listedForBids:true},
 ],[{...privateData,id:'sample-bid',status:'pending',counterPricePerKg:80,expiresAtMs:200}]);
 assert.equal(snapshot.listings.length,1);
 assert.equal('reservedStockKg' in snapshot.listings[0],false);
 assert.deepEqual(snapshot.bids,[{id:'sample-bid',status:'pending',counterPricePerKg:80,expiresAtMs:200}]);
 const data=JSON.stringify(snapshot);
 for(const key of Object.keys(privateData))assert(!data.includes(key),key);
 for(const value of Object.values(privateData))assert(!data.includes(value),value);
});
import { matchesExpectedBidTerms } from '../src/domain/bidDomain.ts';
test('host acceptance binds to exact latest counteroffer terms and accepted replay',()=>{
 const bid={status:'countered',counterPricePerKg:27,offeredPricePerKg:24,requestedQtyKg:50,unit:'kg'};
 assert(matchesExpectedBidTerms(bid,{expectedRate:27,requestedQtyKg:50,unit:'kg'}));
 assert(!matchesExpectedBidTerms(bid,{expectedRate:24,requestedQtyKg:50,unit:'kg'}));
 assert(!matchesExpectedBidTerms(bid,{expectedRate:27,requestedQtyKg:51,unit:'kg'}));
 assert(!matchesExpectedBidTerms(bid,{expectedRate:27,requestedQtyKg:50,unit:'box'}));
 assert(matchesExpectedBidTerms({...bid,status:'accepted'},{expectedRate:27,requestedQtyKg:50,unit:'kg'}));
 assert(!matchesExpectedBidTerms({...bid,status:'pending'},{expectedRate:27,requestedQtyKg:50,unit:'kg'}));
});
