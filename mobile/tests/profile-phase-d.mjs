import assert from 'node:assert/strict';
import {chromium} from 'playwright-core';
import {mkdir,writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';

const [width,height]=[Number(process.env.PROFILE_WIDTH||390),Number(process.env.PROFILE_HEIGHT||844)];
const out=resolve(process.env.PROFILE_EVIDENCE||'../../profile-phase-d');
const record=process.env.PROFILE_VIDEO==='1';
await mkdir(out,{recursive:true});
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,
 args:['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--in-process-gpu','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
try{
 const context=await browser.newContext({viewport:{width,height},isMobile:true,hasTouch:true,deviceScaleFactor:2,reducedMotion:'reduce'});
 await context.route('https://tiles.openfreemap.org/**',r=>r.abort());
 const page=await context.newPage(),errors=[];
 page.on('pageerror',error=>errors.push(error.message));page.setDefaultTimeout(16000);
 const by=id=>page.getByTestId(id).filter({visible:true});
 const button=name=>page.getByRole('button',{name,exact:true}).filter({visible:true});
 const capture=async id=>{await page.waitForTimeout(record?1300:150);await page.screenshot({path:resolve(out,id+'-'+width+'.png'),caret:'hide'});};
 const sheet=by('account-security-sheet');
 const open=async()=>{
   await by('profile-security').tap();await sheet.waitFor();
   const bounds=await by('app-bottom-sheet').boundingBox();
   assert.ok(bounds.x>=0&&bounds.x+bounds.width<=width+1&&bounds.y>=0&&bounds.y+bounds.height<=height+1);
   assert.equal(await by('app-bottom-sheet').count(),1);
 };
 const close=async()=>{await by('sheet-close').tap();await sheet.waitFor({state:'hidden'});};
 const verify=()=>by('profile-business-verification-action');
 await page.goto(process.env.PROFILE_URL||'http://localhost:19042',{waitUntil:'domcontentloaded',timeout:125000});
 await button('Sign In').waitFor({timeout:50000});await page.evaluate(()=>document.fonts.ready);
 await button('Sign In').tap();await by('phone-number').fill('9000000005');await button('Send OTP').tap();
 await by('otp-code').fill('024681');await button('Verify').tap();
 await by('market-profile').tap();await by('profile-identity').waitFor();
 const tape=[];
 const cdp=record?await context.newCDPSession(page):null;
 if(cdp){
   await page.emulateMedia({reducedMotion:'no-preference'});
   cdp.on('Page.screencastFrame',f=>{tape.push([f.data,f.metadata.timestamp]);void cdp.send('Page.screencastFrameAck',{sessionId:f.sessionId}).catch(()=>{});});
   await cdp.send('Page.startScreencast',{format:'jpeg',quality:88,maxWidth:520,maxHeight:1125});
 }
 const url=page.url();
 await open();
 assert.equal(page.url(),url);
 assert.match(await by('security-masked-phone').textContent(),/^\+91 ••• ••• 0005$/);
 assert.match(await by('security-mobile').textContent(),/Access code confirmed · number not verified/);
 assert.match(await by('security-phone-readonly').textContent(),/OTP sent to the new number/);
 assert.equal(await by('security-phone-readonly').getByRole('button').count(),0);
 assert.doesNotMatch(await sheet.textContent(),/9000000005|024681|account recovery/i);
 assert.equal(await by('security-identity').count(),0);
 await capture('D01-unverified');
 await page.keyboard.press('Escape');await sheet.waitFor({state:'hidden'});
 await open();await verify().tap();
 await sheet.waitFor({state:'hidden'});
 await by('business-full-name').waitFor();
 await capture('D02-existing-verification');
 if(cdp)await cdp.send('Page.stopScreencast');
 // Cancel returns to the same Profile. Reenter from the drawer and complete with dummy values.
 await by('onboarding-back').tap();await sheet.waitFor();await verify().waitFor();
 await verify().tap();
 await by('business-full-name').fill('Meera Patil');await by('business-market-name').fill('Orchard Demo');
 await by('business-location-manual').tap();await by('business-location-address').fill('Demo produce market');
 await by('business-location-city').fill('Chennai');await by('business-location-state').fill('Tamil Nadu');
 await by('business-location-postcode').fill('600001');await button('Save address').tap();
 await button('Verify business').tap();
 await sheet.waitFor();await by('profile-business-verified').waitFor();
 assert.equal(await by('security-identity').count(),0);
 assert.equal(await verify().count(),0);
 assert.match(await by('security-masked-phone').textContent(),/0005/);
 if(cdp){
   await cdp.send('Page.startScreencast',{format:'jpeg',quality:88,maxWidth:520,maxHeight:1125});
 }
 await capture('D03-verified');
 await close();
 if(cdp){await cdp.send('Page.stopScreencast');await writeFile(resolve(out,'walkthrough-tape.json'),JSON.stringify(tape));}
 for(const [label,status,apply] of [['தமிழ்','எண் சரிபார்க்கப்பட்டது','Apply'],['हिन्दी','नंबर सत्यापित है','பயன்படுத்து']]){
   await by('profile-language').tap();await page.getByRole('radio',{name:label,exact:true}).tap();await button(apply).tap();
   await open();assert.match(await by('security-mobile').textContent(),new RegExp(status));
   await capture(label==='தமிழ்'?'D04-tamil':'D05-hindi');await close();
   assert.equal(await by('profile-business-action').count(),0);
 }
 assert.deepEqual(errors,[]);
 console.log('PASS',width,height,'masked phone, unsupported number change, business review launch/cancel/return, complete fixture, states and locales');
}finally{await browser.close();}
