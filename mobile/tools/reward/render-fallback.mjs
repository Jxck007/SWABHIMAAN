import { Buffer } from 'node:buffer';
// Reproduce the low-power opening sprite from the approved procedural scene.
// No external fetches. Render deterministic timeline samples via Chromium software WebGL.
import { mkdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { chromium } from 'playwright-core';
const target=resolve(process.env.GIFT_FRAME_DIR||'../quality-evidence-v31/gift-frames');
const vite=await import(pathToFileURL(process.env.REWARD_VITE||resolve('../grower/node_modules/vite/dist/node/index.js')).href);
const entry=resolve(target,'entry.ts');
const size=Number(process.env.GIFT_SIZE||320), count=Number(process.env.GIFT_FRAMES||48);
await mkdir(target,{recursive:true});
await writeFile(entry,`
import { createGiftScene } from ${JSON.stringify(resolve('src/rewards/engine/giftScene.ts'))};
import { GIFT_BOX_COLOR, GIFT_RIBBON_COLOR } from ${JSON.stringify(resolve('src/rewards/engine/gift-colors.ts'))};
import { createOpening, OPEN_END } from ${JSON.stringify(resolve('src/rewards/engine/opening.ts'))};
const c=document.getElementById('scene');
const context=c.getContext('webgl2',{alpha:true,antialias:true,premultipliedAlpha:true,preserveDrawingBuffer:true});
const g=createGiftScene({theme:'dark',pixelRatio:1,distance:6.6,boxColor:GIFT_BOX_COLOR,ribbonColor:GIFT_RIBBON_COLOR});
g.attach(c,context);
g.getRenderer().setSize(${size},${size},false);
g.sparks.visible=false;
const o=createOpening(g);
const frame={x:0,y:0,size:${size}};
o.start({width:${size},height:${size},time:0,from:frame,to:frame,center:[${size/2},${size/2}],tiles:[]});
window.renderGift=t=>{o.render(t);return c.toDataURL('image/png');};
window.openingEnd=OPEN_END;
`);
const result=await vite.build({configFile:false,logLevel:'warn',build:{write:false,minify:false,target:'es2020',lib:{entry,name:'GiftRenderFallback',formats:['iife']}}});
const bundle=(Array.isArray(result)?result[0]:result).output.find(x=>x.type==='chunk').code;
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox','--disable-dev-shm-usage','--enable-webgl','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
try{
 const page=await browser.newPage({viewport:{width:size,height:size}});
 page.on('pageerror',e=>console.error(e));
 await page.setContent(`<html><body style="margin:0;background:transparent"><canvas width=${size} height=${size} id="scene"></canvas></body></html>`);
 await page.addScriptTag({content:bundle});
 await page.waitForFunction(()=>typeof window.renderGift==='function');
 // 48 samples capture the complete ribbon/lid/retirement, then DOM voucher takes over.
 const end=await page.evaluate(()=>window.openingEnd);
 for(let i=0;i<count;i++){
   const png=await page.evaluate(t=>window.renderGift(t),i*end/47);
   await writeFile(resolve(target,'frame-'+String(i).padStart(2,'0')+'.png'),Buffer.from(png.split(',')[1],'base64'));
   if(i%8===0)console.log('frame',i);
 }
 console.log('Rendered',count,'frames, timeline',end);
}finally{await browser.close();}
