import assert from 'node:assert/strict';
import { chromium } from '../../mobile/node_modules/playwright-core/index.mjs';
import { resolve,extname,sep } from 'node:path';
import { stat,mkdir } from 'node:fs/promises';
const root=resolve(process.env.GROWER_DIST??'grower/dist'), out=resolve(process.env.GROWER_PHASE5_SCREENSHOTS??'grower-phase5-results','after');
await mkdir(out,{recursive:true});
const origin='https://grower-test.invalid';
const types={'.html':'text/html','.js':'text/javascript','.css':'text/css','.webp':'image/webp','.jpg':'image/jpeg','.png':'image/png','.svg':'image/svg+xml','.ttf':'font/ttf'};
const labels={
 en:{place:'Place Bid',minus:'Decrease quantity',submit:'Submit Bid'},
 ta:{place:'விலை முன்வை',minus:'அளவைக் குறை',submit:'ஏலத்தைச் சமர்ப்பி'},
 hi:{place:'बोली लगाएँ',minus:'मात्रा घटाएँ',submit:'बोली भेजें'}
};
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH??'/usr/bin/chromium',args:['--no-sandbox','--disable-dev-shm-usage']});
try{for(const [locale,l] of Object.entries(labels))for(const [width,height] of [[320,568],[360,800],[390,844],[430,932]]){
const ctx=await browser.newContext({viewport:{width,height},isMobile:true,hasTouch:true,reducedMotion:'reduce'});
await ctx.route('**/*',async r=>{const u=new URL(r.request().url());if(u.origin!==origin)return r.abort();assert.equal(r.request().method(),'GET');const path=resolve(root,'.'+decodeURIComponent(u.pathname));if(path!==root&&!path.startsWith(root+sep))return r.abort();for(const f of [path,resolve(path,'index.html')])if(await stat(f).then(x=>x.isFile(),()=>false))return r.fulfill({path:f,contentType:types[extname(f)]});return r.fulfill({status:404});});
await ctx.addInitScript(()=>{if(window.localStorage.getItem('agriconnect_state_v1'))return;window.localStorage.setItem('agriconnect_state_v1',JSON.stringify({role:'buyer',listings:[{id:'sample-box-3',lotCode:'SAMPLE-003',name:'Sample apples',category:'Fruit',grade:'Grade A',pricePerUnit:100,unit:'box',availableStockKg:5,reservedStockKg:2,status:'active',imageUrl:'',sellerName:'Sample grower',sellerLocation:'',sellerPhone:'',isOwnFarm:false,listedForBids:true,harvestDate:'2026-12-24'}],bids:[],orders:[]}));});
const p=await ctx.newPage();p.setDefaultTimeout(7000);const errors=[];p.on('pageerror',e=>errors.push(e.message));
await p.goto(origin+'/?locale='+locale);
const btn=(name)=>p.getByRole('button',{name,exact:true}).filter({visible:true});
await btn(l.place).click();
const q=p.locator('#buyer-quantity'),r=p.locator('#buyer-rate'),submit=btn(l.submit);
assert.equal(await q.inputValue(),'3');assert(await btn(l.minus).isDisabled());
await q.fill('12.5');assert.equal(await q.inputValue(),'12.5');assert(await submit.isDisabled());await p.screenshot({path:resolve(out,locale+'-'+width+'-buyer-invalid-quantity.png')});
await q.fill('4');assert(await submit.isDisabled());await q.fill('3');
await r.fill('12.5');assert.equal(await r.inputValue(),'12.5');assert(await submit.isDisabled());
await r.fill('100');assert(await submit.isEnabled());
const geo=await p.locator('[role=dialog]').evaluate(el=>({w:el.clientWidth,s:el.scrollWidth}));assert(geo.s<=geo.w+1,JSON.stringify(geo));
await p.screenshot({path:resolve(out,locale+'-'+width+'-buyer-smalllot.png')});
await submit.click();await p.waitForFunction(()=>JSON.parse(localStorage.getItem('agriconnect_state_v1')).bids.length===1);
const state=await p.evaluate(()=>JSON.parse(localStorage.getItem('agriconnect_state_v1')));
assert.equal(state.bids[0].requestedQtyKg,3);assert.equal(state.bids[0].offeredPricePerKg,100);assert.equal(state.listings[0].reservedStockKg,5);assert.equal(state.bids[0].buyerVerified,false);assert.deepEqual(errors,[]);
console.log('PASS small-lot qty/rate validation + actual local reservation',locale,width);await ctx.close();
}}finally{await browser.close();}
