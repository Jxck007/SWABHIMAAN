// The filter drawer, removable chips, the saved list (offer status, filters, selection, undo) and their empty states.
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

async function run(locale, width, height, dark = false) {
  const ctx = await browser.newContext({ viewport: { width, height }, isMobile: true, hasTouch: true, reducedMotion: 'reduce', colorScheme: dark ? 'dark' : 'light' });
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
  const shot = async name => { if (evidence) await page.screenshot({ path: resolve(evidence, `${name}-${locale}-${width}${dark ? '-dark' : ''}.png`) }); };
  const cards = () => page.getByTestId(/^lot-card-/).filter({ visible: true }).count();
  const fits = async place => {
    const bad = await page.evaluate(() => {
      const out = document.documentElement.scrollWidth > innerWidth + 1 ? ['page is wider than the screen'] : [];
      document.querySelectorAll('button,[role=button],[role=tab],[role=radio]').forEach(el => { const r = el.getBoundingClientRect(); if (r.width && r.top < innerHeight && r.bottom > 0 && r.height < 47.5) out.push(`${el.dataset.testid} is ${Math.round(r.height)} high`); });
      return out;
    });
    assert.deepEqual(bad, [], `${place} at ${width} in ${locale}`);
  };
  // No village, city, phone or name before a deal: only the rating.
  const secret = async place => assert(!/Grower #|Nashik,|Maharashtra|Himachal|Ratnagiri|\+91/.test(await page.locator('body').innerText()), `${place} shows who the grower is`);

  await page.goto(origin, { waitUntil: 'domcontentloaded' }); await button('Get Started').click();
  await page.getByRole('radio', { name: w.language, exact: true }).click(); await button(w.next).click();
  await page.getByRole('radio').filter({ visible: true }).first().click(); await button(w.next).click();
  await by('phone-number').fill('9000000005'); await page.locator('[role=button],button').filter({ visible: true }).last().click();
  await by('otp-code').fill('024681'); await by('dashboard-priority-counter').waitFor();

  await by('floating-market-nav').getByRole('tab').or(by('floating-market-nav').getByRole('button')).nth(1).click();
  await by('market-search').waitFor(); await by('market-tab-All').click();
  const all = await cards(); assert(all >= 3);

  // Saved list while empty.
  await by('market-open-saved').click(); await by('saved-empty').waitFor(); await fits('Empty saved'); await shot('saved-empty');
  await by('saved-explore').click(); await by('market-search').waitFor();

  // One crop: its attributes and counts, then chips, and the filters stay after a lot is opened.
  await by('market-filter-button').click(); await by('market-filter-sheet').waitFor(); await fits('Filters'); await shot('filters');
  assert.equal(await page.getByTestId(/^filter-variety-/).count(), 0, 'No varieties before a crop is chosen');
  await by('filter-tab-unit').click(); await by('unit-filter-kg').click(); await by('filter-tab-price').click(); await by('price-thumb-max').focus();
  const top = Number(await by('price-thumb-max').getAttribute('aria-valuenow'));
  for (let i = 0; i < 3; i++) await page.keyboard.press('ArrowLeft');
  assert.equal(Number(await by('price-thumb-max').getAttribute('aria-valuenow')), top - 3);
  const box = await by('price-thumb-min').boundingBox();
  await page.mouse.move(box.x + 24, box.y + 24); await page.mouse.down(); await page.mouse.move(box.x + 84, box.y + 24, { steps: 6 }); await page.mouse.up();
  assert(Number(await by('price-thumb-min').getAttribute('aria-valuenow')) > Number(await by('price-thumb-min').getAttribute('aria-valuemin')), 'Dragging moves the lower price');
  await shot('filters-price');
  await by('filter-reset').click(); await by('market-filter-sheet').waitFor({ state: 'hidden' }); assert.equal(await cards(), all);

  await by('market-filter-button').click(); await by('filter-tab-crop').click(); await by('filter-crop-apple').click(); await by('filter-tab-variety').click(); await page.getByTestId(/^filter-variety-/).first().waitFor(); await shot('filters-crop');
  await by('filter-tab-rating').click(); await shot('filters-rating'); await by('filter-tab-sort').click(); await shot('filters-sort'); await by('filter-sort-relevance').click(); await by('filter-tab-grade').click(); const grade = page.getByTestId(/^filter-grade-/).first();
  if (await grade.count()) await grade.click();
  await by('filter-tab-unit').click(); await by('unit-filter-kg').click(); await by('filter-tab-price').click(); await by('filter-min-price').fill('999999');
  await by('apply-unit-filters').click(); await by('market-empty').waitFor(); await by('market-filter-chips').waitFor(); await fits('No results'); await shot('no-results');
  await by('market-adjust-filters').click(); await by('market-filter-sheet').waitFor(); await page.keyboard.press('Escape');
  if (await by('market-filter-sheet').count()) await page.getByTestId('market-filter-sheet').getByRole('button').first().click();
  await by('market-chip-price').click(); await page.getByTestId(/^lot-card-/).first().waitFor(); assert.equal(await cards(), 1); await shot('chips');
  await by('lot-card-lot-apples').click({ position: { x: 24, y: 40 } }); await by('lot-preview-sheet').waitFor(); await page.keyboard.press('Escape'); await by('lot-preview-sheet').waitFor({ state: 'hidden' });
  await by('market-chip-unit').waitFor();
  await by('market-filter-button').click(); await by('filter-reset').click(); await by('market-filter-sheet').waitFor({ state: 'hidden' }); await by('market-tab-All').click();

  // Save three lots, reload the screen's list, and check status, selection, confirm and undo.
  const saveButtons = page.getByTestId(/^lot-save-/).filter({ visible: true });
  assert(await saveButtons.count() >= 3, 'Cards have a save control');
  for (let i = 0; i < 3; i++) await saveButtons.nth(i).click();
  await by('market-open-saved').click(); await page.getByTestId(/^saved-item-/).nth(2).waitFor(); await fits('Saved'); await shot('saved');
  const rows = () => page.getByTestId(/^saved-item-/).count();
  assert.equal(await rows(), 3);
  await by('saved-filter').click(); await by('saved-status-none').waitFor(); await fits('Saved filters'); await shot('saved-filters');
  await by('saved-availability-unavailable').click(); await by('saved-filter-done').click(); await by('saved-no-match').waitFor(); await shot('saved-no-match');
  await by('saved-clear').click(); assert.equal(await rows(), 3);

  const opener = page.getByTestId(/^saved-open-/).first(), where = await opener.boundingBox();
  await page.mouse.move(where.x + 100, where.y + 20); await page.mouse.down(); await page.waitForTimeout(600); await page.mouse.up();
  await by('saved-selection').waitFor(); assert.equal(await page.getByTestId('saved-select').count(), 0);
  await by('saved-select-all').click(); await fits('Selection'); await shot('saved-selection');
  await by('saved-remove-selected').click(); await by('saved-confirm').waitFor(); await fits('Confirm'); await shot('saved-confirm');
  await by('saved-confirm-remove').click(); await by('saved-empty').waitFor(); await shot('saved-undo');
  await by('saved-undo-action').click(); await page.getByTestId(/^saved-item-/).nth(2).waitFor(); assert.equal(await rows(), 3);
  // "Don't ask again" only silences this dialog.
  const tickAll = async () => { const at = await page.getByTestId(/^saved-open-/).first().boundingBox(); await page.mouse.move(at.x + 100, at.y + 20); await page.mouse.down(); await page.waitForTimeout(600); await page.mouse.up(); await by('saved-select-all').click(); await by('saved-remove-selected').click(); };
  await tickAll(); await by('saved-dont-ask').click(); await by('saved-confirm-remove').click();
  await by('saved-undo-action').click(); await page.getByTestId(/^saved-item-/).nth(2).waitFor();
  await tickAll(); await by('saved-empty').waitFor();
  assert.equal(await page.getByTestId('saved-confirm').count(), 0);
  await by('saved-undo-action').click(); await page.getByTestId(/^saved-item-/).nth(2).waitFor();

  // The card itself opens the lot, or the offer on it.
  assert.equal(await page.getByTestId(/^saved-status-/).count(), 3, 'Real offers show their status');
  await by('saved-open-lot-tomatoes').click(); await by('buyer-bid-detail-modal').waitFor(); await shot('saved-opens-bid');
  assert.deepEqual(errors, []); await ctx.close(); console.log('PASS', locale, width, dark ? 'dark' : 'light');
}
try {
  const jobs = [['en', 320, 640], ['ta', 320, 640], ['hi', 360, 760], ['en', 412, 892], ['en', 412, 892, true], ['en', 320, 640, true]];
  const failed = (await Promise.allSettled(jobs.map(job => run(...job)))).flatMap((result, i) => result.status === 'rejected' ? [[jobs[i], result.reason]] : []);
  for (const [job, reason] of failed) {
    console.error('FAIL', ...job, reason);
    if (evidence) await pages.get(`${job[0]}-${job[1]}`)?.screenshot({ path: resolve(evidence, `market-home-${job[0]}-${job[1]}.png`) });
  }
  process.exitCode = failed.length ? 1 : 0;
} finally { await browser.close(); }
