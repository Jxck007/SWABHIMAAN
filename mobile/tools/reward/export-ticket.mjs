import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { chromium } from 'playwright-core';
import { faceSVG } from '../../src/rewards/engine/voucherFace.ts';

const temp = await mkdtemp(join(tmpdir(),'sw-ticket-'));
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH??'/usr/bin/chromium',args:['--no-sandbox']});
try {
  const page=await browser.newPage({viewport:{width:640,height:400}});
  for (const [locale,script,head,sub,size] of [
    ['en','',null,null,64],['ta','Tamil','ஒரு இலவசத் தொடர்பு','ஒரு ஏலத்திற்குப் பயன்படுத்தலாம்.',38],
    ['hi','Devanagari','एक मुफ़्त संपर्क','इसे एक बोली पर इस्तेमाल करें।',51],
  ]) {
    const load=async weight=>(await readFile('assets/NotoSans'+script+'-'+weight+'.ttf')).toString('base64');
    const withFonts = script ? `@font-face{font-family:LocalSans;src:url(data:font/ttf;base64,${await load('Bold')});font-weight:700}
      @font-face{font-family:LocalSans;src:url(data:font/ttf;base64,${await load('Regular')});font-weight:400}`:'';
    const svg = script ? faceSVG.replace('<g font-family="Arial,Helvetica,sans-serif">','<g font-family="LocalSans,sans-serif">')
      .replace('<text x="55"','<text font-family="Arial,Helvetica,sans-serif" x="55"')
      .replace('font-size="64"','font-size="'+size+'"').replace('letter-spacing="-2"','letter-spacing="0"')
      .replace('font-size="37"','font-size="26"').replace('1 free contact',head).replace('Use it on one bid.',sub):faceSVG;
    const png = join(temp,locale+'.png');
    await page.setContent('<style>html,body{margin:0;background:transparent}svg{display:block}'+withFonts+'</style>'+svg);
    await page.evaluate(()=>document.fonts.ready);
    await page.locator('svg').screenshot({path:png,omitBackground:true});
    for (const used of [false,true]) {
      const target='assets/rewards/voucher-'+locale+(used?'-used':'')+'.webp';
      execFileSync('ffmpeg',['-v','error','-y','-i',png,...(used?['-vf','format=yuva420p,hue=s=0']:[]),'-c:v','libwebp','-quality','94',target]);
    }
  }
} finally {await browser.close();await rm(temp,{recursive:true,force:true});}
