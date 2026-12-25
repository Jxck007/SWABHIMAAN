import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';
import { nativeRewardHtml } from '../src/rewards/native-document.ts';
import { ENTRANCE_SECONDS, sampleEntrance } from '../src/rewards/engine/entrance.ts';

const final = {x:27,y:198,size:326}, viewport={width:380,height:720};
const frames=Array.from({length:101},(_,i)=>sampleEntrance(ENTRANCE_SECONDS*i/100,final,viewport).frame);
const cx=final.x+final.size/2, cy=final.y+final.size/2;
assert.equal(frames[0].x+frames[0].size/2,cx);
assert.equal(frames.at(-1).x+frames.at(-1).size/2,cx);
assert.equal(frames[0].y+frames[0].size/2,cy);
assert.equal(frames.at(-1).y+frames.at(-1).size/2,cy);
const offsets=frames.map(f=>+(f.x+f.size/2-cx).toFixed(5));
assert(offsets.every(x=>x>=0),'a one-sided arc, not a lateral reversal');
assert(frames.every((f,i)=>!i||f.size>=frames[i-1].size),'continuous approach, never recedes');
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',
  args:['--no-sandbox','--enable-webgl','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
try {
  for (const [locale,reduced] of [['en',false],['ta',true],['hi',false]]) {
    const page=await browser.newPage({viewport,reducedMotion:reduced?'reduce':'no-preference'});
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    await page.setContent(nativeRewardHtml(locale).replace('<body>', `<body><script>window.messages=[];window.ReactNativeWebView={postMessage:s=>window.messages.push(JSON.parse(s))};</script>`));
    await page.waitForFunction(()=>window.messages?.some(x=>x.state==='sealed'),{},{timeout:28000});
    await page.evaluate(()=>window.swabhimaanReveal());
    const revealed=await page.waitForFunction(()=>window.messages.find(x=>x.state==='revealed'),{},{timeout:24000});
    const message=await revealed.jsonValue();
    const expectedModes=reduced?['reduced']:['3d','poster'];
    assert(expectedModes.includes(message.mode),'Reported actual renderer mode');
    {
      const rect=message.rect;
      assert(rect.every(Number.isFinite),'Actual UI rectangle passed through native bridge');
      assert(rect[2]>=Math.min(276,viewport.width-52)-1,'Readable voucher handoff width');
      assert(rect[0]>=0&&rect[1]>=0&&rect[0]+rect[2]<=viewport.width&&rect[1]+rect[3]+60<=viewport.height,'Voucher and prompt remain inside viewport');
    }
    assert.deepEqual(errors,[]);
    if(message.mode!=='3d')assert.equal(await page.locator('canvas[data-testid="reward-gift-3d"]').count(),0,'Fallback never allocates a persistent scene');
    if(message.mode==='3d')await page.locator('canvas[data-testid="reward-gift-3d"]').waitFor({state:'detached',timeout:2000});
    await page.close();
    console.log('PASS offline WebView payload: '+locale+' actual mode '+message.mode+' rect '+JSON.stringify(message.rect));
  }
} finally {await browser.close();}
