// Build review artifact first. Runs against real browser and review fixture; no external requests.
import assert from 'node:assert/strict';
import {stat,mkdir} from 'node:fs/promises';
import {resolve,extname,sep} from 'node:path';
import {chromium} from 'playwright-core';
const root=resolve(process.env.REVIEW_SITE_DIST??process.env.REVIEW_MOBILE_DIST);
const out=resolve(process.env.REVIEW_EVIDENCE??'buyer-trading-design-evidence');
await mkdir(out,{recursive:true});
const origin='https://buyer-design.invalid';
const mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.ttf':'font/ttf','.woff2':'font/woff2','.png':'image/png','.jpg':'image/jpeg','.webp':'image/webp','.svg':'image/svg+xml','.json':'application/json'};
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH??'/usr/bin/chromium',args:['--no-sandbox','--disable-dev-shm-usage']});
const ctx=await browser.newContext({viewport:{width:539,height:591},isMobile:true,hasTouch:true,reducedMotion:'reduce'});
try{
 await ctx.route('**/*',async route=>{
   const u=new URL(route.request().url());if(u.origin!==origin||route.request().method()!=='GET')return route.abort();
   const path=resolve(root,'.'+decodeURIComponent(u.pathname));if(path!==root&&!path.startsWith(root+sep))return route.abort();
   for(const f of [path,path+'.html',resolve(path,'index.html')])if(await stat(f).then(x=>x.isFile(),()=>false))return route.fulfill({path:f,contentType:mime[extname(f)]});return route.fulfill({status:404});
 });
 const p=await ctx.newPage();p.setDefaultTimeout(30000);const errors=[];p.on('pageerror',e=>errors.push(e.message));
 const by=id=>p.getByTestId(id).filter({visible:true});
 const b=n=>p.getByRole('button',{name:n,exact:true}).filter({visible:true});
 const shot=n=>p.screenshot({path:resolve(out,n+'.png'),animations:'disabled'});
 async function login(){
   await p.goto(origin,{waitUntil:'domcontentloaded',timeout:120000});await b('Get Started').click();
   await p.getByRole('radio',{name:'English',exact:true}).click();await b('Continue').click();
   await p.getByRole('radio',{name:'Buyer',exact:true}).click();await b('Continue').click();
   await by('phone-number').fill('9000000005');await p.getByRole('button',{name:/^(Continue|Send OTP)$/}).filter({visible:true}).last().click();await by('otp-code').fill('024681');await p.getByRole('button',{name:/^(Verify|Verify OTP)$/}).filter({visible:true}).last().click();await by('dashboard-browse').waitFor();
 }
 const fit=()=>p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1);
 async function dims(id){const box=await by(id).boundingBox();assert(box&&box.width>=44&&box.height>=44,JSON.stringify({id,box}));}
 await login();assert.match(await by('dashboard-deal-value').textContent(),/₹/);
 await by('dashboard-priority-counter').click();await by('buyer-counter-sheet').waitFor();
 assert.match(await by('counter-total').textContent(),/₹/);
 await b('Close').click();await by('buyer-counter-sheet').waitFor({state:'hidden'});
 await by('dashboard-browse').click();
 for(const [w,h] of [[320,568],[360,800],[390,844],[539,591]]){
   await p.setViewportSize({width:w,height:h});
   assert.equal(await by('market-category-row').count(),0);await dims('market-filter-button');await by('market-filter-button').click();await by('market-filter-sheet').waitFor();await by('filter-category-fruits').click();assert.equal(await by('filter-category-fruits').getAttribute('aria-checked'),'true');await by('apply-unit-filters').click();
   assert.equal(await by('lot-card-lot-onions').count(),0);await by('lot-card-lot-apples').waitFor();await by('market-filter-active').waitFor();
   await by('market-filter-button').click();await by('filter-reset').click();await by('lot-card-lot-onions').waitFor();assert.equal(await by('market-filter-active').count(),0);
   assert(await fit());await dims('lot-save-lot-onions');await shot('market-'+w);
 }
 await by('lot-save-lot-onions').click();assert.match(await by('lot-save-lot-onions').getAttribute('aria-label'),/Remove saved lot/);
 await by('market-open-saved').click();await by('saved-item-lot-onions').waitFor();assert.doesNotMatch(await p.locator('body').innerText(),/checkout|buy now/i);await shot('saved');
 await by('saved-view-lot-onions').click();await by('lot-preview-details').click();await by('buyer-lot-attributes').waitFor();assert.match(await by('buyer-lot-attributes').innerText(),/Grade/);await shot('details');
 await p.goBack();await by('lot-preview-sheet').waitFor();await p.goBack();await by('saved-item-lot-onions').waitFor();
 await by('saved-offer-lot-onions').click();await by('market-verification-gate').waitFor();assert.equal(await by('buyer-offer-sheet').count(),0);
 await p.keyboard.press('Escape');await by('market-verification-gate').waitFor({state:'hidden'});await by('saved-item-lot-onions').waitFor();
 // Fixture re-login/reload: saved IDs survive independently of auth and offers.
 await login();await by('dashboard-browse').click();await by('market-open-saved').click();await by('saved-item-lot-onions').waitFor();
 await by('saved-remove-lot-onions').click();await by('saved-item-lot-onions').waitFor({state:'hidden'});
 // Complete the existing synthetic business+identity gate, never enter real data or send an offer.
 await by('saved-back').click();await by('lot-offer-lot-onions').click();await by('market-verification-gate').waitFor();
 await by('market-verification-gate').getByText('Verify business',{exact:true}).click();
 await by('business-full-name').fill('Review Person');await by('business-market-name').fill('Fictional Orchard');
 await by('business-location-manual').click();
 for(const [f,v] of [['address','Fictional Market Road'],['city','Chennai'],['state','Tamil Nadu'],['postcode','600001']])await by('business-location-'+f).fill(v);
 await b('Save address').click();await b('Verify business').click();await by('aadhaar-verification').waitFor();
 await by('verify-sample-identity').click();await by('first-bid-reward').waitFor({timeout:45000});
 await by('reward-voucher-save').click({timeout:45000});await by('first-bid-reward').waitFor({state:'hidden'});
 try{await by('buyer-offer-sheet').waitFor({timeout:5000});}catch(e){console.error('OFFER RESUME STATE',p.url(),(await p.locator('body').innerText()).slice(0,1800));await shot('offer-resume-state');throw e;}
 for(const [w,h] of [[320,568],[360,800],[390,844],[539,591]]){
   await p.setViewportSize({width:w,height:h});await by('offer-quantity').fill('12.5');assert.equal(await by('offer-quantity').inputValue(),'12.5');assert.equal(await by('offer-submit').isEnabled(),false);
   assert.equal(await by('offer-total').textContent(),'—');await shot('offer-invalid-'+w);
   await by('offer-quantity').fill('100');await by('offer-rate').fill('23');assert.equal((await by('offer-total').textContent()).trim(),'₹2,300');
   assert(await by('offer-submit').isEnabled());assert(await fit());await shot('offer-valid-'+w);
 }
 await by('offer-submit').click();await by('offer-review').waitFor();assert(await by('offer-confirm').isEnabled());await by('offer-edit-review').click();assert.equal(await by('offer-rate').inputValue(),'23');assert.equal(await by('offer-quantity').inputValue(),'100');
 await p.keyboard.press('Escape');await by('buyer-offer-sheet').waitFor({state:'hidden'});
 assert.deepEqual(errors,[]);console.log('PASS: category, actual stock, shortlist, persistence, privacy guard, nested Back, 4 viewport widths, no page errors.');
}finally{await ctx.close();await browser.close();}
