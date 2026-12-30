import { test } from 'node:test';
import assert from 'node:assert/strict';
import {createDevelopmentPaymentAdapter,createPaymentController,developmentWalletQuote,developmentMonthlyQuote,getBillingConfig,validateRecharge} from '../src/billing/domain.ts';
import {applyReviewPayment,clearReviewLedger,getReviewLedger,spendReviewContact,recordReviewCoveredContact} from '../src/billing/review-ledger.ts';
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
 const c=createPaymentController(createDevelopmentPaymentAdapter());await c.start(developmentMonthlyQuote(),'member');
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
 const payment=createPaymentController(createDevelopmentPaymentAdapter());await payment.start(developmentMonthlyQuote(),'membership75');
 const now=new Date('2027-01-01T00:00:00Z');
 assert.equal(applyReviewPayment(payment.getSnapshot(),now,0),true);
 assert.equal(getReviewLedger().walletPaise,7500);
 assert.equal(recordReviewCoveredContact('buyer','demo-accepted',now.getTime()),true);
 assert.equal(recordReviewCoveredContact('buyer','demo-accepted',now.getTime()),false);
 assert.equal(getReviewLedger().walletPaise,7500);
 assert.equal(getReviewLedger().transactions[0].amountPaise,0);
 clearReviewLedger();
 const r=createPaymentController(createDevelopmentPaymentAdapter());await r.start(developmentWalletQuote(7500),'recharge75b');
 assert.equal(applyReviewPayment(r.getSnapshot()),true);
 const p=createPaymentController(createDevelopmentPaymentAdapter());await p.start(developmentMonthlyQuote(),'membership75b');
 assert.equal(applyReviewPayment(p.getSnapshot(),now,7500),true);
 assert.equal(getReviewLedger().walletPaise,0);
});
