import assert from 'node:assert/strict';
import { stat } from 'node:fs/promises';
import { extname, resolve, sep } from 'node:path';
import { chromium, devices } from 'playwright-core';

const dist = process.env.TICKET_REVIEW_DIST && resolve(process.env.TICKET_REVIEW_DIST);
const origin = process.env.TICKET_REVIEW_URL || (dist ? 'https://contact-ticket.test' : 'http://127.0.0.1:8767');
const mime = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css',
  '.woff2': 'font/woff2', '.ttf': 'font/ttf', '.png': 'image/png', '.webp': 'image/webp',
  '.svg': 'image/svg+xml', '.json': 'application/json' };
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || '/usr/bin/chromium', args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const unavailable = process.env.TICKET_REVIEW_DISABLED === '1';
try {
  const page = await browser.newPage({ ...devices['Pixel 7'], reducedMotion: process.env.TICKET_REVIEW_MOTION || 'reduce' });
  page.setDefaultTimeout(25_000);
  const errors = [];
  let mutations = 0;
  page.on('pageerror', e => errors.push(e.message));
  await page.route('**/*', async route => {
    const request = route.request();
    const url = new URL(request.url());
    if (!['GET', 'HEAD'].includes(request.method())) mutations += 1;
    if (url.origin !== origin || !['GET', 'HEAD'].includes(request.method())) return route.abort();
    if (!dist) return route.continue();
    const path = resolve(dist, '.' + decodeURIComponent(url.pathname));
    if (path !== dist && !path.startsWith(dist + sep)) return route.abort();
    for (const file of [path, path + '.html', resolve(path, 'index.html')]) {
      if (await stat(file).then(info => info.isFile(), () => false)) return route.fulfill({ path: file, contentType: mime[extname(file)] });
    }
    return route.fulfill({ status: 404 });
  });
  const launch = () => page.getByRole('button', { name: 'Use free contact unlock' });
  const ticket = () => page.getByTestId('free-contact-ticket');
  const confirm = () => page.getByTestId('free-contact-confirm');
  const contact = () => page.getByTestId('contact-ticket-review-confirmed');
  const count = () => page.getByTestId('contact-ticket-review-request-count');
  const cd = await page.context().newCDPSession(page);
  async function drag(dx, dy) {
    const box = await page.getByTestId('free-contact-tear-handle').boundingBox();
    const x = Math.round(box.x + box.width / 2);
    const y = Math.round(box.y + box.height / 2);
    const touch = (type, points = []) => cd.send('Input.dispatchTouchEvent', { type, touchPoints: points });
    await touch('touchStart', [{ x, y }]);
    for (let i = 1; i <= 8; ++i) {
      await touch('touchMove', [{ x: Math.round(x + dx * i / 8), y: Math.round(y + dy * i / 8) }]);
    }
    await touch('touchEnd');
  }
  async function open(search = '') {
    await page.goto(origin + '/market/ticket-review' + search, { waitUntil: 'domcontentloaded', timeout: 180_000 });
    await launch().tap();
    await ticket().waitFor();
    assert.equal(await page.getByRole('dialog').count(), 0, 'ticket is not inside a second popup');
    assert.equal(await launch().count(), 0, 'ticket replaces the entry surface');
    assert.equal(await ticket().getByText('Admit one').count(), 1);
  }

  if (unavailable) {
    await page.goto(origin + '/market/ticket-review', { waitUntil: 'domcontentloaded', timeout: 180_000 });
    await page.waitForURL(origin + '/');
    assert.equal(await launch().count(), 0);
    console.log('PASS ticket review is unavailable without dev opt-in.');
  } else {
    await open();
    if (process.env.TICKET_REVIEW_SCREENSHOT) await page.screenshot({ path: process.env.TICKET_REVIEW_SCREENSHOT });
    await drag(0, 28);
    assert.match(await count().textContent(), /0$/);
    await drag(95, 12);
    // Chromium briefly suppresses the compatibility click after a synthetic swipe.
    await page.waitForTimeout(400);
    assert.match(await count().textContent(), /0$/);
    assert.equal(await contact().count(), 0);
    await page.getByRole('button', { name: 'Cancel' }).tap();
    await ticket().waitFor({ state: 'hidden' });
    assert.match(await count().textContent(), /0$/);
    await launch().tap();
    await drag(3, 114);
    await contact().waitFor();
    assert.match(await count().textContent(), /1$/);
    assert.equal(await launch().count(), 0);
    if (process.env.TICKET_REVIEW_SUCCESS_SCREENSHOT) await page.screenshot({ path: process.env.TICKET_REVIEW_SUCCESS_SCREENSHOT });

    await open('?result=reject');
    // Two activation events in the same browser tick must still send one request.
    await confirm().evaluate(node => { node.click(); node.click(); });
    await page.getByRole('alert').waitFor();
    assert.match(await count().textContent(), /1$/);
    assert.equal(await contact().count(), 0);
    assert.equal(await confirm().isEnabled(), true);

    await open('?result=unknown');
    await confirm().focus();
    await page.keyboard.press('Enter');
    await page.getByRole('alert').waitFor();
    assert.equal(await confirm().isEnabled(), false);
    assert.equal(await contact().count(), 0);
    await page.getByRole('button', { name: 'Cancel' }).tap();
    await page.getByTestId('contact-ticket-review-pending').waitFor();
    assert.equal(await launch().count(), 0);
    assert.match(await count().textContent(), /1$/);

    await open();
    await confirm().focus();
    await page.keyboard.press('Enter');
    await contact().waitFor();
    assert.match(await count().textContent(), /1$/);
    assert.deepEqual(errors, []);
    assert.equal(mutations, 0);
    console.log('PASS standalone ticket with ' + (process.env.TICKET_REVIEW_MOTION || 'reduce') + ' motion preference: touch, cancel, confirmation only, failure, ambiguous lockout, deduplication and keyboard; no network writes.');
  }
} finally {
  await browser.close();
}
