import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';

const base=process.env.GIFT_REVIEW_URL??'http://127.0.0.1:19179';
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox','--disable-dev-shm-usage','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
try {
 for(const [role,phone,reduced,width] of [['Buyer','9000000005','reduce',320],['Grower','9000000006','no-preference',360],['Buyer','9000000007','no-preference',390],['Grower','9000000008','reduce',412]]){
   const context=await browser.newContext({viewport:{width,height:844},isMobile:true,hasTouch:true,reducedMotion:reduced});
   const page=await context.newPage();
   const errors=[];page.on('pageerror',error=>errors.push(error.message));page.setDefaultTimeout(30000);
   const by=id=>page.getByTestId(id).filter({visible:true});
   const button=name=>page.getByRole('button',{name,exact:true}).filter({visible:true});
   await page.goto(base,{waitUntil:'domcontentloaded',timeout:120000});
   await button('Get Started').waitFor({timeout:60000});await button('Get Started').tap();await button('Continue').tap();
   await page.getByRole('radio',{name:role,exact:true}).tap();await button('Continue').tap();
   assert.equal(await by('first-bid-reward').count(),0);
   await by('phone-number').fill(phone);await button('Send OTP').tap();await by('otp-code').fill('024681');
   await button('Verify').tap();await by('otp-verified-status').waitFor();assert.equal(await by('first-bid-reward').count(),0);
   const profile=role==='Buyer'?by('market-profile'):page.frameLocator('iframe[title="SWABHIMAAN Grower Dashboard"]').getByTestId('grower-embedded-profile');
   await profile.waitFor({timeout:45000});assert.equal(await by('first-bid-reward').count(),0);
   await profile.tap();await by('profile-security').tap();
   // The separate identity route uses the same account-sheet navigation.
   // Cancel without a local identity confirmation or any reward.
   await by('profile-aadhaar-verification-action').tap();await by('aadhaar-verification').waitFor();
   assert.equal(await by('account-security-sheet').count(),0);
   assert.equal(await by('first-bid-reward').count(),0);
   await page.goBack({waitUntil:'domcontentloaded'});await by('account-security-sheet').waitFor();
   assert.equal(await by('aadhaar-verification').count(),0);
   await by('profile-business-verification-action').tap();
   await by('business-review-notice').waitFor();
   assert.equal(await by('account-security-sheet').count(),0,'Profile sheet must close visually while the verification route owns focus');
   assert.match(new URL(page.url()).pathname,/^\/setup\/business\/?$/);
   // User Back must restore the originating account sheet, not sign out or
   // leave stale verification state. Then re-enter the same real route.
   await page.goBack({waitUntil:'domcontentloaded'});
   await by('account-security-sheet').waitFor();
   assert.equal(await by('business-review-notice').count(),0);
   assert.equal(await by('first-bid-reward').count(),0);
   // The sheet's own button asks for business alone. Verify on the card covers both checks.
   await by('sheet-close').tap();await by('app-bottom-sheet').waitFor({state:'hidden'});
   await by('profile-verification-status').tap();
   await by('business-review-notice').waitFor();
   assert.equal(await by('account-security-sheet').count(),0);
   await by('business-full-name').fill('Review Person');await by('business-market-name').fill('Fictional Orchard');
   await by('business-location-manual').tap();
   for(const [id,value] of [['address','Fictional Market Road'],['city','Chennai'],['state','Tamil Nadu'],['postcode','600001']]) await by('business-location-'+id).fill(value);
   await button('Save address').tap();assert.equal(await by('first-bid-reward').count(),0);
   await button('Verify business').tap();await by('aadhaar-verification').waitFor();
   assert.equal(await by('first-bid-reward').count(),0,'Business approval cannot unlock the gift alone');
   assert.equal(await page.locator('input[type=file]').count(),0,'Preview accepts no identity document');
   await by('verify-sample-identity').tap();await by('first-bid-reward').waitFor({timeout:45000});
   if(reduced==='reduce'){await by('reward-voucher-save').waitFor({timeout:45000});assert.equal(await by('reward-box-touch').count(),0);assert.equal(await by('reward-gift-3d').count(),0);}else{await by('reward-box-touch').waitFor({timeout:45000});assert.equal(await by('reward-open-prompt').count(),0);assert.equal(await by('reward-skip-animation').count(),0);await by('reward-box-touch').tap({timeout:45000});}
   await by('reward-save-prompt').waitFor({timeout:45000});await by('reward-voucher-save').tap({timeout:45000});
   await by('first-bid-reward').waitFor({state:'hidden'});assert.equal(await by('first-bid-reward').count(),0);
   if(process.env.GIFT_EVIDENCE) await page.screenshot({path:process.env.GIFT_EVIDENCE+'-'+role+'-'+width+'.png'});
   assert.deepEqual(errors,[]);
   console.log('PASS',role,reduced,'OTP → single-check buttons → Verify both → explicit sample Aadhaar → gift once');
   await context.close();
 }
} finally {await browser.close();}
