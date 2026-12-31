import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createPaymentController } from '../src/billing/domain.ts';
import { createLivePaymentAdapter } from '../src/billing/live-adapter.ts';

const quote = { id: 'q', kind: 'wallet', basePaise: 5000, chargesPaise: 0, totalPaise: 5000, source: 'server' };
const reply = (status, body) => ({ ok: status < 400, status, json: async () => body });
/** `create` answers the order request, `look` answers the lookup by key. */
async function pay(create, look) {
  let stored = null, orders = 0;
  globalThis.fetch = async (url, init) => { if (init.method === 'POST') { orders++; return create(); } return look(); };
  const controller = createPaymentController(createLivePaymentAdapter({ apiBaseUrl: 'https://billing.invalid' }),
    { load: async () => stored, save: async a => { stored = a; }, clear: async () => { stored = null; } });
  await controller.start(quote, 'one');
  return { controller, stored: () => stored, orders: () => orders };
}
const lost = () => { throw new TypeError('Network request failed'); };

test('a lost connection keeps the attempt, blocks a second order and recovers by key', async () => {
  let known = false;
  const paid = { orderId: 'o', revision: 1, status: 'successful', confirmedAmountPaise: 5000, walletCreditedPaise: 5000, walletBalancePaise: 5000 };
  const { controller, stored, orders } = await pay(lost, () => known ? reply(200, paid) : lost());
  assert.equal(controller.getSnapshot().status, 'unknown');
  assert.equal(stored().key, 'one');
  await controller.start(quote, 'two');
  assert.equal(orders(), 1);
  known = true;
  await controller.resume();
  assert.equal(controller.getSnapshot().status, 'successful');
});

test('server errors and unreadable replies are unknown, a clear refusal is not', async () => {
  for (const create of [() => reply(502), () => reply(408), () => reply(200, {})])
    assert.equal((await pay(create, () => reply(404))).controller.getSnapshot().status, 'unknown');
  for (const [status, issue] of [[409, 'quoteChanged'], [422, 'unavailable']]) {
    const { controller, stored } = await pay(() => reply(status), lost);
    assert.equal(controller.getSnapshot().issue, issue);
    assert.equal(controller.getSnapshot().retrySafe, true);
    assert.equal(stored(), null);
  }
});
