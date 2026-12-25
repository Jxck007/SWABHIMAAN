import assert from 'node:assert/strict';
import { chromium } from '../../mobile/node_modules/playwright-core/index.mjs';
import { resolve,extname,sep } from 'node:path';
import { stat } from 'node:fs/promises';
const root=resolve(process.env.GROWER_DIST??'grower/dist');
const grower='https://grower-test.invalid',host='https://host-test.invalid';
const types={'.html':'text/html','.js':'text/javascript','.css':'text/css','.webp':'image/webp','.jpg':'image/jpeg','.png':'image/png','.svg':'image/svg+xml','.ttf':'font/ttf'};
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH??'/usr/bin/chromium',args:['--no-sandbox','--disable-dev-shm-usage']});
try{
 const ctx=await browser.newContext({viewport:{width:390,height:844}});
 await ctx.route('**/*',async r=>{const u=new URL(r.request().url());assert.equal(r.request().method(),'GET');if(u.origin===host)return r.fulfill({contentType:'text/html',body:`<html><script>window.receipts=[];window.addEventListener('message',e=>window.receipts.push(e.data));</script><iframe id="grower" src="${grower}/?locale=en"></iframe></html>`});if(u.origin!==grower)return r.abort();const path=resolve(root,'.'+decodeURIComponent(u.pathname));if(path!==root&&!path.startsWith(root+sep))return r.abort();for(const f of [path,resolve(path,'index.html')])if(await stat(f).then(x=>x.isFile(),()=>false))return r.fulfill({path:f,contentType:types[extname(f)]});return r.fulfill({status:404});});
 await ctx.addInitScript(({grower})=>{if(location.origin!==grower||localStorage.getItem('agriconnect_state_v1'))return;
  const listing={id:'sample-lot',lotCode:'SYN-1',name:'Synthetic apples',category:'Fruit',grade:'Grade A',pricePerUnit:30,unit:'kg',availableStockKg:100,reservedStockKg:50,status:'active',imageUrl:'',sellerName:'Private grower',sellerLocation:'Private address',sellerPhone:'Private number',isOwnFarm:true,listedForBids:true,harvestDate:'2026-12-24'};
  const bid={id:'sample-bid',bidCode:'SYN-BID',listingId:'sample-lot',produceName:listing.name,grade:listing.grade,buyerName:'Private buyer',buyerLocation:'Private buyer address',buyerPhone:'Private buyer number',buyerVerified:false,sellerName:listing.sellerName,sellerLocation:listing.sellerLocation,sellerPhone:listing.sellerPhone,timestamp:'Just now',requestedQtyKg:50,unit:'kg',offeredPricePerKg:24,listedPricePerKg:30,counterPricePerKg:27,status:'countered',originRole:'incoming',expiresAtMs:Date.now()+100000};
  localStorage.setItem('agriconnect_state_v1',JSON.stringify({role:'seller',listings:[listing],bids:[bid],orders:[]}));
 },{grower});
 const p=await ctx.newPage();await p.goto(host);const frame=p.frameLocator('iframe');await frame.getByTestId('seller-dashboard').waitFor();
 await frame.getByTestId('grower-embedded-profile').click();await p.waitForFunction(()=>window.receipts.some(x=>x?.type==='open-profile'));console.log('PASS actual visible Grower profile button posts open-profile to host origin');
 const state=()=>frame.locator('html').evaluate(()=>JSON.parse(localStorage.getItem('agriconnect_state_v1')));
 await p.waitForFunction(()=>window.receipts.some(x=>x?.type==='agriconnect:sync'));
 const publicData=await p.evaluate(()=>window.receipts.find(x=>x?.type==='agriconnect:sync'));assert(!JSON.stringify(publicData).includes('Private'));assert.equal(publicData.listings[0].reservedStockKg,50);
 async function send(action,expectReject) {
  const n=await p.evaluate(()=>window.receipts.length);
  await p.evaluate(({action,grower})=>document.querySelector('iframe').contentWindow.postMessage({type:'agriconnect:buyer-bid-actions',actions:[action]},grower),{action,grower});
  await p.waitForFunction(({n,reject})=>window.receipts.slice(n).some(x=>x?.type==='agriconnect:buyer-bid-actions-ack'&&(reject?x.rejectedIds:x.ids)?.includes('sample-bid')),{n,reject:expectReject});
 }
 await send({id:'sample-bid',action:'accept',expectedRate:24,requestedQtyKg:50,unit:'kg'},true);assert.equal((await state()).orders.length,0);
 await send({id:'sample-bid',action:'accept',expectedRate:27,requestedQtyKg:50,unit:'box'},true);assert.equal((await state()).orders.length,0);
 await send({id:'sample-bid',action:'accept'},true);assert.equal((await state()).orders.length,0);
 await send({id:'sample-bid',action:'accept',expectedRate:27,requestedQtyKg:50,unit:'kg'},false);
 let s=await state();assert.equal(s.orders.length,1);assert.equal(s.orders[0].totalValue,1350);assert.equal(s.listings[0].availableStockKg,50);assert.equal(s.listings[0].reservedStockKg,0);
 await send({id:'sample-bid',action:'accept',expectedRate:27,requestedQtyKg:50,unit:'kg'},false);s=await state();assert.equal(s.orders.length,1);assert.equal(s.listings[0].availableStockKg,50);
 console.log('PASS actual local iframe stale/invalid terms rejected, accepted exactly once, contact data not sent to host');
 await ctx.close();
}finally{await browser.close();}
