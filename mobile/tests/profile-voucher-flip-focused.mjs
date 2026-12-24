import assert from 'node:assert/strict';
import {chromium} from 'playwright-core';
import {readFile,writeFile,mkdtemp,mkdir,rm} from 'node:fs/promises';
import {execFileSync} from 'node:child_process';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

// Bundle the real React Native Web component with the existing Grower esbuild
// binary, not a reimplemented DOM mock. Metro supplies the global alias;
// mirror it for react-native-web TimingAnimation.stop in the isolated harness.
// All browser requests are intercepted.
const mobile=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const dir=await mkdtemp(path.join(mobile,'.voucher-focused-')), origin='https://voucher-test.invalid';
const evidence=process.env.VOUCHER_EVIDENCE;
if(evidence)await mkdir(evidence,{recursive:true});
const harness=`import React from 'react';
import {createRoot} from 'react-dom/client';
import {View} from 'react-native';
import {ProfileRewards} from '../src/rewards/ProfileRewards';
const params=new URLSearchParams(location.search);
const reward=params.has('used')?'used':'available';
createRoot(document.getElementById('root')!).render(<View style={{width:'100%',padding:16,backgroundColor:'#edfdf3'}}><ProfileRewards reward={reward} locale="en"/></View>);`;
await writeFile(path.join(dir,'harness.tsx'),harness);
await writeFile(path.join(dir,'index.html'),'<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"><style>html,body{margin:0;background:#edfdf3}</style></head><body><div id="root"></div><script src="/harness.js"></script></body></html>');
execFileSync(path.join(mobile,'../grower/node_modules/esbuild/bin/esbuild'),[path.join(dir,'harness.tsx'),'--bundle','--alias:react-native=react-native-web','--loader:.webp=file','--jsx=automatic','--define:process.env.NODE_ENV="production"','--define:global=globalThis','--outfile='+path.join(dir,'harness.js')],{cwd:mobile,stdio:'pipe'});
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox','--disable-dev-shm-usage']});
try{
 for(const [width,reduced,used] of [[320,true,false],[390,false,false],[412,false,true]]){
   const ctx=await browser.newContext({viewport:{width,height:844},reducedMotion:reduced?'reduce':'no-preference'});
   await ctx.route('**/*',async route=>{const u=new URL(route.request().url());if(u.origin!==origin)return route.abort();const file=path.join(dir,u.pathname==='/'?'index.html':u.pathname.slice(1));return route.fulfill({status:200,contentType:file.endsWith('.js')?'text/javascript':file.endsWith('.webp')?'image/webp':'text/html',body:await readFile(file)});});
   const errors=[];const page=await ctx.newPage();page.on('pageerror',error=>{errors.push(error.message);console.error('PAGE ERROR',error.message,error.stack);});await page.goto(origin+(used?'/?used=1':'/'));
   const flip=page.getByRole('button',{name:/One free contact/});await flip.waitFor();await page.waitForTimeout(300);
   assert.equal(await flip.getAttribute('aria-expanded'),'false');assert.match(await flip.getAttribute('aria-label'),used?/Used/:/Available/);
   await flip.focus();assert.equal(await flip.evaluate(e=>document.activeElement===e),true);
   await page.evaluate(()=>{
     window.flipSamples=[];
     function sample(){const el=document.querySelector('[data-testid=profile-voucher-front]');if(el){const matrix=new DOMMatrixReadOnly(getComputedStyle(el).transform);window.flipSamples.push(matrix.m11);}requestAnimationFrame(sample);}
     sample();
   });
   await page.keyboard.press('Enter');
   await page.waitForFunction(()=>{const f=document.querySelector('[data-testid=profile-voucher-front]');const b=document.querySelector('[data-testid=profile-voucher-back]');return f&&document.querySelector('[data-testid=profile-voucher-flip]')?.getAttribute('aria-busy')!=='true'&&Number(getComputedStyle(f).opacity)===0&&Number(getComputedStyle(b).opacity)===1&&new DOMMatrixReadOnly(getComputedStyle(b).transform).m11>.999});
   assert.equal(await flip.getAttribute('aria-expanded'),'true');assert.match(await flip.getAttribute('aria-label'),used?/Used/:/Available/);
   const intermediate=await page.evaluate(()=>window.flipSamples.some(n=>Math.abs(n)<.95));
   assert.equal(intermediate,!reduced,'Normal-motion must have real intermediate 3D rotation; reduced motion must be direct');
   if(evidence)await page.screenshot({path:path.resolve(evidence,`focused-${width}-${used?'used':'available'}-back.png`)});
   assert.equal(await flip.evaluate(e=>document.activeElement===e),true,'Keyboard focus stays on card after turn');
   await page.keyboard.press('Space');
   await page.waitForFunction(()=>{const f=document.querySelector('[data-testid=profile-voucher-front]');const b=document.querySelector('[data-testid=profile-voucher-back]');return f&&document.querySelector('[data-testid=profile-voucher-flip]')?.getAttribute('aria-busy')!=='true'&&Number(getComputedStyle(f).opacity)===1&&Number(getComputedStyle(b).opacity)===0&&new DOMMatrixReadOnly(getComputedStyle(f).transform).m11>.999});
   assert.equal(await flip.getAttribute('aria-expanded'),'false');assert.match(await flip.getAttribute('aria-label'),used?/Used/:/Available/);
   if(!reduced){
     // Interrupt a genuinely intermediate turn without an artificial delay.
     await page.keyboard.press('Enter');
     await page.waitForFunction(()=>{const f=document.querySelector('[data-testid=profile-voucher-front]');return Math.abs(new DOMMatrixReadOnly(getComputedStyle(f).transform).m11)<.95;});
     await page.keyboard.press('Space');
     await page.waitForFunction(()=>{const f=document.querySelector('[data-testid=profile-voucher-front]');return f&&document.querySelector('[data-testid=profile-voucher-flip]')?.getAttribute('aria-busy')!=='true'&&Number(getComputedStyle(f).opacity)===1&&new DOMMatrixReadOnly(getComputedStyle(f).transform).m11>.999;});
     assert.equal(await flip.getAttribute('aria-expanded'),'false');assert.match(await flip.getAttribute('aria-label'),used?/Used/:/Available/);
   }
   assert.deepEqual(errors,[],'No uncaught errors during flips');
   console.log('PASS',width,'Enter + Space',used?'used':'available',reduced?'direct motion':'intermediate rotation', 'unchanged status');
   await ctx.close();
 }
}finally{await browser.close();await rm(dir,{recursive:true,force:true});}
