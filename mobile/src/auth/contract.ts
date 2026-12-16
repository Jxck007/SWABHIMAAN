/** Auth service boundary. OTP validity, expiry, delivery, and post-verification routing belong to the service. */
export type PhoneAuthFailure =
  | { kind: 'invalidCode' | 'expiredCode' | 'network' | 'unknown' }
  | { kind: 'rateLimited'; retryAtMs: number };

export type Challenge = {
  /** Opaque server-issued handle; keep it in memory, not ordinary persistent storage. */
  id: string;
  resendAtMs: number;
  expiresAtMs: number;
};

type Result<T> = { ok: true; data: T } | { ok: false; error: PhoneAuthFailure };

export interface PhoneAuthService {
  requestCode(phoneE164: string, signal?: AbortSignal): Promise<Result<Challenge>>;
  resendCode(challengeId: string, signal?: AbortSignal): Promise<Result<Challenge>>;
  /** Resolved only after the server verifies the challenge and the provider establishes a session. */
  verifyCode(challengeId: string, otp: string, signal?: AbortSignal, entry?: 'trade' | 'signin'): Promise<Result<{
    /** The auth service confirms a new account, not merely a signup-screen entry. */
    newlyRegistered?: boolean;
    next: 'marketplace' | 'businessProfile' | 'location' | 'identityVerification' | 'recovery';
  }>>;
}
