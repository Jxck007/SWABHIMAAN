// One account, two business records, one free-contact pass. Runs without a browser.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { forWorkspace, initialJourney, updateJourney } from '../src/market/journey.ts';
import { resolveTradingMode } from '../src/onboarding/trading-mode.ts';
import { slideOffset } from '../src/workspace/chrome.ts';

const details = (market, city = 'Chennai') => ({ name: 'Review Person', market, gst: '', location: { address: { line: 'Demo road', city, state: 'Tamil Nadu', postcode: '600001' }, pin: null } });
function account(...events) {
  let state = initialJourney;
  const send = (type, more = {}) => { state = updateJourney(state, { type, ...more }); return state; };
  send('marketEntered'); send('registrationRewardEligible');
  const verify = (workspace, profile, share) => { send('beginProfileVerification', { workspace }); send('businessSubmitted', { workspace, profile }); send('businessVerified', { workspace, profile, share }); };
  events.forEach(event => event({ send, verify }));
  return { send, verify, get state() { return state; }, status: role => state.businesses[role].status };
}
const identity = ({ send }) => send('aadhaarIdentityVerification', { confirmed: true });

test('verifying one role leaves the other alone', () => {
  for (const [first, second] of [['buyer', 'grower'], ['grower', 'buyer']]) {
    const a = account(identity); a.verify(first, details('First shop'));
    assert.equal(a.status(first), 'verified'); assert.equal(a.status(second), 'notStarted');
    assert.equal(forWorkspace(a.state, second).businessVerified, false); assert.equal(forWorkspace(a.state, second).businessProfile, undefined);
    assert.equal(a.state.aadhaarIdentityConfirmed, true, 'identity belongs to the account');
  }
});
test('each step has its own status', () => {
  const a = account(); a.send('beginProfileVerification', { workspace: 'grower' }); assert.equal(a.status('grower'), 'incomplete');
  a.send('businessSubmitted', { workspace: 'grower', profile: details('Farm') }); assert.equal(a.status('grower'), 'pending');
  a.send('businessNotApproved', { workspace: 'grower', result: 'not-confirmed' }); assert.equal(a.status('grower'), 'actionRequired');
  a.send('businessSubmitted', { workspace: 'grower', profile: details('Farm') }); a.send('businessNotApproved', { workspace: 'grower', result: 'unavailable' }); assert.equal(a.status('grower'), 'incomplete');
  a.send('businessSubmitted', { workspace: 'grower', profile: details('Farm') }); a.send('cancel', { workspace: 'grower' }); assert.equal(a.status('grower'), 'incomplete', 'leaving stops the check');
  assert.equal(a.status('buyer'), 'notStarted');
});
test('an edit asks again only for the role it belongs to', () => {
  const a = account(identity); a.verify('buyer', details('Shop')); a.verify('grower', details('Farm'));
  a.send('saveBusiness', { workspace: 'grower', profile: details('Farm', 'Salem') });
  assert.equal(a.status('grower'), 'reverify'); assert.equal(a.status('buyer'), 'verified');
  a.send('saveBusiness', { workspace: 'buyer', profile: { ...details('Shop'), kind: 'retailer' } }); assert.equal(a.status('buyer'), 'verified', 'the type is not evidence');
});
test('shared details are copied, never approved', () => {
  const a = account(identity); a.verify('buyer', { ...details('Shop'), kind: 'retailer' }, true);
  assert.equal(a.status('grower'), 'incomplete'); assert.equal(a.state.businesses.grower.profile.market, 'Shop'); assert.equal(a.state.businesses.grower.profile.kind, undefined);
  a.verify('grower', details('Shop'), true); assert.equal(a.status('grower'), 'verified'); assert.equal(a.status('buyer'), 'verified', 'the same details keep the first approval');
  a.send('saveBusiness', { workspace: 'grower', profile: details('New shop'), share: true });
  assert.equal(a.status('grower'), 'reverify'); assert.equal(a.status('buyer'), 'reverify', 'shared details were the evidence for both');
  a.send('saveBusiness', { workspace: 'grower', profile: details('Own farm'), share: false });
  assert.equal(a.state.businesses.buyer.profile.market, 'New shop'); assert.equal(a.state.sharedBusiness, false);
});
test('one pass for the account', () => {
  const a = account(); a.verify('grower', details('Farm')); assert.equal(a.state.reward, 'none', 'identity is still missing');
  identity(a); assert.equal(a.state.reward, 'available'); assert.equal(a.state.showReward, true); a.send('dismissReward');
  a.verify('buyer', details('Shop')); assert.equal(a.state.showReward, false, 'the second role brings no second gift');
  a.send('openContact', { workspace: 'grower', bidId: 'one', with: 'ticket', at: '2027-01-02' }); assert.equal(a.state.reward, 'used');
  const after = a.state; a.send('openContact', { workspace: 'buyer', bidId: 'two', with: 'ticket' }); assert.equal(a.state, after, 'the other side cannot spend it again');
  a.send('openContact', { workspace: 'grower', bidId: 'one', with: 'ticket' }); assert.equal(a.state, after, 'nor the same side twice');
  a.send('saveBusiness', { workspace: 'buyer', profile: details('Other') }); a.verify('buyer', details('Other')); a.send('registrationRewardEligible');
  assert.equal(a.state.reward, 'used'); assert.equal(a.state.showReward, false);
});
test('an unverified role cannot spend it', () => {
  const a = account(identity); a.verify('buyer', details('Shop'));
  a.send('openContact', { workspace: 'grower', bidId: 'one', with: 'ticket' }); assert.equal(a.state.reward, 'available');
});
test('a pass spent before signing out stays spent', () => {
  const a = account(); a.send('restoreRedeemedPass', { at: '2027-01-01' }); identity(a); a.verify('buyer', details('Shop'));
  assert.equal(a.state.reward, 'used'); assert.equal(a.state.showReward, false); assert.equal(a.state.rewardUsedAt, '2027-01-01');
  const b = account(identity); b.verify('buyer', details('Shop')); b.send('restoreRedeemedPass', { at: '2027-01-01' });
  assert.equal(b.state.reward, 'used', 'also when the record arrives late'); assert.equal(b.state.showReward, false);
});
test('both opens the grower side first and then the last one used', () => {
  assert.equal(resolveTradingMode('both', undefined), 'grower'); assert.equal(resolveTradingMode('both', 'buyer'), 'buyer'); assert.equal(resolveTradingMode('both', 'grower'), 'grower');
  assert.equal(resolveTradingMode('buyer', 'grower'), 'buyer'); assert.equal(resolveTradingMode('grower', 'buyer'), 'grower');
});
test('the search never leaves a gap and returns at once', () => {
  assert.equal(slideOffset(0, 0, 30, 100), 30); assert.equal(slideOffset(100, 300, 500, 100), 100); assert.equal(slideOffset(100, 500, 460, 100), 60); assert.equal(slideOffset(100, 40, 10, 100), 10);
});
