import assert from 'node:assert/strict';
import { test } from 'node:test';
import { arrangeBenefits, walletTilesStack } from '../src/profile/pass-layout.ts';
import { entitlements, membershipStatus } from '../src/billing/entitlements.ts';
const now=Date.parse('2027-01-01T00:00:00Z');
const active={status:'active',expires:'2027-01-30T00:00:00Z'};
const expired={status:'active',expires:'2026-12-30T00:00:00Z'};
const paused={status:'paused',expires:active.expires};
const e=(membership,pass='none',coins=0,verified=true)=>entitlements({
  now, membership, pass, verified, wallet:{state:'confirmed',balancePaise:coins*100},
});
for(const [name, membership, pass, coins, way, passState, coinState] of [
  ['a',undefined,'none',0,'plans','none','empty'],
  ['b',undefined,'available',0,'ticket','ready','empty'],
  ['c',undefined,'none',25,'coins','none','ready'],
  ['d',undefined,'none',11,'plans','none','shortfall'],
  ['e',undefined,'available',75,'ticket','ready','afterPass'],
  ['f',active,'none',0,'membership','none','empty'],
  ['g',active,'none',75,'membership','none','saved'],
  ['h',active,'available',0,'membership','saved','empty'],
  ['i',active,'available',75,'membership','saved','saved'],
  ['j',expired,'available',75,'ticket','ready','afterPass'],
  ['j wallet',expired,'none',75,'coins','none','ready'],
  ['k',paused,'available',75,'ticket','ready','afterPass'],
  ['l',undefined,'used',25,'coins','used','ready'],
])test(name,()=>{
  const actual=e(membership,pass,coins);
  assert.equal(actual.way,way); assert.equal(actual.pass,passState); assert.equal(actual.coinState,coinState);
  assert.equal(actual.canBid,way!=='plans');
});
test('m loading, unavailable and disabled',()=>{for(const state of ['loading','unavailable','notEnabled']){
  const result=entitlements({now,verified:true,pass:'none',wallet:{state}});
  assert.equal(result.coins,null);assert.equal(result.coinState,'unknown');assert.equal(result.way,'plans');
}});
test('n verification first',()=>{assert.equal(e(active,'available',75,false).way,'verify');assert.equal(e(active,'available',75,false).canBid,false);});
test('expiry cutoff is exclusive and invalid dates fail closed',()=>{
  assert.equal(membershipStatus(active,Date.parse(active.expires)), 'expired');
  assert.equal(membershipStatus({status:'active'}, now),'expired');
  assert.equal(membershipStatus({status:'active',expires:'bad'}, now),'expired');
});

test('wallet tiles stack at narrow content, long locales and 1.3 font scale',()=>{
  assert.equal(walletTilesStack(288,1,'en'),true);
  assert.equal(walletTilesStack(328,1,'en'),false);
  for(const count of [1,3])assert.equal(walletTilesStack(380,1,'en',count),true);
  for(const locale of ['ta','hi'])assert.equal(walletTilesStack(328,1,locale),true);
  for(const locale of ['en','ta','hi'])for(const width of [288,328,380])assert.equal(walletTilesStack(width,1.3,locale),true);
});

test('one large card pays next, everything else held is a small tile',()=>{
  const show=(value,wallet='on')=>{const {primary,tiles}=arrangeBenefits(value,wallet);return [primary,...tiles];};
  assert.deepEqual(show(e(active,'none',75)),['membership','wallet']);
  assert.deepEqual(show(e(active,'available',75)),['membership','wallet','pass']);
  assert.deepEqual(show(e(undefined,'available',75)),['pass','wallet']);
  assert.deepEqual(show(e(undefined,'available',0),'off'),['pass']);
  assert.deepEqual(show(e(undefined,'none',25)),['wallet']);
  assert.deepEqual(show(e(undefined,'none',10)),[null,'wallet']);
  assert.equal(e(undefined,'none',10).missingCoins,15);
  assert.deepEqual(show(e(undefined,'none',0),'off'),[null]);
  assert.deepEqual(show(e(undefined,'used',25)),['wallet'],'a used voucher is history, not a benefit');
  assert.deepEqual(show(e(expired,'available',75)),['pass','membership','wallet']);
  assert.deepEqual(show(e(paused,'none',0)),[null,'wallet'],'the plan action already shows an ended membership');
  assert.equal(show(e(active,'available',75,false))[0],null,'verification comes before any benefit');
});
