/** Checkout domain only. No provider SDK or client-side entitlement mutation. */
declare const __DEV__: boolean;

/** 'monthly' is the membership, whatever its period; the name is kept for saved attempts. */
export type PaymentKind = 'monthly' | 'wallet';
export type MembershipPeriod = 'monthly' | 'yearly';
export type PaymentMethod = 'upi' | 'card';
export type Renewal = 'oneTime' | 'automatic';
export type BillingConfig = Readonly<{
  source: 'unavailable' | 'development' | 'approved';
  monthlyAmountPaise: number | null;
  /** Null hides the yearly plan everywhere. */
  yearlyAmountPaise: number | null;
  /** Empty when the store or provider asks for the method on its own screen. */
  methods: readonly PaymentMethod[];
  /** Only when the backend can hold and debit coins together with the payment. */
  coinsTowardMembership: boolean;
  minimumRechargePaise: number | null;
  suggestedRechargePaise: readonly number[];
  maximumRechargePaise: number | null;
}>;

// Owner-approved display prices only; live totals must still come from a server or store quote.
const monthlyDisplayAmountPaise = 49_900;
const yearlyDisplayAmountPaise = 499_900;
export const syntheticBillingReview = false;
export const contactCoins = 25;
export const contactCoinPackPaise = 2_500;
export const coinsForPaise = (paise:number) => paise/100;

const unavailableConfig: BillingConfig = Object.freeze({
  source: 'unavailable',
  monthlyAmountPaise: monthlyDisplayAmountPaise,
  yearlyAmountPaise: yearlyDisplayAmountPaise,
  methods: Object.freeze([]),
  coinsTowardMembership: false,
  minimumRechargePaise: null,
  suggestedRechargePaise: Object.freeze([]),
  maximumRechargePaise: null,
});
const developmentConfig: BillingConfig = Object.freeze({
  source: 'development',
  monthlyAmountPaise: monthlyDisplayAmountPaise,
  yearlyAmountPaise: yearlyDisplayAmountPaise,
  methods: Object.freeze(['upi', 'card'] as const),
  coinsTowardMembership: true,
  minimumRechargePaise: 5_000,
  suggestedRechargePaise: Object.freeze([contactCoinPackPaise, 5_000, 10_000, 20_000]),
  maximumRechargePaise: null, // Never infer a policy/provider cap.
});

export function isDevelopmentBillingAvailable() {
  return syntheticBillingReview || (typeof __DEV__ !== 'undefined' && __DEV__ === true &&
    process.env.EXPO_PUBLIC_SWABHIMAAN_AUTH_PREVIEW === '1' &&
    process.env.EXPO_PUBLIC_SWABHIMAAN_BILLING_PREVIEW === '1');
}

/** Release builds have no fixture or live config; an approved backend must supply one. */
export function getBillingConfig(development = isDevelopmentBillingAvailable()): BillingConfig {
  return development && isDevelopmentBillingAvailable() ? developmentConfig : unavailableConfig;
}

const isPaise = (amount: number): boolean => Number.isSafeInteger(amount) && amount >= 0;

export const membershipPricePaise = (config: BillingConfig, period: MembershipPeriod) =>
  period === 'yearly' ? config.yearlyAmountPaise : config.monthlyAmountPaise;

/** What the yearly plan costs per month and saves, always worked out from the two prices. */
export function yearlySaving(config: BillingConfig) {
  const { monthlyAmountPaise: monthly, yearlyAmountPaise: yearly } = config;
  if (yearly == null || !isPaise(yearly) || yearly === 0) return null;
  const full = monthly == null ? 0 : monthly * 12, savedPaise = Math.max(0, full - yearly);
  // Whole rupees, rounded up, so the monthly figure never looks cheaper than it is.
  return { perMonthPaise: Math.ceil(yearly / 1200) * 100, savedPaise, percent: full ? Math.floor(savedPaise * 100 / full) : 0 };
}

/** Same day next month or next year; a missing day falls back to the last day of that month. */
export function membershipEnd(from: Date, period: MembershipPeriod): Date {
  const end = new Date(from), day = end.getUTCDate();
  end.setUTCDate(1);
  end.setUTCMonth(end.getUTCMonth() + (period === 'yearly' ? 12 : 1));
  const last = new Date(Date.UTC(end.getUTCFullYear(), end.getUTCMonth() + 1, 0)).getUTCDate();
  end.setUTCDate(Math.min(day, last));
  return end;
}

export function formatInr(paise: number, locale = 'en-IN'): string {
  if (!isPaise(paise)) throw new RangeError('Invalid paise');
  const fraction = paise % 100;
  const formatter = new Intl.NumberFormat(locale, {
    style: 'currency', currency: 'INR', minimumFractionDigits: fraction ? 2 : 0,
    maximumFractionDigits: 2,
  });
  const whole = Math.floor(paise / 100);
  if (!fraction) return formatter.format(whole);
  const exact = new Intl.NumberFormat(locale, { minimumIntegerDigits: 2, useGrouping: false }).format(fraction);
  return formatter.formatToParts(whole).map((part) => part.type === 'fraction' ? exact : part.value).join('');
}

export type RechargeError = 'empty' | 'negative' | 'invalid' | 'precision' | 'tooLarge' | 'belowMinimum' | 'aboveMaximum' | 'unavailable';
export type RechargeResult = { ok: true; paise: number } | { ok: false; error: RechargeError };

function normalizeDigits(raw: string) {
  return raw.replace(/[०-९௦-௯０-９]/g, (digit) =>
    String(digit.charCodeAt(0) - (digit >= '０' ? 0xff10 : digit >= '௦' ? 0x0be6 : 0x0966)));
}

/** Understand standard INR pastes, not arbitrary punctuation or scientific notation. */
export function validateRecharge(raw: string, config: BillingConfig): RechargeResult {
  const amount = normalizeDigits(raw).trim().replace(/^(?:₹|INR)\s*/i, '');
  if (!amount) return { ok: false, error: 'empty' };
  if (/^[-−]/.test(amount)) return { ok: false, error: 'negative' };
  if (!/^[0-9,]+(?:\.[0-9]*)?$/.test(amount)) return { ok: false, error: 'invalid' };
  const [whole, fraction = ''] = amount.split('.');
  if (fraction.length > 2) return { ok: false, error: 'precision' };
  if (!/^(?:[0-9]+|[0-9]{1,3}(?:,[0-9]{3})+|[0-9]{1,2}(?:,[0-9]{2})*,[0-9]{3})$/.test(whole))
    return { ok: false, error: 'invalid' };
  const paise = Number(whole.replaceAll(',', '')) * 100 + Number(fraction.padEnd(2, '0'));
  if (!isPaise(paise)) return { ok: false, error: 'tooLarge' };
  if (config.source==='development'&&paise===contactCoinPackPaise) return {ok:true,paise};
  if (config.minimumRechargePaise == null) return { ok: false, error: 'unavailable' };
  if (paise === 0 || paise < config.minimumRechargePaise) return { ok: false, error: 'belowMinimum' };
  if (config.maximumRechargePaise != null && paise > config.maximumRechargePaise)
    return { ok: false, error: 'aboveMaximum' };
  return { ok: true, paise };
}

export type WalletShortfall = Readonly<{ balancePaise: number; requiredPaise: number }>;
export type RechargeSuggestion = WalletShortfall & Readonly<{
  missingPaise: number; rechargePaise: number; resultingBalancePaise: number;
}>;

/** Call only with a confirmed balance and a verified required amount. Never starts checkout. */
export function suggestRecharge(context: WalletShortfall | null, config: BillingConfig): RechargeSuggestion | null {
  if (!context || config.minimumRechargePaise == null || !isPaise(context.balancePaise) ||
      !isPaise(context.requiredPaise) || context.balancePaise >= context.requiredPaise) return null;
  const missingPaise = context.requiredPaise - context.balancePaise;
  const rechargePaise = Math.max(missingPaise, config.minimumRechargePaise);
  if (config.maximumRechargePaise != null && rechargePaise > config.maximumRechargePaise) return null;
  const resultingBalancePaise = context.balancePaise + rechargePaise;
  if (!isPaise(resultingBalancePaise)) return null;
  return { ...context, missingPaise, rechargePaise, resultingBalancePaise };
}

export type WalletBalance =
  | { state: 'notEnabled' | 'loading' | 'unavailable' }
  | { state: 'confirmed'; balancePaise: number };
export type WalletTransaction = Readonly<{
  id: string;
  occurredAt: string;
  amountPaise: number;
  status: 'pending' | 'successful' | 'failed' | 'cancelled' | 'refunded';
  reference?: string;
}>;
export type WalletHistory =
  | { state: 'loading' | 'unavailable' }
  | { state: 'confirmed'; transactions: readonly WalletTransaction[] };

export type PaymentStatus =
  | 'ready' | 'creatingOrder' | 'paymentOpened' | 'processing' | 'successful'
  | 'failed' | 'cancelled' | 'pending' | 'expired' | 'unknown' | 'refunded';
type ConfirmedStatus = 'processing' | 'successful' | 'failed' | 'cancelled' | 'pending' | 'expired' | 'refunded';

export type PaymentQuote = Readonly<{
  id: string;
  kind: PaymentKind;
  basePaise: number;
  chargesPaise: number;
  /** Price with charges, before coins. */
  totalPaise: number;
  /** Coins that pay part or all of a membership. Never set on a wallet recharge. */
  walletAppliedPaise?: number;
  period?: MembershipPeriod;
  source: 'development' | 'server';
  expiresAt?: string;
  validity?: string;
  renewal?: Renewal;
  termsVersion?: string;
}>;

export function developmentWalletQuote(amountPaise: number): PaymentQuote | null {
  if (!isDevelopmentBillingAvailable() || !isPaise(amountPaise) || (amountPaise !== contactCoinPackPaise && amountPaise < developmentConfig.minimumRechargePaise!))
    return null;
  return {
    id: 'development-wallet-' + amountPaise, kind: 'wallet', source: 'development',
    basePaise: amountPaise, chargesPaise: 0, totalPaise: amountPaise,
  };
}

/** `coinsPaise` is what the person chose to use; it is part of the order, not a later adjustment. */
export function developmentMembershipQuote(period: MembershipPeriod = 'monthly', coinsPaise = 0): PaymentQuote | null {
  const amount = membershipPricePaise(developmentConfig, period);
  if (!isDevelopmentBillingAvailable() || amount == null || !isPaise(coinsPaise) || coinsPaise > amount) return null;
  return {
    id: ['development', period, amount, coinsPaise].join('-'), kind: 'monthly', period, source: 'development',
    basePaise: amount, chargesPaise: 0, totalPaise: amount, walletAppliedPaise: coinsPaise, renewal: 'oneTime',
  };
}

/** The money the payment provider collects: the total less the coins used. */
export const payablePaise = (quote: PaymentQuote) => quote.totalPaise - (quote.walletAppliedPaise ?? 0);

function validQuote(quote: PaymentQuote) {
  const coins = quote.walletAppliedPaise ?? 0;
  return Boolean(quote.id) && isPaise(quote.basePaise) && isPaise(quote.chargesPaise) && isPaise(quote.totalPaise) &&
    quote.totalPaise > 0 && quote.basePaise + quote.chargesPaise === quote.totalPaise &&
    isPaise(coins) && coins <= quote.totalPaise && (coins === 0 || quote.kind === 'monthly') &&
    !(quote.expiresAt && !(Date.parse(quote.expiresAt) > Date.now()));
}

export type PaymentOutcome = Readonly<{
  orderId: string;
  revision: number;
  status: ConfirmedStatus;
  retrySafe?: boolean;
  noPayment?: boolean;
  reference?: string;
  confirmedAmountPaise?: number;
  walletCreditedPaise?: number;
  walletBalancePaise?: number;
  /** Coins taken for a membership; must match the quote before it counts as paid. */
  walletDebitedPaise?: number;
  membershipExpiresAt?: string;
  failureCode?: 'provider' | 'declined' | 'priceChanged' | 'alreadyActive' | 'notAvailable';
}>;
export type PaymentOrder = Readonly<{ orderId: string }>;
export type PaymentAttempt = Readonly<{ key: string; quote: PaymentQuote; method?: PaymentMethod; orderId?: string }>;
export type PaymentSnapshot = Readonly<{
  status: PaymentStatus;
  attempt?: PaymentAttempt;
  outcome?: PaymentOutcome;
  retrySafe: boolean;
  localCancellation?: boolean;
  issue?: 'unavailable' | 'quoteChanged' | 'offline' | 'unknown' | 'persistence';
}>;
export type OrderCreation =
  | { state: 'created'; order: PaymentOrder }
  | { state: 'rejected'; reason: 'quoteChanged' | 'unavailable' | 'offline' };

export interface PaymentAdapter {
  readonly mode: 'development' | 'live';
  /**
   * Live adapter must use a backend, binding idempotency key to account and quote.
   * Return 'rejected' only when no order can exist. Throw when that is not known, so the attempt is kept and reconciled.
   */
  createOrder(quote: PaymentQuote, idempotencyKey: string, method?: PaymentMethod): Promise<OrderCreation>;
  /** UI-only hint. A provider return or local close never proves payment or no payment. */
  open(order: PaymentOrder): Promise<'returned' | 'closed'>;
  /** Must resolve the persisted attempt by key even if creation timed out before receiving orderId. */
  reconcile(attempt: PaymentAttempt): Promise<PaymentOutcome | null>;
}
export interface PaymentPersistence {
  load(): Promise<PaymentAttempt | null>;
  save(attempt: PaymentAttempt): Promise<void>;
  clear(attempt: PaymentAttempt): Promise<void>;
}
const initial: PaymentSnapshot = Object.freeze({ status: 'ready', retrySafe: true });
export function requiresReconciliation(state: PaymentSnapshot): boolean {
  return !state.retrySafe && state.status !== 'successful' && state.status !== 'refunded';
}

/** Adapter is unconnected in production today. There is deliberately no default live or mock adapter. */
export function createPaymentController(adapter: PaymentAdapter | null, persistence?: PaymentPersistence) {
  let state = initial;
  let running: Promise<void> | undefined;
  const listeners = new Set<() => void>();
  const usable = !!adapter && (adapter.mode === 'development' ? isDevelopmentBillingAvailable() : !!persistence);

  const update = (next: PaymentSnapshot) => {
    state = next;
    listeners.forEach((listener) => listener());
  };
  const run = (action: () => Promise<void>) => {
    if (running) return running;
    const pending = Promise.resolve().then(action);
    running = pending;
    void pending.then(() => { running = undefined; }, () => { running = undefined; });
    return pending;
  };
  const applyOutcome = (attempt: PaymentAttempt, outcome: PaymentOutcome | null) => {
    if (!outcome || (attempt.orderId && outcome.orderId !== attempt.orderId) || !outcome.orderId ||
      !Number.isSafeInteger(outcome.revision) || outcome.revision < 0) return false;
    const previous = state.outcome;
    if (previous && (previous.orderId !== outcome.orderId || outcome.revision <= previous.revision)) return false;
    if (previous?.status === 'refunded' && outcome.status !== 'refunded') return false;
    if (previous?.status === 'successful' && outcome.status !== 'successful' && outcome.status !== 'refunded') return false;
    if (outcome.status === 'successful') {
      if (outcome.confirmedAmountPaise !== payablePaise(attempt.quote)) return false;
      if ((outcome.walletDebitedPaise ?? 0) !== (attempt.quote.walletAppliedPaise ?? 0)) return false;
      if (attempt.quote.source === 'server') {
        const walletReady = outcome.walletCreditedPaise === attempt.quote.basePaise &&
          typeof outcome.walletBalancePaise === 'number' && isPaise(outcome.walletBalancePaise);
        const membershipReady = Boolean(outcome.membershipExpiresAt) &&
          Number.isFinite(Date.parse(outcome.membershipExpiresAt ?? ''));
        if (attempt.quote.kind === 'wallet' ? !walletReady : !membershipReady) return false;
      }
    }
    const retrySafe = outcome.retrySafe === true && Boolean(outcome.noPayment) &&
      ['failed', 'cancelled', 'expired'].includes(outcome.status);
    update({ status: outcome.status, attempt: { ...attempt, orderId: outcome.orderId }, outcome, retrySafe });
    return true;
  };
  async function reconcile(attempt: PaymentAttempt, closed = false) {
    try {
      if (applyOutcome(attempt, (await adapter?.reconcile(attempt)) ?? null)) return;
    } catch {
      // A failed status query is not evidence of a failed payment.
    }
    if (state.outcome) return; // Never replace known newer status with an older response or timeout.
    update({
      status: closed ? 'cancelled' : 'unknown', attempt, retrySafe: false,
      localCancellation: closed || state.localCancellation, issue: 'unknown',
    });
  }

  return {
    enabled: usable,
    getSnapshot: () => state,
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => { listeners.delete(listener); };
    },
    start(quote: PaymentQuote, idempotencyKey: string, method?: PaymentMethod): Promise<void> {
      if (running) return running;
      if (!state.retrySafe) return Promise.resolve();
      if (!usable || !adapter || (adapter.mode === 'development') !== (quote.source === 'development')) {
        update({ status: 'ready', retrySafe: true, issue: 'unavailable' });
        return Promise.resolve();
      }
      if (!idempotencyKey || !validQuote(quote)) {
        update({ status: 'ready', retrySafe: true, issue: 'quoteChanged' });
        return Promise.resolve();
      }
      if (state.attempt?.key === idempotencyKey) return Promise.resolve();
      const attempt: PaymentAttempt = { key: idempotencyKey, quote, ...(method ? { method } : {}) };
      return run(async () => {
        if (persistence) {
          try {
            const saved = await persistence.load();
            if (saved && saved.key !== state.attempt?.key) {
              await reconcile(saved);
              return;
            }
          } catch {
            update({ status: 'unknown', retrySafe: false, issue: 'persistence' });
            return;
          }
        }
        update({ status: 'creatingOrder', attempt, retrySafe: false });
        try { await persistence?.save(attempt); }
        catch { update({ status: 'ready', retrySafe: true, issue: 'persistence' }); return; }
        let known = attempt;
        try {
          const result = await adapter.createOrder(quote, idempotencyKey, method);
          if (result.state === 'rejected') {
            try { await persistence?.clear(attempt); }
            catch { update({ status: 'unknown', attempt, retrySafe: false, issue: 'persistence' }); return; }
            update({ status: 'ready', retrySafe: true, issue: result.reason });
            return;
          }
          if (!result.order.orderId) throw new Error('Missing order ID');
          known = { ...attempt, orderId: result.order.orderId };
          await persistence?.save(known);
          if (payablePaise(quote) === 0) {
            // Coins cover everything: there is no money to collect, only a confirmation to wait for.
            update({ status: 'processing', attempt: known, retrySafe: false });
            await reconcile(known);
            return;
          }
          update({ status: 'paymentOpened', attempt: known, retrySafe: false });
          const callback = await adapter.open(result.order);
          if (callback !== 'closed') update({ status: 'processing', attempt: known, retrySafe: false });
          await reconcile(known, callback === 'closed');
        } catch {
          await reconcile(known);
        }
      });
    },
    resume(): Promise<void> {
      if (!usable) return Promise.resolve();
      return run(async () => {
        let attempt = state.attempt;
        if (!attempt && persistence) {
          try { attempt = (await persistence.load()) ?? undefined; }
          catch { update({ status: 'unknown', retrySafe: false, issue: 'persistence' }); return; }
        }
        if (attempt) await reconcile(attempt, state.localCancellation);
      });
    },
    /** UI may navigate back while pending, but must not clear the tracked payment. */
    reset(): Promise<void> {
      if (running || !state.retrySafe) return Promise.resolve();
      return run(async () => {
        try { if (state.attempt) await persistence?.clear(state.attempt); }
        catch { update({ ...state, retrySafe: false, issue: 'persistence' }); return; }
        update(initial);
      });
    },
    /** Success/refund can be dismissed only after the caller refreshes backend projections. */
    acknowledge(): Promise<void> {
      if (running || (state.status !== 'successful' && state.status !== 'refunded')) return Promise.resolve();
      return run(async () => {
        try { if (state.attempt) await persistence?.clear(state.attempt); }
        catch { return; }
        update(initial);
      });
    },
  };
}

export type DevelopmentScenario =
  | 'successful' | 'failed' | 'cancelled' | 'pending' | 'expired' | 'unknown'
  | 'refunded' | 'closedThenSuccessful' | 'priceChanged' | 'offline' | 'activationPending' | 'creditPending' | 'interrupted';

/** Never use this adapter to mutate the app's wallet, ledger, or membership. */
export function createDevelopmentPaymentAdapter(scenario: DevelopmentScenario | (()=>DevelopmentScenario) = 'successful'): PaymentAdapter | null {
  if (!isDevelopmentBillingAvailable()) return null;
  const orders = new Map<string, PaymentAttempt>();
  const checks = new Map<string, number>();
  const choices = new Map<string, DevelopmentScenario>();
  const current=()=>typeof scenario==='function'?scenario():scenario;
  return {
    mode: 'development',
    async createOrder(quote, key) {
      if (quote.source !== 'development') return { state: 'rejected', reason: 'unavailable' };
      const scenario=current();
      if (scenario === 'offline') return { state: 'rejected', reason: 'offline' };
      if (scenario === 'priceChanged') return { state: 'rejected', reason: 'quoteChanged' };
      const orderId = 'DEV-' + key;
      if (!orders.has(key)) {orders.set(key, { key, quote, orderId });choices.set(orderId, scenario);}
      return { state: 'created', order: { orderId } };
    },
    async open(order) {
      const scenario=choices.get(order.orderId)??current();
      return scenario === 'cancelled' || scenario === 'closedThenSuccessful' ? 'closed' : 'returned';
    },
    async reconcile(attempt) {
      const order = orders.get(attempt.key);
      const scenario=choices.get(order?.orderId??'')??current();
      if (!order?.orderId || scenario === 'unknown' || scenario === 'priceChanged' || scenario === 'offline') return null;
      const check = (checks.get(order.key) ?? 0) + 1;
      checks.set(order.key, check);
      if ((scenario === 'closedThenSuccessful' || scenario === 'interrupted') && check === 1) return null;
      const updatingBenefits = scenario === 'activationPending' || scenario === 'creditPending';
      // Allow demo "pending" to show pending on submit and confirm on "Check status".
      const resolvedPending = scenario === 'pending' && check >= 2;
      const status = updatingBenefits ? 'processing' : scenario === 'closedThenSuccessful' || scenario === 'interrupted' || resolvedPending ? 'successful' : scenario;
      const noPayment = status === 'failed' || status === 'expired' || status === 'cancelled';
      const revision = resolvedPending ? 2 : 1;
      return {
        orderId: order.orderId, revision, status, noPayment, retrySafe: noPayment,
        reference: order.orderId,
        failureCode: status === 'failed' ? 'declined' : undefined,
        confirmedAmountPaise: status === 'successful' || status === 'refunded' || updatingBenefits ? payablePaise(order.quote) : undefined,
        walletDebitedPaise: status === 'successful' ? order.quote.walletAppliedPaise : undefined,
        membershipExpiresAt: status === 'successful' && order.quote.kind === 'monthly'
          ? membershipEnd(new Date(), order.quote.period ?? 'monthly').toISOString() : undefined,
        walletCreditedPaise: status === 'successful' && order.quote.kind === 'wallet' ? order.quote.basePaise : undefined,
      };
    },
  };
}
