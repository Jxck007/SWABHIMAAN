import { createHash, randomInt, randomUUID, timingSafeEqual } from 'node:crypto';
import { sendWhatsApp } from './channels/whatsapp.mjs';

const hour = 3_600_000;
const limited = retryAtMs => [429, { error: 'rate_limited', retryAtMs }];

export function createOtpHandler({ otpEnv: env = process.env, now = Date.now, sendWhatsApp: send = sendWhatsApp } = {}) {
  const challenges = new Map();
  const requests = new Map();
  const hash = (code, id) => createHash('sha256').update(code + id + env.OTP_PEPPER).digest();

  return async (action, body) => {
    if (env.NODE_ENV === 'production' || !env.WHATSAPP_TOKEN || !env.WHATSAPP_PHONE_NUMBER_ID || !env.OTP_PEPPER) {
      return [503, { error: 'otp_not_configured' }];
    }
    const time = now();
    for (const [id, entry] of challenges) {
      if (entry.expiresAtMs <= time) challenges.delete(id);
    }
    for (const [number, times] of requests) {
      if (times.at(-1) + hour <= time) requests.delete(number);
    }

    const active = challenges.get(body?.challengeId);
    if (action !== 'request' && !active) return [400, { error: 'expired_code' }];
    if (action === 'verify') {
      if (active.attempts >= 5) return limited(active.expiresAtMs);
      active.attempts++;
      if (typeof body.code !== 'string' || !/^\d{6}$/.test(body.code) ||
          !timingSafeEqual(active.digest, hash(body.code, body.challengeId))) {
        return [400, { error: 'invalid_code' }];
      }
      challenges.delete(body.challengeId);
      return [200, { ok: true, phone: active.phone }];
    }

    const phone = action === 'request' ? body?.phone : active.phone;
    if (typeof phone !== 'string' || !/^\+91[6-9]\d{9}$/.test(phone)) {
      return [400, { error: 'invalid_phone' }];
    }
    const times = (requests.get(phone) || []).filter(t => t + hour > time);
    if (times.length >= 5) return limited(times[0] + hour);
    if (times.length && times.at(-1) + 30000 > time) return limited(times.at(-1) + 30000);

    // Reserve the send before awaiting Meta, including failed attempts in the quota.
    requests.set(phone, [...times, time]);
    for (const [id, entry] of challenges) {
      if (entry.phone === phone) challenges.delete(id);
    }
    const challengeId = randomUUID();
    const code = String(randomInt(0, 1_000_000)).padStart(6, '0');
    const expiresAtMs = time + 600000;
    challenges.set(challengeId, { phone, expiresAtMs, attempts: 0, digest: hash(code, challengeId) });
    try {
      if (await send(phone, code, env)) {
        return [200, { challengeId, resendAtMs: time + 30000, expiresAtMs }];
      }
    } catch {
      // Provider exceptions may contain credentials.
    }
    challenges.delete(challengeId);
    return [502, { error: 'send_failed' }];
  };
}
