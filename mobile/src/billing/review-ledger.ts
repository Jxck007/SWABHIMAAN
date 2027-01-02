import { currentMembership, membershipStatus } from './entitlements.ts';
import { contactCoinPackPaise, contactCoins, coinsForPaise, isDevelopmentBillingAvailable, membershipEnd, payablePaise, type PaymentSnapshot } from './domain.ts';
import type { Benefits, Transaction } from '../profile/benefits';

export type BillingScope = 'buyer' | 'grower' | 'both';
type ReviewLedger = { walletPaise: number; membership?: Benefits['membership']; transactions: Transaction[] };
const empty: ReviewLedger = { walletPaise: 0, transactions: [] };

const scopes: Record<BillingScope, ReviewLedger> = {
  buyer: empty,
  grower: empty,
  both: empty,
};
const listeners = new Set<() => void>();
const orders = new Set<string>();
let sequence = 0;

function notify() { listeners.forEach((f) => f()); }
function setScope(scope: BillingScope, next: ReviewLedger) {
  scopes[scope] = next;
  notify();
}

export function subscribeReviewLedger(listener: () => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

export function getReviewLedger(scope: BillingScope = 'buyer'): ReviewLedger {
  return isDevelopmentBillingAvailable() ? scopes[scope] : empty;
}

export function clearReviewLedger(scope?: BillingScope) {
  if (scope) {
    setScope(scope, empty);
    return;
  }
  orders.clear();
  sequence = 0;
  scopes.buyer = empty;
  scopes.grower = empty;
  scopes.both = empty;
  notify();
}

export function mergeReviewLedger(base: Benefits, ledger: ReviewLedger = getReviewLedger()): Benefits {
  if (!isDevelopmentBillingAvailable() || ledger.transactions.length === 0) return base;
  return {
    ...base,
    membership: ledger.membership ?? base.membership,
    wallet: {
      availablePaise: base.wallet.availablePaise + ledger.walletPaise,
      enabled: base.wallet.enabled || ledger.transactions.some((t) => t.kind === 'recharge'),
    },
    transactions: [...ledger.transactions, ...base.transactions],
  };
}

/** Idempotent isolated demonstration scoped per trading preference (buyer / grower / both). */
export function applyReviewPayment(
  snapshot: PaymentSnapshot,
  now = new Date(),
  scope: BillingScope = 'buyer',
): boolean {
  const attempt = snapshot.attempt, outcome = snapshot.outcome;
  if (
    !isDevelopmentBillingAvailable() ||
    snapshot.status !== 'successful' ||
    !attempt ||
    !outcome ||
    attempt.quote.source !== 'development' ||
    outcome.status !== 'successful' ||
    !outcome.orderId.startsWith('DEV-') ||
    outcome.orderId !== attempt.orderId ||
    outcome.confirmedAmountPaise !== payablePaise(attempt.quote) ||
    (outcome.walletDebitedPaise ?? 0) !== (attempt.quote.walletAppliedPaise ?? 0) ||
    orders.has(outcome.orderId)
  ) return false;

  const q = attempt.quote;
  const current = scopes[scope];
  if (
    q.kind === 'wallet' &&
    (outcome.walletCreditedPaise !== q.basePaise ||
      !Number.isSafeInteger(coinsForPaise(q.basePaise)) ||
      !Number.isSafeInteger(current.walletPaise + q.basePaise))
  ) return false;
  const running = currentMembership(current.membership, now.getTime());
  const upgrade = membershipStatus(running, now.getTime()) === 'active';
  // A running plan can only be followed: Yearly, bought while Monthly runs, once.
  if (q.kind === 'monthly' && upgrade && (q.period !== 'yearly' || (running?.period ?? 'monthly') !== 'monthly' || running?.queued)) return false;

  orders.add(outcome.orderId);
  const at = now.toISOString();
  if (q.kind === 'wallet') {
    const entry: Transaction = { id: 'review-' + outcome.orderId, kind: 'recharge', amountPaise: q.basePaise, status: 'successful', at, reference: outcome.orderId, ...(attempt.method ? { method: attempt.method } : {}) };
    setScope(scope, { ...current, walletPaise: current.walletPaise + q.basePaise, transactions: [entry, ...current.transactions] });
  } else {
    // The demo cannot hold coins while a payment is pending, so it never goes below zero.
    const applied = Math.min(q.walletAppliedPaise ?? 0, current.walletPaise), period = q.period ?? 'monthly';
    const starts = upgrade ? new Date(running!.expires!) : now, expires = membershipEnd(starts, period).toISOString();
    const entry: Transaction = {
      id: 'review-' + outcome.orderId, kind: 'subscription', amountPaise: payablePaise(q), status: 'successful', at, period, reference: outcome.orderId,
      expires, ...(upgrade ? { starts: starts.toISOString() } : {}), ...(attempt.method ? { method: attempt.method } : {}),
      ...(applied > 0 ? { coinsUsedPaise: applied } : {}),
    };
    setScope(scope, {
      ...current,
      walletPaise: current.walletPaise - applied,
      membership: upgrade ? { ...running!, queued: { period, starts: starts.toISOString(), expires } }
        : { status: 'active', starts: at, purchased: at, expires, period },
      transactions: [entry, ...current.transactions],
    });
  }
  return true;
}

/** Demonstrate contact charge without opening a real seller contact. */
export function spendReviewContact(scope: BillingScope = 'buyer', now = Date.now()): 'covered' | 'spent' | 'insufficient' | 'unavailable' {
  if (!isDevelopmentBillingAvailable()) return 'unavailable';
  const current = scopes[scope];
  if (membershipStatus(current.membership,now) === 'active') return 'covered';
  if (current.walletPaise < contactCoinPackPaise) return 'insufficient';
  const entry: Transaction = { id: 'review-contact-' + (++sequence), kind: 'contact', amountPaise: -contactCoins * 100, status: 'successful', at: new Date(now).toISOString() };
  setScope(scope, { ...current, walletPaise: current.walletPaise - contactCoinPackPaise, transactions: [entry, ...current.transactions] });
  return 'spent';
}

/** A confirmed demo membership contact is visible in history without any debit. */
export function recordReviewCoveredContact(scope: BillingScope, bidId: string, now = Date.now()): boolean {
  if (!isDevelopmentBillingAvailable() || !bidId) return false;
  const current=scopes[scope], id='review-covered-'+bidId;
  if (membershipStatus(current.membership,now)!=='active' || current.transactions.some(t=>t.id===id)) return false;
  const entry:Transaction={id,kind:'contact',amountPaise:0,status:'successful',at:new Date(now).toISOString()};
  setScope(scope,{...current,transactions:[entry,...current.transactions]});
  return true;
}
