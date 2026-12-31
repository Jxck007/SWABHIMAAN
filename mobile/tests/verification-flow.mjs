// Verify on the Profile card covers both checks: no celebration between them and one at the end.
// REVIEW_MOBILE_DIST is an `expo export --dev` made with the approved fixtures (see android-review-release.yml).
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { resolve } from 'node:path';
import { launch, signIn } from './review-app-helper.mjs';

const out = resolve(process.env.FLOW_SCREENSHOTS ?? 'test-results/verification-flow');
await mkdir(out, { recursive: true });
const browser = await launch();
const sampleNumber = '234123412346'; // Passes the checksum; not a real person.

async function start(options, name) {
  const app = await signIn(browser, options);
  const { page, by } = app;
  const shot = async label => {
    assert(await app.fits(), label + ' fits the width');
    await page.screenshot({ path: resolve(out, `${name}-${label}.png`) });
  };
  const openAccount = async () => { await by('profile-security').tap(); await by('account-security-sheet').waitFor(); };
  const fillBusiness = async () => {
    await by('business-full-name').fill('Review Person');
    await by('business-market-name').fill('Fictional Orchard');
    await by('business-location-manual').tap();
    for (const [id, value] of [['address', 'Fictional Market Road'], ['city', 'Chennai'], ['state', 'Tamil Nadu'], ['postcode', '600001']]) await by('business-location-' + id).fill(value);
    await by('app-bottom-sheet').getByRole('button').last().tap();
    await by('app-bottom-sheet').waitFor({ state: 'hidden' });
  };
  const submitBusiness = () => by('setup-action-region').getByRole('button').last();
  const enterNumber = async () => { await by('aadhaar-number').fill(sampleNumber); await by('verify-sample-identity').tap(); await by('aadhaar-otp').waitFor(); };
  // A later version submits a complete code by itself, so Verify may already be busy.
  const enterCode = async code => { await by('aadhaar-otp').fill(code); await by('verify-sample-identity').tap({ timeout: 500 }).catch(() => {}); };
  await by('market-profile').tap();
  await by('profile-experience').waitFor();
  return { ...app, shot, openAccount, fillBusiness, submitBusiness, enterNumber, enterCode };
}
const status = by => by('profile-verification-status').getAttribute('aria-label');

const cases = {
  async 'both from fresh, with failure, back and resume'(o) {
    const { page, by, shot, openAccount, fillBusiness, submitBusiness, enterNumber, enterCode, celebrations, errors, ctx } = await start(o, 'both-' + o.locale);
    await openAccount();
    assert.equal(await page.getByTestId(/verification-action$/).count(), 0, 'the account sheet starts no check');
    await by('sheet-close').tap();
    await by('app-bottom-sheet').waitFor({ state: 'hidden' });
    await by('profile-verification-status').tap();
    await fillBusiness();
    await submitBusiness().evaluate(node => { node.click(); node.click(); });
    await by('verification-progress').waitFor();
    await page.waitForTimeout(450);
    assert.deepEqual(await celebrations(), [], 'no celebration between the two checks');
    await shot('1-aadhaar-next');
    await page.goBack();
    await by('profile-experience').waitFor();
    await page.waitForTimeout(300);
    await shot('2-resume-from-profile');
    const waiting = await status(by);
    await by('profile-verification-status').tap();
    await by('verification-progress').waitFor();
    assert.equal(await page.getByTestId('business-full-name').count(), 0, 'the confirmed business step is skipped');
    await enterNumber();
    await enterCode('111111');
    await by('verify-error').waitFor();
    await by('verify-error').waitFor({ state: 'hidden' });
    await by('verification-progress').waitFor();
    assert.deepEqual(await celebrations(), []);
    await shot('3-wrong-code');
    await enterCode('246810');
    await by('verify-success').waitFor();
    await page.waitForTimeout(450);
    await shot('4-both-success');
    await by('first-bid-reward').waitFor();
    assert.equal((await celebrations()).length, 1, 'exactly one celebration, at the very end');
    assert.notEqual(await status(by), waiting);
    assert.deepEqual(errors, []);
    await ctx.close();
  },
};
for (const identity of ['not-confirmed', 'not-connected']) cases['second check ' + identity + ' keeps the first'] = async o => {
  const { page, by, shot, fillBusiness, submitBusiness, enterNumber, enterCode, celebrations, errors, ctx } = await start({ ...o, identity }, identity + '-' + o.locale);
  await by('profile-verification-status').tap();
  await fillBusiness();
  await submitBusiness().tap();
  await by('verification-progress').waitFor();
  await enterNumber();
  for (let attempt = 0; attempt < 2; attempt++) {
    await enterCode('246810');
    await by('verify-error').waitFor();
    await by('verify-error').waitFor({ state: 'hidden' });
    await page.locator('#aadhaar-otp-error:visible').waitFor();
  }
  await shot('second-check-failed');
  await by('verification-progress').waitFor();
  await by('onboarding-back').tap();
  await by('profile-experience').waitFor();
  const left = await status(by);
  assert.match(left, /Aadhaar|ஆதார்|आधार/, 'only Aadhaar is still open');
  assert.doesNotMatch(left, /Business|வணிக|व्यवसाय/, 'the business result is kept');
  assert.deepEqual(await celebrations(), []);
  assert.deepEqual(errors, []);
  await ctx.close();
};

const names = Object.keys(cases);
const jobs = [
  [names[0], { locale: 'en', width: 412, height: 844, reducedMotion: 'no-preference' }],
  [names[0], { locale: 'ta', width: 320, height: 640 }],
  [names[0], { locale: 'hi', width: 360, height: 740 }],
  [names[1], { locale: 'en', width: 320, height: 568 }],
  [names[2], { locale: 'hi', width: 360, height: 740 }],
];
let failed = 0;
try {
  const worker = async () => {
    for (let job = jobs.shift(); job; job = jobs.shift()) {
      const [name, o] = job;
      await cases[name]({ scale: Number(process.env.FLOW_SCALE ?? 1), ...o }).then(() => console.log('PASS', name, o.locale, o.width),
        error => { failed++; console.error('FAIL', name, o.locale, o.width, error.message.slice(0, 900)); });
    }
  };
  await Promise.all([worker(), worker(), worker()]);
} finally { await browser.close(); }
process.exitCode = failed ? 1 : 0;
