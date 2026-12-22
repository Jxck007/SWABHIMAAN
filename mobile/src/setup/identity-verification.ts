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

// No real identity provider connected. Preview accepts no Aadhaar numbers or documents.
export const identityVerification: IdentityVerificationService = {
  async verify(signal) {
    if (!identityReviewEnabled || signal.aborted) return 'unavailable';
    const fixture = process.env.EXPO_PUBLIC_SWABHIMAAN_IDENTITY_TEST_FIXTURE;
    await new Promise<void>(resolve => setTimeout(resolve, 250));
    return signal.aborted ? 'unavailable' : fixture === 'approved' ? 'confirmed' : 'not-confirmed';
  },
};
