import assert from 'node:assert/strict';
import { mkdir, stat, writeFile } from 'node:fs/promises';
import { resolve, extname, sep } from 'node:path';
import { chromium } from 'playwright-core';
import { dismissReviewPresentation } from './review-reward-helper.mjs';

const root=resolve(process.env.REVIEW_SITE_DIST??process.env.REVIEW_MOBILE_DIST);
const evidence=resolve(process.env.REVIEW_EVIDENCE ?? 'grower-profile-progress-evidence');
await mkdir(evidence,{recursive:true});
const origin='https://swabhimaan-phone-review.bigbeak5.chatgpt.site';
const mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.ttf':'font/ttf','.woff2':'font/woff2','.png':'image/png','.jpg':'image/jpeg','.webp':'image/webp','.svg':'image/svg+xml','.json':'application/json'};
const locales={
 en:{lang:'English',next:'Continue',grower:'Grower',send:'Send OTP',verify:'Verify',save:'Save address',business:'Verify business',back:'Back to marketplace',identity:'Verify identity'},
 ta:{lang:'தமிழ்',next:'தொடரவும்',grower:'விவசாயி',send:'குறியீட்டை அனுப்பு',verify:'சரிபார்',save:'முகவரியைச் சேமி',business:'வணிகத்தைச் சரிபார்',back:'சந்தைக்குத் திரும்பு',identity:'அடையாளத்தைச் சரிபார்'},
 hi:{lang:'हिन्दी',next:'जारी रखें',grower:'उत्पादक',send:'कोड भेजें',verify:'पुष्टि करें',save:'पता सहेजें',business:'व्यवसाय सत्यापित करें',back:'बाज़ार पर लौटें',identity:'पहचान सत्यापित करें'},
};
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox','--disable-dev-shm-usage','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
const results=[];
try {
 for(const [locale,c] of Object.entries(locales)) {
  if(process.env.REVIEW_PROGRESS_LOCALE&&process.env.REVIEW_PROGRESS_LOCALE!==locale)continue;
  const ctx=await browser.newContext({viewport:{width:320,height:568},isMobile:true,hasTouch:true,reducedMotion:'reduce'});
  const writes=[], errors=[], external=[];
  await ctx.route('**/*',async route=>{
   const u=new URL(route.request().url());
   if(route.request().method()!=='GET'){writes.push(u.pathname);return route.abort();}
   if(u.origin!==origin){external.push(u.href);return route.abort();}
   const path=resolve(root,'.'+decodeURIComponent(u.pathname));
   if(path!==root&&!path.startsWith(root+sep))return route.abort();
   for(const f of [path,path+'.html',resolve(path,'index.html')])if(await stat(f).then(x=>x.isFile(),()=>false))return route.fulfill({path:f,contentType:mime[extname(f)]||'application/octet-stream'});
   return route.fulfill({status:404});
  });
  const page=await ctx.newPage();page.on('pageerror',e=>errors.push(e.message));page.setDefaultTimeout(30000);
  const by=id=>page.getByTestId(id).filter({visible:true});
  const btn=name=>page.getByRole('button',{name,exact:true}).filter({visible:true});
  const screenshot=(label)=>page.screenshot({path:resolve(evidence,`${locale}-${label}.png`)});
  const fits=()=>page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1);
  try {
   await page.goto(origin,{waitUntil:'domcontentloaded',timeout:120000});
   await btn('Get Started').click();await page.getByRole('radio',{name:c.lang,exact:true}).click();await btn(c.next).click();
   await page.getByRole('radio',{name:c.grower,exact:true}).click();await btn(c.next).click();
   await by('phone-number').fill('9000000005');await page.getByRole('button',{name:new RegExp('^('+c.send+'|'+c.next+')$')}).filter({visible:true}).click();await by('otp-code').fill('024681');await page.getByRole('button',{name:new RegExp('^('+c.verify+'|Verify OTP|OTP-ஐ சரிபார்|OTP की पुष्टि करें)$')}).filter({visible:true}).click();
   await dismissReviewPresentation(page);
   const frame=page.frameLocator('iframe[title="SWABHIMAAN Grower Dashboard"]');
   const card=frame.getByTestId('dashboard-profile-progress'), progress=frame.getByTestId('profile-progress'), action=frame.getByTestId('dashboard-profile-next');
   await card.waitFor();
   assert.equal(await progress.getAttribute('aria-valuenow'),'1');assert.equal(await progress.getAttribute('aria-valuemax'),'3');
   assert.equal((await action.getByTestId('dashboard-profile-action-label').innerText()).trim(),c.business);assert.equal(await progress.getByTestId('progress-step').count(),3);
   for (const width of [320,390]) {
    await page.setViewportSize({width,height:width===320?568:844});assert(await fits());assert((await action.boundingBox()).height>=48);await screenshot(`initial-${width}`);
   }
   await action.click();await by('business-full-name').waitFor();
   await by('business-full-name').fill('Review Person');await by('business-market-name').fill('Fictional Orchard');
   await by('business-location-manual').click();
   for(const [field,value] of [['address','Fictional Market Road'],['city','Chennai'],['state','Tamil Nadu'],['postcode','600001']])await by('business-location-'+field).fill(value);
   await btn(c.save).click();await btn(c.business).click();await by('aadhaar-verification').waitFor();
   await btn(c.back).click();await card.waitFor();assert.equal(await progress.getAttribute('aria-valuenow'),'2');
   assert.equal((await action.getByTestId('dashboard-profile-action-label').innerText()).trim(),c.identity);
   for (const width of [320,390]) {
    await page.setViewportSize({width,height:width===320?568:844});assert(await fits());await screenshot(`identity-pending-${width}`);
   }
   await action.click();await by('aadhaar-verification').waitFor();
   await by('verify-sample-identity').click();await by('first-bid-reward').waitFor({timeout:45000});
   await Promise.race([by('reward-voucher-save').waitFor({timeout:45000}),by('reward-box-touch').waitFor({timeout:45000})]);
   if(await by('reward-box-touch').isVisible())await by('reward-box-touch').click();
   // The accessible save prompt is also used if the reward ticket isn't itself the final control.
   if(await by('reward-save-prompt').isVisible())await by('reward-save-prompt').click();
   else await by('reward-voucher-save').click({timeout:45000});
   await by('first-bid-reward').waitFor({state:'hidden'});await frame.getByTestId('seller-dashboard').waitFor();
   assert.equal(await card.count(),0,'Both checks complete; no duplicate profile CTA');
   assert(await fits());await screenshot('completed');
   assert.deepEqual(writes,[]);assert.deepEqual(errors,[]);assert.deepEqual(external,[]);
   results.push({locale,widths:[320,390],counts:[1,2],completedCardHidden:true,pass:true});console.log('PASS',locale,'profile progress 1→2→complete');
  }catch(error){results.push({locale,pass:false,error:String(error)});console.log('FAIL',locale,error.stack);await screenshot('failure').catch(()=>{});}
  finally{await ctx.close();}
 }
}finally{await browser.close();await writeFile(resolve(evidence,'results.json'),JSON.stringify(results,null,2));}
if(results.some(x=>!x.pass))process.exitCode=1;
