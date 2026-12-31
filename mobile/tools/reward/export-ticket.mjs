/**
 * The gift scene paints its ticket on a 3D card, so it needs a picture. This prints the
 * approved voucher plate with the same emblem, words and measures as src/cards/VoucherCard.tsx.
 * Run from mobile/: CHROMIUM_PATH=/path/to/chromium node tools/reward/export-ticket.mjs
 */
import { Buffer } from 'node:buffer';
import { readFile, writeFile } from 'node:fs/promises';
import { chromium } from 'playwright-core';

const file = async (path, type) => `data:${type};base64,${(await readFile(path)).toString('base64')}`;
const W = 1070, H = 581, BODY = W * 400.5 / 536;
const words = {
  en: { font: 'Manrope700', body: 'NotoSans400', label: 'ONE-TIME VOUCHER', head: '1 free contact', state: 'Ready to use', size: 0.082, line: 1.25, emblem: 0.135 },
  ta: { font: 'NotoSansTamil-Bold', body: 'NotoSansTamil-Regular', label: 'ஒருமுறை வவுச்சர்', head: '1 இலவசத் தொடர்பு', state: 'பயன்படுத்தலாம்', size: 0.058, line: 1.45, emblem: 0.11 },
  hi: { font: 'NotoSansDevanagari-Bold', body: 'NotoSansDevanagari-Regular', label: 'एक बार का वाउचर', head: '1 मुफ़्त संपर्क', state: 'इस्तेमाल के लिए तैयार', size: 0.07, line: 1.45, emblem: 0.11 },
};
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH, args: ['--no-sandbox'] });
try {
  const page = await browser.newPage({ viewport: { width: W, height: H } });
  const plate = await file('assets/cards/voucher.webp', 'image/webp');
  const emblem = await file('assets/cards/emblem.png', 'image/png'), gold = await file('assets/cards/emblem-gold.png', 'image/png');
  const brand = await file('assets/Manrope700.ttf', 'font/ttf');
  for (const [locale, t] of Object.entries(words)) {
    const label = W * (locale === 'en' ? 0.036 : 0.04), small = W * 0.044, head = W * t.size;
    await page.setContent(`<style>
      @font-face{font-family:S;src:url(${await file(`assets/${t.font}.ttf`, 'font/ttf')})}@font-face{font-family:R;src:url(${await file(`assets/${t.body}.ttf`, 'font/ttf')})}@font-face{font-family:B;src:url(${brand})}
      *{margin:0;box-sizing:border-box}html,body{background:transparent}.t{width:${W}px;height:${H}px;display:flex;background:url(${plate}) 0 0/100% 100%}
      .b{width:${BODY}px;padding:0 ${W * 0.05}px 0 ${W * 0.065}px;gap:${W * 0.008}px}.b,.s{display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center}
      .s{flex:1;padding-right:${W * 0.022}px;gap:${W * 0.02}px;color:#F3D488;font:${W * 0.027}px B;letter-spacing:.8px}p{color:#0B3B25}
      .r{display:flex;align-items:center;gap:24px;font:${small}px/1.5 R;color:#46330F}.r i{width:${W * 0.07}px;height:4px;background:#A9822F}</style>
      <div class="t"><div class="b"><img src="${emblem}" height="${W * t.emblem}">
      <p style="font:${label}px/1.5 S;letter-spacing:${locale === 'en' ? label * 0.12 : 0}px">${t.label}</p><p style="font:${head}px/${t.line} S">${t.head}</p>
      <div class="r"><i></i>${t.state}<i></i></div></div><div class="s"><img src="${gold}" height="${W * 0.13}">SWABHIMAAN</div></div>`);
    await page.evaluate(() => Promise.all([...document.images].map(i => i.decode()).concat(document.fonts.ready)));
    const png = (await page.screenshot({ omitBackground: true })).toString('base64');
    const webp = await page.evaluate(async source => {
      const image = new Image(); image.src = 'data:image/png;base64,' + source; await image.decode();
      const canvas = Object.assign(document.createElement('canvas'), { width: image.width, height: image.height });
      canvas.getContext('2d').drawImage(image, 0, 0);
      return canvas.toDataURL('image/webp', 0.9).split(',')[1];
    }, png);
    await writeFile(`assets/rewards/voucher-${locale}.webp`, Buffer.from(webp, 'base64'));
  }
} finally {
  await browser.close();
}
