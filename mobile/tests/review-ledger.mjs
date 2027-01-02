import { test } from 'node:test';
import assert from 'node:assert/strict';
import {createDevelopmentPaymentAdapter,createPaymentController,developmentWalletQuote,developmentMembershipQuote,getBillingConfig,validateRecharge,membershipEnd} from '../src/billing/domain.ts';
import {applyReviewPayment,clearReviewLedger,getReviewLedger,spendReviewContact,recordReviewCoveredContact} from '../src/billing/review-ledger.ts';
import {entitlements} from '../src/billing/entitlements.ts';
function enable(){globalThis.__DEV__=true;process.env.EXPO_PUBLIC_SWABHIMAAN_AUTH_PREVIEW='1';process.env.EXPO_PUBLIC_SWABHIMAAN_BILLING_PREVIEW='1';clearReviewLedger();}
test('25 rupee pack maps to 25 coins; successful once and one sample contact uses exactly 25',async()=>{
 enable();assert.deepEqual(validateRecharge('25',getBillingConfig()),{ok:true,paise:2500});
 const c=createPaymentController(createDevelopmentPaymentAdapter());await c.start(developmentWalletQuote(2500),'one');
 assert.equal(applyReviewPayment(c.getSnapshot()),true);assert.equal(applyReviewPayment(c.getSnapshot()),false);
 assert.equal(getReviewLedger().walletPaise,2500);assert.equal(spendReviewContact(),'spent');assert.equal(getReviewLedger().walletPaise,0);
 assert.equal(spendReviewContact(),'insufficient');assert.equal(getReviewLedger().transactions.length,2);
});
test('failed,cancelled,pending do not grant coin or membership benefits; membership succeeds once',async()=>{
 enable();for(const scene of ['failed','cancelled','pending']){
  const c=createPaymentController(createDevelopmentPaymentAdapter(scene));await c.start(developmentWalletQuote(2500),scene);
  assert.equal(applyReviewPayment(c.getSnapshot()),false);
 }
 const c=createPaymentController(createDevelopmentPaymentAdapter());await c.start(developmentMembershipQuote(),'member');
 assert.equal(applyReviewPayment(c.getSnapshot(),new Date('2026-12-26T00:00:00Z')),true);
 assert.equal(getReviewLedger().membership.expires,'2027-01-26T00:00:00.000Z');assert.equal(spendReviewContact('buyer',Date.parse('2027-01-25T00:00:00Z')),'covered');
 assert.equal(spendReviewContact('buyer',Date.parse('2027-01-26T00:00:00Z')),'insufficient');
 assert.equal(applyReviewPayment(c.getSnapshot()),false);assert.equal(getReviewLedger().transactions.length,1);
});
test('release does not expose review ledger or payment adapter',()=>{globalThis.__DEV__=false;assert.equal(getReviewLedger().transactions.length,0);assert.equal(spendReviewContact(),'unavailable');assert.equal(developmentWalletQuote(2500),null);});

test('member contact history records once and does not deduct coins; opt-in membership spend only',async()=>{
 enable();
 const wallet=createPaymentController(createDevelopmentPaymentAdapter());await wallet.start(developmentWalletQuote(7500),'recharge75');
 assert.equal(applyReviewPayment(wallet.getSnapshot()),true);
 const payment=createPaymentController(createDevelopmentPaymentAdapter());await payment.start(developmentMembershipQuote(),'membership75');
 const now=new Date('2027-01-01T00:00:00Z');
 assert.equal(applyReviewPayment(payment.getSnapshot(),now),true);
 assert.equal(getReviewLedger().walletPaise,7500);
 assert.equal(recordReviewCoveredContact('buyer','demo-accepted',now.getTime()),true);
 assert.equal(recordReviewCoveredContact('buyer','demo-accepted',now.getTime()),false);
 assert.equal(getReviewLedger().walletPaise,7500);
 assert.equal(getReviewLedger().transactions[0].amountPaise,0);
 clearReviewLedger();
 const r=createPaymentController(createDevelopmentPaymentAdapter());await r.start(developmentWalletQuote(7500),'recharge75b');
 assert.equal(applyReviewPayment(r.getSnapshot()),true);
 const p=createPaymentController(createDevelopmentPaymentAdapter());await p.start(developmentMembershipQuote('monthly',7500),'membership75b');
 assert.equal(applyReviewPayment(p.getSnapshot(),now),true);
 assert.equal(getReviewLedger().walletPaise,0); const [entry]=getReviewLedger().transactions;
 assert.equal(entry.amountPaise,42400,'history shows the money that was paid');assert.equal(entry.coinsUsedPaise,7500);
});

test('yearly membership lasts to the same day next year, clamped at a leap day',async()=>{
 enable();
 const c=createPaymentController(createDevelopmentPaymentAdapter());await c.start(developmentMembershipQuote('yearly'),'year');
 assert.equal(applyReviewPayment(c.getSnapshot(),new Date('2028-02-29T10:00:00Z')),true);
 assert.equal(getReviewLedger().membership.expires,'2029-02-28T10:00:00.000Z');assert.equal(getReviewLedger().membership.period,'yearly');
 assert.equal(membershipEnd(new Date('2027-01-31T00:00:00Z'),'monthly').toISOString(),'2027-02-28T00:00:00.000Z');
});

test('coins covering the whole price open no payment screen and are taken once',async()=>{
 enable();
 const w=createPaymentController(createDevelopmentPaymentAdapter());await w.start(developmentWalletQuote(60000),'coins600');applyReviewPayment(w.getSnapshot());
 let opened=0;const base=createDevelopmentPaymentAdapter();
 const c=createPaymentController({...base,open:async order=>{opened++;return base.open(order);}});
 await c.start(developmentMembershipQuote('monthly',49900),'covered');
 assert.equal(c.getSnapshot().status,'successful');assert.equal(opened,0);
 assert.equal(applyReviewPayment(c.getSnapshot()),true);assert.equal(applyReviewPayment(c.getSnapshot()),false);
 assert.equal(getReviewLedger().walletPaise,10100);assert.equal(getReviewLedger().transactions[0].amountPaise,0);
});

test('a failed or pending payment leaves the coins alone; a late confirmation takes the quoted coins',async()=>{
 enable();
 const w=createPaymentController(createDevelopmentPaymentAdapter());await w.start(developmentWalletQuote(10000),'coins100');applyReviewPayment(w.getSnapshot());
 const f=createPaymentController(createDevelopmentPaymentAdapter('failed'));await f.start(developmentMembershipQuote('monthly',10000),'f');
 assert.equal(applyReviewPayment(f.getSnapshot()),false);assert.equal(getReviewLedger().walletPaise,10000);
 const c=createPaymentController(createDevelopmentPaymentAdapter('pending'));await c.start(developmentMembershipQuote('monthly',10000),'p');
 assert.equal(applyReviewPayment(c.getSnapshot()),false);assert.equal(getReviewLedger().walletPaise,10000);
 await c.resume();assert.equal(applyReviewPayment(c.getSnapshot()),true);assert.equal(getReviewLedger().walletPaise,0);
});

test('a running monthly plan can buy yearly once; it starts when monthly ends',async()=>{
 globalThis.__DEV__=true;process.env.EXPO_PUBLIC_SWABHIMAAN_AUTH_PREVIEW='1';process.env.EXPO_PUBLIC_SWABHIMAAN_BILLING_PREVIEW='1';clearReviewLedger();
 const buy=async(period,key,now)=>{const c=createPaymentController(createDevelopmentPaymentAdapter());await c.start(developmentMembershipQuote(period),key);return applyReviewPayment(c.getSnapshot(),now);};
 const day=new Date('2027-01-02T10:00:00Z');
 assert.equal(await buy('monthly','m1',day),true);
 const end=getReviewLedger().membership.expires;
 assert.equal(await buy('monthly','m2',day),false);
 assert.equal(await buy('yearly','y1',day),true);
 const held=getReviewLedger().membership;
 assert.equal(held.period,'monthly');assert.equal(held.expires,end);
 assert.deepEqual(held.queued,{period:'yearly',starts:end,expires:membershipEnd(new Date(end),'yearly').toISOString()});
 assert.equal(getReviewLedger().transactions[0].starts,end);
 assert.equal(await buy('yearly','y2',day),false);
 const later=Date.parse(end)+1000, before=entitlements({verified:true,membership:held,pass:'none',wallet:{state:'notEnabled'},now:day.getTime()});
 const after=entitlements({verified:true,membership:held,pass:'none',wallet:{state:'notEnabled'},now:later});
 assert.equal(before.canUpgrade,false);assert.equal(after.active,true);assert.equal(after.period,'yearly');assert.equal(after.expires,held.queued.expires);assert.equal(after.queued,undefined);
 assert.equal(await buy('yearly','y3',new Date(later)),false,'nothing buys over the yearly that took over');
});
