import assert from 'node:assert/strict';
import {stat,mkdir} from 'node:fs/promises';
import {resolve,extname,sep} from 'node:path';
import {chromium} from 'playwright-core';
const root=resolve(process.env.REVIEW_MOBILE_DIST);
const out=resolve(process.env.REVIEW_EVIDENCE??'buyer-annotation-evidence');
await mkdir(out,{recursive:true});
const origin='https://buyer-annotations.invalid';
const mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.ttf':'font/ttf','.woff2':'font/woff2','.png':'image/png','.jpg':'image/jpeg','.webp':'image/webp','.svg':'image/svg+xml','.json':'application/json'};
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH??'/usr/bin/chromium',args:['--no-sandbox','--disable-dev-shm-usage']});
const ctx=await browser.newContext({viewport:{width:539,height:591},isMobile:true,hasTouch:true,reducedMotion:'reduce'});
try{
 await ctx.route('**/*',async route=>{
   const u=new URL(route.request().url());if(u.origin!==origin||route.request().method()!=='GET')return route.abort();
   const path=resolve(root,'.'+decodeURIComponent(u.pathname));
   if(path!==root&&!path.startsWith(root+sep))return route.abort();
   for(const f of [path,path+'.html',resolve(path,'index.html')])if(await stat(f).then(x=>x.isFile(),()=>false))return route.fulfill({path:f,contentType:mime[extname(f)]});
   return route.fulfill({status:404});
 });
 const p=await ctx.newPage();p.setDefaultTimeout(45000);const errors=[];p.on('pageerror',e=>errors.push(e.message));
 const by=id=>p.getByTestId(id).filter({visible:true});
 const btn=name=>p.getByRole('button',{name,exact:true}).filter({visible:true});
 const shot=name=>p.screenshot({path:resolve(out,name+'.png')});
 const fit=()=>p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1);
 async function swipe(gallery,dx){
   await gallery.scrollIntoViewIfNeeded();
   const b=await gallery.boundingBox();assert(b);
   const cdp=await ctx.newCDPSession(p);
   const start=b.x+b.width/2-dx*.45,y=b.y+b.height/2;
   await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:start,y}]});
   for(let i=1;i<=8;i++)await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:start+dx*i/8,y}]});
   await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
   await cdp.detach();
 }
 async function exerciseGallery(id,photoCount=2){
   const g=by(id),drag=by(id+'-drag');await g.waitFor();
   await g.getByText(`1 / ${photoCount}`,{exact:true}).waitFor();
   const next=g.getByRole('button',{name:'Next photo',exact:true}),previous=g.getByRole('button',{name:'Previous photo',exact:true});
   for(const control of [next,previous]){
     assert(await control.evaluate(el=>[...el.querySelectorAll('div')].some(n=>parseFloat(getComputedStyle(n).borderTopWidth)>=2&&parseFloat(getComputedStyle(n).borderRightWidth)>=2)));
   }
   await next.tap();await g.getByText(`2 / ${photoCount}`,{exact:true}).waitFor();
   await previous.tap();await g.getByText(`1 / ${photoCount}`,{exact:true}).waitFor();
   await swipe(drag,-Math.min(64,(await drag.boundingBox()).width*.45));
   await g.getByText(`2 / ${photoCount}`,{exact:true}).waitFor();
   await g.getByRole('button',{name:'Previous photo',exact:true}).focus();
   await p.keyboard.press('Enter');
   await g.getByText(`1 / ${photoCount}`,{exact:true}).waitFor();
   assert(await fit());
 }
 await p.goto(origin,{waitUntil:'domcontentloaded',timeout:120000});await btn('Get Started').click();
 await p.getByRole('radio',{name:'English',exact:true}).click();await btn('Continue').click();
 await p.getByRole('radio',{name:'Buyer',exact:true}).click();await btn('Continue').click();
 await by('phone-number').fill('9000000005');
 await p.getByRole('button',{name:/^(Continue|Send OTP)$/}).filter({visible:true}).last().click();
 await by('otp-code').fill('024681');await p.getByRole('button',{name:/^(Continue|Verify|Verify OTP)$/}).filter({visible:true}).last().click();
 await by('market-brand-wordmark').waitFor();await p.evaluate(()=>document.fonts.ready);
 const progress=by('dashboard-profile-progress');assert.equal(await by('profile-progress').getAttribute('aria-valuenow'),'1');
 for(const width of [539,320,390]){
   await p.setViewportSize({width,height:width===539?591:844});assert(await fit());
   const box=await progress.boundingBox();assert(box&&box.height<=94,`compact profile height: ${box?.height} at ${width}`);
   assert((await by('dashboard-profile-next').boundingBox()).height>=44);
   await shot(`dashboard-${width}`);
 }
 await p.setViewportSize({width:539,height:591});await btn('Browse market').click();
 await exerciseGallery('lot-gallery-lot-onions');assert.equal(await by('lot-preview-sheet').count(),0,'Swipe must not open listing');
 await shot('market');await by('lot-card-lot-onions').click();await exerciseGallery('buyer-lot-preview-gallery');await shot('lot-preview');
 await by('lot-preview-details').click();await exerciseGallery('buyer-lot-detail-gallery');
 const facts=by('buyer-lot-attributes');await facts.scrollIntoViewIfNeeded();
 assert.match(await facts.innerText(),/Grade\s+Not specified/);assert.doesNotMatch(await facts.innerText(),/Harvest date|Origin|Quality/);
 await shot('lot-details');
 await p.keyboard.press('Escape');await by('lot-preview-sheet').waitFor();
 await by('lot-preview-offer').click();await by('market-verification-gate').waitFor(); // Guard remains mandatory.
 assert.equal(await by('buyer-offer-gallery').count(),0);
 await p.keyboard.press('Escape');await p.keyboard.press('Escape');await btn('Home').click();
 await by('dashboard-accepted-deals').click();await by('bid-card-bid-5').waitFor();
 assert.doesNotMatch(await p.locator('body').innerText(),/recorded locally/i);await shot('accepted-deals');
 assert.deepEqual(errors,[]);console.log('PASS Buyer annotations: wordmark, profile geometry, touch swipes and keyboard arrows, grade data-state, guard, deal copy');
}finally{await ctx.close();await browser.close();}
