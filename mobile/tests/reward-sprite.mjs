import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { chromium } from 'playwright-core';
import { nativeRewardHtml } from '../src/rewards/native-document.ts';

const output=resolve(process.env.GIFT_SPRITE_EVIDENCE||'/tmp/swabhimaan-reward-sprite');
await mkdir(output,{recursive:true});
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox','--disable-dev-shm-usage','--disable-webgl']});
const results=[];
try{
 for(const [locale,width,height,reduce] of [['en',320,568,false],['ta',360,800,false],['hi',430,932,true]]){
  const page=await browser.newPage({viewport:{width,height},reducedMotion:reduce?'reduce':'no-preference'});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.setContent(nativeRewardHtml(locale).replace('<body>','<body style="background:#20382a"><script>window.messages=[];window.ReactNativeWebView={postMessage:s=>window.messages.push(JSON.parse(s))};</script>'));
  const host=page.locator('[data-gift-state]');
  await page.waitForFunction(()=>window.messages?.some(x=>x.state==='sealed'),{},{timeout:18000});
  const data={locale,width,height,reduce,frames:[],errors};
  await page.screenshot({path:resolve(output,locale+'-sealed.png')});
  if(!reduce){
   await page.waitForFunction(()=>document.querySelector('[data-gift-state]')?.getAttribute('data-gift-fallback')==='sprite',{},{timeout:8000});
   const ready=Date.now();
   await page.evaluate(()=>window.swabhimaanReveal());
   for(const target of [8,19,34]){
     await page.waitForFunction(n=>Number(document.querySelector('[data-gift-state]')?.getAttribute('data-gift-frame'))>=n,target,{timeout:5000});
     data.frames.push(Number(await host.getAttribute('data-gift-frame')));
     await page.screenshot({path:resolve(output,locale+'-frame-'+target+'.png')});
   }
   assert(data.frames[0]<data.frames[1]&&data.frames[1]<data.frames[2]);
   await page.waitForFunction(()=>window.messages.some(x=>x.state==='revealed'));
   data.openMs=Date.now()-ready;
   assert(data.openMs>=2200&&data.openMs<=5000,'Observed real bounded motion, not a single fade');
  }else{
   await page.evaluate(()=>window.swabhimaanReveal());
   await page.waitForFunction(()=>window.messages.some(x=>x.state==='revealed'));
   assert.equal(await host.getAttribute('data-gift-frame'),null);
  }
  const msg=await page.evaluate(()=>window.messages.find(x=>x.state==='revealed'));
  assert(['poster','reduced'].includes(msg.mode));
  assert.equal(await page.locator('canvas[data-testid="reward-gift-3d"]').count(),0);
  await page.screenshot({path:resolve(output,locale+'-revealed.png')});
  assert.deepEqual(errors,[]);
  results.push({...data,mode:msg.mode,rect:msg.rect});
  await page.close();
 }
}finally{await browser.close();await writeFile(resolve(output,'results.json'),JSON.stringify(results,null,2))}
console.log(JSON.stringify(results));
