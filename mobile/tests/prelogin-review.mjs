import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { resolve } from 'node:path';
import { chromium } from 'playwright-core';

const output = resolve('test-results/prelogin-v2');
await mkdir(output, { recursive: true });
const base = process.env.AUTH_BASE_URL ?? 'http://127.0.0.1:18927';
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined, args: ['--no-sandbox'] });
const viewport = { width: 390, height: 844 };
const record = process.env.RECORD_REVIEW === '1';
const context = await browser.newContext({ viewport, isMobile: true, hasTouch: true,
  reducedMotion: 'no-preference', ...(record ? { recordVideo: { dir: output, size: viewport } } : {}) });
const page = await context.newPage();
const video = page.video();
const errors = [];
page.on('pageerror', error => errors.push(error.message));
const button = name => page.getByRole('button', { name, exact: true }).filter({ visible: true });
const heading = name => page.getByRole('heading', { name, exact: true }).filter({ visible: true });
const radio = name => page.getByRole('radio', { name, exact: true }).filter({ visible: true });
const field = id => page.getByTestId(id).filter({ visible: true });
const progress = async (now, total) => {
  assert.equal(await field('onboarding-progress').getAttribute('aria-valuenow'), String(now));
  assert.equal(await field('onboarding-progress').getAttribute('aria-valuemax'), String(total));
};
const show = async (name, ready) => {
  await ready.waitFor({ timeout: 100000 });
  await page.evaluate(async () => { await document.fonts.ready; await Promise.all([...document.images].map(img => img.decode().catch(() => {}))); });
  await page.waitForTimeout(record ? 1100 : 650);
  await page.screenshot({ path: resolve(output, name + '.png') });
};
try {
  await page.goto(base, { waitUntil: 'domcontentloaded', timeout: 120000 });
  await show('01-welcome', button('Get Started'));
  await button('Get Started').tap();
  await show('02-language', radio('English'));
  await progress(0, 4);
  await page.evaluate(() => {
    const parts = [];
    new MutationObserver(() => {
      const t = document.querySelector('[data-testid=dialogue-typing]')?.textContent;
      if (t) parts.push(t);
    }).observe(document.body, { subtree: true, childList: true, characterData: true });
    window.__dialogueParts = parts;
  });
  await radio('தமிழ்').tap();
  await show('03-language-tamil', heading('மொழித் தேர்வு'));
  assert(await page.evaluate(() => window.__dialogueParts.some(text => text.length > 1 && 'சரி! தமிழில் தொடரலாம்.'.startsWith(text))));
  await radio('हिन्दी').tap();
  await show('04-language-hindi', heading('भाषा चुनें'));
  await radio('English').tap();
  await button('Continue').tap();
  await show('05-trading', heading('Trading preference'));
  await progress(1, 4);
  await radio('Grower').tap();
  await show('06-trading-grower', field('dialogue-message').filter({hasText:'I’ll help you list your produce and connect with buyers.'}));
  await radio('Both').tap();
  await show('07-trading-both', field('dialogue-message').filter({hasText:'You can buy and sell with the same account.'}));
  await button('Continue').tap();
  await show('08-phone', heading('Enter your mobile number'));
  await progress(2, 4);
  const phone = field('phone-number');
  assert.equal(await field('progress-step').count(),4);
  assert.equal(await field('onboarding-progress').getAttribute('aria-valuetext'),'Step 3 of 4');
  await phone.fill('123');
  await heading('Enter your mobile number').tap();
  await show('09-phone-invalid', page.getByText('Enter a valid 10-digit Indian mobile number.'));
  await phone.fill('+91 90000-00002');
  await heading('Enter your mobile number').tap();
  await button('Send OTP').tap();
  await show('10-otp-empty', field('otp-code'));
  await progress(3, 4);
  const otp = field('otp-code');
  await otp.pressSequentially('024681', { delay: 100 });
  await button('Verify').tap();
  await show('11-otp-expired', page.getByText(/code has expired/i));
  await button('Resend code').tap();
  await show('12-otp-resent', page.getByRole('timer').filter({visible:true}));
  await otp.fill('111111');
  await button('Verify').tap();
  await show('13-otp-incorrect', page.getByText(/code is incorrect/i));
  await otp.fill('135790');
  await otp.press('Tab');
  await show('14-otp-ready', button('Verify'));
  await button('Verify').tap();
  await show('15-otp-success', field('otp-success'));
  assert(page.url().includes('/auth/otp'));
  assert.equal(await heading('Business profile').count(), 0);
  await progress(4, 4);
  assert.deepEqual(errors, []);
  console.log('PASS motion-enabled guided pre-login walkthrough and real 390×844 browser captures');
} catch (error) {
  console.error(page.url(), (await page.locator('body').innerText()).slice(-1300));
  throw error;
} finally {
  await context.close();
  if (video) await video.saveAs(resolve(output, 'walkthrough.webm'));
  await browser.close();
}
