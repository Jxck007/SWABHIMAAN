import assert from 'node:assert/strict';
import { guidedPointer, initialTear, stepTear, stubPoint, tearGeometry } from '../src/rewards/tear-physics.ts';
import { initialJourney, updateJourney } from '../src/market/journey.ts';

const DT = 1 / 60, up = { down: false, x: 0, y: 0, vx: 0, vy: 0 };
const run = (state, geo, frames, pointer) => {
  for (let i = 0; i < frames; i += 1) state = stepTear(state, typeof pointer === 'function' ? pointer(i) : pointer, geo, DT);
  return state;
};
for (const width of [272, 312, 340]) {
  const geo = tearGeometry(width), x = width * 0.9;
  for (const y of [geo.height * 0.15, geo.height * 0.85]) {
    // A short tug never spends the ticket, and it heals completely.
    let s = run(initialTear(geo), geo, 6, i => ({ down: true, x: x + i * 2, y, vx: 0, vy: 0 }));
    assert.equal(s.torn, false);
    s = run(s, geo, 120, up);
    assert.equal(s.phase, 'idle'); assert.ok(s.broken.every(t => t < 0)); assert.equal(s.theta, 0);
    // A full pull to the right tears it from either end, one fibre after another.
    const counts = [];
    s = initialTear(geo);
    for (let i = 0; i < 45 && !s.torn; i += 1) {
      s = stepTear(s, { down: true, x: x + i * 6, y: y + (y < geo.height / 2 ? i * 4 : -i * 4), vx: 300, vy: 0 }, geo, DT);
      counts.push(s.broken.filter(t => t >= 0).length);
    }
    assert.equal(s.torn, true, `pull at ${width}`);
    assert.ok(counts.some(n => n > 0 && n < geo.fibres.length), 'fibres break progressively');
    assert.ok(stubPoint(s, geo, geo.width, y).x > geo.width, 'the stub opens away from the ticket');
    s = run(s, geo, 90, { ...up, vx: 300, vy: 100 });
    assert.equal(s.phase, 'gone'); assert.equal(s.fade, 0);
    assert.equal(stepTear(run(s, geo, 120, up), up, geo, DT).torn, true, 'a torn ticket stays torn');
  }
  let guided = initialTear(geo);
  for (let i = 0; i < 120; i += 1) guided = stepTear(guided, guidedPointer(i * DT, geo), geo, DT);
  assert.equal(guided.phase, 'gone', 'Tear it for me always finishes');
}

const act = (state, action) => updateJourney(state, action);
const ready = { ...initialJourney, businesses: { ...initialJourney.businesses, buyer: { status: 'verified' } }, aadhaarIdentityConfirmed: true, reward: 'available', rewardUnread: true };
const opened = act(ready, { type: 'openContact', bidId: 'bid-4', with: 'ticket' });
assert.deepEqual(opened.openedContacts, { 'bid-4': 'ticket' });
assert.equal(opened.reward, 'used');
assert.equal(act(opened, { type: 'openContact', bidId: 'bid-4', with: 'ticket' }), opened, 'opening twice changes nothing');
assert.equal(act(opened, { type: 'openContact', bidId: 'bid-5', with: 'ticket' }), opened, 'one ticket opens one contact');
assert.equal(act(initialJourney, { type: 'openContact', bidId: 'bid-4', with: 'ticket' }), initialJourney, 'no ticket, no contact');
const member = act(ready, { type: 'openContact', bidId: 'bid-4', with: 'membership' });
assert.equal(member.reward, 'available', 'membership never spends the ticket');
console.log('PASS ticket tears by hand or guided, heals when let go early, and opens exactly one contact');
