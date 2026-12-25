import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';
import { mkdir,writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';

const fixture=process.env.PROFILE_FIXTURE||'both';
const out=resolve(process.env.PROFILE_EVIDENCE||'../../profile-phase-c');
const width=Number(process.env.PROFILE_WIDTH||390),height=Number(process.env.PROFILE_HEIGHT||844);
await mkdir(out,{recursive:true});
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--in-process-gpu','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
try{
 const context=await browser.newContext({viewport:{width,height},isMobile:true,hasTouch:true,deviceScaleFactor:2,reducedMotion:'reduce'});
 const page=await context.newPage();
 const errors=[];
 page.on('pageerror',error=>errors.push(error.message));
 page.setDefaultTimeout(15000);
 const by=id=>page.getByTestId(id).filter({visible:true});
 const button=name=>page.getByRole('button',{name,exact:true}).filter({visible:true});
 const capture=async id=>{await page.waitForTimeout(process.env.PROFILE_VIDEO==='1'?1150:160);await page.screenshot({path:resolve(out,id+'.png'),caret:'hide'});};
 await page.goto(process.env.PROFILE_URL||'http://localhost:19030',{waitUntil:'domcontentloaded',timeout:120000});
 await button('Sign In').waitFor({timeout:45000});await page.evaluate(()=>document.fonts.ready);
 await button('Sign In').tap();await by('phone-number').fill('9000000005');
 await button('Send OTP').tap();await by('otp-code').fill('024681');await button('Verify').tap();
 await by('market-profile').tap();await by('profile-identity').waitFor();
 const cdp=process.env.PROFILE_VIDEO==='1'?await context.newCDPSession(page):null;
 const frames=[];
 if(cdp){
  await page.emulateMedia({reducedMotion:'no-preference'});
  cdp.on('Page.screencastFrame',f=>{frames.push([f.data,f.metadata.timestamp]);void cdp.send('Page.screencastFrameAck',{sessionId:f.sessionId}).catch(()=>{});});
  await cdp.send('Page.startScreencast',{format:'jpeg',quality:88,maxWidth:520,maxHeight:1125});
 }
 const startingURL=page.url();
 let returnFromReview=false;
 const testBounds=async()=>{
   const box=await by('app-bottom-sheet').boundingBox();
   assert.ok(box.x>=0&&box.x+box.width<=width+1&&box.y>=0&&box.y+box.height<=height+1);
   assert.equal(await by('app-bottom-sheet').count(),1);
 };
 const withPlan=['both','financial-history','paused','expired','membership'].includes(fixture);
 if(fixture==='error')await button('Try again').tap();
 if(withPlan){
  await by('profile-membership').tap();await by('subscription-summary').waitFor();await testBounds();
  assert.equal(page.url(),startingURL);
  const summary=await by('subscription-summary').textContent();
  assert.match(summary,new RegExp(fixture==='paused'?'Paused':fixture==='expired'?'Expired':'Active'));
  assert.match(summary,fixture==='expired'?/Expired on.*30 Nov 2026/:/Expires on.*31 Dec 2026/);
  assert.equal(await by('finance-transaction').count(),fixture==='financial-history'?1:0);
  assert.equal(await by('finance-empty-history').count(),fixture==='financial-history'?0:1);
  await capture('C01-subscription-'+fixture+'-'+width);
  await by('sheet-close').tap();await by('app-bottom-sheet').waitFor({state:'hidden'});
  await by('benefit-flip').tap();
 }else if(fixture==='wallet'){
  await by('wallet-static-card').waitFor();
  assert.equal(await by('membership-face').count(),0);
 }else{
  await by('profile-primary-card').waitFor();assert.match(await by('benefit-flip').getAttribute('aria-label'),/No membership yet/);
  assert.equal(await by('profile-membership').count(),1);
  assert.deepEqual(errors,[]);
  console.log('PASS',fixture,width,height,'honest inactive card without a fake balance');
  returnFromReview=true;
 }
 if(!returnFromReview){
 await by('profile-wallet').tap();await by('wallet-summary').waitFor();await testBounds();
 const hasWallet=['both','financial-history','wallet'].includes(fixture);
 assert.match(await by('wallet-summary').textContent(),hasWallet?/425/:/Wallet not enabled/);
 const hasWalletHistory=['both','financial-history'].includes(fixture);
 if(hasWalletHistory){
  assert.equal(await by('finance-transaction').count(),4);
  const rows=await by('finance-transaction').allTextContents();
  assert.match(rows[0],/Pending/);assert.match(rows[1],/Failed/);
  assert.match(rows[2],/Contact unlock.*-₹75/);assert.match(rows[3],/Successful/);
 }else assert.equal(await by('finance-empty-history').count(),1);
 assert.equal(await by('wallet-membership-note').count(),['both','financial-history','membership'].includes(fixture)?1:0);
 assert.equal(await button('Recharge').count(),process.env.EXPO_PUBLIC_SWABHIMAAN_AUTH_PREVIEW==='1'?1:0);
 assert.equal(page.url(),startingURL);
 await capture('C02-wallet-'+fixture+'-'+width);
 if(hasWalletHistory){
  const original=await by('app-bottom-sheet').boundingBox();
  await button('Expand drawer').tap();
  await button('Collapse drawer').waitFor();
  const expanded=await by('app-bottom-sheet').boundingBox();
  assert.ok(expanded.height>original.height);
  await testBounds();
  await by('wallet-membership-note').scrollIntoViewIfNeeded();
  await capture('C03-wallet-expanded-'+width);
  await button('Collapse drawer').tap();
  await button('Expand drawer').waitFor();
 }
 await by('sheet-backdrop').tap({position:{x:8,y:8}});
 await by('app-bottom-sheet').waitFor({state:'hidden'});
 if(cdp){await cdp.send('Page.stopScreencast');await writeFile(resolve(out,'walkthrough-tape.json'),JSON.stringify(frames));}
 if(fixture==='both'){
   for(const [name,action,content,apply] of [
    ['தமிழ்','சந்தா','பரிவர்த்தனை வரலாறு','Apply'],['हिन्दी','सदस्यता','लेनदेन का इतिहास','பயன்படுத்து']]){
     await by('profile-language').tap();await page.getByRole('radio',{name,exact:true}).tap();await button(apply).tap();
     await by('profile-membership').getByText(action,{exact:true}).waitFor();
     await by('profile-membership').tap();await by('subscription-sheet').waitFor();await testBounds();
     assert.ok((await by('subscription-sheet').textContent()).includes(content));
     await capture('C04-subscription-'+(name==='தமிழ்'?'ta':'hi')+'-'+width);
     await page.keyboard.press('Escape');await by('app-bottom-sheet').waitFor({state:'hidden'});
    }
 }
 assert.deepEqual(errors,[]);
 console.log('PASS',fixture,width,height,'drawer navigation, state/history, closing; locales and expand where applicable');
 }
}finally{await browser.close();}
