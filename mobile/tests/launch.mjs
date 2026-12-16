import assert from 'node:assert/strict';
import { mkdir, readdir, stat } from 'node:fs/promises';
import { extname, resolve, sep } from 'node:path';
import { chromium } from 'playwright-core';

const build = resolve(process.env.LAUNCH_STATIC_DIR ?? 'dist');
const out = resolve('test-results/launch');
const chunks = await readdir(resolve(build, '_expo/static/js/web')).catch(() => []);
const splitLaunch = chunks.some(name => name.startsWith('swabhimaan_first_launch-'));
await mkdir(out, { recursive: true });
const base = 'http://127.0.0.1:18921';
const key = 'swabhimaan.launch.seen.v2';
const mime = { '.html': 'text/html', '.js': 'text/javascript', '.png': 'image/png',
  '.css': 'text/css', '.ttf': 'font/ttf', '.webp': 'image/webp', '.json': 'application/json' };
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || '/usr/bin/chromium', args: ['--no-sandbox'] });
const welcome = page => page.getByRole('heading', { name: 'Good things grow together.' });
async function scenario({ reducedMotion = 'no-preference', colorScheme = 'light', viewport = { width: 390, height: 844 } } = {}, test) {
  const context = await browser.newContext({ viewport, isMobile: true, hasTouch: true, reducedMotion, colorScheme });
  await context.route(base + '/**', async route => {
    const candidate = resolve(build, '.' + decodeURIComponent(new URL(route.request().url()).pathname));
    if (candidate !== build && !candidate.startsWith(build + sep)) return route.abort();
    for (const path of [candidate, candidate + '.html', resolve(candidate, 'index.html')]) {
      if (await stat(path).then(info => info.isFile(), () => false))
        return route.fulfill({ path, contentType: mime[extname(path)] });
    }
    return route.fulfill({ status: 404 });
  });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', err => errors.push(err.message));
  try {
    await test(page);
    assert.deepEqual(errors, []);
  } catch (error) {
    console.error('Page errors:', errors, '\nVisible:', (await page.locator('body').innerText().catch(() => '')).slice(0, 600));
    console.error(await page.evaluate(() => ({ route: location.pathname, reduced: matchMedia('(prefers-reduced-motion: reduce)').matches,
      views: [...document.querySelectorAll('[data-testid^=launch-]')].map(el => [el.getAttribute('data-testid'), el.getBoundingClientRect().height]), js: [...document.scripts].map(el => el.src) })).catch(() => null));
    throw error;
  } finally { await context.close(); }
}
async function launched(page, variant) {
  await page.getByTestId('launch-' + variant).waitFor({ timeout: 10000 });
  const stage = page.getByTestId('launch-playing');
  await stage.waitFor({ timeout: 3500 });
  const svg = stage.locator('svg').first();
  assert.equal(await svg.getAttribute('viewBox'), '0 0 1080 1920');
  assert(await svg.locator('path').count() > 10, 'Actual vector Lottie rendered');
  assert.equal(await svg.locator('image').count(), 0, 'The app must not render the rejected raster mascot clip');
  const snapshot = () => svg.locator('g[transform], path[d]').evaluateAll(nodes =>
    nodes.map(n => [n.getAttribute('transform'), n.getAttribute('opacity'), n.getAttribute('d')]).join('|'));
  const before = await snapshot();
  await page.waitForTimeout(300);
  assert.notEqual(await snapshot(), before, 'Animation must move across frames');
  await page.waitForTimeout(variant === 'first' ? 3250 : 450);
  assert.equal(await stage.count(), 1, 'Clip must play at original speed');
  await page.screenshot({ path: resolve(out, variant + '.png') });
  await welcome(page).waitFor({ timeout: 3000 });
  const handoffFrames = await page.evaluate(() => window.launchHandoffFrames);
  assert(handoffFrames.length >= 1, 'Natural completion must paint an ivory handoff before Welcome');
  assert(handoffFrames.every(frame => frame.color === 'rgb(248, 250, 245)' && frame.coversViewport && frame.topmost),
    'Handoff must be opaque ivory, cover the viewport and sit above the renderer');
  assert.equal(await page.evaluate(() => getComputedStyle(document.documentElement).colorScheme), 'light only');
  assert.equal(await page.evaluate(() => getComputedStyle(document.body).backgroundColor), 'rgb(248, 250, 245)');
  assert.equal(await page.getByTestId('launch-skip').count(), 0);
  await page.waitForFunction(key => localStorage.getItem(key) === 'yes', key);
}

try {
  await scenario({ colorScheme: 'dark' }, async page => {
    await page.addInitScript(() => {
      window.launchHandoffFrames = [];
      const observe = () => {
        const cover = document.querySelector('[data-testid="launch-handoff"]');
        if (cover) {
          const r = cover.getBoundingClientRect();
          const viewportHeight = document.documentElement.clientHeight;
          const viewportWidth = document.documentElement.clientWidth;
          const style = getComputedStyle(cover);
          // The curtain is pointer-transparent; check stacking from its z-index and opacity.
          window.launchHandoffFrames.push({
            color: style.backgroundColor,
            coversViewport: r.top <= 0 && r.left <= 0 && r.bottom >= viewportHeight && r.right >= viewportWidth,
            topmost: Number(style.zIndex) > 0 && Number(style.opacity) === 1,
          });
        }
        requestAnimationFrame(observe);
      };
      requestAnimationFrame(observe);
    });
    const fetched = [];
    page.on('request', request => fetched.push(request.url()));
    await page.goto(base, { waitUntil: 'domcontentloaded' });
    await launched(page, 'first');
    if (splitLaunch) {
      assert(fetched.some(url => url.includes('swabhimaan_first_launch')));
      assert(!fetched.some(url => url.includes('swabhimaan_quick_logo_pop')));
    }
    await page.reload({ waitUntil: 'domcontentloaded' });
    await launched(page, 'returning');
    if (splitLaunch) assert(fetched.some(url => url.includes('swabhimaan_quick_logo_pop')));
    await page.getByRole('button', { name: 'Get Started' }).tap();
    await page.getByRole('heading', { name: 'Choose your language' }).waitFor();
    await page.getByTestId('onboarding-back').filter({ visible: true }).tap();
    await welcome(page).waitFor();
    assert.equal(await page.getByTestId('launch-skip').count(), 0);
    await page.getByRole('button', { name: 'Sign In' }).tap();
    await page.getByRole('heading', { name: 'Enter your mobile number' }).waitFor();
  });
  await scenario({ viewport: { width: 320, height: 568 } }, async page => {
    await page.goto(base, { waitUntil: 'domcontentloaded' });
    await page.getByTestId('launch-skip').tap();
    await welcome(page).waitFor();
    await page.waitForFunction(key => localStorage.getItem(key) === 'yes', key);
  });
  await scenario({ reducedMotion: 'reduce' }, async page => {
    await page.goto(base);
    await welcome(page).waitFor();
    assert.equal(await page.getByTestId('launch-lottie').count(), 0);
    await page.waitForFunction(key => localStorage.getItem(key) === 'yes', key);
  });
  await scenario({}, async page => {
    await page.addInitScript(key => {
      const original = Storage.prototype.getItem;
      Storage.prototype.getItem = function(name) {
        if (name === key) throw new DOMException('Unavailable', 'SecurityError');
        return original.call(this, name);
      };
    }, key);
    await page.goto(base);
    await welcome(page).waitFor();
    assert.equal(await page.getByTestId('launch-skip').count(), 0);
  });
  await scenario({}, async page => {
    await page.goto(base + '/onboarding/language');
    await page.getByRole('heading', { name: 'Choose your language' }).waitFor();
    assert.equal(await page.getByTestId('launch-skip').count(), 0);
    assert.equal(await page.evaluate(key => localStorage.getItem(key), key), null);
  });
  console.log('PASS first-open Lottie motion, returning launch, ivory handoff in dark mode, skip, reduced motion, storage failure, deep link, Get Started and Sign In');
} finally {
  await browser.close();
}
