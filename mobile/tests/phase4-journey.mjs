// Verification from an offer, from the drawer and from Profile. Sandbox DigiLocker only.
// REVIEW_MOBILE_DIST is an `expo export --dev` made with the approved fixtures.
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { resolve } from 'node:path';
import { launch, signIn } from './review-app-helper.mjs';

const out = resolve(process.env.PHASE4_SCREENSHOTS ?? 'test-results/phase4');
await mkdir(out, { recursive: true });
const browser = await launch();
const both = { en: 'Both', ta: 'இரண்டும்', hi: 'दोनों' };

async function start(options) {
  const app = await signIn(browser, options);
  const { page, by } = app;
  const name = `${options.locale ?? 'en'}-${options.width}`;
  const shot = async label => { await page.waitForTimeout(500); await page.screenshot({ path: resolve(out, `${name}-${label}.png`) }); assert(await app.fits(), label + ' fits the width'); };
  const business = async prefix => {
    await by(prefix + 'business-full-name').fill('Review Person');
    await by(prefix + 'business-market-name').fill('Fictional Orchard');
  };
  const address = async section => {
    await (section ? by(section).getByTestId('business-location-manual') : by('business-location-manual')).tap();
    for (const [id, value] of [['address', 'Fictional Market Road'], ['city', 'Chennai'], ['state', 'Tamil Nadu'], ['postcode', '600001']]) await by('business-location-' + id).fill(value);
    await by('app-bottom-sheet').getByRole('button').last().tap();
    await by('app-bottom-sheet').waitFor({ state: 'hidden' });
  };
  const verifyBusiness = () => by('setup-action-region').getByRole('button').last().tap();
  const identity = async () => { await by('identity-verification').waitFor(); await by('verify-digilocker').tap(); };
  const finishGift = async () => { await by('first-bid-reward').waitFor({ timeout: 45000 }); await by('reward-voucher-save').tap({ timeout: 45000 }); await by('first-bid-reward').waitFor({ state: 'hidden' }); };
  const typeOffer = async () => {
    await page.getByLabel(/Offer price per/).filter({ visible: true }).fill('30');
    await page.getByLabel(/Offer quantity in/).filter({ visible: true }).fill('500');
    await by('offer-submit').tap();
    await by('offer-verify-first').tap();
  };
  const draft = async () => [await page.getByLabel(/Offer price per/).filter({ visible: true }).inputValue(), await page.getByLabel(/Offer quantity in/).filter({ visible: true }).inputValue()];
  return { ...app, shot, business, address, verifyBusiness, identity, finishGift, typeOffer, draft };
}
const market = async ({ page, by }) => { await page.getByRole('button', { name: /^Market/ }).or(page.getByRole('tab', { name: /^Market/ })).filter({ visible: true }).first().tap(); await page.locator('[data-testid^="lot-card-"]').filter({ visible: true }).first().waitFor(); };
const firstLot = page => page.locator('[data-testid^="lot-card-"]').filter({ visible: true }).first();

const cases = {
  async 'offer on the lot page comes back with its draft'(o) {
    const app = await start(o), { page, by } = app;
    await market(app);
    await firstLot(page).evaluate(node => node.click());
    await by('lot-preview-offer').tap();
    await app.typeOffer();
    await app.business(''); await app.address(); await app.verifyBusiness();
    await by('identity-verification').waitFor();
    assert.equal(await page.locator('input').filter({ visible: true }).count(), 0, 'no number and no document is asked for');
    await app.shot('identity');
    await by('sandbox-declined').tap(); await by('verify-digilocker').tap(); await by('identity-result-declined').waitFor();
    await app.shot('identity-declined');
    assert.equal(await by('first-bid-reward').count(), 0);
    await by('sandbox-declined').tap(); await app.identity();
    await app.finishGift();
    await by('lot-inline-offer').waitFor();
    assert.deepEqual(await app.draft(), ['30', '500']);
    assert.equal(await page.getByTestId('profile-experience').filter({ visible: true }).count(), 0, 'no jump to Profile');
    assert.equal(await page.getByTestId('buyer-offer-sheet').filter({ visible: true }).count(), 0, 'no quick drawer');
    assert.equal(await by('offer-submit').count(), 1, 'nothing was sent');
    await app.shot('offer-page-restored');
    assert.deepEqual(app.errors, []); await app.ctx.close();
  },
  async 'quick drawer comes back with its draft'(o) {
    const app = await start(o), { page, by } = app;
    await market(app);
    await page.locator('[data-testid^="lot-offer-"]').filter({ visible: true }).first().tap();
    await by('buyer-offer-sheet').waitFor();
    await app.typeOffer();
    await app.business(''); await app.address(); await app.verifyBusiness();
    await app.identity();
    await app.finishGift();
    await by('buyer-offer-sheet').waitFor();
    assert.deepEqual(await app.draft(), ['30', '500']);
    assert.deepEqual(app.errors, []); await app.ctx.close();
  },
  async 'both roles verified once from Profile, then Market, and no second gift'(o) {
    const app = await start({ ...o, role: both.en }), { page, by, btn } = app;
    await by('market-profile').tap();
    await by('profile-verification-status').tap();
    await by('share-business-details').waitFor();
    assert.equal(await by('share-business-details').getAttribute('aria-checked'), 'true', 'shared details by default');
    await app.shot('both-shared');
    await by('share-business-details').tap();
    await by('business-section-buyer').waitFor(); await by('business-section-grower').waitFor();
    await app.shot('both-separate');
    await by('share-business-details').tap();
    await app.business(''); await app.address(); await app.verifyBusiness();
    await app.identity();
    await app.finishGift();
    await by('profile-experience').waitFor({ state: 'hidden' });
    await app.shot('after-gift');
    await by('market-profile').tap();
    for (const role of ['buyer', 'grower']) assert.match(await by('profile-check-' + role).getAttribute('aria-label'), /Sample check|Verified/, role + ' is checked');
    assert.equal(await page.getByTestId('first-bid-reward').count(), 0);
    await by('profile-mode').scrollIntoViewIfNeeded(); await by('profile-mode').tap();
    await by('profile-panel-mode').waitFor();
    assert.equal(await by('profile-panel-mode').getByRole('radio').count(), 0, 'the preference cannot be changed here');
    await app.shot('trading-preference');
    await by('request-trading-change').tap();
    await by('profile-panel-contact').waitFor();
    assert.deepEqual(app.errors, []); await app.ctx.close();
  },
};
const jobs = [
  ...Object.keys(cases).map(name => [name, { width: 412, height: 844 }]),
  ...Object.keys(cases).map(name => [name, { width: 320, height: 700 }]),
].filter(([name]) => !process.env.PHASE4_CASE || name.includes(process.env.PHASE4_CASE));
let failed = 0;
try {
  for (const [name, o] of jobs) await cases[name](o).then(() => console.log('PASS', name, o.width),
    error => { failed++; console.error('FAIL', name, o.width, error.message.slice(0, 900)); });
} finally { await browser.close(); }
process.exitCode = failed ? 1 : 0;
