import type { Challenge, PhoneAuthService } from './contract';
import { serverService } from './server-service';

const unavailable: PhoneAuthService = {
  requestCode: async () => ({ ok: false, error: { kind: 'unknown' } }),
  resendCode: async () => ({ ok: false, error: { kind: 'unknown' } }),
  verifyCode: async () => ({ ok: false, error: { kind: 'unknown' } }),
};

// Opt-in, dev-only. These fixtures never call an SMS or account service.
export const previewAuth = __DEV__ && process.env.EXPO_PUBLIC_SWABHIMAAN_AUTH_PREVIEW === '1';
export const liveAuth = __DEV__ && process.env.EXPO_PUBLIC_SWABHIMAAN_AUTH_PROVIDER === 'server' && !!process.env.EXPO_PUBLIC_API_URL;
export const authEnabled = previewAuth || liveAuth;
// Enabled only by the isolated public web export transform, never production.
export const publicAccessOnly = false;

function mockService(): PhoneAuthService {
  const challenges = new Map<string, Challenge & { phone: string; cycle: number }>();
  const knownPhones = new Set<string>();
  const failedOnce = new Set<string>();
  let sequence = 0;
  const wait = async (signal?: AbortSignal) => {
    if (signal?.aborted) return false;
    await new Promise<void>(resolve => setTimeout(resolve, publicAccessOnly ? 450 : 290));
    return !signal?.aborted;
  };
  const issue = (phone: string, cycle = 0) => {
    const now = Date.now();
    const challenge: Challenge = { id: 'preview-' + ++sequence, resendAtMs: now + 5000, expiresAtMs: now + 120_000 };
    challenges.set(challenge.id, { ...challenge, phone, cycle });
    return challenge;
  };
  return {
    async requestCode(phone, signal) {
      if (!await wait(signal)) return { ok: false, error: { kind: 'network' } };
      if (!/^\+91[6-9][0-9]{9}$/.test(phone)) return { ok: false, error: { kind: 'unknown' } };
      if (phone.endsWith('00000001') && !failedOnce.has('send:' + phone)) {
        failedOnce.add('send:' + phone);
        return { ok: false, error: { kind: 'network' } };
      }
      for (const [id, active] of challenges) if (active.phone === phone) challenges.delete(id);
      return { ok: true, data: issue(phone) };
    },
    async resendCode(id, signal) {
      if (!await wait(signal)) return { ok: false, error: { kind: 'network' } };
      const previous = challenges.get(id);
      if (!previous) return { ok: false, error: { kind: 'unknown' } };
      if (Date.now() < previous.resendAtMs) return { ok: false, error: { kind: 'rateLimited', retryAtMs: previous.resendAtMs } };
      challenges.delete(id);
      return { ok: true, data: issue(previous.phone, previous.cycle + 1) };
    },
    async verifyCode(id, otp, signal, entry) {
      if (!await wait(signal)) return { ok: false, error: { kind: 'network' } };
      const active = challenges.get(id);
      if (!active || Date.now() > active.expiresAtMs || (active.phone.endsWith('00000002') && active.cycle === 0)) {
        return { ok: false, error: { kind: 'expiredCode' } };
      }
      if (active.phone.endsWith('00000003') && !failedOnce.has('verify:' + id)) {
        failedOnce.add('verify:' + id);
        return { ok: false, error: { kind: 'network' } };
      }
      if (otp !== (active.cycle % 2 === 0 ? '024681' : '135790')) return { ok: false, error: { kind: 'invalidCode' } };
      challenges.delete(id);
      const newlyRegistered = entry === 'trade' && !knownPhones.has(active.phone);
      knownPhones.add(active.phone);
      return { ok: true, data: { newlyRegistered, next: active.phone.endsWith('00000004') ? 'marketplace' : 'businessProfile' } };
    },
  };
}

export const authService: PhoneAuthService = previewAuth ? mockService() : liveAuth ? serverService : unavailable;
