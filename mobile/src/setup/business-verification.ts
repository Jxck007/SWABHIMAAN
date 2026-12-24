import type { SavedBusiness } from '../market/journey';

export type VerificationResult = 'approved' | 'not-confirmed' | 'unavailable';
export interface BusinessVerificationService {
  // A live provider must bind approval to the authenticated account and exact business revision.
  verify(profile: SavedBusiness, signal: AbortSignal): Promise<VerificationResult>;
}

export const businessReviewEnabled = __DEV__ && process.env.EXPO_PUBLIC_SWABHIMAAN_AUTH_PREVIEW === '1' &&
  (process.env.EXPO_PUBLIC_SWABHIMAAN_BUSINESS_TEST_FIXTURE === 'approved' || process.env.EXPO_PUBLIC_SWABHIMAAN_BUSINESS_TEST_FIXTURE === 'not-confirmed');

export const businessVerification: BusinessVerificationService = {
  async verify(profile, signal) {
    const apiBaseUrl = (process.env.EXPO_PUBLIC_API_URL ?? '').replace(/\/$/, '');
    if (apiBaseUrl && !signal.aborted) {
      try {
        const token = process.env.EXPO_PUBLIC_SWABHIMAAN_API_TOKEN;
        const res = await fetch(`${apiBaseUrl}/api/verification/business`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
          },
          body: JSON.stringify({ profile }),
          signal,
        });
        if (!res.ok) return 'unavailable';
        const data = (await res.json()) as { status?: string };
        if (data.status === 'approved' || data.status === 'not-confirmed') return data.status;
        return 'unavailable';
      } catch {
        return 'unavailable';
      }
    }

    const fixture = process.env.EXPO_PUBLIC_SWABHIMAAN_BUSINESS_TEST_FIXTURE;
    if (
      !__DEV__ ||
      process.env.EXPO_PUBLIC_SWABHIMAAN_AUTH_PREVIEW !== '1' ||
      signal.aborted ||
      (fixture !== 'approved' && fixture !== 'not-confirmed')
    ) {
      return 'unavailable';
    }
    await new Promise<void>((resolve) => setTimeout(resolve, 250));
    return signal.aborted ? 'unavailable' : fixture;
  },
};
