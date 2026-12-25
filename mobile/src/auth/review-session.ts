/** The isolated public web review has one synthetic identity and no live actions.
 * Preserve only its tab-scoped access marker across browser document navigation.
 * Production builds never opt into this storage. This is not a real credential,
 * and never restores business/identity verification or an entitlement. */
export const reviewSessionKey = 'swabhimaan.public-review.session.v1';
const syntheticPhone = '+919000000005';
const marker = 'synthetic-review-v1';
export type ReviewStorage = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;
export function readReviewSession(enabled: boolean, storage: ReviewStorage | null): boolean {
  if (!enabled || !storage) return false;
  try { return storage.getItem(reviewSessionKey) === marker; } catch { return false; }
}
export function rememberReviewSession(enabled: boolean, storage: ReviewStorage | null, verifiedPhone: string | undefined) {
  if (!enabled || !storage || verifiedPhone !== syntheticPhone) return;
  try { storage.setItem(reviewSessionKey, marker); } catch { /* access remains in memory */ }
}
export function clearReviewSession(enabled: boolean, storage: ReviewStorage | null) {
  if (!enabled || !storage) return;
  try { storage.removeItem(reviewSessionKey); } catch { /* access remains in memory */ }
}
