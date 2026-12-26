import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';
import { offlineMapDocument } from '../src/setup/BusinessMapOfflineDocument.ts';

const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox','--disable-dev-shm-usage']});
try {
 for(const [locale,width] of [['en',390],['ta',320],['hi',430]]) {
  const ctx=await browser.newContext({viewport:{width,height:360},isMobile:true,hasTouch:true});
  const attempted=[],errors=[];
  const origin='https://swabhimaan-map.invalid/';
  await ctx.route('**/*',async route=>{
   if(route.request().url()!==origin){attempted.push(route.request().url());return route.abort();}
   return route.fulfill({contentType:'text/html; charset=utf-8',body:offlineMapDocument({x:80.2707,y:13.0827,zoom:6.5},locale)});
  });
  await ctx.addInitScript(()=>{window.mapMessages=[];window.ReactNativeWebView={postMessage:message=>window.mapMessages.push(JSON.parse(message))};});
  const page=await ctx.newPage();page.on('pageerror',error=>errors.push(error.message));
  await page.goto(origin);
  const lastMove=()=>page.evaluate(()=>window.mapMessages.filter(m=>m.event==='move').at(-1)?.data);
  await page.waitForFunction(()=>window.mapMessages.some(m=>m.event==='ready'));
  assert.ok(await page.locator('svg polygon').count());
  await page.evaluate(()=>window.mapCommand({action:'zoom',amount:1}));
  assert.equal((await lastMove()).zoom,7.5);
  const box=await page.locator('svg').boundingBox();
  await page.touchscreen.tap(box.width/2,box.height/2);
  assert.equal((await lastMove()).selected,true);
  const center=await lastMove();
  assert.ok(Math.abs(center.x-80.2707)<0.001&&Math.abs(center.y-13.0827)<0.001);
  const cdp=await ctx.newCDPSession(page);
  const touch=(type,touchPoints)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints});
  const y=box.height/2,x=box.width/2;
  await touch('touchStart',[{x:x-30,y,id:1},{x:x+30,y,id:2}]);
  await touch('touchMove',[{x:x-60,y,id:1},{x:x+60,y,id:2}]);
  await touch('touchEnd',[]);
  await page.waitForFunction(()=>window.mapMessages.filter(m=>m.event==='move').at(-1)?.data.zoom===8);
  assert.equal((await lastMove()).zoom,8);
  await page.evaluate(()=>window.mapCommand({action:'zoom',amount:-1}));
  assert.equal((await lastMove()).zoom,7);
  await touch('touchStart',[{x,y,id:3}]);await touch('touchMove',[{x:x+70,y:y+45,id:3}]);await touch('touchEnd',[]);
  const moved=await lastMove();
  assert.ok(moved.selected&&Math.abs(moved.x-center.x)>0.5&&Math.abs(moved.y-center.y)>0.4);
  // The native command can re-center a selected major-city result; no invented address.
  await page.evaluate(()=>window.mapCommand({action:'center',camera:{x:76.96,y:11.02,zoom:6.5}}));
  assert.equal((await lastMove()).x,76.96);
  assert.deepEqual(errors,[]);assert.deepEqual(attempted,[]);
  console.log('PASS bundled Android WebView map document',locale,width,'zoom, center selection, real two-finger pinch, drag, recenter, no network');
  await ctx.close();
 }
} finally {await browser.close();}
