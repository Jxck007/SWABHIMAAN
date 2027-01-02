import { entitlements, membershipStatus } from '../billing/entitlements.ts';
import { contactCoinPackPaise, type MembershipPeriod, type PaymentMethod } from '../billing/domain.ts';
export type Membership = { status: 'none' | 'active' | 'paused' | 'expired'; starts?: string; purchased?: string; expires?: string; renewal?: string; period?: MembershipPeriod; /** A plan already paid for that starts when this one ends. */ queued?: { period: MembershipPeriod; starts: string; expires: string } };
export type Transaction = { id: string; kind: 'recharge' | 'contact' | 'subscription'; amountPaise: number; status: 'pending' | 'successful' | 'failed' | 'refunded'; at: string; reference?:string; /** Coins that paid part of a membership; amountPaise is the money paid. */ coinsUsedPaise?:number; period?:MembershipPeriod; /** First and last day a membership payment covers; `starts` only when that is later than the payment. */ starts?:string; expires?:string; /** How it was paid, when known. */ method?:PaymentMethod };
export type Benefits = { membership: Membership; wallet: { availablePaise: number; enabled: boolean }; transactions: Transaction[] };
export type ContactResult =
  | { kind:'subscription'; account:Benefits }
  | { kind:'voucher'; account:Benefits }
  | { kind:'wallet'; chargePaise:number; account:Benefits }
  | { kind:'policyRequired' | 'unavailable'; account:Benefits };
export interface AccountBenefitsService {
  read(): Promise<Benefits>;
  unlock(input:{ hasVoucher:boolean; walletChargePaise?:number }): Promise<ContactResult>;
}
/** Choose the most useful confirmed entitlement for the first visible card. */
export function primaryBenefitFace(account:Benefits):'membership'|'wallet' {
  return account.wallet.enabled&&membershipStatus(account.membership)!=='active'?'wallet':'membership';
}
export const emptyBenefits: Benefits = {membership:{status:'none'}, wallet:{availablePaise:0,enabled:false},transactions:[]};
export function contactBenefit(account:Benefits, input:{ hasVoucher:boolean; walletChargePaise?:number }):ContactResult {
  const decision = entitlements({
    verified:true, membership:account.membership, pass:input.hasVoucher?'available':'none',
    wallet:account.wallet.enabled?{state:'confirmed',balancePaise:account.wallet.availablePaise}:{state:'notEnabled'},
  });
  if (decision.way === 'membership') return {kind:'subscription', account};
  if (decision.way === 'ticket') return {kind:'voucher', account};
  if (decision.way === 'coins')
    return {kind:'wallet',chargePaise:contactCoinPackPaise,account:{...account,wallet:{...account.wallet,availablePaise:account.wallet.availablePaise-contactCoinPackPaise}}};
  return {kind:'unavailable',account};
}
export function reviewBenefits(fixture?:string): Benefits {
  if (!__DEV__ || process.env.EXPO_PUBLIC_SWABHIMAAN_AUTH_PREVIEW !== '1') return emptyBenefits;
  const withHistory = fixture === 'both' || fixture === 'financial-history';
  const status = fixture === 'membership' || withHistory ? 'active' : fixture === 'paused' ? 'paused' : (fixture === 'expired' || fixture === 'expired-wallet') ? 'expired' : 'none';
  const wallet = fixture === 'wallet' || fixture === 'expired-wallet' || withHistory;
  return {membership:status === 'none' ? {status} : status === 'expired'
    ? {status, starts:'2026-11-01', purchased:'2026-11-01', expires:'2026-11-30'}
    : {status,starts:new Date().toISOString().slice(0,10), expires:new Date(Date.now()+30*86400000).toISOString().slice(0,10)},
    wallet:{enabled:wallet,availablePaise:wallet ? 42500 : 0},
    transactions:withHistory ? [{id:'fixture-1',kind:'recharge',amountPaise:50000,status:'successful',at:'2026-12-04'},
      {id:'fixture-2',kind:'contact',amountPaise:-7500,status:'successful',at:'2026-12-06'},
      {id:'fixture-3',kind:'recharge',amountPaise:10000,status:'pending',at:'2026-12-09'},
      {id:'fixture-4',kind:'recharge',amountPaise:10000,status:'failed',at:'2026-12-08'},
      // Demo history only; this is not a plan price or an upcoming charge.
      ...(fixture==='financial-history' ? [{id:'fixture-subscription',kind:'subscription' as const,amountPaise:12345,status:'successful' as const,at:'2026-12-01'}] : [])] : []};
}
export function previewBenefitsService(fixture?:string):AccountBenefitsService {
  let current = reviewBenefits(fixture);
  let failOnce = fixture === 'error';
  return { read: async () => { if (failOnce) { failOnce = false; throw new Error('Preview unavailable'); } return current; }, unlock: async (input) => {
    const result = contactBenefit(current,input);
    current = result.account;
    return result;
  } };
}

export function reviewVariant(value: unknown) {
  if (!__DEV__ || process.env.EXPO_PUBLIC_SWABHIMAAN_AUTH_PREVIEW !== '1') return undefined;
  const variants = ['membership', 'wallet', 'both', 'paused', 'expired', 'expired-wallet', 'error', 'no-reward', 'financial-history'];
  return typeof value === 'string' && variants.includes(value) ? value : undefined;
}
