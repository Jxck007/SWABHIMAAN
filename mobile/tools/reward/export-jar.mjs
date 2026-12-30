// Draws the wallet celebration as separate layers: glass jar, lid, small coin and padlock.
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { chromium } from 'playwright-core';

const coin = (await readFile('assets/billing/wallet-coin-crown-octagon.png')).toString('base64');
const defs = `<defs>
<linearGradient id="gold" x1="0" x2="1" y1="0" y2="0"><stop stop-color="#A86F1C"/><stop offset=".18" stop-color="#F8D98A"/><stop offset=".42" stop-color="#D79A35"/><stop offset=".7" stop-color="#FFE9A8"/><stop offset="1" stop-color="#9A6317"/></linearGradient>
<linearGradient id="goldDown" x1="0" x2="0" y1="0" y2="1"><stop stop-color="#FFE9A8"/><stop offset=".5" stop-color="#E3A840"/><stop offset="1" stop-color="#9A6317"/></linearGradient>
<linearGradient id="green" x1="0" x2="1" y1="0" y2="0"><stop stop-color="#0F3B27"/><stop offset=".3" stop-color="#2E8157"/><stop offset=".62" stop-color="#1A5638"/><stop offset="1" stop-color="#0C3020"/></linearGradient>
<linearGradient id="inside" x1="0" x2="0" y1="0" y2="1"><stop stop-color="#EAF7DF" stop-opacity=".16"/><stop offset="1" stop-color="#C6E94D" stop-opacity=".2"/></linearGradient>
<linearGradient id="edge" x1="0" x2="1" y1="0" y2="0"><stop stop-color="#fff" stop-opacity=".5"/><stop offset=".09" stop-color="#fff" stop-opacity=".08"/><stop offset=".5" stop-color="#fff" stop-opacity="0"/><stop offset=".91" stop-color="#fff" stop-opacity=".06"/><stop offset="1" stop-color="#fff" stop-opacity=".42"/></linearGradient>
<linearGradient id="shine" x1="0" x2="0" y1="0" y2="1"><stop stop-color="#fff" stop-opacity=".95"/><stop offset="1" stop-color="#fff" stop-opacity=".2"/></linearGradient>
<radialGradient id="floor" cx=".5" cy="1" r=".7"><stop stop-color="#F4B84A" stop-opacity=".42"/><stop offset="1" stop-color="#F4B84A" stop-opacity="0"/></radialGradient>
<filter id="blur"><feGaussianBlur stdDeviation="2.2"/></filter></defs>`;
const body = 'M112 92C112 138 36 142 36 224V462Q36 540 114 540H366Q444 540 444 462V224C444 142 368 138 368 92Z';
const layers = {
  'jar-back': [480, 560, `<path d="${body}" fill="url(#inside)"/><path d="${body}" fill="url(#floor)"/><ellipse cx="240" cy="84" rx="128" ry="20" fill="#0C3020" fill-opacity=".5"/>
    <path d="M112 84A128 20 0 0 1 368 84" fill="none" stroke="url(#gold)" stroke-width="9"/>`],
  'jar-front': [480, 560, `<path d="${body}" fill="url(#edge)"/><path d="${body}" fill="none" stroke="#F3FFE9" stroke-opacity=".72" stroke-width="5"/>
    <path d="M62 236Q66 196 96 178V438Q96 470 78 470Q62 466 62 438Z" fill="url(#shine)" opacity=".7" filter="url(#blur)"/>
    <path d="M414 262V430" stroke="#fff" stroke-opacity=".5" stroke-width="9" stroke-linecap="round" filter="url(#blur)"/><path d="M122 520H338" stroke="#fff" stroke-opacity=".42" stroke-width="7" stroke-linecap="round" filter="url(#blur)"/>
    <path d="M110 80A130 21 0 0 0 370 80V106A130 21 0 0 1 110 106Z" fill="url(#gold)"/><path d="M110 80A130 21 0 0 0 370 80" fill="none" stroke="#FFF6D8" stroke-width="3"/>`],
  'jar-lid': [320, 170, `<path d="M160 10C196 8 212 30 206 52C178 54 160 38 160 10Z" fill="#C6E94D"/><path d="M160 10C164 34 180 48 206 52" fill="none" stroke="#6E9A25" stroke-width="3"/>
    <path d="M160 70C158 52 156 44 148 32" stroke="url(#gold)" stroke-width="9" stroke-linecap="round" fill="none"/><ellipse cx="160" cy="74" rx="26" ry="11" fill="url(#gold)"/>
    <path d="M18 138C22 84 96 72 160 72S298 84 302 138Z" fill="url(#green)"/><path d="M62 108C82 90 116 84 146 83" stroke="#fff" stroke-opacity=".5" stroke-width="6" stroke-linecap="round" fill="none" filter="url(#blur)"/>
    <path d="M14 120A146 20 0 0 0 306 120V142A146 22 0 0 1 14 142Z" fill="url(#gold)"/><path d="M14 120A146 20 0 0 0 306 120" fill="none" stroke="#FFF6D8" stroke-width="3"/>`],
  'lock-shackle': [300, 220, `<path d="M72 220V110A78 78 0 0 1 228 110V220" fill="none" stroke="#7A4C10" stroke-width="42"/><path d="M72 220V110A78 78 0 0 1 228 110V220" fill="none" stroke="url(#gold)" stroke-width="35"/><path d="M62 200V108A88 88 0 0 1 150 20" fill="none" stroke="#fff" stroke-opacity=".6" stroke-width="6" stroke-linecap="round" filter="url(#blur)"/>`],
  'lock-body': [300, 250, `<rect x="4" y="4" width="292" height="242" rx="52" fill="url(#goldDown)"/><rect x="20" y="20" width="260" height="210" rx="40" fill="url(#green)"/><rect x="20" y="20" width="260" height="210" rx="40" fill="none" stroke="#6B430C" stroke-opacity=".5" stroke-width="3"/>
    <path d="M44 74Q48 44 82 42H150" fill="none" stroke="#fff" stroke-opacity=".45" stroke-width="8" stroke-linecap="round" filter="url(#blur)"/>
    <path d="M150 74A33 33 0 0 1 168 135L176 186H124L132 135A33 33 0 0 1 150 74Z" fill="url(#goldDown)"/><path d="M150 84A23 23 0 0 1 161 128L167 177H133L139 128A23 23 0 0 1 150 84Z" fill="#0A2718"/>`],
  'coin-small': [120, 120, `<image width="120" height="120" href="data:image/png;base64,${coin}"/>`],
};
const temp = await mkdtemp(join(tmpdir(), 'sw-jar-'));
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH, args: ['--no-sandbox'] });
try {
  const page = await browser.newPage({ viewport: { width: 480, height: 560 }, deviceScaleFactor: 1.5 });
  for (const [name, [width, height, markup]] of Object.entries(layers)) {
    await page.setContent(`<style>html,body{margin:0;background:transparent}svg{display:block}</style><svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}">${defs}${markup}</svg>`);
    await page.evaluate(() => Promise.all([...document.querySelectorAll('image')].map(i => i.decode?.())));
    await page.waitForTimeout(80);
    const png = join(temp, name + '.png');
    await page.locator('svg').screenshot({ path: png, omitBackground: true });
    execFileSync(process.env.PYTHON ?? 'python3', ['-c',
      'import sys;from PIL import Image;Image.open(sys.argv[1]).convert("RGBA").save(sys.argv[2],"WEBP",quality=90,method=6)', png, `assets/rewards/${name}.webp`]);
  }
} finally {
  await browser.close();
  await rm(temp, { recursive: true, force: true });
}
