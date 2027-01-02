// Plans, coins, payment methods, the verify note and every demo outcome.
// PAYMENT_URL: an `expo export --dev` with the billing preview on. PAYMENT_CASE: <locale>-<width>.
import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';
const base = process.env.PAYMENT_URL ?? 'http://localhost:18081';
const [locale, wide] = (process.env.PAYMENT_CASE ?? 'en-412').split('-'), width = Number(wide), en = locale === 'en';
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH, args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-angle=swiftshader'] });
const context = await browser.newContext({ viewport: { width, height: width === 320 ? 640 : 844 }, isMobile: true, hasTouch: true, reducedMotion: 'reduce' });
await context.route('**/*', route => new URL(route.request().url()).origin === new URL(base).origin ? route.continue() : route.abort());
const page = await context.newPage(), errors = []; page.setDefaultTimeout(15000); page.on('pageerror', e => errors.push(e.message));
const by = id => page.getByTestId(id).filter({ visible: true }), tap = id => by(id).tap(), text = id => by(id).first().innerText();
/** Nothing leaves the screen, no word is broken over two lines, and everything that can be pressed is at least 48 high. */
const fits = async name => {
  await page.waitForTimeout(300);
  const bad = await page.evaluate(() => [...document.querySelectorAll('[role="dialog"] [role], [data-testid="profile-identity"] [role]')].flatMap(node => {
    const r = node.getBoundingClientRect(), pressable = /^(button|radio|switch)$/.test(node.getAttribute('role'));
    if (!r.width || node.closest('[inert]')) return [];
    return r.left < -1 || r.right > innerWidth + 1 || (pressable && r.height < 47.5) ? [`${node.dataset.testid ?? node.textContent}: ${Math.round(r.left)}-${Math.round(r.right)}, ${r.height}`] : [];
  }));
  assert.deepEqual(bad, [], name);
  const broken = await page.evaluate(() => {
    const found = [], walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      const box = node.parentElement.getBoundingClientRect();
      if (!box.width || node.parentElement.closest('[inert]')) continue;
      for (const word of node.textContent.matchAll(/\S+/g)) {
        if (/[-–/·]/.test(word[0])) continue;
        const range = document.createRange(); range.setStart(node, word.index); range.setEnd(node, word.index + word[0].length);
        if (new Set([...range.getClientRects()].map(rect => Math.round(rect.top / 6))).size > 1) found.push(word[0]);
      }
    }
    return found;
  });
  assert.deepEqual(broken, [], `${name}: broken words`);
};
const slide = async (to = 1) => {
  const box = await by('billing-pay').boundingBox(), y = box.y + box.height / 2, x = box.x + 28, cdp = await context.newCDPSession(page);
  const touch = (type, at) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x: at, y }] });
  await touch('touchStart', x);
  for (let i = 1; i <= 10; i++) { await touch('touchMove', x + (box.width - 45) * to * i / 10); await page.waitForTimeout(12); }
  await touch('touchEnd');
  await page.waitForTimeout(500); // The browser drops a tap that follows a drag at once.
};
const celebrate = async id => { await by(id).waitFor(); await page.waitForTimeout(500); await tap(id); await by(id).waitFor({ state: 'hidden' }); };
try {
  await page.goto(base + '/auth/mobile', { waitUntil: 'domcontentloaded' });
  await by('phone-number').waitFor(); await page.waitForTimeout(2500);
  await by('phone-number').fill('9000000005'); await page.getByRole('button', { name: 'Send OTP', exact: true }).tap(); await by('otp-code').fill('024681');
  await tap('market-profile'); await by('profile-experience').waitFor();
  if (!en) {
    await tap('profile-language'); await page.getByRole('radio', { name: locale === 'ta' ? 'தமிழ்' : 'हिन्दी', exact: true }).tap();
    await page.getByRole('button', { name: /Apply|பயன்படுத்து|लागू/ }).filter({ visible: true }).first().tap(); await page.waitForTimeout(400);
  }
  // One Verify: the locked voucher only explains itself.
  assert.equal(await by('next-contact').count(), 0);
  if (en) assert.equal(await page.getByRole('button', { name: /^Verify/ }).filter({ visible: true }).count(), 1);
  await fits('profile');
  await tap('profile-hub'); await by('hub-overview').waitFor();
  assert.equal(await by('hub-voucher').count(), 0);
  if (en) assert.equal(await by('hub-overview').getByRole('button', { name: 'Add coins', exact: true }).filter({ visible: true }).count(), 1);
  await fits('passes');

  // Plans: the yearly figures come from the two prices.
  await tap('hub-tab-plans'); await by('plan-yearly').waitFor();
  assert.equal(await by('plan-yearly').getAttribute('aria-checked'), 'true');
  assert.match(await text('plan-yearly'), /417/); assert.match(await text('plan-yearly'), /4,999/); assert.match(await text('plan-saving'), /989/);
  await fits('plans'); assert.match(await text('plan-card-yearly'), /4,999/); await tap('plan-monthly'); assert.equal(await by('plan-monthly').getAttribute('aria-checked'), 'true'); assert.match(await text('plan-card-monthly'), /499(?!9)/); assert.equal(await page.getByTestId('membership-card').filter({ visible: true }).count(), 0, 'no separate card above the plans'); await fits('plans monthly'); await tap('plan-yearly');
  // The note appears before paying, can be refused, and does not start the checks.
  await tap('billing-entry'); await by('billing-verify-note').waitFor(); await fits('verify note');
  await tap('billing-verify-note-cancel'); await by('billing-verify-note').waitFor({ state: 'hidden' }); assert.equal(await by('billing-review').count(), 0);
  // Cancelling leaves the plans step in the flow, which asks again.
  await tap('billing-plan-continue'); await tap('billing-verify-note-continue'); await by('billing-review').waitFor();
  assert.equal(await by('billing-verify-line').count(), 1);
  assert.equal(await by('billing-use-wallet').count(), 0, 'no coins, no coin switch');
  await by('billing-pay-with').waitFor();
  assert.match(await by('billing-pay').getAttribute('aria-label'), /4,999/); await fits('yearly checkout');
  // A tap or a half slide pays nothing.
  await tap('billing-pay'); await slide(0.4); await page.waitForTimeout(500); assert.equal(await by('billing-pay-step').count() + await by('billing-outcome').count(), 0);
  // Sliding asks for the app or card first; leaving that step starts no payment.
  await slide(); await by('billing-pay-step').waitFor(); await fits('pay step'); assert.equal(await by('billing-pay-step').locator('img').evaluateAll(all => all.filter(img => img.complete && img.naturalWidth).length), 3, 'the three app logos load'); assert.equal(await by('billing-outcome').count(), 0);
  assert.equal(await by('billing-pay-step').locator('input').count(), 0, 'no card or UPI details are asked for');
  await tap('pay-step-cancel'); await by('billing-pay-step').waitFor({ state: 'hidden' }); await by('billing-review').waitFor(); assert.equal(await by('billing-outcome').count(), 0);
  // Cancelled and failed pay nothing and return to the same choices.
  for (const outcome of ['cancelled', 'failed']) {
    await tap('billing-demo-' + outcome); await slide(); await tap(outcome === 'failed' ? 'pay-step-card' : 'pay-step-upi-1'); await by('payment-status-' + outcome).waitFor();
    assert.doesNotMatch(await text('billing-outcome'), /\bPaid\b/); await fits(outcome);
    await tap(outcome === 'cancelled' ? 'billing-cancelled-retry' : 'billing-retry');
    await by('billing-review').waitFor();
  }
  await tap('sheet-back'); await tap('sheet-back'); await tap('billing-leave'); await tap('hub-tab-overview'); await by('hub-overview').waitFor();
  assert.match(await text('hub-wallet-card'), /\b0\b/);

  // Coins: nothing chosen at first, wrong amounts explained, balance shown before paying.
  await tap('wallet-add-coins'); await by('wallet-recharge').waitFor();
  assert.equal(await by('billing-continue').getAttribute('aria-disabled'), 'true'); await fits('add coins');
  await tap('billing-preset-custom'); await by('billing-amount').fill('49'); await by('billing-amount-error').waitFor();
  assert.equal(await by('billing-continue').getAttribute('aria-disabled'), 'true');
  await by('billing-amount').fill('600'); assert.match(await text('billing-balance-after'), /600/); await fits('custom amount');
  await tap('billing-continue'); await tap('billing-verify-note-continue'); await by('billing-review').waitFor();
  assert.equal(await by('billing-use-wallet').count(), 0, 'coins never pay for coins'); await fits('recharge checkout');
  // Pending credits nothing until it is confirmed, and cannot be paid twice.
  await tap('billing-demo-pending'); await slide(); await tap('pay-step-upi-0'); await by('billing-check-status').waitFor(); assert.equal(await by('wallet-celebration').count(), 0);
  await tap('sheet-back'); await tap('billing-leave'); await by('hub-overview').waitFor(); assert.match(await text('hub-wallet-card'), /\b0\b/);
  await tap('wallet-add-coins'); await by('wallet-recharge').waitFor(); assert.equal(await by('billing-continue').count(), 0, 'an open payment blocks a new one');
  await by('app-bottom-sheet').getByRole('button').last().tap(); await celebrate('wallet-celebration-continue');
  await by('hub-overview').waitFor(); assert.match(await text('hub-wallet-card'), /600/);

  // Coins cover a monthly plan completely: no payment method, one confirmation.
  await tap('hub-tab-plans'); await tap('plan-monthly'); await tap('billing-entry'); await tap('billing-verify-note-continue'); await by('billing-review').waitFor();
  assert.equal(await by('billing-use-wallet').getAttribute('aria-checked'), 'false', 'off unless chosen');
  await tap('billing-use-wallet'); assert.match(await text('billing-wallet-deduction'), /499/); await by('billing-covered').waitFor();
  assert.equal(await by('billing-pay-with').count(), 0); await fits('covered by coins');
  // A screen reader or keyboard can pay too.
  await by('billing-pay').focus(); await page.keyboard.press('Enter'); await celebrate('membership-gift-continue');
  await tap('hub-tab-overview'); await by('hub-overview').waitFor(); assert.match(await text('hub-wallet-card'), /101/); await fits('member');
  await tap('hub-tab-plans'); await tap('plan-monthly'); assert.equal(await by('billing-entry').count(), 0); await by('hub-plan-locked').waitFor(); await fits('member');
  await tap('plan-yearly'); await fits('switch'); await tap('billing-entry'); await tap('billing-verify-note-continue'); await by('billing-review').waitFor(); assert.match(await text('billing-review'), /2027|2028/); await fits('upgrade checkout');
  await slide(); await by('billing-pay-step').waitFor(); await tap('pay-step-upi-0'); await celebrate('membership-gift-continue');
  await tap('hub-tab-plans'); await by('hub-plan-locked').waitFor(); assert.equal(await by('billing-entry').count(), 0); await fits('queued');
  await tap('hub-tab-history'); await by('finance-transaction').last(); await by('finance-transaction').nth(1).tap(); assert.match(await text('transaction-coins'), /499/); await fits('history');
  assert.deepEqual(errors, []); console.log('PASS', locale, width);
} catch (error) { await page.screenshot({ path: `/tmp/payment-flow-${locale}-${width}.png` }).catch(() => {}); throw error; } finally { await browser.close(); }
