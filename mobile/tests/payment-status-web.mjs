// The nav pill drag, the button amount, and what is shown between paying and the celebration.
// PAYMENT_URL: an `expo export --dev` with the billing preview on. PAYMENT_CASE: <locale>-<width>. PAYMENT_EVIDENCE: folder for pictures.
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { chromium } from 'playwright-core';
const base = process.env.PAYMENT_URL ?? 'http://localhost:18081', evidence = process.env.PAYMENT_EVIDENCE;
const [locale, wide] = (process.env.PAYMENT_CASE ?? 'en-412').split('-'), width = Number(wide), en = locale === 'en';
const colorScheme = process.env.PAYMENT_THEME ?? 'light', reducedMotion = process.env.PAYMENT_MOTION === 'reduce' ? 'reduce' : 'no-preference', still = reducedMotion === 'reduce';
if (evidence) await mkdir(evidence, { recursive: true });
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH, args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-angle=swiftshader'] });
const context = await browser.newContext({ viewport: { width, height: width === 320 ? 640 : 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2, reducedMotion, colorScheme });
await context.route('**/*', route => new URL(route.request().url()).origin === new URL(base).origin ? route.continue() : route.abort());
// A saved Buyer: without one, a new install opens the Grower side.
await context.addInitScript(() => { if (window !== top || !location.protocol.startsWith('http')) return; const key = 'swabhimaan.onboarding.preferences.v1'; if (!localStorage.getItem(key)) localStorage.setItem(key, JSON.stringify({ locale: 'en', role: 'buyer', activeMode: 'buyer' })); });
const page = await context.newPage(), errors = []; page.setDefaultTimeout(15000); page.on('pageerror', e => errors.push(e.message));
const by = id => page.getByTestId(id).filter({ visible: true }), tap = id => by(id).tap();
const shot = async name => { if (evidence) await page.screenshot({ path: `${evidence}/${locale}-${width}-${colorScheme}${still ? '-still' : ''}-${name}.png` }); };
const cdp = await context.newCDPSession(page);
const touch = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: /End|Cancel/.test(type) ? [] : [{ x, y }] });
const drag = async (from, to, y, end = 'touchEnd', held) => {
  await touch('touchStart', from, y);
  for (let i = 1; i <= 12; i++) { await touch('touchMove', from + (to - from) * i / 12, y); await page.waitForTimeout(12); }
  await held?.(); await touch(end); await page.waitForTimeout(500);
};
const pay = async outcome => {
  await tap('billing-demo-' + outcome); await page.waitForTimeout(200);
  const box = await by('billing-pay').boundingBox();
  await drag(box.x + 28, box.x + box.width - 17, box.y + box.height / 2);
  await tap('pay-step-upi-0'); if (outcome !== 'cancelled') { await by('payment-status-processing').waitFor(); await by('billing-status-symbol').locator('path').first().waitFor({ state: 'attached' }); } if (outcome === 'failed') { await page.waitForTimeout(250); await shot('processing'); }
};
const noOverflow = async name => assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth || [...document.querySelectorAll('[data-testid="billing-outcome"] *')].some(n => n.getBoundingClientRect().right > innerWidth + 1)), false, name);
try {
  await page.goto(base + '/auth/mobile', { waitUntil: 'domcontentloaded' });
  await by('phone-number').waitFor(); await page.waitForTimeout(2500);
  await by('phone-number').fill('9000000005'); await page.getByRole('button', { name: 'Send OTP', exact: true }).tap(); await by('otp-code').fill('024681');

  // Drag the pill: it follows, stays inside, and only the release opens a section.
  await by('market-nav-indicator').waitFor(); await page.waitForTimeout(800);
  const pill = () => by('market-nav-indicator').boundingBox(), nav = await by('floating-market-nav').boundingBox();
  const content = () => page.evaluate(() => [...document.querySelectorAll('[role="heading"]')].filter(n => n.getBoundingClientRect().width).map(n => n.textContent).join());
  const first = await pill(), slot = (nav.width - 12) / 3, y = first.y + first.height / 2, x = first.x + first.width / 2, home = await content();
  const selected = async () => Math.round(((await pill()).x - first.x) / slot);
  assert.equal(await selected(), 0);
  await drag(x, x + slot * 0.8, y, 'touchEnd', async () => {
    const held = await pill();
    assert.ok(Math.abs(held.x - first.x - slot * 0.8) < 8, `the pill follows the finger: ${held.x - first.x}`);
    assert.equal(await content(), home, 'nothing opens while dragging'); await shot('nav-drag');
  });
  assert.equal(await selected(), 1, 'snaps to the nearest section'); const market = await content(); assert.notEqual(market, home, 'and opens it'); await shot('nav-after');
  await drag(x + slot, x + slot * 3, y, 'touchEnd', async () => {
    const held = await pill(); assert.ok(held.x + held.width <= nav.x + nav.width, 'stays inside the bar');
  });
  assert.equal(await selected(), 2);
  await drag(x + slot * 2, x, y, 'touchCancel'); assert.equal(await selected(), 2, 'a cancelled drag changes nothing');
  assert.ok(Math.abs((await pill()).x - first.x - slot * 2) < 8, 'and the pill goes back');
  await drag(x, x + slot, y); assert.equal(await selected(), 2, 'a swipe that starts on another tab is not a drag');
  await page.touchscreen.tap(x, y); await page.waitForTimeout(600); assert.equal(await selected(), 0, 'a tap still works'); assert.equal(await content(), home);

  await tap('market-profile'); await by('profile-experience').waitFor();
  if (!en) {
    await tap('profile-language'); await page.getByRole('radio', { name: locale === 'ta' ? 'தமிழ்' : 'हिन्दी', exact: true }).tap();
    await page.getByRole('button', { name: /Apply|பயன்படுத்து|लागू/ }).filter({ visible: true }).first().tap(); await page.waitForTimeout(400);
  }
  // Only the amount moves: the words in front of it and the button keep their place.
  await tap('profile-passes'); await by('passes-overview').waitFor(); await tap('wallet-add-coins'); await by('wallet-recharge').waitFor();
  const place = () => page.evaluate(() => {
    const button = document.querySelector('[data-testid="billing-continue"]'), words = button.querySelector('[data-testid="rolling-amount"]').previousElementSibling.getBoundingClientRect(), box = button.getBoundingClientRect();
    return [words.left, words.top, words.width, box.width, box.height].map(Math.round).join();
  });
  await tap('billing-preset-2500'); await page.waitForTimeout(300); const rest = await place(); await shot('amount-25');
  for (const preset of [5000, 20000, 10000, 2500, 20000]) { await tap('billing-preset-' + preset); assert.equal(await place(), rest, 'preset ' + preset); }
  await shot('amount-200'); await tap('billing-preset-custom');
  for (const typed of ['6', '60', '600', '6000', '60000']) {
    await by('billing-amount').fill(typed); assert.equal(await place(), rest, 'typed ' + typed);
    assert.equal(await by('billing-continue').getAttribute('aria-disabled') === 'true', typed === '6', 'below the minimum stays disabled');
  }
  await page.waitForTimeout(300); await shot('amount-60000');
  await by('billing-amount').fill('100'); await tap('billing-continue'); await tap('billing-verify-note-continue'); await by('billing-review').waitFor(); await page.waitForTimeout(400); await shot('review');

  for (const outcome of ['cancelled', 'failed', 'refunded', 'interrupted']) {
    await pay(outcome);
    await by('payment-status-' + (outcome === 'interrupted' ? 'unknown' : outcome)).waitFor(); await page.waitForTimeout(900);
    await shot(outcome); await noOverflow(outcome); assert.equal(await by('wallet-celebration').count(), 0);
    assert.equal(await by('billing-outcome').locator('img').count(), 0, 'no mascot in a payment result');
    if (outcome === 'cancelled') await tap('billing-cancelled-retry');
    else if (outcome === 'failed') await tap('billing-retry');
    else if (outcome === 'refunded') {
      await tap('billing-done'); await by('passes-overview').waitFor(); await tap('wallet-add-coins');
      await tap('billing-preset-custom'); await by('billing-amount').fill('100'); await tap('billing-continue'); await tap('billing-verify-note-continue');
    }
    if (outcome !== 'interrupted') await by('billing-review').waitFor();
  }
  // Interrupted: no second payment, only a check. Once confirmed, the check mark comes first and alone.
  assert.equal(await by('billing-retry').count() + await by('billing-cancelled-retry').count(), 0);
  await tap('billing-check-status');
  await by('payment-status-successful').waitFor(); const shown = Date.now();
  assert.equal(await by('wallet-celebration').count(), 0, 'the confirmation has its own moment');
  await page.evaluate(() => { document.dispatchEvent(new Event('visibilitychange')); window.dispatchEvent(new Event('focus')); });
  await page.waitForTimeout(700); await shot('successful');
  await by('wallet-celebration').waitFor(); const held = Date.now() - shown; assert.ok(held >= 800 && held < 3500, `held ${held} ms`);
  await by('wallet-celebration-continue').waitFor(); await shot('celebration'); assert.match(await by('wallet-celebration-balance').textContent(), /100/);
  await tap('wallet-celebration-continue'); await by('wallet-celebration').waitFor({ state: 'hidden' }); await by('passes-overview').waitFor();
  assert.equal((await by('passes-wallet-card').textContent()).match(/\d+/)[0], '100', 'credited once');
  await tap('wallet-add-coins'); await by('wallet-recharge').waitFor(); await page.waitForTimeout(1500);
  assert.equal(await by('wallet-celebration').count() + await by('payment-status-successful').count(), 0, 'nothing plays twice');
  // Pending keeps its own sign.
  await tap('billing-preset-5000'); await tap('billing-continue'); await by('billing-review').waitFor().catch(() => tap('billing-verify-note-continue')); await page.waitForTimeout(400);
  await pay('pending'); await by('payment-status-pending').waitFor(); await page.waitForTimeout(900); await shot('pending'); await noOverflow('pending');
  assert.deepEqual(errors, []); console.log('PASS', locale, width, colorScheme, reducedMotion);
} catch (error) { await page.screenshot({ path: `/tmp/payment-status-${locale}-${width}-${colorScheme}.png` }).catch(() => {}); throw error; } finally { await browser.close(); }
