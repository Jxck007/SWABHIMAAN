import type { PaymentSnapshot } from './domain.ts';

/** What the person sees for a payment. 'notice' means that no payment was started, for example offline. */
export type PaymentView = 'processing' | 'successful' | 'cancelled' | 'failed' | 'pending' | 'refunded' | 'unknown' | 'notice';

/** A payment is only called failed, cancelled or expired when the outcome says that no money can still arrive. */
export function paymentView(payment: PaymentSnapshot, starting = false): PaymentView {
  switch (payment.status) {
    case 'ready': return starting && !payment.issue ? 'processing' : 'notice';
    case 'creatingOrder': case 'paymentOpened': return 'processing';
    case 'processing': return payment.outcome ? 'pending' : 'processing';
    case 'failed': return payment.retrySafe ? 'failed' : 'pending';
    case 'cancelled': case 'expired': return payment.retrySafe ? 'cancelled' : 'pending';
    default: return payment.status;
  }
}

/** How long "Payment successful" stays up, drawing included, before the coins or the membership arrive. */
export const confirmationHold = 1200;
