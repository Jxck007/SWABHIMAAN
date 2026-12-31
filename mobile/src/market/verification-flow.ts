/** Which checks the person asked for. Set by the button they tapped, never guessed from what is unfinished. */
export type VerificationFlow = 'business' | 'aadhaar' | 'combined';
export type VerificationStep = 'business' | 'aadhaar';

/** What happens after one check is confirmed. A combined run celebrates once, when both are confirmed. */
export function afterConfirmed(flow: VerificationFlow | undefined, step: VerificationStep,
  confirmed: { business: boolean; aadhaar: boolean }): VerificationStep | 'celebrate' {
  if (flow !== 'combined') return 'celebrate';
  if (step === 'business') return confirmed.aadhaar ? 'celebrate' : 'aadhaar';
  return confirmed.business ? 'celebrate' : 'business';
}
