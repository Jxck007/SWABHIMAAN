import assert from 'node:assert/strict';
import {chromium} from 'playwright-core';
import {mkdir,writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';

const width=Number(process.env.PROFILE_WIDTH||390),height=Number(process.env.PROFILE_HEIGHT||844);
const out=resolve(process.env.PROFILE_EVIDENCE||'../../business-verification-review');
await mkdir(out,{recursive:true});
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
try{
 const ctx=await browser.newContext({viewport:{width,height},isMobile:true,hasTouch:true,deviceScaleFactor:2,reducedMotion:'reduce'});
 const page=await ctx.newPage(),errors=[];
 page.on('pageerror',error=>errors.push(error.message));
 await ctx.route('https://tiles.openfreemap.org/**',r=>r.abort());
 page.setDefaultTimeout(17000);
 const by=id=>page.getByTestId(id).filter({visible:true});
 const btn=name=>page.getByRole('button',{name,exact:true}).filter({visible:true});
 const base=process.env.PROFILE_URL||'http://localhost:19049';
 const capture=async name=>{await page.waitForTimeout(process.env.PROFILE_VIDEO==='1'?1200:110);await page.screenshot({path:resolve(out,name+'-'+width+'.png'),caret:'hide'});};
 await page.goto(base,{waitUntil:'domcontentloaded',timeout:125000});
 await btn('Sign In').waitFor({timeout:50000});await page.evaluate(()=>document.fonts.ready);
 await btn('Sign In').tap();await by('phone-number').fill('9000000005');await btn('Send OTP').tap();
 await by('otp-code').fill('024681');await btn('Verify').tap();
 await by('market-profile').tap();await by('profile-security').tap();await by('profile-business-verification-action').waitFor();
 assert.equal(await by('profile-business-tick').count(),0);
 const tape=[],cdp=process.env.PROFILE_VIDEO==='1'?await ctx.newCDPSession(page):null;
 if(cdp){
  cdp.on('Page.screencastFrame',f=>{tape.push([f.data,f.metadata.timestamp]);void cdp.send('Page.screencastFrameAck',{sessionId:f.sessionId}).catch(()=>{});});
  await cdp.send('Page.startScreencast',{format:'jpeg',quality:88,maxWidth:520,maxHeight:1125});
 }
 await by('account-security-sheet').waitFor();
 const sec=await by('account-security-sheet').textContent();
 assert.match(sec,/Number verified/);assert.doesNotMatch(sec,/identity|aadhaar|9000000005/i);
 await capture('D01-phone-only');
 await by('profile-business-verification-action').tap();await by('business-full-name').waitFor();
 await by('onboarding-back').tap();await by('profile-business-verification-action').waitFor();
 await by('profile-business-action').tap();await by('business-full-name').fill('Meera Patil');await by('business-market-name').fill('Mylapore Produce');
 await by('business-location-manual').tap();await by('business-location-address').fill('East Mada Street');
 await by('business-location-city').fill('Chennai');await by('business-location-state').fill('Tamil Nadu');await by('business-location-postcode').fill('600004');
 await btn('Save address').tap();await btn('Save changes').tap();
 assert.equal(await by('profile-business-verified').count(),0);
 await capture('D02-saved-not-verified');
 await by('sheet-close').tap();await by('onboarding-back').tap();await by('market-lot-tomato').tap();await btn('Place a bid').tap();
 await by('market-verification-gate').waitFor();await capture('D03-business-required');
 await btn('Verify business').tap();await by('business-market-name').waitFor();
 assert.equal(await by('business-market-name').inputValue(),'Mylapore Produce');
 await by('onboarding-back').tap();await by('market-lot-detail').waitFor();
 assert.equal(await by('market-bid-form').count(),0);
 await btn('Place a bid').tap();await by('market-verification-gate').waitFor();await btn('Verify business').tap();
 await by('business-market-name').waitFor();
 assert.equal(await by('aadhaar-number').count(),0);assert.equal(await page.locator('input[type=file]').count(),0);
 const formUrl=page.url();
 await btn('Verify business').tap();
 if(process.env.PROFILE_EXPECT_VERIFICATION_ERROR){
   const error=by('business-verification-error');
   await error.waitFor();
   assert.match(await error.textContent(),new RegExp(process.env.PROFILE_EXPECT_VERIFICATION_ERROR));
   assert.equal(new URL(page.url()).pathname,new URL(formUrl).pathname);
   assert.equal(await by('business-market-name').inputValue(),'Mylapore Produce');
   assert.equal(await by('market-bid-form').count(),0);
   assert.equal(await by('first-bid-reward').count(),0);
   await capture('D04-verification-error');
   assert.deepEqual(errors,[]);
   console.log('PASS',width,height,'failure is inline, values are retained, no bid or voucher granted');
 } else {
 await by('market-lot-detail').waitFor();
 assert.equal(await by('first-bid-reward').count(),0);
 assert.match(await by('market-lot-detail').textContent(),/tomato/i);
 assert.equal(await by('market-bid-confirmed').count(),0);await capture('D05-original-lot');
 await btn('Place a bid').tap();await by('market-bid-form').waitFor();
 await by('market-close-lot').tap();await by('market-profile').tap();await by('profile-security').tap();await by('profile-business-verified').waitFor();
 assert.equal(await by('profile-business-tick').count(),1);
 await capture('D06-business-verified');
 if(cdp){await cdp.send('Page.stopScreencast');await writeFile(resolve(out,'walkthrough-tape.json'),JSON.stringify(tape));}
 assert.deepEqual(errors,[]);
 console.log('PASS',width,height,'phone-only security, save is not approval, first bid gate, no duplicate reward, original lot, no automatic bid');
 }
}finally{await browser.close();}
