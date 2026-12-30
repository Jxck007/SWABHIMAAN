// Draws the membership envelope as four stacked layers (back, card pocket,
// closed flap, opened flap) so the app can animate it with plain native views.
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { chromium } from 'playwright-core';

const W = 640, H = 410, FLAP = 262;
const seal = (await readFile('assets/billing/wallet-coin-crown-octagon.png')).toString('base64');
const defs = `<defs>
<linearGradient id="paper" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#1F6040"/><stop offset="1" stop-color="#164A31"/></linearGradient>
<linearGradient id="side" x1="0" y1="0" x2="1" y2="0"><stop stop-color="#1B5639"/><stop offset="1" stop-color="#113C28"/></linearGradient>
<linearGradient id="bottom" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#236A48"/><stop offset=".55" stop-color="#1A5437"/><stop offset="1" stop-color="#154730"/></linearGradient>
<linearGradient id="flap" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#1B573A"/><stop offset="1" stop-color="#2A7650"/></linearGradient>
<linearGradient id="liner" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#D6F06F"/><stop offset="1" stop-color="#C6E94D"/></linearGradient>
<linearGradient id="hollow" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#143624" stop-opacity=".34"/><stop offset=".45" stop-color="#143624" stop-opacity="0"/></linearGradient>
<pattern id="leaves" width="46" height="46" patternUnits="userSpaceOnUse"><g fill="#164A31" fill-opacity=".16">
<path d="M6 17C6 9 12 5 19 5c0 8-5 13-13 12Z"/><path d="M29 40c0-8 6-12 13-12 0 8-5 13-13 12Z"/></g></pattern>
<filter id="soft" x="-20%" y="-20%" width="140%" height="160%"><feDropShadow dx="0" dy="5" stdDeviation="6" flood-color="#071C12" flood-opacity=".42"/></filter>
<clipPath id="body"><rect width="${W}" height="${H}" rx="20"/></clipPath></defs>`;
const pocket = `M0 4L282 222Q320 248 358 222L${W} 4V${H}H0Z`;
const flapDown = `M22 0H${W - 22}L${W - 8} 10L354 236Q320 264 286 236L8 10Z`;
const layers = {
  back: [H, `<g clip-path="url(#body)"><path fill="url(#paper)" d="M0 0h${W}v${H}H0z"/><path fill="url(#liner)" d="M14 10h${W - 28}v${H}H14z"/>
    <path fill="url(#leaves)" d="M14 10h${W - 28}v${H}H14z"/><path fill="url(#hollow)" d="M0 0h${W}v${H}H0z"/></g>`],
  front: [H, `<g clip-path="url(#body)"><path d="${pocket}" fill="url(#side)"/><path d="M${W} 4L320 248 ${W} ${H}Z" fill="#144530"/>
    <path d="M-20 ${H + 14}L278 206Q320 176 362 206L${W + 20} ${H + 14}Z" fill="url(#bottom)" filter="url(#soft)"/>
    <path d="M-20 ${H + 14}L278 206Q320 176 362 206L${W + 20} ${H + 14}" fill="none" stroke="#8FC79F" stroke-opacity=".34" stroke-width="1.6"/></g>`],
  flap: [FLAP, `<path d="${flapDown}" fill="url(#flap)"/><path d="M8 10L286 236Q320 264 354 236L${W - 8} 10" fill="none" stroke="#9BD0AA" stroke-opacity=".5" stroke-width="2"/>`],
  'flap-open': [FLAP, `<g transform="matrix(1 0 0 -1 0 ${FLAP})"><path d="${flapDown}" fill="#1F6040"/>
    <path d="M36 0H${W - 36}L350 222Q320 246 290 222Z" fill="url(#liner)"/><path d="M36 0H${W - 36}L350 222Q320 246 290 222Z" fill="url(#leaves)"/></g>`],
};
const temp = await mkdtemp(join(tmpdir(), 'sw-envelope-'));
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH, args: ['--no-sandbox'] });
try {
  const page = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 1.5 });
  const save = async (name, height, markup) => {
    await page.setContent(`<style>html,body{margin:0;background:transparent}svg{display:block}</style><svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${height}" viewBox="0 0 ${W} ${height}">${defs}${markup}</svg>`);
    const png = join(temp, name + '.png');
    await page.locator('svg').screenshot({ path: png, omitBackground: true });
    execFileSync(process.env.PYTHON ?? 'python3', ['-c',
      'import sys;from PIL import Image;Image.open(sys.argv[1]).convert("RGBA").save(sys.argv[2],"WEBP",quality=90,method=6)', png, `assets/rewards/envelope-${name}.webp`]);
  };
  for (const [name, [height, markup]] of Object.entries(layers)) await save(name, height, markup);
  // The approved Crown Octagon art, only made smaller: it closes the flap.
  await page.setContent(`<style>html,body{margin:0;background:transparent}</style><svg xmlns="http://www.w3.org/2000/svg" width="120" height="120" viewBox="0 0 512 512"><image width="512" height="512" href="data:image/png;base64,${seal}"/></svg>`);
  const png = join(temp, 'seal.png');
  await page.locator('svg').screenshot({ path: png, omitBackground: true });
  execFileSync(process.env.PYTHON ?? 'python3', ['-c',
    'import sys;from PIL import Image;Image.open(sys.argv[1]).convert("RGBA").save(sys.argv[2],"WEBP",quality=92,method=6)', png, 'assets/rewards/envelope-seal.webp']);
} finally {
  await browser.close();
  await rm(temp, { recursive: true, force: true });
}
