// Temporary capture script (not part of the PR).
import { createServer } from 'node:http';
import { readFile, stat, mkdir, writeFile } from 'node:fs/promises';
import { extname, join, resolve } from 'node:path';
import { chromium } from 'playwright-core';
const dist = resolve(process.argv[2]); const out = resolve(process.argv[3]);
await mkdir(out, { recursive: true });
const types = { '.html':'text/html','.js':'text/javascript','.css':'text/css','.png':'image/png','.jpg':'image/jpeg','.webp':'image/webp','.ttf':'font/ttf','.json':'application/json','.svg':'image/svg+xml' };
const server = createServer(async (req, res) => {
  let p = decodeURIComponent(new URL(req.url, 'http://x').pathname); let f = join(dist, p);
  try { if ((await stat(f)).isDirectory()) f = join(f, 'index.html'); } catch { f = join(dist, p + '.html'); try { await stat(f); } catch { f = join(dist, 'index.html'); } }
  try { const body = await readFile(f); res.writeHead(200, { 'content-type': types[extname(f)] || 'application/octet-stream' }); res.end(body); } catch { res.writeHead(404); res.end(); }
}).listen(19222);
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH, args: ['--no-sandbox'] });
const report = [];
const audit = page => page.evaluate(() => {
  const vw = document.documentElement.clientWidth, bad = [], small = [];
  for (const el of document.querySelectorAll('body *')) { const r = el.getBoundingClientRect(); const st = getComputedStyle(el); if (st.visibility === 'hidden' || st.display === 'none') continue; if (r.width && r.height && (r.right > vw + 0.5 || r.left < -0.5) && !el.closest('[aria-hidden="true"]')) bad.push((el.getAttribute('data-testid') || el.tagName) + ':' + Math.round(r.left) + '-' + Math.round(r.right)); }
  for (const el of document.querySelectorAll('[role="button"],[role="link"],[role="radio"],a')) { const r = el.getBoundingClientRect(); if (r.width && r.height && (r.width < 44 || r.height < 44)) small.push((el.getAttribute('data-testid') || el.getAttribute('aria-label') || '?') + ':' + Math.round(r.width) + 'x' + Math.round(r.height)); }
  return { bad: [...new Set(bad)].slice(0, 25), small: [...new Set(small)] };
});
async function run(name, width, locale, extras) {
  const ctx = await browser.newContext({ viewport: { width, height: 900 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, reducedMotion: process.env.ONLY === 'unlock' ? 'no-preference' : 'reduce' });
  await ctx.route('https://tiles.openfreemap.org/**', r => r.abort());
  const page = await ctx.newPage(); page.setDefaultTimeout(25000);
  const errors = []; page.on('pageerror', e => errors.push(e.message));
  const by = id => page.getByTestId(id).filter({ visible: true });
  const btn = n => page.getByRole('button', { name: n, exact: true }).filter({ visible: true });
  const entry = { name, shots: {}, errors };
  try {
    await page.goto('http://127.0.0.1:19222/', { waitUntil: 'domcontentloaded', timeout: 120000 });
    await btn('Sign In').tap(); await by('phone-number').fill('9000000005'); await btn('Send OTP').tap();
    await by('otp-code').fill('024681'); await btn('Verify').tap({ timeout: 4000 }).catch(() => {}); await by('market-profile').tap();
    await by('profile-security').waitFor();
    if (locale !== 'en') { await by('profile-language').tap(); await page.getByRole('radio', { name: new RegExp(locale === 'ta' ? 'தமிழ்' : 'हिन्दी') }).first().tap(); await btn('Apply').tap(); await page.waitForTimeout(1200); }
    if (extras.includes('frames')) {
      const card = page.getByTestId('profile-primary-card').first(); await card.waitFor();
      entry.unchaining = await page.getByTestId('profile-voucher-unchaining').count();
      let t0 = Date.now();
      for (const at of [0, 600, 900, 1200, 1500, 2400]) { await page.waitForTimeout(Math.max(0, at - (Date.now() - t0))); const b = await card.boundingBox(); if (b) await page.screenshot({ path: join(out, name + '-frame-' + at + '.png'), clip: { x: 0, y: Math.max(0, b.y - 8), width, height: Math.min(520, b.height + 16) } }); }
    }
    await page.waitForTimeout(1200); await page.evaluate(() => document.fonts.ready);
    const root = by('profile-experience'); const box = await root.boundingBox();
    await page.setViewportSize({ width, height: Math.ceil(box.y + box.height + 40) }); await page.waitForTimeout(400);
    entry.shots.profile = await audit(page);
    await page.screenshot({ path: join(out, name + '-profile.png'), fullPage: true });
    await page.setViewportSize({ width, height: 900 });
    if (extras.includes('toast')) {
      const lock = by('profile-voucher-lock'); if (await lock.count()) { await lock.scrollIntoViewIfNeeded(); await lock.tap(); await by('profile-voucher-toast').waitFor(); await page.waitForTimeout(300);
        entry.shots.toast = await audit(page);
        await page.screenshot({ path: join(out, name + '-toast.png') });
        const vb = await by('profile-primary-card').boundingBox();
        await page.screenshot({ path: join(out, name + '-voucher.png'), clip: { x: 0, y: Math.max(0, vb.y - 8), width, height: vb.height + 16 } });
        await by('profile-voucher-toast-action').tap(); await page.waitForTimeout(1500); entry.verifyLinkUrl = page.url();
        await page.screenshot({ path: join(out, name + '-after-verify-link.png') });
        await page.goBack().catch(() => {}); await page.waitForTimeout(1500);
      } else entry.toast = 'no lock shown';
    }
    for (const [id, file] of [['drawer', 'profile-security'], ['legal', 'profile-about'], ['business', 'profile-business-summary-action'], ['faq', 'profile-faq'], ['contact', 'profile-contact'], ['terms', 'profile-terms'], ['privacy', 'profile-privacy']]) {
      if (!extras.includes(id)) continue;
      const row = by(file); await row.scrollIntoViewIfNeeded(); await row.tap(); await page.waitForTimeout(900);
      entry.shots[id] = await audit(page); await page.screenshot({ path: join(out, name + '-' + id + '.png') });
      await page.keyboard.press('Escape'); await page.waitForTimeout(700);
      if (await page.getByRole('button', { name: /Close|மூடு|बंद/ }).filter({ visible: true }).count()) { await page.getByRole('button', { name: /Close|மூடு|बंद/ }).filter({ visible: true }).first().tap().catch(() => {}); await page.waitForTimeout(600); }
    }
  } catch (e) { entry.failed = String(e).slice(0, 400); await page.screenshot({ path: join(out, name + '-failed.png') }).catch(() => {}); }
  report.push(entry); await ctx.close();
}
const all = ['toast', 'drawer', 'business', 'faq', 'contact', 'terms', 'privacy'];
if (process.env.ONLY === 'unlock') {
  for (const [name, width, l] of [['en-412', 412, 'en'], ['ta-320', 320, 'ta']]) {
    const ctx = await browser.newContext({ viewport: { width, height: 500 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, reducedMotion: 'no-preference' });
    const page = await ctx.newPage(); const entry = { name, shots: {}, errors: [] }; page.on('pageerror', e => entry.errors.push(e.message));
    try {
      await page.goto('http://127.0.0.1:19222/dev-unchain?l=' + l, { waitUntil: 'domcontentloaded', timeout: 120000 });
      await page.getByTestId('profile-voucher-unchaining').waitFor({ timeout: 60000 }); const t0 = Date.now();
      for (const at of [100, 900, 1150, 1400, 1650, 1900, 2150, 2450, 3000]) { await page.waitForTimeout(Math.max(0, at - (Date.now() - t0))); await page.screenshot({ path: join(out, name + '-frame-' + String(at).padStart(4, '0') + '.png') }); }
      entry.done = await page.getByTestId('dev-done').count();
    } catch (e) { entry.failed = String(e).slice(0, 300); }
    report.push(entry); await ctx.close();
  }
}
const runs = process.env.ONLY === 'unlock' ? [] : process.env.ONLY === 'unlockold' ? [['en-412-unlock', 412, 'en', ['frames']], ['ta-320-unlock', 320, 'ta', ['frames']]]
  : process.env.ONLY ? [['en-360-membership', 360, 'en', []], ['ta-320-membership', 320, 'ta', []]]
  : [['en-320', 320, 'en', ['toast', 'legal', 'drawer']], ['en-360', 360, 'en', []], ['en-412', 412, 'en', ['toast']], ['ta-320', 320, 'ta', ['toast', 'legal']], ['ta-412', 412, 'ta', []], ['hi-320', 320, 'hi', ['legal']], ['hi-412', 412, 'hi', []]];
for (const [n, w, l, x] of runs) await run(n, w, l, x);
await writeFile(join(out, 'report.json'), JSON.stringify(report, null, 2));
console.log(JSON.stringify(report, null, 2));
await browser.close(); server.close();
