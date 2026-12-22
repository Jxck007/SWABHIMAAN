import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';
import { mkdir,writeFile } from 'node:fs/promises';
import {resolve} from 'node:path';

const fixture=process.env.PROFILE_FIXTURE||'both';
const base=process.env.PROFILE_URL||'http://localhost:18962';
const out=resolve(process.env.PROFILE_EVIDENCE||'../../profile-phase-b');
await mkdir(out,{recursive:true});
const width=Number(process.env.PROFILE_WIDTH||390),height=Number(process.env.PROFILE_HEIGHT||844);
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--in-process-gpu','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
try{
 const context=await browser.newContext({viewport:{width,height},isMobile:true,hasTouch:true,deviceScaleFactor:2,reducedMotion:'reduce'});
 await context.route('https://tiles.openfreemap.org/**',r=>r.abort());
 const page=await context.newPage();
 page.setDefaultTimeout(14000);
 const by=id=>page.getByTestId(id).filter({visible:true});
 const btn=name=>page.getByRole('button',{name,exact:true}).filter({visible:true});
 const errors=[];page.on('pageerror',error=>errors.push(error.message));
 const capture=async name=>{if(width===390){await page.waitForTimeout(process.env.PROFILE_VIDEO==='1'?650:220);await page.screenshot({path:resolve(out,name+'.png'),caret:'hide'});}};
 const verifyInputs=async ()=>{
   await by('business-full-name').fill('Meera Patil');await by('business-market-name').fill('Orchard Demo');
   await by('business-location-manual').tap();await by('business-location-address').fill('Demo produce market');
   await by('business-location-city').fill('Chennai');await by('business-location-state').fill('Tamil Nadu');
   await by('business-location-postcode').fill('600001');await btn('Save address').tap();
   await btn('Verify business').tap();
 };
 await page.goto(base,{waitUntil:'domcontentloaded',timeout:110000});
 await btn('Sign In').waitFor({timeout:45000});await page.evaluate(()=>document.fonts.ready);
 if (fixture==='none') {
   await btn('Get Started').tap();await btn('Continue').tap();
   await page.getByRole('radio',{name:'Buyer',exact:true}).tap();await btn('Continue').tap();
 } else await btn('Sign In').tap();
 await by('phone-number').fill('9000000005');
 await btn('Send OTP').tap();await by('otp-code').fill('024681');await btn('Verify').tap();
 await by('market-home').waitFor();
 assert.equal(await by('first-bid-reward').count(),0,'No gift after phone OTP alone');
 await by('market-profile').tap();await by('profile-identity').waitFor();
 const tape=[];
 const cdp=process.env.PROFILE_VIDEO==='1'?await context.newCDPSession(page):null;
 if(cdp){
  cdp.on('Page.screencastFrame',f=>{tape.push([f.data,f.metadata.timestamp]);void cdp.send('Page.screencastFrameAck',{sessionId:f.sessionId}).catch(()=>{});});
  await cdp.send('Page.startScreencast',{format:'jpeg',quality:86,maxWidth:520,maxHeight:1125});
 }

 const avatar=await by('profile-avatar').boundingBox(), name=await by('profile-account-name').boundingBox();
 const phone=await by('profile-phone').boundingBox(), edit=await by('profile-edit').boundingBox();
 assert.ok(avatar.x+avatar.width<name.x && name.x+name.width<=edit.x && phone.y>name.y);
 assert.equal(await by('profile-verify').count(),0);
 if(fixture==='none')await capture('B01-unverified');
 if(fixture==='both'){
   await by('profile-edit').tap();await by('profile-name').fill('Meera Patil');
   await btn('Save changes').tap();
   assert.match(await by('profile-account-name').textContent(),/Meera Patil/);
   await by('profile-edit').tap();await by('profile-name').fill('Discard this');
   await by('sheet-backdrop').tap({position:{x:8,y:8}});assert.equal(await by('profile-name').inputValue(),'Discard this');
   await by('sheet-close').tap();
   assert.match(await by('profile-account-name').textContent(),/Meera Patil/);
 }
 // No preselected lot: exercise verification from the Account drawer.
 await by('profile-security').tap();
 await by('profile-business-verification-action').tap();await by('business-full-name').waitFor();
 if(fixture==='both'){
   await by('onboarding-back').tap();await by('profile-business-verification-action').waitFor();
   await by('profile-business-verification-action').tap();await by('business-full-name').waitFor();
 }
 await verifyInputs();
 if(fixture==='none'){
   await by('reward-box-touch').tap();await by('reward-voucher-save').tap();
 }
 await by('profile-business-verified').waitFor();
 await page.evaluate(()=>window.scrollTo(0,0));
 const proof=await by('profile-business-verified').textContent();
 assert.match(proof,/Business verified/);
 await by('sheet-close').tap();await by('app-bottom-sheet').waitFor({state:'hidden'});
 if(fixture==='no-reward') {
   assert.equal(await by('profile-primary-card').count(),0);
   assert.equal(await by('profile-voucher').count(),0);
   await capture('B02-verified-no-reward');
 }
 if(fixture==='none'){
   assert.equal(await by('profile-voucher-art').count(),1);
   await capture('B03-voucher-primary');
   await btn('Back to marketplace').tap();await by('market-lot-tomato').tap();await btn('Place a bid').tap();
   await by('bid-price').fill('46');await btn('Submit bid').tap();await btn('Use free contact unlock').tap();
   await by('market-contact-unlocked').waitFor();await by('market-close-lot').tap();await by('market-profile').tap();
   await by('profile-voucher-art').waitFor();
   assert.match(await by('profile-voucher-art').getAttribute('aria-label'),/Used/);
   await by('profile-voucher-art').scrollIntoViewIfNeeded();
   await capture('B08-redeemed-voucher');
 }
 if(fixture==='membership'){
   assert.match(await by('profile-primary-card').textContent(),/Monthly membership/);assert.equal(await by('benefit-flip').count(),1);
   await capture('B04-membership-only');
 }
 if(fixture==='wallet'){
   await by('wallet-static-card').waitFor();await by('profile-wallet').waitFor();assert.match(await by('wallet-static-card').getAttribute('aria-label'),/425/);assert.equal(await by('benefit-flip').count(),0);
   await capture('B05-wallet-only');
 }
 if(fixture==='both'){
   await by('benefit-flip').waitFor();
   const card=await by('benefit-flip').boundingBox();
   assert.equal(await by('profile-business').count(),0);
   assert.ok((await by('benefit-flip').textContent()).includes('Tap to turn'));
   await capture('B06-membership-and-wallet');
   await by('profile-edit').tap();await capture('B09-edit-profile');await by('sheet-close').tap();
   if(process.env.PROFILE_MOTION==='1'){await page.emulateMedia({reducedMotion:'no-preference'});await page.waitForTimeout(140);}

   await by('benefit-flip').tap();await page.getByRole('button',{name:/Available balance.*425/}).waitFor();
   if(process.env.PROFILE_MOTION==='1')await page.waitForTimeout(480);
   assert.equal((await by('benefit-flip').boundingBox()).height,card.height);
   assert.equal(await by('membership-face').getAttribute('aria-hidden'),'true');
   await capture('B07-wallet-reverse');
   await by('profile-security').tap();await by('profile-business-action').tap();await capture('B10-business-editor');await by('business-market-name').fill('Orchard Market');
   await by('business-location-edit').tap();await by('business-location-address').fill('Updated market street');
   assert.equal(await by('app-bottom-sheet').count(),1);
   await btn('Save address').tap();assert.equal(await by('business-market-name').inputValue(),'Orchard Market');
   await btn('Save changes').tap();
   assert.match(await by('profile-business').textContent(),/Orchard Market.*Updated market street/);
   await by('sheet-close').tap();await by('app-bottom-sheet').waitFor({state:'hidden'});
   await by('profile-voucher-art').waitFor();
   assert.equal(await by('profile-voucher-art').count(),1);
   await by('profile-voucher-art').scrollIntoViewIfNeeded();await capture('B11-rewards-inline');
   assert.equal(await by('profile-rewards-row').count(),0);
   assert.equal(await by('profile-reward-bell').count(),0);
 }
 assert.deepEqual(errors,[]);
 if(cdp){
   await page.waitForTimeout(550);await cdp.send('Page.stopScreencast');
   await writeFile(resolve(out,'profile-tape.json'),JSON.stringify(tape));
 }
 await writeFile(resolve(out,fixture+'-'+width+'.json'),JSON.stringify({fixture,width,height,passed:true}));
 console.log('PASS',fixture,width,height);
}finally{await browser.close();}
