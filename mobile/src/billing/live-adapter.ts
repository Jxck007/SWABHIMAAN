import AsyncStorage from '@react-native-async-storage/async-storage';
import type {
  OrderCreation,
  PaymentAdapter,
  PaymentAttempt,
  PaymentMethod,
  PaymentOutcome,
  PaymentPersistence,
  PaymentQuote,
} from './domain';

const ATTEMPT_KEY_PREFIX = 'swabhimaan.billing.attempt.v1.';

/**
 * Persists only the active payment attempt reference (idempotency key, quote, orderId)
 * scoped by signed-in account. Never stores card, bank, UPI, or provider secrets.
 */
export function createAsyncStoragePaymentPersistence(accountScope: string): PaymentPersistence {
  const safeScope = accountScope.trim() || 'anonymous';
  const storageKey = `${ATTEMPT_KEY_PREFIX}${safeScope}`;
  return {
    async load() {
      const raw = await AsyncStorage.getItem(storageKey);
      if (!raw) return null;
      const parsed = JSON.parse(raw) as Partial<PaymentAttempt>;
      if (!parsed?.key || !parsed?.quote?.id) return null;
      return parsed as PaymentAttempt;
    },
    async save(attempt) {
      await AsyncStorage.setItem(storageKey, JSON.stringify(attempt));
    },
    async clear(attempt) {
      const current = await AsyncStorage.getItem(storageKey);
      if (!current) return;
      const parsed = JSON.parse(current) as Partial<PaymentAttempt>;
      if (parsed?.key === attempt.key) {
        await AsyncStorage.removeItem(storageKey);
      }
    },
  };
}

export interface LivePaymentAdapterOptions {
  apiBaseUrl?: string;
  authToken?: string;
  openProviderCheckout?: (orderId: string) => Promise<'returned' | 'closed'>;
}

/**
 * Server-authoritative PaymentAdapter boundary.
 * Returns null unless an API base URL is explicitly configured so production builds fail closed.
 */
export function createLivePaymentAdapter(
  options: LivePaymentAdapterOptions = {}
): PaymentAdapter | null {
  const baseUrl = (options.apiBaseUrl ?? process.env.EXPO_PUBLIC_API_URL ?? '').replace(/\/$/, '');
  if (!baseUrl) return null;

  const headers = (extra?: Record<string, string>): Record<string, string> => ({
    'Content-Type': 'application/json',
    ...(options.authToken ? { Authorization: `Bearer ${options.authToken}` } : {}),
    ...(extra ?? {}),
  });

  return {
    mode: 'live',
    async createOrder(quote: PaymentQuote, idempotencyKey: string, method?: PaymentMethod): Promise<OrderCreation> {
      if (quote.source !== 'server') {
        return { state: 'rejected', reason: 'unavailable' };
      }
      // A dropped connection is left to throw: the server may already hold this order,
      // so the attempt must be looked up by its key instead of being started again.
      const res = await fetch(`${baseUrl}/api/billing/orders`, {
        method: 'POST',
        headers: headers({ 'Idempotency-Key': idempotencyKey }),
        body: JSON.stringify({ quote, idempotencyKey, method }),
      });
      if (res.status === 409) return { state: 'rejected', reason: 'quoteChanged' };
      if (res.status >= 400 && res.status < 500 && res.status !== 408) return { state: 'rejected', reason: 'unavailable' };
      if (!res.ok) throw new Error('Order state unknown');
      const data = (await res.json()) as { orderId?: string };
      if (!data.orderId) throw new Error('Missing order ID');
      return { state: 'created', order: { orderId: data.orderId } };
    },
    async open(order) {
      if (options.openProviderCheckout) {
        return options.openProviderCheckout(order.orderId);
      }
      // Without an approved provider checkout SDK, close immediately and reconcile server state.
      return 'closed';
    },
    async reconcile(attempt: PaymentAttempt): Promise<PaymentOutcome | null> {
      try {
        const res = await fetch(
          `${baseUrl}/api/billing/orders/${encodeURIComponent(attempt.key)}`,
          { method: 'GET', headers: headers() }
        );
        if (!res.ok) return null;
        return (await res.json()) as PaymentOutcome;
      } catch {
        return null;
      }
    },
  };
}
