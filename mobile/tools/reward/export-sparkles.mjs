// Draws the reward celebration art: a tintable star, a warm glow and light rays.
import { mkdtemp, rm } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { chromium } from 'playwright-core';

const wedges = Array.from({ length: 14 }, (_, i) => {
  const half = i % 2 ? 0.055 : 0.1, a = (i / 14) * Math.PI * 2, at = r => `${(256 + Math.cos(r) * 256).toFixed(1)} ${(256 + Math.sin(r) * 256).toFixed(1)}`;
  return `<path d="M256 256L${at(a - half)}L${at(a + half)}Z"/>`;
}).join('');
const art = {
  star: [96, `<defs><radialGradient id="g"><stop stop-color="#fff" stop-opacity=".5"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient></defs>
    <circle cx="48" cy="48" r="26" fill="url(#g)"/><path fill="#fff" d="M48 2C50.500 34 62 45.500 94 48C62 50.500 50.500 62 48 94C45.500 62 34 50.500 2 48C34 45.500 45.500 34 48 2Z"/>`],
  glow: [256, `<defs><radialGradient id="g"><stop stop-color="#FFE9A8" stop-opacity=".85"/><stop offset=".35" stop-color="#F4B84A" stop-opacity=".42"/><stop offset=".7" stop-color="#C6E94D" stop-opacity=".1"/><stop offset="1" stop-color="#C6E94D" stop-opacity="0"/></radialGradient></defs><circle cx="128" cy="128" r="128" fill="url(#g)"/>`],
  rays: [512, `<defs><radialGradient id="g" gradientUnits="userSpaceOnUse" cx="256" cy="256" r="256"><stop stop-color="#FFE9A8" stop-opacity=".6"/><stop offset=".55" stop-color="#F8D77E" stop-opacity=".26"/><stop offset="1" stop-color="#F4B84A" stop-opacity="0"/></radialGradient><filter id="b"><feGaussianBlur stdDeviation="3"/></filter></defs><g fill="url(#g)" filter="url(#b)">${wedges}</g>`],
};
const temp = await mkdtemp(join(tmpdir(), 'sw-sparkles-'));
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH, args: ['--no-sandbox'] });
try {
  const page = await browser.newPage({ viewport: { width: 512, height: 512 } });
  for (const [name, [size, markup]] of Object.entries(art)) {
    await page.setContent(`<style>html,body{margin:0;background:transparent}svg{display:block}</style><svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}">${markup}</svg>`);
    const png = join(temp, name + '.png');
    await page.locator('svg').screenshot({ path: png, omitBackground: true });
    execFileSync(process.env.PYTHON ?? 'python3', ['-c',
      'import sys;from PIL import Image;Image.open(sys.argv[1]).convert("RGBA").save(sys.argv[2],"WEBP",quality=90,method=6)', png, `assets/rewards/celebrate-${name}.webp`]);
  }
} finally {
  await browser.close();
  await rm(temp, { recursive: true, force: true });
}
