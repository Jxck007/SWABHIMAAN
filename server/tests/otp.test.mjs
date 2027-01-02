import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Readable } from 'node:stream';
import { createSwabhimaanServer } from '../index.mjs';
import { sendWhatsApp } from '../channels/whatsapp.mjs';

const phone = '+919876543210';
const env = { WHATSAPP_TOKEN: 'fake', WHATSAPP_PHONE_NUMBER_ID: '123', OTP_PEPPER: 'test' };

function setup(options = {}) {
  let time = 0;
  const sent = [];
  const server = createSwabhimaanServer({
    otpEnv: env, now: () => time,
    sendWhatsApp: async (to, code) => { sent.push({ to, code }); return true; },
    ...options,
  });
  // Exercise the HTTP listener without opening a socket.
  const post = (action, body = { phone }) => new Promise(resolve => {
    const origin = 'http://localhost:8081';
    const req = Object.assign(Readable.from([Buffer.from(JSON.stringify(body))]), {
      method: 'POST', url: '/api/auth/otp/' + action, headers: { origin },
    });
    server.emit('request', req, {
      writeHead(status, headers) { this.status = status; this.headers = headers; },
      end(json) { resolve({ status: this.status, cors: this.headers['Access-Control-Allow-Origin'], ...JSON.parse(json) }); },
    });
  });
  return { post, sent, advance(ms) { time += ms; } };
}

test('Indian mobile only, localhost CORS, wrong code, success and replay', async () => {
  const { post, sent } = setup();
  for (const value of ['9876543210', '+915876543210', [phone], phone + '0']) {
    assert.equal((await post('request', { phone: value })).status, 400);
  }
  const result = await post('request');
  assert.equal(result.status, 200);
  assert.equal(result.cors, 'http://localhost:8081');
  assert.equal(result.expiresAtMs, 600000);
  assert.equal(result.resendAtMs, 30000);
  assert.equal(sent[0].to, phone);
  assert.match(sent[0].code, /^\d{6}$/);
  const verify = code => post('verify', { challengeId: result.challengeId, code });
  assert.equal((await verify(sent[0].code === '000000' ? '111111' : '000000')).error, 'invalid_code');
  const success = await verify(sent[0].code);
  assert.equal(success.status, 200);
  assert.equal(success.ok, true);
  assert.equal(success.phone, phone);
  assert.equal((await verify(sent[0].code)).error, 'expired_code');
});

test('five attempts and exact expiry', async () => {
  const { post, sent, advance } = setup();
  const { challengeId } = await post('request');
  for (let i = 0; i < 5; i++) assert.equal((await post('verify', { challengeId, code: '' })).status, 400);
  const verify = () => post('verify', { challengeId, code: sent[0].code });
  assert.equal((await verify()).status, 429);
  advance(600000);
  assert.equal((await verify()).error, 'expired_code');
});

test('cooldown and rolling hourly cap include resends and fresh requests', async () => {
  const { post, advance, sent } = setup();
  const { challengeId } = await post('request');
  advance(29999);
  assert.equal((await post('resend', { challengeId })).retryAtMs, 30000);
  assert.equal((await post('request')).status, 429);
  advance(1);
  const next = await post('resend', { challengeId });
  assert.equal(next.status, 200);
  assert.notEqual(next.challengeId, challengeId);
  assert.equal((await post('verify', { challengeId, code: sent[0].code })).status, 400);
  for (let i = 0; i < 3; i++) {
    advance(30000);
    assert.equal((await post('request')).status, 200);
  }
  advance(30000);
  const limit = await post('request');
  assert.equal(limit.status, 429);
  assert.equal(limit.retryAtMs, 3600000);
  assert.equal(sent.length, 5);
  advance(3450000);
  assert.equal((await post('request')).status, 200);
});

test('fail closed on missing configuration or failed delivery', async () => {
  for (const key of Object.keys(env)) {
    const { post } = setup({ otpEnv: { ...env, [key]: '' } });
    for (const action of ['request', 'verify', 'resend']) {
      const reply = await post(action);
      assert.equal(reply.status, 503);
      assert.equal(reply.error, 'otp_not_configured');
    }
  }
  const failed = await setup({ sendWhatsApp: async () => false }).post('request');
  assert.equal(failed.status, 502);
  assert.equal(failed.error, 'send_failed');
});

test('Meta authentication and sample templates with optional URL parameter', async () => {
  for (const mode of ['', 'sample', 'sample-button']) {
    const config = { ...env, WHATSAPP_TEMPLATE: 'login', WHATSAPP_TEMPLATE_MODE: mode && 'sample',
      WHATSAPP_SAMPLE_BUTTON_PARAM: mode === 'sample-button' ? 'link' : '' };
    let request;
    assert.equal(await sendWhatsApp(phone, '012345', config, async (url, options) => {
      request = { url, ...options };
      return { ok: true, status: 200 };
    }), true);
    assert.equal(request.url, 'https://graph.facebook.com/v25.0/123/messages');
    assert.equal(request.headers.Authorization, 'Bearer fake');
    const { to, template } = JSON.parse(request.body);
    assert.equal(to, phone.slice(1));
    assert.equal(template.name, mode ? 'jaspers_market_order_confirmation_v1' : 'login');
    assert.equal(template.language.code, mode ? 'en_US' : 'en');
    const [body, button] = template.components;
    assert.deepEqual(body.parameters.map(p => p.text), mode ? ['SWABHIMAAN', '012345', '10 minutes'] : ['012345']);
    if (mode === 'sample') assert.equal(button, undefined);
    else assert.deepEqual(button, { type: 'button', sub_type: 'url', index: '0',
      parameters: [{ type: 'text', text: mode ? 'link' : '012345' }] });
  }
});
