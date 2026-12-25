import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { resolve } from 'node:path';
import { chromium } from 'playwright-core';

const fixture=process.env.PROFILE_FIXTURE??'none';
const width=Number(process.env.PROFILE_WIDTH??390),height=Number(process.env.PROFILE_HEIGHT??844);
const out=resolve(process.env.PROFILE_EVIDENCE??'../../profile-membership-settings');
await mkdir(out,{recursive:true});
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',args:[
 '--no-sandbox','--disable-dev-shm-usage','--in-process-gpu','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader',
]});
try{
 const ctx=await browser.newContext({viewport:{width,height},isMobile:true,hasTouch:true,deviceScaleFactor:2,reducedMotion:fixture==='financial-history'?'no-preference':'reduce'});
 await ctx.route('https://tiles.openfreemap.org/**',r=>r.abort());
 const page=await ctx.newPage(),errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 page.setDefaultTimeout(20000);
 const by=id=>page.getByTestId(id).filter({visible:true});
 const btn=name=>page.getByRole('button',{name,exact:true});
 const file=name=>resolve(out,width+'-'+fixture+'-'+name+'.png');
 const stable=async()=>{await page.evaluate(()=>document.fonts.ready);await page.waitForTimeout(150);};
 const shot=async(name)=>{await stable();await page.screenshot({path:file(name),caret:'hide',animations:'disabled'});};
 const fullProfile=async(name)=>{
  await by('profile-identity').scrollIntoViewIfNeeded();
  const last=await by('profile-signout').boundingBox();
  const heightForCapture=Math.max(900,Math.ceil(last.y+last.height+40));
  await page.setViewportSize({width,height:heightForCapture});
  await by('profile-identity').scrollIntoViewIfNeeded();
  const final=await by('profile-signout').boundingBox();
  const first=await by('profile-identity').boundingBox();
  assert.ok(first.y>=0 && final.y+final.height<=heightForCapture,'both ends of profile must be visible');
  await shot(name);
  await page.setViewportSize({width,height});
 };
 await page.goto(process.env.PROFILE_URL??'http://127.0.0.1:19109',{waitUntil:'domcontentloaded',timeout:180000});
 await btn('Sign In').waitFor({timeout:170000});await btn('Sign In').tap();
 await by('phone-number').fill('9000000005');await btn('Send OTP').tap();
 await by('otp-code').fill('024681');await btn('Verify').tap();await by('market-profile').tap();
 await by('profile-security').waitFor();
 await by('profile-primary-card').waitFor({state:'visible'});
 const state=fixture==='expired'?'Expired':fixture==='financial-history'?'Active':'No membership yet';
 assert.doesNotMatch(await by('profile-experience').textContent(),/preview data/i);
 const firstFace=by('membership-face');
 const memberStatus=by('membership-card-status');
 const accountText=await by('profile-experience').textContent();
 for(const option of ['Account','Preferences','Language','Default trading mode','Notifications','Privacy and security','App permissions','Support','About SWABHIMAAN','Sign out'])assert.ok(accountText.includes(option),option);
 if(fixture==='none'||fixture==='wallet'){
  assert.equal(await by('membership-face').count(),fixture==='none'?1:0);
  assert.equal(await by('benefit-flip').count(),fixture==='none'?1:0);
  assert.equal(await by('profile-membership').count(),1);
  if(fixture==='none'){assert.equal(await by('wallet-static-card').count(),0);}
  else{
   await by('wallet-static-card').waitFor();await stable();
   assert.match(await by('wallet-static-card').textContent(),/425/);
   await by('wallet-static-card').screenshot({path:file('wallet-card')});
   await by('profile-wallet').tap();await by('wallet-summary').waitFor();
   await by('sheet-close').tap();await by('app-bottom-sheet').waitFor({state:'hidden'});
  }
 }else{
 assert.equal(await memberStatus.textContent(),state);
 const checkDates=async()=>{
  if(fixture==='expired'){
   const past=await by('membership-card-dates').textContent();
   assert.match(past,/Expired on\s*·\s*30 Nov 2026/);
   assert.doesNotMatch(await firstFace.textContent(),/Unlimited contacts|\bActive\b|Valid through/);
  }else if(fixture==='none'){
   assert.equal(await by('membership-card-dates').count(),0);
   assert.doesNotMatch(await firstFace.textContent(),/Unlimited contacts|\bActive\b/);
  }else assert.match(await firstFace.textContent(),/Unlimited contacts/);
 };
 await checkDates();await stable();
 if(fixture==='expired')assert.match(await firstFace.locator('img').getAttribute('src'),/subscription-muted-foil/);
 const pos=async(id)=>{const b=await by(id).boundingBox(),card=await by('benefit-flip').boundingBox();return [b.x-card.x,b.y-card.y,b.width,b.height,card.height];};
 const front=await pos('membership-card-turn');
 await by('benefit-flip').screenshot({path:file('membership-card')});
 await by('benefit-flip').tap();await page.waitForFunction(()=>document.querySelector('[data-testid="benefit-visible-side"]')?.textContent==='Wallet');
 await page.waitForFunction(()=>document.querySelector('[data-testid="benefit-flip"]')?.getAttribute('aria-busy')!=='true');
 await stable();
 const back=await pos('wallet-card-turn');
 front.forEach((n,i)=>assert.ok(Math.abs(n-back[i])<=1.1,JSON.stringify({front,back})));
 await by('benefit-flip').screenshot({path:file('wallet-card')});
 await by('benefit-flip').tap();await page.waitForFunction(()=>document.querySelector('[data-testid="benefit-visible-side"]')?.textContent==='Subscription');
 await page.waitForFunction(()=>document.querySelector('[data-testid="benefit-flip"]')?.getAttribute('aria-busy')!=='true');
 await by('profile-membership').tap();await by('subscription-summary').waitFor();
 const plan=(await by('subscription-summary').textContent());
 assert.ok(plan.includes(state));
 if(fixture==='expired'){assert.match(plan,/Expired on.*30 Nov 2026/);assert.doesNotMatch(plan,/Purchased|Renewal|Valid through/);}
 await by('sheet-close').tap();await by('app-bottom-sheet').waitFor({state:'hidden'});
 console.log('Aligned both faces:',JSON.stringify({front,back}));
 }
 if(process.env.PROFILE_CAPTURE==='1'){
  await fullProfile('full-profile-settings');
  const account=by('profile-security'),sheet=by('account-security-sheet');
  await account.tap();await sheet.waitFor();assert.equal(await by('profile-deletion').count(),0);await by('profile-business-action').tap();
  await by('business-full-name').fill('Meera Patil');await by('business-market-name').fill('Mylapore Produce');
  await by('business-location-manual').tap();
  for(const [key,value] of [['address','East Mada Street'],['city','Chennai'],['state','Tamil Nadu'],['postcode','600004']])
   await by('business-location-'+key).fill(value);
  await btn('Save address').tap();await btn('Save changes').tap();await sheet.waitFor();
  const edit=by('profile-business-action');
  assert.equal(await edit.getAttribute('aria-label'),'Edit business details');
  assert.equal(await edit.textContent(),'');
  await shot('01-account-before');
  await by('profile-business-verification-action').tap();await by('business-full-name').waitFor();
  assert.equal(await by('business-market-name').inputValue(),'Mylapore Produce');
  assert.equal(await page.locator('input[type=file]').count(),0);await shot('02-business-details');
  assert.match(await by('business-location-summary').textContent(),/East Mada Street/);
  assert.doesNotMatch(await page.getByRole('heading').allTextContents().then(items=>items.join(' ')),/review business details/i);
  assert.doesNotMatch(await page.locator('body').innerText(),/preview only|preview data|simulate/i);
  await by('business-market-name').fill('Mylapore Produce Co.');
  await page.evaluate(()=>document.activeElement?.blur());
  await shot('03-business-verify');
  await btn('Verify business').tap();
  assert.equal(await by('first-bid-reward').count(),0);
  await sheet.waitFor();await by('profile-business-verified').waitFor();assert.equal(await by('account-business-name').textContent(),'Mylapore Produce Co.');assert.equal(await by('profile-deletion').count(),0);await shot('04-account-verified');
  await by('sheet-close').tap();assert.equal(await by('profile-business-tick').count(),1);
  await fullProfile('full-profile-verified');
 }
 assert.deepEqual(errors,[]);
 assert.equal(await btn('Delete account').count(),0);
 console.log('PASS',fixture,width,'membership presence, wallet access, aligned card faces and business verification as applicable');
}finally{await browser.close();}
