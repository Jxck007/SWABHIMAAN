import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';
import { mkdir } from 'node:fs/promises';
import { resolve } from 'node:path';
const base=process.env.VOUCHER_REVIEW_URL??'http://127.0.0.1:19182';
const out=process.env.VOUCHER_EVIDENCE;
if(out)await mkdir(out,{recursive:true});
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox','--disable-dev-shm-usage','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
try {
 const cases=[['Buyer','9000000005',320,true,false],['Buyer','9000000006',390,false,false]];
 // Optional full-device Grower keyboard journey; its WebView makes headless rendering expensive.
 if(process.env.VOUCHER_FULL_GROWER==='1')cases.push(['Grower','9000000007',412,false,true]);
 for(const [role,phone,width,reduced,keyboard] of cases){
   const context=await browser.newContext({viewport:{width,height:844},isMobile:!keyboard,hasTouch:!keyboard,reducedMotion:'reduce'});
   // No real services are needed. All demo actions are local; block all unexpected traffic.
   const expectedOrigin=new URL(base).origin;const writes=[];
   await context.route('**/*',route=>{
      const url=new URL(route.request().url());
      if(!['http:','https:'].includes(url.protocol))return route.continue();
      if(url.origin!==expectedOrigin)return route.abort();
      if(['POST','PUT','PATCH','DELETE'].includes(route.request().method()))writes.push(url.pathname);
      return route.continue();
   });
   const page=await context.newPage();const errors=[];
   page.on('pageerror',error=>errors.push(error.message));page.setDefaultTimeout(40000);
   const by=id=>page.getByTestId(id).filter({visible:true});
   const button=name=>page.getByRole('button',{name,exact:true}).filter({visible:true});
   const shot=async name=>{if(out)await page.screenshot({path:resolve(out,`${role}-${width}-${name}.png`),caret:'hide'});};
   await page.goto(base,{waitUntil:'domcontentloaded',timeout:120000});
   await button('Get Started').waitFor({timeout:60000});await button('Get Started').click();await button('Continue').click();
   await page.getByRole('radio',{name:role,exact:true}).click();await button('Continue').click();
   await by('phone-number').fill(phone);await button('Send OTP').click();await by('otp-code').fill('024681');await button('Verify').click();
   const profile=role==='Buyer'?by('market-profile'):page.frameLocator('iframe[title="SWABHIMAAN Grower Dashboard"]').getByTestId('grower-embedded-profile');await profile.waitFor();
   await profile.click();await by('profile-security').click();await by('profile-business-verification-action').click();
   await by('business-review-notice').waitFor();await by('business-full-name').fill('Review Person');await by('business-market-name').fill('Fictional Orchard');
   await by('business-location-manual').click();
   for(const [id,value] of [['address','Fictional Market Road'],['city','Chennai'],['state','Tamil Nadu'],['postcode','600001']])await by('business-location-'+id).fill(value);
   await button('Save address').click();await button('Verify business').click();await by('aadhaar-verification').waitFor();await by('verify-sample-identity').click();
   await by('first-bid-reward').waitFor();await by('reward-voucher-save').waitFor();assert.equal(await by('reward-box-touch').count(),0);await by('reward-voucher-save').click();await by('first-bid-reward').waitFor({state:'hidden'});
   await profile.click();await by('profile-voucher-flip').waitFor();
   const flip=by('profile-voucher-flip');const front=by('profile-voucher-front'), back=by('profile-voucher-back');
   await flip.scrollIntoViewIfNeeded();
   assert.match(await flip.getAttribute('aria-label'),/One free contact.*Available.*Tap to see voucher details/i);
   assert.equal(await flip.getAttribute('aria-expanded'),'false');
   const before=await flip.boundingBox();assert.ok(before&&before.x>=0&&before.x+before.width<=width+.5);
   await shot('front');
   if(!reduced){await page.emulateMedia({reducedMotion:'no-preference'});await page.waitForTimeout(100);}
   const settle=async side=>page.waitForFunction(({side})=>{
     const f=document.querySelector('[data-testid="profile-voucher-front"]');
     const b=document.querySelector('[data-testid="profile-voucher-back"]');
     return f&&b&&Number(getComputedStyle(f).opacity)===(side?0:1)&&Number(getComputedStyle(b).opacity)===(side?1:0)&&
       getComputedStyle(f).backfaceVisibility==='hidden'&&getComputedStyle(b).backfaceVisibility==='hidden';
   },{side});
   if(keyboard){await flip.focus();await page.keyboard.press('Enter');}else await flip.click();
   await settle(true);
   assert.equal(await flip.getAttribute('aria-expanded'),'true');
   assert.match(await flip.getAttribute('aria-label'),/One free contact.*Available.*Tap to return to voucher/i);
   assert.equal(await front.getAttribute('aria-hidden'),'true');
   assert.equal(await back.getAttribute('aria-hidden'),'true','Decorative faces must not be duplicate accessibility stops');
   const after=await flip.boundingBox();assert.ok(Math.abs(before.height-after.height)<=1&&Math.abs(before.width-after.width)<=1,'Card must not reflow when turned');
   await shot('back');
   if(keyboard){await page.keyboard.press('Space');}else await flip.click();
   await settle(false);
   assert.equal(await flip.getAttribute('aria-expanded'),'false');
   assert.match(await flip.getAttribute('aria-label'),/Available/);
   assert.equal(await by('first-bid-reward').count(),0);
   assert.equal(await by('profile-voucher-flip').count(),1);
   await shot('returned');
   assert.deepEqual(writes,[]);assert.deepEqual(errors,[]);
   console.log('PASS',role,width,reduced?'reduced motion':'animated',keyboard?'keyboard':'tap','round-trip, voucher stays available, same bounds, no network writes');
   await context.close();
 }
}finally{await browser.close();}
