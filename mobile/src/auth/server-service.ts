import type { Challenge, PhoneAuthFailure, PhoneAuthService } from './contract';

type Reply = { challengeId?: string; resendAtMs?: number; expiresAtMs?: number; ok?: boolean; error?: string; retryAtMs?: number };

async function post<T>(action: string, body: Record<string, string>, signal: AbortSignal | undefined,
  decode: (reply: Reply) => T | undefined): Promise<{ ok: true; data: T } | { ok: false; error: PhoneAuthFailure }> {
  const base = process.env.EXPO_PUBLIC_API_URL?.replace(/\/+$/, '');
  let response: Response;
  try {
    response = await fetch(`${base}/api/auth/otp/${action}`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), signal,
    });
  } catch {
    return { ok: false, error: { kind: 'network' } };
  }
  const reply: Reply = await response.json().catch(() => null) ?? {};
  if (response.ok) {
    const data = decode(reply);
    if (data !== undefined) return { ok: true, data };
  }
  if (response.status === 400 && (reply.error === 'invalid_code' || reply.error === 'expired_code')) {
    return { ok: false, error: { kind: reply.error === 'invalid_code' ? 'invalidCode' : 'expiredCode' } };
  }
  if (response.status === 429 && typeof reply.retryAtMs === 'number') {
    return { ok: false, error: { kind: 'rateLimited', retryAtMs: reply.retryAtMs } };
  }
  return { ok: false, error: { kind: 'unknown' } };
}

function challenge({ challengeId, resendAtMs, expiresAtMs }: Reply): Challenge | undefined {
  if (typeof challengeId === 'string' && typeof resendAtMs === 'number' && typeof expiresAtMs === 'number') {
    return { id: challengeId, resendAtMs, expiresAtMs };
  }
}

export const serverService: PhoneAuthService = {
  requestCode: (phone, signal) => post('request', { phone }, signal, challenge),
  resendCode: (challengeId, signal) => post('resend', { challengeId }, signal, challenge),
  verifyCode: (challengeId, code, signal) => post('verify', { challengeId, code }, signal,
    reply => reply.ok === true ? { newlyRegistered: false, next: 'businessProfile' as const } : undefined),
};
