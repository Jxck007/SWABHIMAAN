import assert from 'node:assert/strict';
import { test } from 'node:test';
import { initialJourney, updateJourney } from '../src/market/journey.ts';
import { afterConfirmed } from '../src/market/verification-flow.ts';

const profile = { name: 'Example Name', market: 'Example Market', gst: '', location: { address: { line: 'Demo road', city: 'Chennai', state: 'Tamil Nadu', postcode: '600001' }, pin: null } };
const run = (state, ...actions) => actions.reduce(updateJourney, state);
const verified = state => state.businesses.buyer.status === 'verified';
const entered = run(initialJourney, { type: 'marketEntered' });

test('a single check always celebrates itself, whatever else is unfinished', () => {
  for (const other of [true, false]) {
    assert.equal(afterConfirmed('business', 'business', { business: true, aadhaar: other }), 'celebrate');
    assert.equal(afterConfirmed('aadhaar', 'aadhaar', { business: other, aadhaar: true }), 'celebrate');
  }
});
test('a combined run celebrates only when both are confirmed, in either order', () => {
  assert.equal(afterConfirmed('combined', 'business', { business: true, aadhaar: false }), 'aadhaar');
  assert.equal(afterConfirmed('combined', 'aadhaar', { business: true, aadhaar: true }), 'celebrate');
  assert.equal(afterConfirmed('combined', 'aadhaar', { business: false, aadhaar: true }), 'business');
  assert.equal(afterConfirmed('combined', 'business', { business: true, aadhaar: true }), 'celebrate');
});
test('the flow comes from the button, and never approves anything', () => {
  const single = run(entered, { type: 'beginProfileVerification', flow: 'business' });
  assert.equal(single.verificationFlow, 'business');
  assert.equal(verified(single), false);
  assert.equal(run(entered, { type: 'beginProfileVerification' }).verificationFlow, 'combined');
  assert.equal(run(entered, { type: 'pick', lot: 'tomato' }, { type: 'begin' }).verificationFlow, 'combined');
  const identity = run(entered, { type: 'beginIdentityVerification', flow: 'aadhaar' });
  assert.equal(identity.verificationFlow, 'aadhaar');
  assert.notEqual(identity.aadhaarIdentityConfirmed, true);
});
test('leaving or failing the second step keeps the first result and can resume', () => {
  const first = run(entered, { type: 'beginProfileVerification', flow: 'combined' }, { type: 'businessVerified', profile });
  assert.equal(verified(first), true);
  const failed = run(first, { type: 'cancel' }, { type: 'aadhaarIdentityVerification', confirmed: false });
  assert.equal(verified(failed), true);
  assert.equal(failed.aadhaarIdentityConfirmed, false);
  const resumed = run(failed, { type: 'beginIdentityVerification', flow: 'combined' }, { type: 'aadhaarIdentityVerification', confirmed: true });
  assert.equal(verified(resumed) && resumed.aadhaarIdentityConfirmed, true);
  assert.equal(run(resumed, { type: 'beginIdentityVerification', flow: 'aadhaar' }), resumed, 'a confirmed check is not started again');
});
test('a duplicate approval changes nothing', () => {
  const once = run(entered, { type: 'beginProfileVerification', flow: 'business' }, { type: 'businessVerified', profile });
  assert.equal(run(once, { type: 'businessVerified', profile: { ...profile, market: 'Other' } }), once);
});
