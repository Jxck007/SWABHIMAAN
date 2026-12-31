// Verification answers, OTP boxes, photo sheet, unread badge and grower skeleton.
// VERIFY_MOBILE_DIST is an `expo export --dev` made with the approved fixtures (see android-review-release.yml).
import assert from 'node:assert/strict';
import { mkdir, readFile, stat } from 'node:fs/promises';
import { Buffer } from 'node:buffer';
import { extname, resolve, sep } from 'node:path';
import { chromium } from 'playwright-core';

const mobileRoot = resolve(process.env.VERIFY_MOBILE_DIST ?? 'dashboard-test-dist');
const growerRoot = resolve(process.env.VERIFY_GROWER_DIST ?? '../grower/dist');
const out = resolve(process.env.VERIFY_SCREENSHOTS ?? 'test-results/verification-feedback');
const origins = { 'https://mobile-dashboard-test.invalid': mobileRoot, 'https://grower-dashboard-test.invalid': growerRoot };
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.ttf': 'font/ttf', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.json': 'application/json' };
const locales = {
  en: { width: 412, height: 844, lang: 'English', next: 'Continue', buyer: 'Buyer', grower: 'Grower', send: 'Send OTP', verify: 'Verify', business: 'Verify business' },
  ta: { width: 320, height: 640, lang: 'தமிழ்', next: 'தொடரவும்', buyer: 'வாங்குபவர்', grower: 'விவசாயி', send: 'குறியீட்டை அனுப்பு', verify: 'சரிபார்', business: 'வணிகத்தைச் சரிபார்' },
  hi: { width: 360, height: 740, lang: 'हिन्दी', next: 'जारी रखें', buyer: 'खरीदार', grower: 'उत्पादक', send: 'कोड भेजें', verify: 'पुष्टि करें', business: 'व्यवसाय सत्यापित करें' },
};
await mkdir(out, { recursive: true });
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || '/usr/bin/chromium', args: ['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });

async function open(locale, role, reducedMotion = 'no-preference') {
  const l = locales[locale];
  let releaseGrower = () => {};
  const growerHeld = new Promise(done => { releaseGrower = done; });
  const ctx = await browser.newContext({ viewport: { width: l.width, height: l.height }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, reducedMotion,
    userAgent: 'Mozilla/5.0 (Linux; Android 14; Pixel 7) AppleWebKit/537.36 Chrome/130 Mobile Safari/537.36' });
  await ctx.route('**/*', async route => {
    const url = new URL(route.request().url());
    const root = origins[url.origin];
    if (!root) return route.abort();
    if (root === growerRoot) await growerHeld;
    const path = resolve(root, '.' + decodeURIComponent(url.pathname));
    if (path !== root && !path.startsWith(root + sep)) return route.abort();
    for (const file of [path, path + '.html', resolve(path, 'index.html')])
      if (await stat(file).then(x => x.isFile(), () => false)) return route.fulfill({ path: file, contentType: types[extname(file)] });
    return route.fulfill({ status: 404 });
  });
  const page = await ctx.newPage();
  page.setDefaultTimeout(20000);
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  const by = id => page.getByTestId(id).filter({ visible: true }).first();
  const btn = name => page.getByRole('button', { name, exact: true }).filter({ visible: true });
  const shot = async name => {
    assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), name + ' fits the width');
    await page.screenshot({ path: resolve(out, `${locale}-${l.width}-${name}.png`) });
  };
  await page.goto('https://mobile-dashboard-test.invalid', { waitUntil: 'domcontentloaded' });
  await btn('Get Started').tap();
  await page.waitForTimeout(700);
  await page.getByRole('radio', { name: l.lang, exact: true }).tap();
  await btn(l.next).tap();
  await page.getByRole('radio', { name: l[role], exact: true }).filter({ visible: true }).tap();
  await btn(l.next).tap();
  await by('phone-number').waitFor();
  await page.waitForTimeout(500);
  await by('phone-number').fill('9000000005');
  await btn(l.send).tap();
  await by('otp-code').waitFor();
  return { ctx, page, by, btn, shot, errors, l, releaseGrower };
}

async function buyer(locale) {
  const { ctx, page, by, btn, shot, errors, l } = await open(locale, 'buyer');
  // A wrong code shows the cross, and typing again clears it at once.
  await by('otp-code').fill('111111');
  await by('verify-error').waitFor();
  await page.waitForTimeout(450);
  await shot('otp-cross');
  await by('verify-error').waitFor({ state: 'hidden' });
  await shot('otp-wrong');
  await btn(l.verify).tap();
  await by('verify-error').waitFor();
  await by('otp-code').fill('02468');
  assert.equal(await page.getByTestId('verify-error').count(), 0, 'typing clears the cross without waiting');
  await by('otp-code').fill('024681');
  await by('otp-success-tick').waitFor();
  await page.waitForTimeout(550);
  await shot('otp-success');

  // Reading everything removes the badge and says so.
  await by('market-notification-badge').waitFor();
  await by('market-notifications').tap();
  await by('notification-mark-read').waitFor();
  const target = await by('notification-mark-read').boundingBox();
  assert(target.width >= 48 && target.height >= 48, 'mark all as read is a 48dp target');
  await page.waitForTimeout(400);
  await shot('notifications');
  await by('notification-mark-read').tap();
  await page.getByTestId('market-notification-badge').waitFor({ state: 'detached' });
  assert.equal(await page.getByTestId('notification-unread').count(), 0);
  await by('notification-count').waitFor();
  await shot('notifications-read');
  await by('sheet-close').tap();
  await by('app-bottom-sheet').waitFor({ state: 'hidden' });

  // The photo choices live in one sheet: Escape closes only that sheet.
  await by('market-profile').tap();
  await by('profile-photo').tap();
  await by('profile-photo-camera').waitFor();
  assert.equal(await page.getByTestId('profile-remove-photo').count(), 0, 'nothing to remove yet');
  await page.waitForTimeout(500);
  await page.keyboard.press('Escape');
  await by('action-sheet').waitFor({ state: 'hidden' });
  await by('profile-name').waitFor();
  await by('profile-choose-photo').tap();
  await page.waitForTimeout(500);
  const [chooser] = await Promise.all([page.waitForEvent('filechooser'), by('profile-photo-files').tap()]);
  await chooser.setFiles(new URL('../assets/market/shimla_apples.jpg', import.meta.url).pathname);
  await by('profile-apply-crop').tap();
  await by('profile-photo-preview').waitFor();
  await by('profile-choose-photo').tap();
  await by('profile-remove-photo').waitFor();
  await page.waitForTimeout(500);
  await shot('photo-sheet');
  await by('action-sheet-cancel').tap();
  await by('action-sheet').waitFor({ state: 'hidden' });
  await by('profile-save-edits').tap();
  await by('settings-saved').waitFor();
  await by('app-bottom-sheet').waitFor({ state: 'hidden' });
  await by('profile-avatar').getByTestId('profile-photo-preview').waitFor();

  // Business, then Aadhaar, in one run.
  await by('profile-verification-status').tap();
  await by('business-full-name').fill('Review Person');
  await by('business-market-name').fill('Fictional Orchard');
  await by('business-location-manual').tap();
  for (const [id, value] of [['address', 'Fictional Market Road'], ['city', 'Chennai'], ['state', 'Tamil Nadu'], ['postcode', '600001']]) await by('business-location-' + id).fill(value);
  await by('app-bottom-sheet').getByRole('button').last().tap();
  await by('app-bottom-sheet').waitFor({ state: 'hidden' });
  await by('setup-action-region').getByRole('button').last().tap();
  // Verify covers both checks, so the full success waits for the second one.
  await by('verification-progress').waitFor();
  assert.equal(await page.getByTestId('verify-success').count(), 0);
  await shot('business-done-aadhaar-next');
  await by('aadhaar-verification').waitFor();
  // Take photo opens the camera itself, and a photo over 5 MB is made smaller, not refused.
  const [camera] = await Promise.all([page.waitForEvent('filechooser'), by('aadhaar-camera').tap()]);
  assert.equal(await camera.element().getAttribute('capture'), 'environment');
  const photo = await readFile(new URL('../assets/market/shimla_apples.jpg', import.meta.url));
  await camera.setFiles({ name: 'camera.jpg', mimeType: 'image/jpeg', buffer: Buffer.concat([photo, Buffer.alloc(6 * 1024 * 1024)]) });
  await by('aadhaar-remove-photo').tap();
  await page.locator('input:visible').first().fill('234123412346');
  await page.getByTestId('verify-sample-identity').filter({ visible: true }).tap();
  await by('aadhaar-otp').fill('111111');
  await by('verify-error').waitFor();
  await page.waitForTimeout(450);
  await shot('aadhaar-cross');
  await by('verify-error').waitFor({ state: 'hidden' });
  await by('aadhaar-otp').fill('246810');
  await by('verify-success').waitFor();
  await page.waitForTimeout(500);
  await shot('aadhaar-success');
  await page.waitForURL(/\/market/);
  assert.deepEqual(errors, []);
  await ctx.close();
  console.log('PASS verification answers, badge and photo sheet', locale, l.width);
}

async function grower(locale) {
  const { ctx, page, by, shot, errors, l, releaseGrower } = await open(locale, 'grower');
  await by('otp-code').fill('024681');
  await by('grower-skeleton').waitFor();
  await page.waitForTimeout(300);
  await shot('grower-skeleton');
  releaseGrower();
  await by('grower-load-state').waitFor({ state: 'hidden' });
  assert.deepEqual(errors, []);
  await ctx.close();
  console.log('PASS grower skeleton gives way to the dashboard', locale, l.width);
}

async function still() {
  const { ctx, page, by, errors } = await open('en', 'buyer', 'reduce');
  await by('otp-code').fill('111111');
  await by('verify-error').waitFor();
  const seen = await by('verify-error').evaluate(async el => {
    const read = () => new DOMMatrix(getComputedStyle(el).transform).m41;
    const values = [];
    for (let i = 0; i < 20; i++) { values.push(read()); await new Promise(requestAnimationFrame); }
    return values;
  });
  assert(seen.every(x => Math.abs(x) < 0.01), 'reduced motion never shakes');
  assert.deepEqual(errors, []);
  await page.close();
  await ctx.close();
  console.log('PASS reduced motion');
}

const only = process.env.VERIFY_ONLY_LOCALE;
const runs = Object.keys(locales).filter(x => !only || x === only).flatMap(x => [buyer(x), grower(x)]);
if (!only || only === 'en') runs.push(still());
const results = await Promise.allSettled(runs);
await browser.close();
const failed = results.filter(x => x.status === 'rejected');
failed.forEach(x => console.error(x.reason));
assert.equal(failed.length, 0);
