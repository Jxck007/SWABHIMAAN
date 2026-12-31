import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

const args=process.env.CHROMIUM_ARGS_JSON?JSON.parse(process.env.CHROMIUM_ARGS_JSON):['--no-sandbox'];
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',args});
const out=process.env.MASCOT_RESULTS_DIR||'/tmp/sw-welcome-idle-loop';
const origin=process.env.MASCOT_DEV_URL||'http://127.0.0.1:19025';
await mkdir(out,{recursive:true});
try{
  const context=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,reducedMotion:'no-preference'});
  const page=await context.newPage();page.setDefaultTimeout(75000);
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto(origin,{waitUntil:'domcontentloaded'});
  if(await page.getByTestId('launch-skip').isVisible())await page.getByTestId('launch-skip').tap();
  const host=page.locator('[data-mascot-segment="idle"]');
  await host.waitFor();
  assert.ok(await host.locator('svg image').count()>2,'approved Lottie actually rendered');

  // Sample actual rendered geometry each animation frame. Capturing
  // screenshots is supplemental evidence; it must not affect timing assertions
  // because a headless compositor may throttle or omit screencast delivery.
  const evidence=await page.evaluate(()=>new Promise(resolve=>{
    const host=document.querySelector('[data-mascot-segment="idle"]');
    const images=[...host.querySelectorAll('svg image')].map(n=>[n,n.getBoundingClientRect()])
      .filter(([n,r])=>r.width>0&&r.height>0&&!n.closest('defs')).sort((a,b)=>b[1].width*b[1].height-a[1].width*a[1].height);
    const body=images[0][0];
    // The top painted comp applies entrance opacity. Its position/opacity
    // cannot flash at the handoff from idle frame 131.xxx back to frame 0.
    const parent=[...host.querySelectorAll('svg g')].find(g=>!g.closest('defs')&&g.hasAttribute('opacity'));
    const start=performance.now(),samples=[];
    function sample(now){
      const b=body.getBoundingClientRect();
      samples.push({t:now-start,y:b.y,height:b.height,opacity:Number(parent.getAttribute('opacity'))});
      if(now-start<11000)requestAnimationFrame(sample);else resolve({samples,bodyLayerCount:images.length,svg:host.querySelector('svg').tagName});
    }
    requestAnimationFrame(sample);
  }));
  await writeFile(join(out,'rendered-loop-samples.json'),JSON.stringify(evidence,null,2));
  const s=evidence.samples;
  const ys=s.map(x=>x.y),min=Math.min(...ys),max=Math.max(...ys);
  const minimumOpacity=Math.min(...s.map(x=>x.opacity));
  const adjacent=s.slice(1).map((x,i)=>({dt:x.t-s[i].t,delta:Math.abs(x.y-s[i].y)}));
  const dense=adjacent.filter(x=>x.dt<=110);
  const maxStep=Math.max(...dense.map(x=>x.delta));
  let returns=0,lastReturn=-Infinity;
  for(const x of s){if(x.y<=min+.55&&x.t-lastReturn>3000){returns++;lastReturn=x.t;}}
  const metrics={duration:s.at(-1).t,samples:s.length,range:max-min,minimumOpacity,maxDenseStep:maxStep,neutralReturns:returns};
  console.log('Actual 390px Welcome idle',metrics);
  assert.ok(s.at(-1).t>=10000&&dense.length>=150,'real runtime geometry sampled across two or more cycles');
  assert.ok(max-min>4,'idle still genuinely moves');
  assert.ok(returns>=2,'the cycle visibly returns to the neutral position repeatedly');
  assert.ok(maxStep<2.5,'no visible jump between closely spaced rendered frames');
  assert.ok(minimumOpacity>.99,'idle never fades into the unrelated next cue');
  assert.deepEqual(errors,[]);
  await page.getByRole('button',{name:'Get Started',exact:true}).tap();
  await page.getByRole('heading',{name:'Choose your language'}).waitFor();
  assert.equal(await page.locator('[data-mascot-segment="welcome"]').count(),0);
  await context.close();
  const reduced=await browser.newContext({viewport:{width:320,height:568},isMobile:true,hasTouch:true,reducedMotion:'reduce'});
  const compact=await reduced.newPage();await compact.goto(origin,{waitUntil:'domcontentloaded'});
  await compact.getByTestId('mascot-fallback').waitFor();
  assert.equal(await compact.getByTestId('mascot-motion').count(),0,'reduced motion uses approved still');
  await compact.getByRole('button',{name:'Sign In',exact:true}).tap();
  await compact.getByTestId('phone-number').waitFor();
  await reduced.close();
  console.log('PASS Get Started language navigation and compact reduced-motion Sign In');
}finally{await browser.close();}
