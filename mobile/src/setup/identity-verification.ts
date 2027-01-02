/** `confirmed` only ever comes from the server's own answer, never from a redirect back into the app. */
export type IdentityResult = 'confirmed' | 'declined' | 'interrupted' | 'pending' | 'not-confirmed' | 'unavailable';
export const sandboxOutcomes: readonly IdentityResult[] = ['confirmed', 'declined', 'interrupted', 'pending', 'not-confirmed', 'unavailable'];

/** DigiLocker consent, confirmed by our server for the signed-in account. The app never takes an
 * Aadhaar number or a document image. `sandbox` picks the simulated answer and is ignored outside the sandbox. */
export interface IdentityVerificationService {
  verify(signal: AbortSignal, sandbox?: IdentityResult): Promise<IdentityResult>;
}

export const identityReviewEnabled = __DEV__ &&
  process.env.EXPO_PUBLIC_SWABHIMAAN_AUTH_PREVIEW === '1' &&
  (process.env.EXPO_PUBLIC_SWABHIMAAN_IDENTITY_TEST_FIXTURE === 'approved' ||
    process.env.EXPO_PUBLIC_SWABHIMAAN_IDENTITY_TEST_FIXTURE === 'not-confirmed');

/** Set to true only when a real, approved identity provider answers verify(). */
export const identityProviderConnected: boolean = false;

// No DigiLocker provider is connected: only the marked sandbox can answer.
export const identityVerification: IdentityVerificationService = {
  async verify(signal, sandbox) {
    if (!__DEV__ || process.env.EXPO_PUBLIC_SWABHIMAAN_AUTH_PREVIEW !== '1' || signal.aborted) return 'unavailable';
    const fixture = process.env.EXPO_PUBLIC_SWABHIMAAN_IDENTITY_TEST_FIXTURE;
    if (fixture !== 'approved' && fixture !== 'not-confirmed') return 'unavailable';
    await new Promise<void>(resolve => setTimeout(resolve, 250));
    if (signal.aborted) return 'unavailable';
    return sandbox ?? (fixture === 'not-confirmed' ? 'not-confirmed' : 'confirmed');
  },
};
