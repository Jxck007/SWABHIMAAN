import assert from 'node:assert/strict';
import { test } from 'node:test';
import { serverService } from '../src/auth/server-service.ts';

test('server phone auth translates challenges, verification and failures', async t => {
  process.env.EXPO_PUBLIC_API_URL = 'http://localhost:4000/';
  const phone = '+919876543210';
  const challengeId = 'example';
  const code = '012345';
  let response;
  let request;
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    request = { url, body: JSON.parse(options.body) };
    if (!response) throw new Error('offline');
    return response;
  });
  for (const [action, body] of [['request', { phone }], ['resend', { challengeId }]]) {
    response = Response.json({ challengeId, resendAtMs: 30, expiresAtMs: 600 });
    const result = action === 'request' ? await serverService.requestCode(phone) : await serverService.resendCode(challengeId);
    assert.deepEqual(request, { url: 'http://localhost:4000/api/auth/otp/' + action, body });
    assert.deepEqual(result, { ok: true, data: { id: challengeId, resendAtMs: 30, expiresAtMs: 600 } });
  }
  const verify = () => serverService.verifyCode(challengeId, code);
  response = Response.json({ ok: true, phone });
  assert.deepEqual(await verify(), { ok: true, data: { newlyRegistered: false, next: 'businessProfile' } });
  assert.deepEqual(request, { url: 'http://localhost:4000/api/auth/otp/verify', body: { challengeId, code } });
  for (const [status, error, expected] of [
    [400, 'invalid_code', { kind: 'invalidCode' }],
    [400, 'expired_code', { kind: 'expiredCode' }],
    [429, 'rate_limited', { kind: 'rateLimited', retryAtMs: 42 }],
    [502, 'send_failed', { kind: 'unknown' }],
    [0, '', { kind: 'network' }],
  ]) {
    response = status ? Response.json({ error, retryAtMs: 42 }, { status }) : null;
    assert.deepEqual(await verify(), { ok: false, error: expected });
  }
});
