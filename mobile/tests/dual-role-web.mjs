// Both roles in one shell: defaults, separate checks, one pass, appearance and kept state.
// Needs an `expo export --dev` fixture build (REVIEW_MOBILE_DIST) and the Grower build (REVIEW_GROWER_DIST). DUAL_CASE: <locale>-<width>.
import assert from 'node:assert/strict';
import { mkdir, stat } from 'node:fs/promises';
import { extname, resolve } from 'node:path';
import { chromium } from 'playwright-core';
const roots = { 'https://mobile-dashboard-test.invalid': resolve(process.env.REVIEW_MOBILE_DIST || 'dashboard-test-dist'), 'https://grower-dashboard-test.invalid': resolve(process.env.REVIEW_GROWER_DIST || '../grower/dist') };
const home = 'https://mobile-dashboard-test.invalid', [locale, wide] = (process.env.DUAL_CASE || 'en-412').split('-'), width = +wide, height = width === 320 ? 640 : 844;
const shots = process.env.DUAL_EVIDENCE && resolve(process.env.DUAL_EVIDENCE); if (shots) await mkdir(shots, { recursive: true });
const words = { en: ['Get Started', 'English', 'Continue', 'Both', 'Buyer', 'Grower', 'Send OTP'], ta: ['Get Started', 'தமிழ்', 'தொடரவும்', 'இரண்டும்', 'வாங்குபவர்', 'விவசாயி', 'குறியீட்டை அனுப்பு'], hi: ['Get Started', 'हिन्दी', 'जारी रखें', 'दोनों', 'खरीदार', 'उत्पादक', 'कोड भेजें'] }[locale];
const [started, language, next, bothLabel, , growerLabel, send] = words;
const mime = { '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css', '.ttf': 'font/ttf', '.woff2': 'font/woff2', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.json': 'application/json' };
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || '/opt/pw-browsers/chromium', args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });

async function phone({ colorScheme = 'light', reducedMotion = 'reduce', storage } = {}) {
  const context = await browser.newContext({ viewport: { width, height }, isMobile: true, hasTouch: true, reducedMotion, colorScheme, storageState: storage });
  await context.route('**/*', async route => {
    const url = new URL(route.request().url()), root = roots[url.origin]; if (!root) return route.abort();
    const path = resolve(root, '.' + decodeURIComponent(url.pathname));
    for (const file of [path, path + '.html', resolve(path, 'index.html')]) if (await stat(file).then(x => x.isFile(), () => false)) return route.fulfill({ path: file, contentType: mime[extname(file)] });
    return route.fulfill({ status: 404 });
  });
  const page = await context.newPage(), errors = []; page.setDefaultTimeout(20000); page.on('pageerror', e => errors.push(e.message));
  const by = id => page.getByTestId(id).filter({ visible: true }), button = name => page.getByRole('button', { name, exact: true }).filter({ visible: true });
  const frame = page.frameLocator('iframe[title="SWABHIMAAN Grower Dashboard"]'), inside = id => frame.getByTestId(id);
  const shot = name => shots && page.screenshot({ path: resolve(shots, `${locale}-${width}-${name}.png`) });
  const tab = i => by('floating-market-nav').getByRole('button').nth(i).click();
  const role = async name => { await by(`trading-mode-${name}`).click(); await page.waitForFunction(id => document.querySelector(`[data-testid="${id}"]`)?.getAttribute('aria-checked') === 'true', `trading-mode-${name}`); };
  const signIn = async number => { await by('phone-number').fill(number); await button(send).last().click(); await by('otp-code').fill('024681'); await by('market-profile').waitFor(); };
  const onboard = async (label, number = '9000000005') => {
    await button(started).click(); await page.getByRole('radio', { name: language, exact: true }).click(); await button(next).click();
    if (label) await page.getByRole('radio', { name: label, exact: true }).click();
    await button(next).click(); await signIn(number);
  };
  const business = async shop => {
    await by('business-full-name').fill('Review Person'); await by('business-market-name').fill(shop); await by('business-location-manual').click();
    for (const [id, value] of [['address', 'Fictional Market Road'], ['city', 'Chennai'], ['state', 'Tamil Nadu'], ['postcode', '600001']]) await by('business-location-' + id).fill(value);
    await by('app-bottom-sheet').getByRole('button').last().click(); await by('app-bottom-sheet').waitFor({ state: 'hidden' });
  };
  const submit = () => by('setup-action-region').getByRole('button').last().click();
  const aadhaar = async () => { await by('aadhaar-number').fill('234123412346'); await by('verify-sample-identity').click(); await by('aadhaar-otp').fill('246810'); };
  const gift = async () => { const box = by('first-bid-reward'); await box.waitFor(); for (let i = 0; i < 12 && await box.count(); i++) { await box.click({ position: { x: width / 2, y: height / 2 }, force: true }).catch(() => {}); await page.waitForTimeout(700); } await box.waitFor({ state: 'hidden' }); };
  const back = () => by('onboarding-back').click();
  return { context, page, by, button, frame, inside, shot, tab, role, onboard, signIn, business, submit, aadhaar, gift, back, errors };
}
const status = (a, role) => a.by(`profile-check-${role}`).getAttribute('aria-label');
const step = name => console.log(`  ok ${locale}-${width} ${name}`);

try {
  { // Nobody chose anything: English, Grower, the phone's own appearance.
    const a = await phone({ colorScheme: 'dark' });
    await a.page.goto(home, { waitUntil: 'domcontentloaded', timeout: 120000 });
    assert.equal(await a.page.evaluate(() => document.documentElement.lang), 'en');
    await a.onboard(null);
    await a.inside('seller-dashboard').waitFor();
    assert.equal(await a.by('workspace-active-role').innerText(), growerLabel); assert.equal(await a.by('trading-mode-switch').count(), 0, 'one role needs no choice');
    assert.equal(await a.frame.locator('html').getAttribute('data-theme'), 'dark'); await a.shot('grower-only-dark');
    await a.page.emulateMedia({ colorScheme: 'light' });
    await a.page.waitForFunction(() => getComputedStyle(document.documentElement).colorScheme === 'light'); await a.frame.locator('html[data-theme="light"]').waitFor();
    step('fresh defaults, and System follows the phone while the app is open');
    assert.deepEqual(a.errors, []); await a.context.close();
  }
  const a = await phone();
  await a.page.goto(home, { waitUntil: 'domcontentloaded', timeout: 120000 }); await a.onboard(bothLabel);
  await a.inside('seller-dashboard').waitFor(); assert.equal(await a.by('trading-mode-grower').getAttribute('aria-checked'), 'true', 'Both opens the Grower side first');
  for (const id of ['trading-mode-buyer', 'trading-mode-grower', 'market-profile', 'market-notifications', 'dashboard-search']) { const box = await a.by(id).boundingBox(); assert(box.height >= 47.5 && box.x >= 0 && box.x + box.width <= width + .5, id); }
  await a.shot('both-grower');
  // The shared parts are the same elements on both sides, and the Grower page does not load again.
  await a.page.evaluate(() => { for (const id of ['market-profile', 'market-notifications', 'trading-mode-switch', 'floating-market-nav', 'workspace-search']) document.querySelector(`[data-testid="${id}"]`).__kept = true; });
  await a.frame.locator('html').evaluate(node => { node.ownerDocument.defaultView.__kept = true; });
  const place = async () => Promise.all(['market-profile', 'trading-mode-switch', 'dashboard-search', 'floating-market-nav'].map(id => a.by(id).boundingBox()));
  const before = await place(); await a.role('buyer'); await a.page.waitForTimeout(300); assert.deepEqual(await place(), before, 'nothing in the shell moves'); await a.shot('both-buyer');
  const top = node => node.evaluate(el => el.getBoundingClientRect().top);
  if (locale === 'en') assert(Math.abs(await top(a.page.getByText('A grower wants your reply').filter({ visible: true })) - await top(a.inside('seller-new-offers-count'))) < 1, 'both homes start at the same height');
  // Each side keeps its own tab and scroll position.
  await a.tab(2); await a.role('grower'); await a.tab(1); await a.inside('grower-scroll-content').evaluate(node => { node.scrollTop = 400; }); await a.page.waitForTimeout(300);
  const offscreen = await a.by('workspace-search').evaluate(node => node.getBoundingClientRect().bottom);
  await a.role('buyer'); await a.page.getByText({ en: 'Needs your reply' }[locale] ?? /./).filter({ visible: true }).first().waitFor(); await a.by('buyer-scroll-content').waitFor(); assert.equal(await a.by('dashboard-search').count(), 0, 'still on My Bids');
  await a.role('grower'); assert.equal(await a.inside('grower-scroll-content').evaluate(node => node.scrollTop), 400); assert(offscreen > 100, 'Stock keeps its search in view');
  assert(await a.page.evaluate(() => ['market-profile', 'market-notifications', 'trading-mode-switch', 'floating-market-nav', 'workspace-search'].every(id => document.querySelector(`[data-testid="${id}"]`).__kept)));
  assert(await a.frame.locator('html').evaluate(node => node.ownerDocument.defaultView.__kept)); step('one shell: same elements, same places, kept tabs and scroll, no reload');
  // The same search field filters the stock.
  await a.by('stock-search').fill('apple'); await a.page.waitForTimeout(300); assert.equal(await a.inside('grower-scroll-content').getByRole('article').count(), 1);
  await a.by('stock-search').fill('zzz'); await a.inside('stock-no-match').waitFor(); await a.by('market-search-clear').click(); await a.tab(0);
  // Slides away while reading, and comes back on the first move up.
  await a.inside('grower-scroll-content').evaluate(node => { node.scrollTop = 300; }); await a.page.waitForFunction(() => document.querySelector('[data-testid="trading-mode-switch"]').getBoundingClientRect().bottom < 70);
  await a.inside('grower-scroll-content').evaluate(node => { node.scrollTop = 120; }); await a.page.waitForFunction(() => document.querySelector('[data-testid="trading-mode-switch"]').getBoundingClientRect().top > 60); step('search filters stock and slides with the page');
  // A Grower dialog covers the app's own bars too.
  await a.by('market-notifications').click(); const sheet = a.frame.locator('.notification-sheet[open]'); await sheet.waitFor(); await a.page.waitForTimeout(400);
  assert.equal(await a.page.evaluate(([x, y]) => document.elementFromPoint(x, y)?.tagName, [width / 2, 30]), 'IFRAME', 'the header is under the shade'); await a.shot('grower-sheet');
  assert.equal(await a.frame.locator('body').evaluate(node => getComputedStyle(node).backgroundColor + getComputedStyle(node.parentElement).backgroundColor), 'rgba(0, 0, 0, 0)'.repeat(2), 'the app shows through the shade');
  await a.page.goBack(); await sheet.waitFor({ state: 'hidden' }); await a.page.waitForTimeout(400);
  assert.notEqual(await a.page.evaluate(([x, y]) => document.elementFromPoint(x, y)?.tagName, [width / 2, 30]), 'IFRAME'); step('dialogs lie over the shell, and Back closes them');

  // Verify the Grower. The Buyer must stay as it was.
  await a.by('market-profile').click(); assert.match(await status(a, 'grower'), new RegExp(growerLabel)); await a.shot('profile-before');
  const notStarted = (await status(a, 'buyer')).split(', ')[1];
  await a.by('profile-verification-status').click(); await a.business('Fictional Farm'); await a.by('share-business-details').scrollIntoViewIfNeeded(); await a.shot('grower-details');
  assert.equal(await a.by('share-business-details').getAttribute('aria-checked'), 'false', 'sharing is never assumed'); await a.by('share-business-details').click(); await a.submit(); await a.aadhaar(); await a.gift();
  await a.by('profile-role-checks').waitFor(); await a.page.waitForTimeout(2500); await a.shot('profile-one-role');
  const verified = (await status(a, 'grower')).split(', ')[1]; assert.notEqual(verified, notStarted); assert.notEqual((await status(a, 'buyer')).split(', ')[1], verified, 'the Buyer is not verified by the Grower');
  await a.back(); await a.by('workspace-role-verified').waitFor(); await a.role('buyer'); assert.equal(await a.by('workspace-role-verified').count(), 0); step('Grower verified, Buyer not');
  // The pass is the same one on both sides; the second role brings no second gift.
  await a.by('market-profile').click(); await a.by('profile-hub').waitFor(); await a.by('profile-verification-status').click();
  assert.equal(await a.by('business-market-name').inputValue(), 'Fictional Farm', 'shared details are filled in, ready to confirm'); await a.shot('buyer-shared-details'); await a.submit();
  await a.by('profile-role-checks').waitFor(); await a.page.waitForTimeout(2500); assert.equal(await a.by('first-bid-reward').count(), 0); assert.equal((await status(a, 'buyer')).split(', ')[1], verified); assert.equal((await status(a, 'grower')).split(', ')[1], verified); await a.shot('profile-both'); await a.back();
  step('shared details are confirmed, not approved; no second gift');

  // Spend it on the Grower side: an accepted bid. It is gone on the Buyer side too, and after signing out.
  await a.role('grower'); await a.tab(2); await a.page.waitForTimeout(500);
  await a.frame.locator('[data-testid^="grower-bid-card-"]').first().getByRole('button').last().click(); await a.page.waitForTimeout(400); await a.shot('grower-offer');
  const dialog = a.frame.getByRole('dialog').last(); await dialog.getByRole('button', { name: /^(Accept|ஏற்|स्वीकार)/ }).first().click(); await a.page.waitForTimeout(400);
  await a.frame.getByRole('dialog').last().getByRole('button', { name: /(Accept|உறுதிசெய்|पुष्टि करें)/ }).last().click(); await a.page.waitForTimeout(800);
  await a.page.keyboard.press('Escape'); await a.page.waitForTimeout(400);
  await a.by('market-profile').click(); await a.by('profile-role-checks').waitFor(); await a.page.waitForTimeout(600); assert.doesNotMatch(await a.by('profile-hub').textContent(), /voucher ready|வவுச்சர் தயார்|वाउचर तैयार/, 'a spent pass leaves the active rewards'); await a.back();
  await a.role('buyer'); await a.by('market-profile').click(); await a.page.waitForTimeout(600); assert.doesNotMatch(await a.by('profile-hub').textContent(), /voucher ready|வவுச்சர் தயார்|वाउचर तैयार/); await a.shot('profile-pass-used'); step('one pass: spent on one side, gone on both');

  // Appearance chosen in the app reaches both sides and lasts.
  await a.page.evaluate(() => localStorage.setItem('swabhimaan.appearance.v1', JSON.stringify({ theme: 'dark', textSize: 'system' })));
  await a.page.reload({ waitUntil: 'domcontentloaded' });
  const ground = await a.page.evaluate(() => getComputedStyle(document.body).backgroundColor); assert.equal(ground, 'rgb(14, 15, 13)', 'dark before anything is drawn');
  const saved = JSON.parse(await a.page.evaluate(() => JSON.stringify(localStorage)));
  assert(Object.values(saved).some(value => /"activeMode":"buyer"/.test(value)), 'the last side is remembered');
  // The sample session ends with the page. Signing in again must not bring the pass back.
  await a.button(started).click().catch(() => {});
  await a.page.goto(home + '/auth/mobile', { waitUntil: 'domcontentloaded' }); await a.signIn('9000000005');
  assert.equal(await a.by('trading-mode-buyer').getAttribute('aria-checked'), 'true', 'a saved choice wins over the default'); await a.role('grower'); await a.frame.locator('html[data-theme="dark"]').waitFor(); await a.inside('seller-dashboard').waitFor(); await a.shot('both-grower-dark');
  // Changed in Settings while trading as a Grower: both sides follow, and a fresh Grower page opens in the right one.
  const theme = async (at, name) => { await a.by('market-profile').click(); await a.by('profile-appearance').click(); await a.by('app-bottom-sheet').getByRole('radio').nth(at).click(); await a.page.keyboard.press('Escape'); await a.by('app-bottom-sheet').waitFor({ state: 'hidden' }); await a.back(); await a.frame.locator(`html[data-theme="${name}"]`).waitFor(); assert.equal(await a.page.evaluate(() => getComputedStyle(document.documentElement).colorScheme), name); };
  await theme(1, 'light'); await a.page.locator('iframe[title="SWABHIMAAN Grower Dashboard"]').evaluate(node => { node.src = String(node.src); }); await a.page.waitForTimeout(1500);
  await a.frame.locator('html[data-theme="light"]').waitFor(); await a.inside('seller-dashboard').waitFor(); await a.by('grower-load-state').waitFor({ state: 'hidden' }); await theme(2, 'dark'); step('appearance changed from the Grower side, and after its page reloads');
  await a.by('market-profile').click(); await a.by('profile-verification-status').click(); await a.business('Fictional Farm'); await a.submit(); await a.aadhaar(); await a.by('profile-role-checks').waitFor(); await a.page.waitForTimeout(2500);
  assert.equal(await a.by('first-bid-reward').count(), 0, 'no new gift'); assert.doesNotMatch(await a.by('profile-hub').textContent(), /voucher ready|வவுச்சர் தயார்|वाउचर तैयार/, 'the spent pass stays spent'); await a.shot('profile-signed-in-again'); step('appearance, last side and the spent pass outlive the session');
  assert.deepEqual(a.errors, []); await a.context.close();
  console.log(`dual-role-web ${locale}-${width}: passed`);
} finally { await browser.close(); }
