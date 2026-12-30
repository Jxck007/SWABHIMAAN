import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { chromium } from 'playwright-core';
import { faceSVG } from '../../src/rewards/engine/voucherFace.ts';

const defaultBrowser = [
  process.env.CHROMIUM_PATH,
  '/usr/bin/chromium',
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
].find((p) => p && existsSync(p));

const onlyLocale = process.env.ONLY_LOCALE;
const hasFfmpeg = (() => {
  try {
    execFileSync('ffmpeg', ['-version'], { stdio: 'ignore' });
    return true;
  } catch {
    return false;
  }
})();

function saveWebp(pngPath, targetPath, grayscale) {
  if (hasFfmpeg) {
    execFileSync('ffmpeg', [
      '-v', 'error', '-y', '-i', pngPath,
      ...(grayscale ? ['-vf', 'format=yuva420p,hue=s=0'] : []),
      '-c:v', 'libwebp', '-quality', '94', targetPath,
    ]);
    return;
  }
  const py = [
    'import sys',
    'from PIL import Image',
    'img = Image.open(sys.argv[1]).convert("RGBA")',
    'if sys.argv[3] == "1":',
    '    r, g, b, a = img.split()',
    '    gray = Image.merge("RGB", (r, g, b)).convert("L")',
    '    img = Image.merge("RGBA", (gray, gray, gray, a))',
    'img.save(sys.argv[2], "WEBP", quality=94, method=6)',
  ].join('\n');
  execFileSync(process.env.PYTHON ?? 'python3', ['-c', py, pngPath, targetPath, grayscale ? '1' : '0']);
}

const temp = await mkdtemp(join(tmpdir(), 'sw-ticket-'));
const browser = await chromium.launch({ executablePath: defaultBrowser, args: ['--no-sandbox'] });
try {
  const page = await browser.newPage({ viewport: { width: 640, height: 400 } });
  const specs = [
    { locale: 'en', script: '', headLines: null, subLines: null, size: 64, subSize: 37 },
    {
      locale: 'ta',
      script: 'Tamil',
      headLines: ['ஒரு இலவசத்', 'தொடர்பு'],
      subLines: ['ஒரு ஏலத்திற்குப்', 'பயன்படுத்தலாம்.'],
      size: 44,
      subSize: 25,
      headY: 186,
      headStep: 50,
      subY: 280,
      subStep: 32,
    },
    { locale: 'hi', script: 'Devanagari', headLines: ['एक मुफ़्त संपर्क'], subLines: ['इसे एक बोली पर इस्तेमाल करें।'], size: 51, subSize: 26 },
  ].filter((spec) => !onlyLocale || spec.locale === onlyLocale);

  for (const spec of specs) {
    const { locale, script, headLines, subLines, size, subSize } = spec;
    const load = async (weight) => (await readFile('assets/NotoSans' + script + '-' + weight + '.ttf')).toString('base64');
    const withFonts = script
      ? `@font-face{font-family:LocalSans;src:url(data:font/ttf;base64,${await load('Bold')});font-weight:700}
      @font-face{font-family:LocalSans;src:url(data:font/ttf;base64,${await load('Regular')});font-weight:400}`
      : '';
    let svg = faceSVG;
    if (script && headLines && subLines) {
      const headMarkup = headLines.length === 1
        ? `<text x="53" y="217" fill="#fff8df" font-size="${size}" font-weight="700" letter-spacing="0">${headLines[0]}</text>`
        : headLines
            .map((line, i) => `<text x="53" y="${(spec.headY ?? 186) + i * (spec.headStep ?? 50)}" fill="#fff8df" font-size="${size}" font-weight="700" letter-spacing="0">${line}</text>`)
            .join('');
      const subMarkup = subLines.length === 1
        ? `<text x="57" y="273" fill="#f0e4b7" font-size="${subSize}">${subLines[0]}</text>`
        : subLines
            .map((line, i) => `<text x="57" y="${(spec.subY ?? 276) + i * (spec.subStep ?? 32)}" fill="#f0e4b7" font-size="${subSize}">${line}</text>`)
            .join('');
      svg = faceSVG
        .replace('<g font-family="Arial,Helvetica,sans-serif">', '<g font-family="LocalSans,sans-serif">')
        .replace('<text x="55"', '<text font-family="Arial,Helvetica,sans-serif" x="55"')
        .replace('<text x="53" y="217" fill="#fff8df" font-size="64" font-weight="700" letter-spacing="-2">1 free contact</text>', headMarkup)
        .replace('<text x="57" y="273" fill="#f0e4b7" font-size="37">Use it on one bid.</text>', subMarkup);
    }
    const png = join(temp, locale + '.png');
    await page.setContent('<style>html,body{margin:0;background:transparent}svg{display:block}' + withFonts + '</style>' + svg);
    await page.evaluate(() => document.fonts.ready);
    await page.locator('svg').screenshot({ path: png, omitBackground: true });
    for (const used of [false, true]) {
      const target = 'assets/rewards/voucher-' + locale + (used ? '-used' : '') + '.webp';
      saveWebp(png, target, used);
    }
  }
} finally {
  await browser.close();
  await rm(temp, { recursive: true, force: true });
}
