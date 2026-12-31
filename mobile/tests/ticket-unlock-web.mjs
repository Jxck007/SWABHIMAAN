// New buyer: gift box → ticket → tear; then coins → piggy bank → contact card; then the membership envelope.
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { chromium } from 'playwright-core';

const base = process.env.TICKET_URL ?? 'http://localhost:8081', out = process.env.TICKET_EVIDENCE;
const cases = [['en', 412, 'drag'], ['ta', 320, 'drag'], ['hi', 360, 'button'], ['en', 320, 'reduce']]
  .filter(([locale, width]) => !process.env.TICKET_CASE || process.env.TICKET_CASE === `${locale}-${width}`);
// An unissued all-nines sample with a valid check digit, for the local preview only.
const mul = ['0123456789', '1234067895', '2340178956', '3401289567', '4012395678', '5987604321', '6598710432', '7659821043', '8765932104', '9876543210'];
const per = ['0123456789', '1576283094', '5803796142', '8916043527', '9453126870', '4286573901', '2793806415', '7046913258'];
const valid = v => { let k = 0; for (let i = 0; i < 12; i += 1) k = +mul[k][+per[i % 8][+v[11 - i]]]; return !k; };
const sample = [...'0123456789'].map(d => '99999999999' + d).find(valid);
if (out) await mkdir(out, { recursive: true });
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || '/usr/bin/chromium', args: ['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });

async function visit([locale, width, mode]) {
  const context = await browser.newContext({ viewport: { width, height: width <= 320 ? 650 : width <= 360 ? 760 : 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, reducedMotion: mode === 'reduce' ? 'reduce' : 'no-preference' });
  const page = await context.newPage(), errors = [];
  page.setDefaultTimeout(30000); page.on('pageerror', e => errors.push(e.message));
  const by = id => page.getByTestId(id).filter({ visible: true }), button = name => page.getByRole('button', { name, exact: true }).filter({ visible: true });
  const shot = async name => { if (out) await page.screenshot({ path: `${out}/${locale}-${width}-${name}.png` }); };
  const cdp = await context.newCDPSession(page);
  const touch = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] });
  const fits = async id => { const b = await by(id).boundingBox(); assert.ok(b.x >= 0 && b.x + b.width <= width + 1, `${id} fits ${width}`); };
  try {
    await page.goto(base, { waitUntil: 'domcontentloaded', timeout: 120000 });
    await button('Get Started').tap(); await button('Continue').tap();
    await page.getByRole('radio', { name: 'Buyer', exact: true }).tap(); await button('Continue').tap();
    await by('phone-number').waitFor(); await page.waitForTimeout(800);
    await by('phone-number').fill('9000000005'); await button('Send OTP').tap(); await by('otp-code').fill('024681');
    await by('market-profile').tap();
    await by('profile-verification-status').tap();
    await by('business-full-name').fill('Review Person'); await by('business-market-name').fill('Fictional Orchard'); await by('business-location-manual').tap();
    for (const [id, value] of [['address', 'Fictional Market Road'], ['city', 'Chennai'], ['state', 'Tamil Nadu'], ['postcode', '600001']]) await by('business-location-' + id).fill(value);
    await button('Save address').tap(); await button('Verify business').tap();
    await by('aadhaar-number').fill(sample); await by('verify-sample-identity').tap();
    await page.getByText('246810').waitFor(); await page.locator('input').last().fill('246810');
    await by('first-bid-reward').waitFor();
    if (mode !== 'reduce') { await by('reward-box-touch').waitFor(); await page.waitForTimeout(1200); await shot('1-gift'); await fits('reward-skip'); await by(mode === 'button' ? 'reward-skip' : 'reward-box-touch').tap(); }
    await by('reward-save-prompt').waitFor(); await page.waitForTimeout(300); await fits('celebration-headline'); await shot('2-ticket');
    await by('reward-voucher-save').tap(); await by('first-bid-reward').waitFor({ state: 'hidden' }); await page.waitForTimeout(500);
    if (locale !== 'en') {
      if (!await by('profile-language').count()) await by('market-profile').tap();
      await by('profile-language').tap(); await page.getByRole('radio', { name: locale === 'ta' ? 'தமிழ்' : 'हिन्दी', exact: true }).tap();
      await button('Apply').tap(); await by('app-bottom-sheet').waitFor({ state: 'hidden' }); await page.waitForTimeout(500);
    }
    if (await by('profile-language').count()) await page.goBack();
    await by('dashboard-accepted-deals').tap(); await by('bid-deal-detail-bid-4').tap();
    await by('unlock-contact').waitFor(); await fits('unlock-contact'); await shot('3-deal');
    assert.equal(await by('deal-sample-contact').count(), 0);
    // Keeping the ticket leaves the contact closed.
    await by('unlock-contact').tap(); await by('tear-ticket-later').tap(); await by('tear-ticket').waitFor({ state: 'hidden' });
    assert.equal(await by('unlock-contact').count(), 1);
    await by('unlock-contact').tap(); await page.waitForTimeout(mode === 'reduce' ? 200 : 1000); await fits('tear-ticket-auto'); await shot('4-ticket-up');
    if (mode === 'drag') {
      const box = await by('tear-ticket-grab').boundingBox(), x = box.x + box.width * 0.55, y = box.y + 45;
      await touch('touchStart', x, y); for (let i = 1; i <= 4; i += 1) await touch('touchMove', x + i * 3, y + i); await touch('touchEnd');
      await page.waitForTimeout(600); assert.equal(await by('tear-ticket-auto').count(), 1, 'letting go early keeps the ticket');
      await touch('touchStart', x, y);
      for (let i = 1; i <= 14; i += 1) { await touch('touchMove', Math.min(x + i * 6, width - 3), y + i * 8); await page.waitForTimeout(20); if (i === 5) await shot('5-tearing'); }
      await touch('touchEnd');
    } else await by('tear-ticket-auto').tap();
    await page.waitForTimeout(500); await shot('6-torn');
    await by('tear-ticket').waitFor({ state: 'hidden' }); await by('deal-sample-contact').scrollIntoViewIfNeeded(); await shot('7-contact');
    assert.equal(await by('unlock-contact').count(), 0);
    const slideToPay = async () => {
      await by('billing-review').waitFor(); await page.waitForTimeout(500);
      const pay = await by('billing-pay').boundingBox(), py = pay.y + pay.height / 2;
      await touch('touchStart', pay.x + 30, py); for (let i = 1; i <= 12; i += 1) { await touch('touchMove', pay.x + 30 + (pay.width - 50) * i / 12, py); await page.waitForTimeout(16); }
      await touch('touchEnd'); await by('billing-pay-step').waitFor(); await page.waitForTimeout(500); await by('pay-step-upi-0').tap();
    };
    // The ticket is gone: another deal offers the membership and coins instead.
    await by('buyer-recorded-deal-back').tap(); await by('bid-deal-detail-bid-5').tap(); await by('unlock-contact').tap();
    await by('pricing-monthly').waitFor(); await page.waitForTimeout(500); await fits('pricing-card-monthly'); await fits('pricing-card-wallet'); await shot('8-plans');
    await by('pricing-wallet').tap(); await by('billing-preset-' + (mode === 'button' ? 2500 : 10000)).tap(); await by('billing-continue').tap(); await slideToPay();
    await by('wallet-celebration').waitFor(); assert.equal(await by('app-bottom-sheet').count(), 0, 'the piggy bank opens without the drawer');
    if (mode !== 'reduce') { const skip = await by('wallet-celebration-skip').boundingBox(), head = await by('celebration-headline').boundingBox(), words = await by('wallet-celebration-count').boundingBox(); assert.ok(head.y >= 0, 'the headline fits'); assert.ok(skip.y >= words.y + words.height, 'Skip sits below the coins'); }
    if (mode === 'drag') for (const step of [1, 2, 3, 4]) { await page.waitForTimeout(430); await shot('9-jar-' + step); }
    if (mode === 'button') { await page.waitForTimeout(500); await fits('wallet-celebration-skip'); await by('wallet-celebration-skip').tap(); }
    await by('wallet-celebration-continue').waitFor(); await page.waitForTimeout(500); await shot('9-jar-full');
    for (const id of ['celebration-headline', 'wallet-celebration-hint', 'wallet-celebration-balance']) await fits(id);
    const hint = await by('wallet-celebration-hint').boundingBox(); assert.ok(hint.y + hint.height <= page.viewportSize().height, 'the hint is on screen');
    await by('wallet-celebration-continue').tap(); await by('wallet-celebration').waitFor({ state: 'hidden' });
    // Back on the same deal, 25 coins open the contact.
    await by('unlock-contact').waitFor(); await page.waitForTimeout(400); await shot('10-coins'); await by('unlock-contact').tap(); await by('coin-unlock').waitFor();
    if (mode === 'drag') for (const step of [1, 2, 3]) { await page.waitForTimeout(380); await shot('11-lock-' + step); }
    if (mode === 'button') { await fits('coin-unlock-skip'); await by('coin-unlock-skip').tap(); }
    await by('coin-unlock-close').waitFor(); assert.match(await by('coin-unlock-left').textContent(), mode === 'button' ? /^0 / : /^75 /); await page.waitForTimeout(1100); await fits('celebration-headline'); await shot('11-lock-open');
    await fits('coin-unlock-hint'); assert.match(await by('coin-unlock-phone').textContent(), /^\+91/, 'the card carries the phone line');
    await page.waitForTimeout(1500); assert.equal(await by('coin-unlock').count(), 1, 'the card waits for the person'); await by('coin-unlock-close').tap();
    await by('coin-unlock').waitFor({ state: 'hidden' }); await by('deal-sample-contact').waitFor(); await shot('12-contact'); assert.equal(await by('unlock-contact').count(), 0);
    await by('buyer-recorded-deal-back').tap(); await page.goBack(); await by('market-profile').tap(); await by('profile-passes').tap(); await by('passes-manage-membership').tap(); await by('billing-plan-continue').tap(); await slideToPay();
    await by('membership-gift').waitFor();
    assert.equal(await by('app-bottom-sheet').count(), 0, 'the envelope opens without the drawer');
    if (mode === 'reduce') assert.equal(await by('membership-gift-open').count(), 0, 'reduced motion shows the card at once');
    else {
      await page.waitForTimeout(700); await fits('membership-gift-skip'); await fits('celebration-headline'); await shot('13-envelope');
      if (mode === 'button') await by('membership-gift-skip').tap();
      else { await by('membership-gift-open').tap(); for (const step of [1, 2, 3]) { await page.waitForTimeout(260); await shot('14-envelope-opening-' + step); } }
    }
    await by('membership-gift-continue').waitFor(); await shot('14-envelope-opening-4'); await page.waitForTimeout(400); await fits('membership-gift-card'); await fits('celebration-headline'); await fits('membership-gift-continue-text'); await shot('15-membership');
    assert.equal(await by('membership-gift-skip').count(), 0);
    const card = await by('membership-gift-card').boundingBox(), screen = page.viewportSize();
    assert.ok(Math.abs(card.x + card.width / 2 - screen.width / 2) < 2 && Math.abs(card.y + card.height / 2 - screen.height / 2) < 2, 'the card rests in the centre');
    await by('membership-gift-continue').tap(); await by('profile-membership').waitFor(); await page.waitForTimeout(500); await shot('16-after');
    assert.deepEqual(errors, []);
    console.log('PASS', locale, width, mode);
  } catch (error) { await shot('failure'); throw error; } finally { await context.close(); }
}
const results = await Promise.allSettled(cases.map(visit));
await browser.close();
for (const result of results) if (result.status === 'rejected') { console.error(result.reason); process.exitCode = 1; }
