// Appearance: theme and text size apply at once, survive a reload, reset, and stay readable. Sign-in keeps its light scene.
// REVIEW_MOBILE_DIST is an `expo export --dev` made with the approved fixtures (see android-review-release.yml).
import assert from 'node:assert/strict';
import { launch, origin, signIn } from './review-app-helper.mjs';

const key = 'swabhimaan.appearance.v1', browser = await launch();
const light = 'rgb(255, 249, 234)', dark = 'rgb(14, 15, 13)';
const saved = value => ({ storageState: { cookies: [], origins: [{ origin, localStorage: [{ name: key, value }] }] } });
const canvas = page => page.evaluate(() => getComputedStyle(document.body).backgroundColor);
const ratio = node => node.evaluate(element => {
  const rgb = value => value.match(/[\d.]+/g).slice(0, 3).map(Number);
  const lum = value => rgb(value).map(v => (v /= 255) <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4).reduce((sum, v, i) => sum + v * [.2126, .7152, .0722][i], 0);
  const style = getComputedStyle(element), a = lum(style.color), b = lum(style.backgroundColor);
  return (Math.max(a, b) + .05) / (Math.min(a, b) + .05);
});
const openAppearance = async ({ by }) => { await by('market-profile').tap(); await by('profile-appearance').tap(); await by('app-bottom-sheet').waitFor(); };

async function choices() {
  const app = await signIn(browser, { width: 320, height: 640, context: { colorScheme: 'light' } }), { page, by, btn, errors, fits } = app;
  const pick = (name, at = 0) => page.getByRole('radio', { name, exact: true }).filter({ visible: true }).nth(at).tap();
  const stored = () => page.evaluate(name => JSON.parse(localStorage.getItem(name)), key);
  await openAppearance(app);
  assert.equal(await canvas(page), light);
  const label = page.getByRole('radio', { name: 'Light', exact: true }).locator('div').first();
  const size = () => label.evaluate(node => parseFloat(getComputedStyle(node).fontSize));
  const before = await size();
  await pick('Dark');
  await page.waitForTimeout(200);
  assert.equal(await canvas(page), dark, 'dark applies at once');
  await pick('Extra large');
  await page.waitForTimeout(200);
  assert(await size() > before * 1.15, 'the text grows at once');
  assert(await fits(), 'extra large text fits 320 px');
  assert.deepEqual(await stored(), { theme: 'dark', textSize: 'extraLarge' });
  await btn('Reset to default').tap();
  await page.waitForTimeout(200);
  assert.deepEqual(await stored(), { theme: 'system', textSize: 'system' });
  assert.equal(await canvas(page), light);
  await page.emulateMedia({ colorScheme: 'dark' });
  await page.waitForTimeout(300);
  assert.equal(await canvas(page), dark, 'System follows the phone');
  assert.deepEqual(errors, []);
  await app.ctx.close();
}

async function preview() {
  const app = await signIn(browser, { locale: 'ta', width: 320, height: 640 });
  await openAppearance(app);
  const card = await app.by('app-bottom-sheet').innerText();
  assert.match(card, /கிலோ/, 'the card uses Tamil units');
  assert.doesNotMatch(card, /\bkg\b/);
  await app.ctx.close();
}

async function readable() {
  const app = await signIn(browser, { context: saved('{"theme":"dark","textSize":"system"}') }), { page, by, errors } = app;
  await by('market-profile').tap();
  await by('profile-verification-status').tap();
  await by('business-full-name').fill('Review Person');
  assert(await ratio(by('business-full-name')) >= 4.5, 'business fields are readable in dark');
  await by('business-market-name').fill('Fictional Orchard');
  await by('business-location-manual').tap();
  for (const [id, value] of [['address', 'Fictional Market Road'], ['city', 'Chennai'], ['state', 'Tamil Nadu'], ['postcode', '600001']]) await by('business-location-' + id).fill(value);
  await by('app-bottom-sheet').getByRole('button').last().tap();
  await by('app-bottom-sheet').waitFor({ state: 'hidden' });
  await by('setup-action-region').getByRole('button').last().tap();
  await by('aadhaar-number').fill('234123412346'); // Passes the checksum; not a real person.
  assert(await ratio(by('aadhaar-number')) >= 4.5, 'the Aadhaar number is readable in dark');
  assert.deepEqual(errors, []);
  await app.ctx.close();
}

async function signInStaysLight() {
  const app = await signIn(browser, { context: saved('not json') }); // Damaged data falls back to the defaults.
  assert.equal(await canvas(app.page), light);
  await app.ctx.close();
  const ctx = await browser.newContext({ ...saved('{"theme":"dark","textSize":"system"}'), reducedMotion: 'reduce', viewport: { width: 412, height: 844 } });
  await app.serve(ctx);
  const page = await ctx.newPage();
  await page.goto(origin);
  const button = page.getByRole('button', { name: 'Sign In', exact: true }).filter({ visible: true });
  await button.waitFor();
  assert.notEqual(await button.evaluate(node => getComputedStyle(node).backgroundColor), dark);
  await ctx.close();
}

try {
  await Promise.all([choices(), preview(), readable(), signInStaysLight()]);
  console.log('Appearance: choices, reset, system, readable fields and light sign-in passed');
} finally {
  await browser.close();
}
