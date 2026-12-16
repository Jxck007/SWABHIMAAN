import assert from 'node:assert/strict';
import {chromium} from 'playwright-core';
import {mkdir,writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';

const width=Number(process.env.PROFILE_WIDTH||390),height=Number(process.env.PROFILE_HEIGHT||844);
const out=resolve(process.env.PROFILE_EVIDENCE||'../../profile-phase-e');
await mkdir(out,{recursive:true});
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--in-process-gpu','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
try{
 const context=await browser.newContext({viewport:{width,height},isMobile:!process.env.PROFILE_KEYBOARD,hasTouch:!process.env.PROFILE_KEYBOARD,deviceScaleFactor:2,reducedMotion:'reduce'});
 const page=await context.newPage(),errors=[];
 const writes=[];
 page.on('request',request=>{if(['POST','PATCH','PUT','DELETE'].includes(request.method())) writes.push(request.url());});
 await context.route('https://tiles.openfreemap.org/**',r=>r.abort());
 page.on('pageerror',e=>errors.push(e.message));page.setDefaultTimeout(16000);
 const by=id=>page.getByTestId(id).filter({visible:true});
 const button=name=>page.getByRole('button',{name,exact:true}).filter({visible:true});
 await page.goto(process.env.PROFILE_URL||'http://localhost:19064',{waitUntil:'domcontentloaded',timeout:Number(process.env.PROFILE_BOOT_TIMEOUT||125000)});
 await button('Sign In').waitFor({timeout:50000});await page.evaluate(()=>document.fonts.ready);
 await button('Sign In').click();await by('phone-number').fill('9000000005');await button('Send OTP').click();
 await by('otp-code').fill('024681');await button('Verify').click();await by('market-profile').click();await by('profile-avatar').waitFor();
 let returnEarly=false;
 if(process.env.PHASE_F_BASELINE==='1'){
   for(const [name,id] of [['Delete account','deletion'],['Sign out','signout']]){
     await button(name).tap();
     await by('profile-panel-'+id).waitFor();
     await page.screenshot({path:resolve(out,'before-'+id+'-'+width+'.png'),caret:'hide'});
     await button('Back').tap();
   }
   assert.deepEqual(errors,[]);console.log('PASS baseline',width,height); returnEarly=true;
 }
 if(!returnEarly){
 const url=page.url();
 const signout=by('profile-signout'), deletion=by('profile-deletion');
 const dialog=(id)=>by('profile-panel-'+id);
 const modal=()=>page.getByRole('dialog');
 const action=(id)=>dialog(id).getByRole('button');
 const assertPhone=async()=>assert.match(await by('profile-phone').textContent(),/0005/);
 const clipped=async id=>{
   const box=await dialog(id).boundingBox();
   assert.ok(box&&box.x>=23&&box.x+box.width<=width-23&&box.y>12&&box.y+box.height<height-12,JSON.stringify(box));
   for(const row of await action(id).all()){
     const target=await row.boundingBox();assert.ok(target&&target.height>=44&&target.width>=44);
     assert.ok(target.y>=box.y&&target.y+target.height<=box.y+box.height+1,'Action clipped');
   }
 };
 const capture=async id=>{
   await page.evaluate(()=>document.fonts.ready);
   await page.screenshot({path:resolve(out,'after-'+id+'-'+width+'.png'),caret:'hide'});
 };
 const selectLanguage=async(label,apply)=>{
   await by('profile-language').tap();await page.getByRole('radio',{name:label,exact:true}).tap();
   await button(apply).tap();await by('app-bottom-sheet').waitFor({state:'hidden'});
 };
 await by('profile-edit').click();
 await by('profile-name').fill('Review Test Account');await button('Save changes').click();
 await by('profile-account-name').getByText('Review Test Account',{exact:true}).waitFor();
 assert.equal(await deletion.count(),0,'Delete account must not be on Profile');
 assert.equal((await signout.textContent()).trim(),'Sign out','Sign out must be a button without a chevron');
 await signout.scrollIntoViewIfNeeded();
 await capture('profile-actions');
 const security=by('profile-security');
 const securitySheet=by('account-security-sheet');
 const closeSecurity=async()=>{
   await securitySheet.waitFor();
   await by('sheet-close').click();await securitySheet.waitFor({state:'hidden'});
   assert.equal(await deletion.count(),0);
 };
 const tape=[],cdp=process.env.PROFILE_VIDEO==='1'?await context.newCDPSession(page):null;
 const pause=()=>page.waitForTimeout(cdp?1150:120);
 if(cdp){
   cdp.on('Page.screencastFrame',f=>{tape.push([f.data,f.metadata.timestamp]);void cdp.send('Page.screencastFrameAck',{sessionId:f.sessionId}).catch(()=>{});});
   await cdp.send('Page.startScreencast',{format:'jpeg',quality:90,maxWidth:720,maxHeight:1560});
 }
 await security.click();await securitySheet.waitFor();await capture('security');
 assert.equal(await deletion.count(),0,'Delete account must not be in Account');
 await closeSecurity();
 await signout.click();await dialog('signout').waitFor();await clipped('signout');
 assert.equal(await modal().getAttribute('aria-label'),'Sign out');
 assert.deepEqual(await action('signout').allTextContents(),['Sign out','Cancel']);
 assert.equal(await action('signout').first().evaluate(el=>getComputedStyle(el).backgroundColor),'rgb(157, 47, 38)');
 const cancel=dialog('signout').getByRole('button',{name:'Cancel',exact:true});
 if(process.env.PROFILE_KEYBOARD){
   await page.waitForFunction(()=>document.activeElement?.getAttribute('aria-label')==='Cancel');
   for(let i=0;i<5;i++){
     await page.keyboard.press('Tab');
     assert.ok(await modal().evaluate(el=>el.contains(document.activeElement)),'Focus left confirmation');
   }
 }
 await pause();await capture('signout');
 await cancel.click();await dialog('signout').waitFor({state:'hidden'});await assertPhone();
 assert.match(await by('profile-account-name').textContent(),/Review Test Account/);
 await signout.click();await dialog('signout').waitFor();await page.keyboard.press('Escape');
 await dialog('signout').waitFor({state:'hidden'});await assertPhone();
 await signout.click();await dialog('signout').waitFor();await by('account-action-backdrop').click({position:{x:4,y:4}});
 await dialog('signout').waitFor({state:'hidden'});await assertPhone();
 if(process.env.PROFILE_VIDEO!=='1'&&!process.env.PROFILE_KEYBOARD){
   for(const [language,apply,label,suffix] of [['தமிழ்','Apply','வெளியேறு','ta'],['हिन्दी','பயன்படுத்து','साइन आउट','hi']]){
     await selectLanguage(language,apply);
     await security.click();await securitySheet.waitFor();assert.equal(await deletion.count(),0);await closeSecurity();
     await signout.click();await dialog('signout').waitFor();await clipped('signout');
     assert.equal(await modal().getAttribute('aria-label'),label);
     await capture('signout-'+suffix);await action('signout').last().click();
     await dialog('signout').waitFor({state:'hidden'});await assertPhone();
   }
   await selectLanguage('English','लागू करें');
 }
 if(process.env.PROFILE_LARGE_TEXT){
   await page.addStyleTag({content:'[data-testid^="profile-panel-"] :is(div[class*="css-text"],[role="heading"]) {font-size:24px !important;line-height:1.5 !important;}'});
   await signout.click();await dialog('signout').waitFor();await clipped('signout');
   await capture('large-text');await action('signout').last().click();await dialog('signout').waitFor({state:'hidden'});
 }
 assert.deepEqual(writes,[]);
 await signout.click();await dialog('signout').waitFor();await pause();
 await dialog('signout').getByRole('button',{name:'Sign out',exact:true}).click();
 await button('Sign In').waitFor();await by('profile-avatar').waitFor({state:'hidden'});
 await pause();await capture('welcome');
 if(cdp){await cdp.send('Page.stopScreencast');await writeFile(resolve(out,'walkthrough-tape.json'),JSON.stringify(tape));}
 // Re-authenticate without a reload to prove the previous session was cleared.
 await button('Sign In').click();
 assert.equal(await by('phone-number').inputValue(),'');
 await by('phone-number').fill('9000000009');await button('Send OTP').click();
 await by('otp-code').fill('024681');await button('Verify').click();
 await by('market-profile').click();await by('profile-avatar').waitFor();
 assert.match(await by('profile-phone').textContent(),/0009/);
 assert.doesNotMatch(await by('profile-account-name').textContent(),/Review Test Account/);
 await signout.click();await dialog('signout').waitFor();
 await dialog('signout').getByRole('button',{name:'Sign out',exact:true}).click();
 await button('Sign In').waitFor();
 const waitSignedOut=async source=>{
   try{await button('Sign In').or(by('phone-number')).first().waitFor();}
   catch(error){console.error(source,page.url(),(await page.locator('body').innerText()).slice(0,1400));throw error;}
   assert.equal(await by('market-profile').count(),0);
   assert.equal(await by('profile-avatar').count(),0);
 };
 await page.goBack({waitUntil:'domcontentloaded'}).catch(()=>null);
 if(page.url()!=='about:blank') await waitSignedOut('browser back');
 const origin=new URL(url).origin;
 await page.goto(origin+'/market',{waitUntil:'domcontentloaded'});
 await waitSignedOut('cold market');
 assert.deepEqual(writes,[]);assert.deepEqual(errors,[]);
 console.log('PASS',width,height,'no deletion entry, cancel/Escape/backdrop, scoped focus, sign-out, guarded market, fresh sign-in');
 }
}finally{await browser.close();}
