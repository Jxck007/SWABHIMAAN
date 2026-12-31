import { contactCoinPackPaise, coinsForPaise, type WalletBalance } from './domain.ts';
import type { Membership } from '../profile/benefits';

export type PassState = 'none' | 'available' | 'used';
export type ContactWay = 'membership' | 'ticket' | 'coins' | 'verify' | 'plans';
export type EntitlementInput = {
  verified: boolean;
  membership?: Membership;
  pass: PassState;
  wallet: WalletBalance;
  now?: number;
};

/** Expired, malformed or missing expiry dates never grant an active membership. */
export function membershipStatus(membership?: Membership, now = Date.now()): Membership['status'] {
  if (!membership) return 'none';
  if (membership.status === 'active' && !(Date.parse(membership.expires ?? '') > now)) return 'expired';
  return membership.status;
}

/** The same policy drives the unlock, bid, checkout and all display surfaces. */
export function entitlements(input: EntitlementInput) {
  const status = membershipStatus(input.membership, input.now);
  const active = status === 'active';
  const hasPass = input.pass === 'available';
  const walletPaise = input.wallet.state === 'confirmed' && Number.isSafeInteger(input.wallet.balancePaise)
    && input.wallet.balancePaise >= 0 ? input.wallet.balancePaise : null;
  const enough = walletPaise != null && walletPaise >= contactCoinPackPaise;
  const way: ContactWay = !input.verified ? 'verify' : active ? 'membership' : hasPass ? 'ticket' : enough ? 'coins' : 'plans';
  const coinState = walletPaise == null ? 'unknown' : walletPaise === 0 ? 'empty' : active ? 'saved' : hasPass ? 'afterPass'
    : enough ? 'ready' : walletPaise > 0 ? 'shortfall' : 'empty';
  return {
    status, active, way, period: input.membership?.period ?? 'monthly', canBid: way !== 'plans' && way !== 'verify',
    pass: hasPass ? (active ? 'saved' : 'ready') : input.pass,
    coinState, walletPaise, coins: walletPaise == null ? null : coinsForPaise(walletPaise),
    missingCoins: walletPaise == null ? null : Math.max(0, coinsForPaise(contactCoinPackPaise - walletPaise)),
  } as const;
}

export type Entitlements = ReturnType<typeof entitlements>;
