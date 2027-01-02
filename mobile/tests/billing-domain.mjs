import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  createDevelopmentPaymentAdapter, createPaymentController, developmentWalletQuote, formatInr,
  developmentMembershipQuote, getBillingConfig, payablePaise, requiresReconciliation, suggestRecharge, validateRecharge, yearlySaving,
} from '../src/billing/domain.ts';

test('release mode does not expose fixtures even when caller requests them', async () => {
  globalThis.__DEV__ = false;
  process.env.EXPO_PUBLIC_SWABHIMAAN_AUTH_PREVIEW = '1';
  process.env.EXPO_PUBLIC_SWABHIMAAN_BILLING_PREVIEW = '1';
  assert.equal(getBillingConfig(true).source, 'unavailable');
  assert.equal(getBillingConfig().monthlyAmountPaise, 49_900);
  assert.equal(getBillingConfig().minimumRechargePaise, null);
  assert.deepEqual(getBillingConfig().methods, []);
  assert.equal(getBillingConfig().coinsTowardMembership, false);
  assert.equal(developmentMembershipQuote('yearly'), null);
  assert.equal(createDevelopmentPaymentAdapter(), null);
  assert.equal(developmentWalletQuote(5000), null);
  const disabled = createPaymentController(null);
  assert.equal(disabled.enabled, false);
});

const enablePreview = () => {
  globalThis.__DEV__ = true;
  process.env.EXPO_PUBLIC_SWABHIMAAN_AUTH_PREVIEW = '1';
  process.env.EXPO_PUBLIC_SWABHIMAAN_BILLING_PREVIEW = '1';
};

test('require explicit development preview; clearly scoped V3 fixtures and no invented cap', () => {
  enablePreview();
  delete process.env.EXPO_PUBLIC_SWABHIMAAN_AUTH_PREVIEW;
  assert.equal(getBillingConfig(true).source, 'unavailable');
  enablePreview();
  delete process.env.EXPO_PUBLIC_SWABHIMAAN_BILLING_PREVIEW;
  assert.equal(getBillingConfig(true).source, 'unavailable');
  enablePreview();
  assert.deepEqual(getBillingConfig().suggestedRechargePaise, [2_500, 5_000, 10_000, 20_000]);
  assert.equal(getBillingConfig().monthlyAmountPaise, 49_900);
  assert.equal(getBillingConfig().maximumRechargePaise, null);
});

test('validate integer paise, localization, grouped paste and limits', () => {
  enablePreview();
  const config = getBillingConfig();
  const valid = (raw, paise) => assert.deepEqual(validateRecharge(raw, config), { ok: true, paise });
  valid('₹ ५०.५०', 5_050);
  valid('௫௦.௦௫', 5_005);
  valid('５０', 5_000);
  valid('INR 1,25,000.01', 12_500_001);
  valid('1,250,000', 125_000_000);
  for (const [raw, error] of [
    ['', 'empty'], ['₹', 'empty'], ['0', 'belowMinimum'], ['49.99', 'belowMinimum'],
    ['-50', 'negative'], ['−50', 'negative'], ['50.001', 'precision'], ['50e3', 'invalid'],
    ['5 0', 'invalid'], ['5,0', 'invalid'], ['.50', 'invalid'], ['90071992547409.92', 'tooLarge'],
  ]) assert.deepEqual(validateRecharge(raw, config), { ok: false, error }, raw);
  assert.deepEqual(validateRecharge('51', { ...config, maximumRechargePaise: 5_000 }), { ok: false, error: 'aboveMaximum' });
  assert.equal(formatInr(12_500_001), '₹1,25,000.01');
  assert.equal(formatInr(Number.MAX_SAFE_INTEGER), '₹9,00,71,99,25,47,409.91');
  assert.throws(() => formatInr(NaN), RangeError);
});

test('suggest only what covers the verified shortfall and policy minimum', () => {
  enablePreview();
  const config = getBillingConfig();
  assert.equal(suggestRecharge(null, config), null);
  assert.equal(suggestRecharge({ balancePaise: 0, requiredPaise: 0 }, config), null);
  assert.equal(suggestRecharge({ balancePaise: 25, requiredPaise: 100 }, { ...config, maximumRechargePaise: 4000 }), null);
  assert.deepEqual(suggestRecharge({ balancePaise: 2000, requiredPaise: 6000 }, config), {
    balancePaise: 2000, requiredPaise: 6000, missingPaise: 4000, rechargePaise: 5000, resultingBalancePaise: 7000,
  });
  assert.equal(suggestRecharge({ balancePaise: 0, requiredPaise: 8301 }, config).rechargePaise, 8301);
});

test('mock cases are separate, unresolved attempts cannot retry, late confirmation reconciles', async () => {
  enablePreview();
  const quote = developmentWalletQuote(5000);
  for (const [scenario, status, retrySafe] of [
    ['successful', 'successful', false], ['failed', 'failed', true], ['cancelled', 'cancelled', true],
    ['pending', 'pending', false], ['expired', 'expired', true], ['unknown', 'unknown', false],
    ['refunded', 'refunded', false], ['priceChanged', 'ready', true],
  ]) {
    const controller = createPaymentController(createDevelopmentPaymentAdapter(scenario));
    await controller.start(quote, scenario);
    assert.equal(controller.getSnapshot().status, status, scenario);
    assert.equal(controller.getSnapshot().retrySafe, retrySafe, scenario);
  }
  const late = createPaymentController(createDevelopmentPaymentAdapter('closedThenSuccessful'));
  await late.start(quote, 'one');
  assert.equal(late.getSnapshot().status, 'cancelled');
  assert.equal(late.getSnapshot().localCancellation, true);
  assert.equal(requiresReconciliation(late.getSnapshot()), true);
  await late.start(quote, 'duplicate');
  assert.equal(late.getSnapshot().attempt.key, 'one');
  await late.resume();
  assert.equal(late.getSnapshot().status, 'successful');
  const confirmed = late.getSnapshot();
  await late.resume();
  assert.equal(late.getSnapshot(), confirmed);
});

test('live needs persistence, and uncertain order creation recovers by idempotency key', async () => {
  let stored = null;
  let opened = 0;
  let created = 0;
  let recovered = false;
  const quote = {
    id: 'test-quote', kind: 'wallet', basePaise: 5000, chargesPaise: 100, totalPaise: 5100, source: 'server',
  };
  const persistence = {
    load: async () => stored,
    save: async (attempt) => { stored = attempt; },
    clear: async () => { stored = null; },
  };
  const adapter = {
    mode: 'live',
    async createOrder() { created++; throw new Error('Connection dropped after sending'); },
    async open() { opened++; return 'returned'; },
    async reconcile(attempt) {
      if (!recovered || attempt.key !== 'one') return null;
      return { status: 'successful', revision: 1, orderId: 'order', confirmedAmountPaise: 5100,
        walletCreditedPaise: 5000, walletBalancePaise: 5000 };
    },
  };
  assert.equal(createPaymentController(adapter).enabled, false);
  const original = createPaymentController(adapter, persistence);
  const first = original.start(quote, 'one');
  assert.equal(original.start(quote, 'two'), first);
  await first;
  assert.equal(original.getSnapshot().status, 'unknown');
  assert.equal(created, 1);
  assert.equal(opened, 0);

  recovered = true;
  const restarted = createPaymentController(adapter, persistence);
  await restarted.start(quote, 'new-key');
  assert.equal(created, 1);
  assert.equal(restarted.getSnapshot().status, 'successful');
  assert.equal(restarted.getSnapshot().attempt.key, 'one');
  await restarted.acknowledge();
  assert.equal(stored, null);
});

test('authoritative mismatch, missing wallet credit, and stale events do not grant success', async () => {
  const quote = {
    id: 'test-quote', kind: 'wallet', basePaise: 5000, chargesPaise: 100, totalPaise: 5100, source: 'server',
  };
  const outcomes = [
    { status: 'successful', revision: 1, orderId: 'wrong', confirmedAmountPaise: 5100 },
    { status: 'successful', revision: 2, orderId: 'one', confirmedAmountPaise: 5000 },
    { status: 'pending', revision: 3, orderId: 'one' },
    { status: 'successful', revision: 4, orderId: 'one', confirmedAmountPaise: 5100 },
    { status: 'successful', revision: 5, orderId: 'one', confirmedAmountPaise: 5100, walletCreditedPaise: 5000, walletBalancePaise: 5000 },
    { status: 'cancelled', revision: 3, orderId: 'one', noPayment: true, retrySafe: true },
    { status: 'refunded', revision: 6, orderId: 'one' },
  ];
  const controller = createPaymentController({
    mode: 'live', createOrder: async () => ({ state: 'created', order: { orderId: 'one' } }),
    open: async () => 'returned', reconcile: async () => outcomes.shift() ?? null,
  }, { load: async () => null, save: async () => {}, clear: async () => {} });
  await controller.start(quote, 'one');
  assert.equal(controller.getSnapshot().status, 'unknown');
  for (const status of ['unknown', 'pending', 'pending', 'successful', 'successful', 'refunded']) {
    await controller.resume();
    assert.equal(controller.getSnapshot().status, status);
  }
});

test('offline stays retry-safe and a confirmed payment awaiting benefits stays unresolved', async () => {
  enablePreview();
  const quote = developmentWalletQuote(5000);
  const offline = createPaymentController(createDevelopmentPaymentAdapter('offline'));
  await offline.start(quote, 'offline');
  assert.equal(offline.getSnapshot().issue, 'offline');
  assert.equal(offline.getSnapshot().attempt, undefined);

  const delayed = createPaymentController(createDevelopmentPaymentAdapter('creditPending'));
  await delayed.start(quote, 'credit-pending');
  const state = delayed.getSnapshot();
  assert.equal(state.status, 'processing');
  assert.equal(state.outcome.confirmedAmountPaise, quote.totalPaise);
  assert.equal(state.outcome.walletCreditedPaise, undefined);
  assert.equal(requiresReconciliation(state), true);
  await delayed.start(quote, 'duplicate');
  assert.equal(delayed.getSnapshot().attempt.key, 'credit-pending');
});

test('yearly saving is worked out from the two prices, or hidden', () => {
  enablePreview();
  const config = getBillingConfig();
  assert.deepEqual(yearlySaving(config), { perMonthPaise: 41_700, savedPaise: 98_900, percent: 16 });
  assert.equal(yearlySaving({ ...config, yearlyAmountPaise: null }), null);
  assert.deepEqual(yearlySaving({ ...config, yearlyAmountPaise: 700_000 }), { perMonthPaise: 58_400, savedPaise: 0, percent: 0 });
});

test('coins are part of the quote and never pay for a recharge', async () => {
  enablePreview();
  const quote = developmentMembershipQuote('yearly', 10_000);
  assert.equal(payablePaise(quote), 489_900);
  assert.equal(developmentMembershipQuote('monthly', 49_901), null);
  const c = createPaymentController(createDevelopmentPaymentAdapter());
  await c.start({ ...developmentWalletQuote(5000), walletAppliedPaise: 5000 }, 'self');
  assert.equal(c.getSnapshot().issue, 'quoteChanged');
  await c.start(quote, 'year', 'card');
  assert.equal(c.getSnapshot().status, 'successful');
  assert.equal(c.getSnapshot().attempt.method, 'card');
});

test('full price charged, or coins not debited, is not success', async () => {
  const quote = { id: 'q', kind: 'monthly', basePaise: 40000, chargesPaise: 0, totalPaise: 40000, walletAppliedPaise: 10000, source: 'server' };
  const ok = { status: 'successful', orderId: 'one', confirmedAmountPaise: 30000, walletDebitedPaise: 10000, membershipExpiresAt: '2027-02-01T00:00:00Z' };
  const outcomes = [{ ...ok, revision: 1, confirmedAmountPaise: 40000 }, { ...ok, revision: 2, walletDebitedPaise: undefined }, { ...ok, revision: 3 }];
  const c = createPaymentController({
    mode: 'live', createOrder: async () => ({ state: 'created', order: { orderId: 'one' } }),
    open: async () => 'returned', reconcile: async () => outcomes.shift() ?? null,
  }, { load: async () => null, save: async () => {}, clear: async () => {} });
  await c.start(quote, 'one');
  assert.equal(c.getSnapshot().status, 'unknown');
  await c.resume(); assert.equal(c.getSnapshot().status, 'unknown');
  await c.resume(); assert.equal(c.getSnapshot().status, 'successful');
});

test('only a final, retry-safe outcome is called failed or cancelled', async () => {
  const { paymentView } = await import('../src/billing/payment-view.ts');
  const view = (status, retrySafe = false, more = {}) => paymentView({ status, retrySafe, ...more });
  assert.equal(view('failed', true), 'failed'); assert.equal(view('failed'), 'pending');
  assert.equal(view('cancelled', true), 'cancelled'); assert.equal(view('cancelled'), 'pending');
  assert.equal(view('expired', true), 'cancelled'); assert.equal(view('expired'), 'pending');
  assert.equal(view('unknown'), 'unknown'); assert.equal(view('refunded'), 'refunded'); assert.equal(view('successful'), 'successful');
  assert.equal(view('processing'), 'processing'); assert.equal(view('processing', false, { outcome: {} }), 'pending', 'paid, credit not confirmed yet');
  assert.equal(paymentView({ status: 'ready', retrySafe: true }, true), 'processing'); assert.equal(paymentView({ status: 'ready', retrySafe: true, issue: 'offline' }, true), 'notice');
});

test('an interrupted demo payment is unknown until it is checked', async () => {
  const c = createPaymentController(createDevelopmentPaymentAdapter('interrupted'));
  await c.start(developmentWalletQuote(10_000), 'interrupted');
  assert.equal(c.getSnapshot().status, 'unknown'); assert.equal(c.getSnapshot().retrySafe, false);
  await c.resume(); assert.equal(c.getSnapshot().status, 'successful');
});
