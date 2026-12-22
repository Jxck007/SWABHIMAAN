/** Account-scoped, authoritative Aadhaar verification read. No ID number or document is handled here. */
export interface IdentityVerificationService {
  read(signal: AbortSignal): Promise<'confirmed' | 'unconfirmed' | 'unavailable'>;
}

// Production remains fail-closed until an approved authenticated backend supplies this result.
// Test-only fixture: never interpreted as real verification or compiled into production behavior.
export const identityVerification: IdentityVerificationService = {
  async read(signal) {
    if (signal.aborted || !__DEV__ || process.env.EXPO_PUBLIC_SWABHIMAAN_AUTH_PREVIEW !== '1' ||
        process.env.EXPO_PUBLIC_SWABHIMAAN_IDENTITY_TEST_FIXTURE !== 'approved') return 'unavailable';
    return 'confirmed';
  },
};
