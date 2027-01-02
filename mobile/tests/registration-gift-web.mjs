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
   await by('phone-number').fill(phone);await button('Send OTP').tap();await by('otp-code').fill('024681');await by('otp-verified-status').waitFor();assert.equal(await by('first-bid-reward').count(),0);
   const profile=by('market-profile');
   await profile.waitFor({timeout:45000});assert.equal(await by('first-bid-reward').count(),0);
   await profile.tap();
   // Verify has one home, on the Profile card. The other sheets only show details.
   await by('profile-security').tap();await by('account-security-sheet').waitFor();
   assert.equal(await by('account-security-sheet').getByRole('button').count(),0,'Account security does not start a check');
   await by('sheet-close').tap();await by('app-bottom-sheet').waitFor({state:'hidden'});
   await by('profile-verification-status').tap();await by('business-review-notice').waitFor();
   assert.match(new URL(page.url()).pathname,/^\/setup\/business\/?$/);
   // Back returns to Profile without a reward or stale verification state.
   await page.goBack({waitUntil:'domcontentloaded'});await by('profile-verification-status').waitFor();
   assert.equal(await by('business-review-notice').count(),0);
   assert.equal(await by('first-bid-reward').count(),0);
   await by('profile-verification-status').tap();await by('business-review-notice').waitFor();
   assert.equal(await by('account-security-sheet').count(),0);
   await by('business-full-name').fill('Review Person');await by('business-market-name').fill('Fictional Orchard');
   await by('business-location-manual').tap();
   for(const [id,value] of [['address','Fictional Market Road'],['city','Chennai'],['state','Tamil Nadu'],['postcode','600001']]) await by('business-location-'+id).fill(value);
   await button('Save address').tap();assert.equal(await by('first-bid-reward').count(),0);
   await button('Verify business').tap();await by('identity-verification').waitFor();
   assert.equal(await by('first-bid-reward').count(),0,'Business approval cannot unlock the gift alone');
   assert.equal(await page.locator('input[type=file]').count(),0,'Preview accepts no identity document');
   // No number and no document: one consent button, and the gift opens by itself.
   assert.equal(await page.locator('input').filter({visible:true}).count(),0);
   await by('sandbox-declined').tap();await by('verify-digilocker').tap();await by('identity-result-declined').waitFor();
   assert.equal(await by('first-bid-reward').count(),0,'Declined consent unlocks nothing');
   await by('sandbox-declined').tap();await by('verify-digilocker').tap();await by('first-bid-reward').waitFor({timeout:45000});
   if(reduced==='reduce'){await by('reward-voucher-save').waitFor({timeout:45000});assert.equal(await by('reward-box-touch').count(),0);assert.equal(await by('reward-gift-3d').count(),0);}else{await by('reward-box-touch').waitFor({timeout:45000});assert.equal(await by('reward-open-prompt').count(),0);assert.equal(await by('reward-skip-animation').count(),0);await by('reward-box-touch').tap({timeout:45000});}
   await by('reward-save-prompt').waitFor({timeout:45000});await by('reward-voucher-save').tap({timeout:45000});
   await by('first-bid-reward').waitFor({state:'hidden'});assert.equal(await by('first-bid-reward').count(),0);
   if(process.env.GIFT_EVIDENCE) await page.screenshot({path:process.env.GIFT_EVIDENCE+'-'+role+'-'+width+'.png'});
   assert.deepEqual(errors,[]);
   console.log('PASS',role,reduced,'OTP → one Verify for both → sandbox DigiLocker → gift once');
   await context.close();
 }
} finally {await browser.close();}
