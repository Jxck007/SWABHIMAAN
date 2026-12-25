import assert from 'node:assert/strict';
import { test } from 'node:test';
import { validateExactStockQuantity } from '../../grower/src/domain/bidDomain.ts';
import { reconcileBuyerBid } from '../src/market/bid-reconciliation.ts';
import {
  canTransitionBuyerStatus,
  getMinimumLotQuantity,
  isBidExpired,
  isTerminalBuyerStatus,
  validateBidSubmission,
  validateWholeRupeeRate,
  filterLotsByUnit,
  validateUnitFilters,
} from '../src/market/bid-domain.ts';

test('state machine blocks terminal reopening and accepting expired bids', () => {
  const future = Date.now() + 60_000;
  const past = Date.now() - 1_000;

  assert.equal(canTransitionBuyerStatus('awaiting', 'counteroffer', future), true);
  assert.equal(canTransitionBuyerStatus('counteroffer', 'accepted', future), true);
  assert.equal(canTransitionBuyerStatus('counteroffer', 'accepted', past), false);

  for (const terminal of ['accepted', 'declined', 'withdrawn', 'expired']) {
    assert.equal(isTerminalBuyerStatus(terminal), true);
    assert.equal(canTransitionBuyerStatus(terminal, 'awaiting', future), false);
    assert.equal(canTransitionBuyerStatus(terminal, 'accepted', future), false);
  }
  assert.equal(isBidExpired(past), true);
  assert.equal(isBidExpired(future), false);
});

test('rate validation never converts decimals like 12.5 into 125', () => {
  const dec = validateWholeRupeeRate('12.5');
  assert.equal(dec.ok, false);

  const ok = validateWholeRupeeRate('28');
  assert.deepEqual(ok, { ok: true, value: 28 });

  const invalid = validateBidSubmission({
    availableKg: 500,
    quantityRaw: '100',
    rateRaw: '12.5',
  });
  assert.equal(invalid.ok, false);
});

test('stock < 50 does not default to 50 and over-stock or own-listing bids are rejected', () => {
  assert.equal(getMinimumLotQuantity(30, 50), 30);
  assert.equal(getMinimumLotQuantity(500, 50), 50);

  const smallLotValid = validateBidSubmission({
    availableKg: 30,
    quantityRaw: '30',
    rateRaw: '40',
  });
  assert.deepEqual(smallLotValid, { ok: true, price: 40, quantityKg: 30 });

  const overStock = validateBidSubmission({
    availableKg: 30,
    quantityRaw: '50',
    rateRaw: '40',
  });
  assert.equal(overStock.ok, false);

  const ownLot = validateBidSubmission({
    availableKg: 500,
    quantityRaw: '100',
    rateRaw: '40',
    isOwnListing: true,
  });
  assert.equal(ownLot.ok, false);
});

test('inventory updates preserve exact kg and small box quantities without rounding', () => {
  for (const qty of [1,2,3,4,49,74,500]) {
    assert.equal(validateExactStockQuantity(String(qty),0),qty);
    assert.equal(validateExactStockQuantity(qty,0),qty);
  }
  assert.equal(validateExactStockQuantity('74', 73),74);
  assert.equal(validateExactStockQuantity('74', 75),null);
  assert.equal(validateExactStockQuantity('1.5',0),null);
  assert.equal(validateExactStockQuantity('',0),null);
  assert.equal(validateExactStockQuantity(0,0),0);
});


test('exact quantity cannot be converted, snapped, or submitted below minimum', () => {
  const validate = raw => validateBidSubmission({availableKg: 1500, quantityRaw: raw, rateRaw:'24'});
  for (const qty of ['12.5','49','-500','50a','1,200','']) assert.equal(validate(qty).ok,false);
  assert.deepEqual(validate('74'), {ok:true,price:24,quantityKg:74});
  assert.equal(validateBidSubmission({availableKg:0.5,quantityRaw:'0',rateRaw:'24'}).ok,false);
  assert.equal(validateBidSubmission({availableKg:3,quantityRaw:'3',rateRaw:'40',step:5}).ok,true);
  assert.equal(validateBidSubmission({availableKg:3,quantityRaw:'5',rateRaw:'40',step:5}).ok,false);
});

test('unit filters do not compare kg with box or coerce invalid numeric filters',()=>{
  const lots=[{id:'a',unit:'box',askingRate:1,availableKg:100},{id:'b',unit:'kg',askingRate:20,availableKg:100},{id:'c',unit:'kg',askingRate:10,availableKg:50}];
  const base={unit:'all',minPrice:'',maxPrice:'',minQuantity:'',sortBy:'price_asc'};
  assert.deepEqual(filterLotsByUnit(lots,base).map(x=>x.id),['c','b','a']);
  assert.deepEqual(filterLotsByUnit(lots,{...base,unit:'kg',maxPrice:'15'}).map(x=>x.id),['c']);
  assert.deepEqual(filterLotsByUnit(lots,{...base,unit:'box'}).map(x=>x.id),['a']);
  assert.equal(validateUnitFilters({...base, minQuantity:'20'}),false);
  assert.equal(validateUnitFilters({...base, unit:'kg', minQuantity:'12.5'}),false);
  assert.equal(validateUnitFilters({...base, unit:'box', minPrice:'100',maxPrice:'5'}),false);
});

test('pending acceptance cannot unlock a contact or become accepted on old snapshot',()=>{
  const bid={id:'test',status:'counteroffer',offerPrice:24,counterPrice:27,quantityKg:50,pendingOperation:'accept',sellerContact:{phone:'stored-private'}};
  assert.equal(reconcileBuyerBid(bid,{id:'test',status:'countered',counterPricePerKg:27},'server'),bid);
  assert.equal(reconcileBuyerBid(bid,{id:'wrong',status:'accepted'},'server'),bid);
  const accepted=reconcileBuyerBid(bid,{id:'test',status:'accepted',counterPricePerKg:27},'server');
  assert.equal(accepted.status,'accepted');
  assert.equal(accepted.pendingOperation,undefined);
  assert.equal(accepted.offerPrice,27);
  assert.equal(accepted.contactConfirmed,false);
  assert.equal(accepted.sellerContact,undefined);
  assert.equal(reconcileBuyerBid(accepted,{id:'test',status:'countered',counterPricePerKg:28},'server'),accepted);
  const pending={...bid,status:'awaiting',pendingOperation:'submission'};
  const receipt=reconcileBuyerBid(pending,{id:'test',status:'pending'},'bridge');
  assert.equal(receipt.pendingOperation,undefined);
  assert.equal(receipt.status,'awaiting');
  assert.equal(receipt.confirmationSource,'bridge');
});

// Display-only localization must never replace authoritative IDs or mutate raw data.
test('buyer presentation translates bundled sample titles, preserves user-authored names and keeps units distinct', async () => {
  const { marketProduceName, marketUnitLabel, marketPrice, marketQuantity, marketGrowerCode } = await import('../src/market/presentation.ts');
  assert.equal(marketProduceName('lot-onions','Red Onions','ta'),'சிவப்பு வெங்காயம்');
  assert.equal(marketProduceName('lot-onions','Someone else’s onions','ta'),'Someone else’s onions');
  assert.equal(marketProduceName('synced-a','Red Onions','hi'),'Red Onions');
  assert.equal(marketUnitLabel('box','ta'),'பெட்டி');
  assert.equal(marketQuantity(74,'kg','ta'),'74 கிலோ');
  assert.equal(marketPrice(28,'box','hi'),'₹28/पेटी');
  assert.equal(marketGrowerCode('Grower #G-319','ta'),'விவசாயி #G-319');
  assert.equal(marketGrowerCode('Private identity','hi'),'Private identity');
});
