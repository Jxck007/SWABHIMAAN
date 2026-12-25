import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { resolve } from 'node:path';
import { chromium } from 'playwright-core';

const fixture=process.env.PROFILE_FIXTURE??'none';
const width=Number(process.env.PROFILE_WIDTH??390),height=Number(process.env.PROFILE_HEIGHT??844);
const purpose=process.env.PROFILE_MOTION==='1'?'no-preference':'reduce';
const out=resolve(process.env.PROFILE_EVIDENCE??'../../profile-account-card');
await mkdir(out,{recursive:true});
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',args:[
 '--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader',
]});
try {
 const ctx=await browser.newContext({viewport:{width,height},deviceScaleFactor:1,isMobile:true,hasTouch:true,reducedMotion:purpose});
 await ctx.route('https://tiles.openfreemap.org/**',route=>route.abort());
 const page=await ctx.newPage();
 page.setDefaultTimeout(18000);
 const errors=[],writes=[];
 page.on('pageerror',e=>errors.push(e.message));
 page.on('request',r=>{if(['POST','PUT','DELETE','PATCH'].includes(r.method())) writes.push(r.method());});
 const by=id=>page.getByTestId(id).filter({visible:true});
 const btn=name=>page.getByRole('button',{name,exact:true}).filter({visible:true});
 const shot=async id=>{await page.evaluate(()=>document.fonts.ready);await page.screenshot({path:resolve(out,width+'-'+fixture+'-'+id+'.png'),caret:'hide'});};
 await page.goto(process.env.PROFILE_URL||'http://127.0.0.1:19106',{waitUntil:'domcontentloaded',timeout:180000});
 await btn('Sign In').tap();await by('phone-number').fill('9000000005');await btn('Send OTP').tap();
 await by('otp-code').fill('024681');await btn('Verify').tap();await by('market-profile').tap();
 await by('profile-security').waitFor();
 const account=by('profile-security'),sheet=by('account-security-sheet');
 const subscription=by('profile-membership'), wallet=by('profile-wallet'), flip=by('benefit-flip');
 const closeSheet=async()=>{await by('sheet-close').tap();await by('app-bottom-sheet').waitFor({state:'hidden'});};
 const noRewardHub=async()=>{assert.equal(await by('profile-rewards-row').count(),0);assert.equal(await by('profile-reward-bell').count(),0);};
 await noRewardHub();assert.equal(await by('profile-voucher-art').count(),0);
 assert.equal(await btn('Manage subscription').count(),0);
 assert.equal(await btn('Manage wallet').count(),0);
 assert.equal(await by('profile-business-action').count(),0);
 if(fixture==='none'){
  await by('profile-primary-card').waitFor({state:'visible'});
  await by('benefit-flip').waitFor();assert.match(await by('benefit-flip').getAttribute('aria-label'),/No membership yet/);await shot('01-profile-empty-benefits-card');
 }else {
 assert.equal(await by('benefit-visible-side').textContent(),'Subscription');
 const box0=await flip.boundingBox(); assert.ok(box0.x>=0&&box0.x+box0.width<=width);
 await shot('01-subscription-card');
 await subscription.tap();await by('subscription-summary').waitFor();
 assert.equal(await btn('Pay').count(),0);
 assert.equal(await by('finance-transaction').count(),fixture==='financial-history'?1:0);
 await shot('02-subscription-details');await closeSheet();
 await flip.tap();await page.waitForFunction(()=>{
  const card=document.querySelector('[data-testid="benefit-flip"]');
  return document.querySelector('[data-testid="benefit-visible-side"]')?.textContent==='Wallet'&&card?.getAttribute('aria-busy')!=='true';
 });
 const box1=await flip.boundingBox();assert.ok(Math.abs(box0.height-box1.height)<=1);
 assert.equal(await by('benefit-visible-side').textContent(),'Wallet');
 await shot('03-wallet-card');await wallet.tap();await by('wallet-summary').waitFor();
 assert.equal(await by('finance-transaction').count(),fixture==='financial-history'?4:0);
 await shot('04-wallet-details');await closeSheet();
 }
 await account.tap();await sheet.waitFor();assert.equal(await by('app-bottom-sheet').getAttribute('aria-label'),'Account');
 assert.match(await by('security-masked-phone').textContent(),/0005/);
 assert.match(await by('security-phone-readonly').textContent(),/OTP sent to the new number/);
 assert.equal(await sheet.locator('input').count(),0);
 await shot('05-account');await by('profile-business-action').tap();
 await by('business-full-name').fill('Meera Patil');await by('business-market-name').fill('Orchard Demo');
 await by('business-location-manual').tap();
 for(const [key,value] of [['address','Demo produce market'],['city','Chennai'],['state','Tamil Nadu'],['postcode','600001']])
  await by('business-location-'+key).fill(value);
 await btn('Save address').tap();await shot('06-business-editor');await btn('Save changes').tap();
 await sheet.waitFor();assert.equal(await by('account-business-name').textContent(),'Orchard Demo');
 assert.equal(await by('profile-business-tick').count(),0);
 await by('profile-business-action').tap();await by('business-market-name').fill('Discard this');
 await by('sheet-close').tap();await sheet.waitFor();
 assert.equal(await by('account-business-name').textContent(),'Orchard Demo');
 if(process.env.PROFILE_VERIFY==='1'){
  await by('profile-business-verification-action').tap();await by('business-market-name').waitFor();
  assert.equal(await by('business-market-name').inputValue(),'Orchard Demo');
  await btn('Verify business').tap();
  await sheet.waitFor();await by('profile-business-verified').waitFor();await closeSheet();
  assert.equal(await by('profile-voucher-art').count(),0,'Business verification cannot grant a signup voucher');
  await account.tap();await sheet.waitFor();await by('profile-business-action').tap();
  await by('business-market-name').fill('Updated Orchard');await btn('Save changes').tap();
  await sheet.waitFor();await by('profile-business-verification-action').waitFor();
  assert.equal(await by('profile-business-tick').count(),0);
  assert.equal(await by('profile-voucher-art').count(),0);
 }
 if(process.env.PROFILE_LOCALES==='1'){
  await closeSheet();
  for(const [name,apply,title,folio] of [['தமிழ்','Apply','கணக்கு','சந்தா'],['हिन्दी','பயன்படுத்து','खाता','सदस्यता']]){
   await by('profile-language').tap();await page.getByRole('radio',{name,exact:true}).tap();await btn(apply).tap();
   if(fixture!=='none'){
    await subscription.getByText(folio,{exact:true}).waitFor();
   }
   await account.tap();await sheet.waitFor();assert.equal(await by('app-bottom-sheet').getAttribute('aria-label'),title);
   const b=await by('app-bottom-sheet').boundingBox();assert.ok(b.x>=0&&b.x+b.width<=width&&b.height<=height);
   await shot(name==='தமிழ்'?'09-account-ta':'10-account-hi');await closeSheet();
  }
 }
 assert.deepEqual(errors,[]);assert.deepEqual(writes,[]);
 console.log('PASS',fixture,width,height,purpose,'foil faces, truthful details, editable business, OTP number lock, single voucher, no writes');
}finally{await browser.close();}
