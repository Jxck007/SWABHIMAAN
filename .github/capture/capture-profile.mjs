// Temporary capture script (not part of the PR): signs in with the review fixture and shoots Profile.
import { createServer } from 'node:http';
import { readFile, stat, mkdir } from 'node:fs/promises';
import { extname, join, resolve } from 'node:path';
import { chromium } from 'playwright-core';
const dist = resolve(process.argv[2]); const out = resolve(process.argv[3]);
await mkdir(out, { recursive: true });
const types = { '.html':'text/html','.js':'text/javascript','.css':'text/css','.png':'image/png','.jpg':'image/jpeg','.webp':'image/webp','.ttf':'font/ttf','.json':'application/json','.svg':'image/svg+xml','.gz':'application/gzip' };
const server = createServer(async (req, res) => {
  let p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  let f = join(dist, p);
  try { if ((await stat(f)).isDirectory()) f = join(f, 'index.html'); } catch { f = join(dist, p + '.html'); try { await stat(f); } catch { f = join(dist, 'index.html'); } }
  try { const body = await readFile(f); res.writeHead(200, { 'content-type': types[extname(f)] || 'application/octet-stream' }); res.end(body); }
  catch { res.writeHead(404); res.end(); }
}).listen(19222);
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH, args: ['--no-sandbox'] });
const report = [];
async function run(name, width, locale, role) {
  const ctx = await browser.newContext({ viewport: { width, height: 1500 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, reducedMotion: 'reduce' });
  await ctx.route('https://tiles.openfreemap.org/**', r => r.abort());
  const page = await ctx.newPage(); page.setDefaultTimeout(25000);
  const errors = []; page.on('pageerror', e => errors.push(e.message));
  const by = id => page.getByTestId(id).filter({ visible: true });
  const btn = n => page.getByRole('button', { name: n, exact: true }).filter({ visible: true });
  try {
    await page.goto('http://127.0.0.1:19222/', { waitUntil: 'domcontentloaded', timeout: 120000 });
    await btn('Sign In').tap(); await by('phone-number').fill('9000000005'); await btn('Send OTP').tap();
    await by('otp-code').fill('024681'); await btn('Verify').tap(); await by('market-profile').tap();
    await by('profile-security').waitFor();
    if (role === 'grower') { await by('profile-mode').tap(); await page.getByRole('radio', { name: /Grower/ }).first().tap(); await btn('Apply').tap(); await page.waitForTimeout(1500); }
    if (locale !== 'en') { await by('profile-language').tap(); await page.getByRole('radio', { name: new RegExp(locale === 'ta' ? 'தமிழ்' : 'हिन्दी') }).first().tap(); await btn('Apply').tap(); await page.waitForTimeout(800); }
    await page.waitForTimeout(1200); await page.evaluate(() => document.fonts.ready);
    const overflow = await page.evaluate(() => {
      const root = document.querySelector('[data-testid="profile-experience"]'); if (!root) return ['no profile root'];
      const vw = document.documentElement.clientWidth; const bad = [];
      for (const el of root.querySelectorAll('*')) { const r = el.getBoundingClientRect(); if (r.width && (r.right > vw + 0.5 || r.left < -0.5)) bad.push((el.getAttribute('data-testid') || el.tagName) + ':' + Math.round(r.left) + '-' + Math.round(r.right)); }
      for (const el of root.querySelectorAll('div[dir],div')) { if (el.childElementCount === 0 && el.scrollWidth > el.clientWidth + 1 && getComputedStyle(el).overflow !== 'visible') bad.push('clip:' + (el.textContent || '').slice(0, 24)); }
      const small = []; for (const el of root.querySelectorAll('[role="button"],[role="radio"]')) { const r = el.getBoundingClientRect(); if (r.width && (r.width < 44 || r.height < 44)) small.push((el.getAttribute('data-testid') || el.getAttribute('aria-label') || '?') + ':' + Math.round(r.width) + 'x' + Math.round(r.height)); }
      return { bad: bad.slice(0, 20), small };
    });
    const box = await by('profile-experience').boundingBox();
    await page.screenshot({ path: join(out, name + '.png'), clip: { x: 0, y: 0, width, height: Math.min(1500, Math.ceil(box.y + box.height + 24)) } });
    report.push({ name, overflow, errors });
  } catch (e) { report.push({ name, failed: String(e).slice(0, 300), errors }); await page.screenshot({ path: join(out, name + '-failed.png') }).catch(() => {}); }
  await ctx.close();
}
for (const [n, w, l, r] of [['en-buyer-320',320,'en','buyer'],['en-buyer-360',360,'en','buyer'],['en-buyer-412',412,'en','buyer'],['ta-buyer-320',320,'ta','buyer'],['ta-buyer-412',412,'ta','buyer'],['hi-buyer-320',320,'hi','buyer'],['hi-buyer-412',412,'hi','buyer'],['en-grower-412',412,'en','grower']]) await run(n, w, l, r);
await import('node:fs/promises').then(fs => fs.writeFile(join(out, 'report.json'), JSON.stringify(report, null, 2)));
console.log(JSON.stringify(report, null, 2));
await browser.close(); server.close();
