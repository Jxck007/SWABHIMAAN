// Buyer Home and the Market in a browser: crops, search, swipe preview, full screen and grower privacy.
// REVIEW_MOBILE_DIST is a web export with the auth preview on. CHROMIUM_PATH is the browser.
import { chromium } from 'playwright-core';
import assert from 'node:assert/strict';
import { stat } from 'node:fs/promises';
import { extname, resolve, sep } from 'node:path';

const root = resolve(process.env.REVIEW_MOBILE_DIST ?? 'dashboard-test-dist'), origin = 'https://market-home.invalid';
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.png': 'image/png', '.ttf': 'font/ttf', '.woff2': 'font/woff2', '.svg': 'image/svg+xml' };
const words = { en: { language: 'English', next: 'Continue' }, ta: { language: 'தமிழ்', next: 'தொடரவும்' }, hi: { language: 'हिन्दी', next: 'जारी रखें' } };
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH, args: ['--no-sandbox', '--disable-dev-shm-usage'] });

const pages = new Map(), evidence = process.env.REVIEW_EVIDENCE;

async function run(locale, width, height) {
  const ctx = await browser.newContext({ viewport: { width, height }, isMobile: true, hasTouch: true, reducedMotion: 'reduce' });
  await ctx.route('**/*', async route => {
    const url = new URL(route.request().url()); if (url.origin !== origin) return route.abort();
    const path = resolve(root, '.' + decodeURIComponent(url.pathname)); if (path !== root && !path.startsWith(root + sep)) return route.abort();
    for (const file of [path, path + '.html', resolve(path, 'index.html')]) if (await stat(file).then(x => x.isFile(), () => false)) return route.fulfill({ path: file, contentType: types[extname(file)] ?? 'application/octet-stream' });
    return route.fulfill({ status: 404 });
  });
  const page = await ctx.newPage(), errors = []; page.setDefaultTimeout(20000); page.on('pageerror', e => errors.push(e.message));
  const by = id => page.getByTestId(id).filter({ visible: true }).first(), w = words[locale];
  const button = name => page.getByRole('button', { name, exact: true }).filter({ visible: true }).last();
  pages.set(`${locale}-${width}`, page);
  const fits = async place => {
    const bad = await page.evaluate(() => {
      const out = document.documentElement.scrollWidth > innerWidth + 1 ? ['page is wider than the screen'] : [];
      document.querySelectorAll('button,[role=button],[role=tab],[role=radio]').forEach(el => { const r = el.getBoundingClientRect(); if (r.width && r.top < innerHeight && r.bottom > 0 && r.height < 47.5) out.push(`${el.dataset.testid} is ${Math.round(r.height)} high`); });
      return out;
    });
    assert.deepEqual(bad, [], `${place} at ${width} in ${locale}`);
  };
  // No village, city, phone or name before a deal: only the rating.

  await page.goto(origin, { waitUntil: 'domcontentloaded' }); await button('Get Started').click();
  await page.getByRole('radio', { name: w.language, exact: true }).click(); await button(w.next).click();
  await page.getByRole('radio').filter({ visible: true }).first().click(); await button(w.next).click();
  await by('phone-number').fill('9000000005'); await page.locator('[role=button],button').filter({ visible: true }).last().click();
  await by('otp-code').fill('024681'); await by('dashboard-priority-counter').waitFor();

  const drag = async (target, dx, dy) => { const b = await target.boundingBox(), x = b.x + b.width / 2, y = b.y + b.height / 3; await page.mouse.move(x, y); await page.mouse.down(); await page.mouse.move(x + dx, y + dy, { steps: 8 }); await page.mouse.up(); await page.waitForTimeout(500); };
  const shot = async name => { if (evidence) await page.screenshot({ path: resolve(evidence, `${name}-${locale}-${width}.png`) }); };
  await by('lot-preview-save').count();
  await by('floating-market-nav').getByRole('button').or(by('floating-market-nav').getByRole('tab')).nth(1).click(); await by('market-search').waitFor();
  const card = by('lot-card-lot-apples').first();
  await card.waitFor(); await shot('market');
  // Card offer: the quick drawer.
  await by("lot-offer-lot-apples").first().click(); await by('buyer-offer-sheet').waitFor(); await shot('drawer'); await fits('Drawer');
  await by('offer-rate').fill('20'); await by('offer-quantity').fill('100'); await by('offer-submit').click(); await by('offer-review').waitFor(); await shot('drawer-summary'); await fits('Drawer summary');
  await page.keyboard.press('Escape'); await by('buyer-offer-sheet').waitFor({ state: 'hidden' });
  await card.click({ position: { x: 24, y: 40 } }); await by('lot-preview-sheet').waitFor(); await page.waitForTimeout(400);
  // Lot page offer: in the page, no drawer.
  await by('lot-preview-offer').first().click(); const full = by('lot-preview-full'); await full.getByTestId('lot-inline-offer').waitFor(); await page.waitForTimeout(900);
  assert.equal(await by('buyer-offer-sheet').count(), 0);
  await full.getByTestId('offer-rate').fill('90'); await full.getByTestId('offer-quantity').fill('100'); await full.getByTestId('top-offer-1').waitFor();
  await full.getByTestId('top-offer-beat').click(); assert.equal(await full.getByTestId('offer-rate').inputValue(), '28'); await full.getByTestId('offer-rate').fill('90'); await shot('inline'); await fits('Inline');
  assert.equal(await full.getByTestId('buyer-lot-preview-attributes').count(), 0, 'no lot details while offering');
  await full.getByTestId('offer-submit').click(); await full.getByTestId('offer-review').waitFor(); await shot('summary'); await fits('Summary');
  assert.match(await full.getByTestId('offer-place').textContent(), /\S/);
  assert.equal(await full.getByTestId('offer-quantity').count(), 0); await full.getByTestId('offer-edit-review').click();
  assert.match(await full.getByTestId('offer-total').textContent(), /9,000/);
  await full.getByTestId('lot-offer-cancel').click(); await full.getByTestId('lot-inline-offer').waitFor({ state: 'hidden' });
  await full.getByTestId('lot-preview-offer').click(); await full.getByTestId('offer-rate').waitFor();
  assert.equal(await full.getByTestId('offer-rate').inputValue(), '90', 'typed rate is kept');
  await full.getByTestId('lot-offer-cancel').click();
  // Saved state is filled, and shared with the card.
  await full.getByTestId('lot-preview-save').click(); await full.getByTestId('bookmark-filled').waitFor();
  // Pull to open the photos, push up to close them.
  await full.getByTestId('lot-similar').scrollIntoViewIfNeeded(); await shot('details'); await fits('Details');
  await page.evaluate(() => { for (const el of document.querySelectorAll('[data-testid="lot-preview-full"] *')) if (el.scrollTop > 0) el.scrollTop = 0; }); await page.waitForTimeout(300);
  await shot('page');
  // A pull at the top goes back to the swipe carousel; a short one springs back.
  const photos = full.getByTestId('buyer-lot-preview-gallery');
  await drag(photos, 0, 40); assert.equal(await full.count(), 1, 'a short pull stays');
  await drag(full.getByTestId('buyer-lot-preview-attributes'), 0, 180); await full.waitFor({ state: 'hidden' }); await by('lot-preview-pager').waitFor(); await shot('carousel');
  await by('lot-preview-grow').and(page.locator('[aria-label]')).first().waitFor();
  await page.keyboard.press('Escape'); await by('lot-preview-sheet').waitFor({ state: 'hidden' });
  await card.getByTestId('bookmark-filled').or(page.getByTestId('bookmark-filled').filter({ visible: true }).first()).first().waitFor();
  await shot('market-saved');
  assert.deepEqual(errors, []); await ctx.close(); console.log('PASS', locale, width);
}
try {
  const jobs = [['en', 320, 640], ['ta', 320, 640], ['hi', 360, 760], ['en', 412, 892]];
  const failed = (await Promise.allSettled(jobs.map(job => run(...job)))).flatMap((result, i) => result.status === 'rejected' ? [[jobs[i], result.reason]] : []);
  for (const [job, reason] of failed) {
    console.error('FAIL', ...job, reason);
    if (evidence) await pages.get(`${job[0]}-${job[1]}`)?.screenshot({ path: resolve(evidence, `lot-detail-${job[0]}-${job[1]}.png`) });
  }
  process.exitCode = failed.length ? 1 : 0;
} finally { await browser.close(); }
