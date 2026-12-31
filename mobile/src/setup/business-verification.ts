import type { SavedBusiness } from '../market/journey';

export type VerificationResult = 'approved' | 'not-confirmed' | 'unavailable';
export interface BusinessVerificationService {
  // A live provider must bind approval to the authenticated account and exact business revision.
  verify(profile: SavedBusiness, signal: AbortSignal): Promise<VerificationResult>;
}

export const businessReviewEnabled = __DEV__ && process.env.EXPO_PUBLIC_SWABHIMAAN_AUTH_PREVIEW === '1';

/** Without a verification API every approval comes from a local sample check. */
export const sampleBusinessCheck = !process.env.EXPO_PUBLIC_API_URL;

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

    if (process.env.EXPO_PUBLIC_SWABHIMAAN_AUTH_PREVIEW !== '1' || signal.aborted) {
      return 'unavailable';
    }
    const fixture = process.env.EXPO_PUBLIC_SWABHIMAAN_BUSINESS_TEST_FIXTURE;
    if (!__DEV__ && fixture !== 'approved' && fixture !== 'not-confirmed') {
      return 'unavailable';
    }
    const valid = Boolean(profile.name?.trim() && profile.market?.trim() && profile.location?.address?.line?.trim());
    await new Promise<void>((resolve) => setTimeout(resolve, 250));
    if (signal.aborted) return 'unavailable';
    if (fixture === 'not-confirmed') return 'not-confirmed';
    if (fixture === 'approved') return 'approved';
    return valid ? 'approved' : 'not-confirmed';
  },
};
