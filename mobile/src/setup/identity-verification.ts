export type IdentityResult = 'confirmed' | 'not-confirmed' | 'unavailable';

/** Future trusted backend verifies Aadhaar identity for the authenticated account.
 * The client never accepts document syntax or a phone OTP as identity proof. */
export interface IdentityVerificationService {
  verify(signal: AbortSignal): Promise<IdentityResult>;
}

export const identityReviewEnabled = __DEV__ &&
  process.env.EXPO_PUBLIC_SWABHIMAAN_AUTH_PREVIEW === '1' &&
  (process.env.EXPO_PUBLIC_SWABHIMAAN_IDENTITY_TEST_FIXTURE === 'approved' ||
    process.env.EXPO_PUBLIC_SWABHIMAAN_IDENTITY_TEST_FIXTURE === 'not-confirmed');

/** Set to true only when a real, approved identity provider answers verify(). */
export const identityProviderConnected: boolean = false;

// No real identity provider connected. Preview accepts no Aadhaar numbers or documents.
export const identityVerification: IdentityVerificationService = {
  async verify(signal) {
    if (!__DEV__ || process.env.EXPO_PUBLIC_SWABHIMAAN_AUTH_PREVIEW !== '1' || signal.aborted) return 'unavailable';
    const fixture = process.env.EXPO_PUBLIC_SWABHIMAAN_IDENTITY_TEST_FIXTURE;
    if (fixture !== 'approved' && fixture !== 'not-confirmed') return 'unavailable';
    await new Promise<void>(resolve => setTimeout(resolve, 250));
    if (signal.aborted) return 'unavailable';
    return fixture === 'not-confirmed' ? 'not-confirmed' : 'confirmed';
  },
};
