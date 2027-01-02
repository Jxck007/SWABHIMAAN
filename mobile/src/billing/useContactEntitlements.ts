import { useCallback, useSyncExternalStore } from 'react';
import type { WorkspaceJourney } from '../market/journey';
import type { TradingRole } from '../onboarding/copy';
import { entitlements } from './entitlements';
import { getReviewLedger, subscribeReviewLedger } from './review-ledger';
import { useEntitlementNow } from './useEntitlementNow';

/** What pays for the next contact in the open workspace: one pass and one ledger for the whole account. */
export function useContactEntitlements(role: TradingRole, journey: WorkspaceJourney) {
  const read = useCallback(() => getReviewLedger(role), [role]);
  const ledger = useSyncExternalStore(subscribeReviewLedger, read, read);
  const now = useEntitlementNow(ledger.membership?.expires);
  const decision = entitlements({
    now,
    membership: ledger.membership,
    pass: journey.reward,
    wallet: ledger.transactions.some(t => t.kind === 'recharge')
      ? { state: 'confirmed', balancePaise: ledger.walletPaise } : { state: 'notEnabled' },
    verified: journey.businessVerified && journey.aadhaarIdentityConfirmed === true,
  });
  return { ledger, decision };
}
