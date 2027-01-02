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
  const secret = async place => assert(!/Grower #|Nashik,|Maharashtra|Himachal|Ratnagiri|\+91/.test(await page.locator('body').innerText()), `${place} shows who the grower is`);

  await page.goto(origin, { waitUntil: 'domcontentloaded' }); await button('Get Started').click();
  await page.getByRole('radio', { name: w.language, exact: true }).click(); await button(w.next).click();
  await page.getByRole('radio').filter({ visible: true }).first().click(); await button(w.next).click();
  await by('phone-number').fill('9000000005'); await page.locator('[role=button],button').filter({ visible: true }).last().click();
  await by('otp-code').fill('024681'); await by('dashboard-priority-counter').waitFor();

  await fits('Home'); await secret('Home');
  const heading = await by('dashboard-priority-title').boundingBox(); assert(heading.y < height, 'The bid to answer is on the first screen');
  await by('dashboard-priority-counter').click(); await by('buyer-counter-sheet').waitFor(); await page.keyboard.press('Escape'); await by('buyer-counter-sheet').waitFor({ state: 'hidden' });
  await by('dashboard-crop-apple').click(); await by('market-crop-apple').waitFor();
  assert.equal(await page.getByTestId(/^lot-card-/).filter({ visible: true }).count(), 1, 'Home opens the Market on that crop');
  await fits('Market'); await secret('Market');
  await by('market-tab-All').click(); assert.equal(await page.getByTestId(/^lot-card-/).filter({ visible: true }).count(), 5);
  const [a, b] = await Promise.all([0, 1].map(i => page.getByTestId(/^lot-card-/).filter({ visible: true }).nth(i).boundingBox())); assert(Math.abs(a.y - b.y) < 2 && b.x > a.x, 'Two columns');

  for (const [query, crop] of [['aam', 'mango'], ['pyaz', 'onion'], ['தக்காளி', 'tomato'], ['सेब', 'apple']]) { await by('market-search').fill(query); await by('market-found-' + crop).waitFor(); }
  await by('market-search').fill('zzzz'); await page.waitForTimeout(200); assert.equal(await page.getByTestId(/^lot-card-/).filter({ visible: true }).count(), 0);
  await by('market-search-clear').click(); await by('market-tab-All').click();

  await by('lot-card-lot-apples').click({ position: { x: 24, y: 40 } }); await by('lot-preview-sheet').waitFor(); await page.waitForTimeout(400); await fits('Preview'); await secret('Preview');
  assert.equal(await by('lot-preview-full').count(), 0);
  await by('lot-preview-grow').click(); await by('lot-preview-full').waitFor(); await page.waitForTimeout(400); await by('grower-private').waitFor(); await fits('Full screen'); await secret('Full screen');
  await by('lot-preview-full').getByTestId('lot-preview-down').click(); await by('lot-preview-full').waitFor({ state: 'hidden' }); await by('lot-preview-sheet').waitFor();
  await page.keyboard.press('Escape'); await by('lot-preview-sheet').waitFor({ state: 'hidden' });

  await by('floating-market-nav').getByRole('tab').or(by('floating-market-nav').getByRole('button')).first().click();
  await by('dashboard-search').click(); await by('market-search').waitFor(); assert(await by('market-search').evaluate(el => el === document.activeElement), 'Search on Home is ready to type');
  assert.deepEqual(errors, []); await ctx.close(); console.log('PASS', locale, width);
}
try {
  const jobs = [['en', 320, 640], ['ta', 320, 640], ['hi', 360, 760], ['en', 412, 892]];
  const failed = (await Promise.allSettled(jobs.map(job => run(...job)))).flatMap((result, i) => result.status === 'rejected' ? [[jobs[i], result.reason]] : []);
  for (const [job, reason] of failed) {
    console.error('FAIL', ...job, reason);
    if (evidence) await pages.get(`${job[0]}-${job[1]}`)?.screenshot({ path: resolve(evidence, `market-home-${job[0]}-${job[1]}.png`) });
  }
  process.exitCode = failed.length ? 1 : 0;
} finally { await browser.close(); }
