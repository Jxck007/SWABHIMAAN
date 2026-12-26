import {dismissReviewPresentation} from './review-reward-helper.mjs';
/** Actual browser integration: no external writes, real application routes and iframe. */
import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';
import { mkdir, stat, writeFile } from 'node:fs/promises';
import { resolve, extname, sep } from 'node:path';
const mobileRoot=resolve(process.env.REVIEW_MOBILE_DIST??'dashboard-test-dist'),growerRoot=resolve(process.env.REVIEW_GROWER_DIST??'../grower/dist');
const siteRoot=process.env.REVIEW_SITE_DIST?resolve(process.env.REVIEW_SITE_DIST):null;
const mobileOrigin=siteRoot?'https://swabhimaan-phone-review.bigbeak5.chatgpt.site':'https://mobile-dashboard-test.invalid',growerOrigin=siteRoot?mobileOrigin:'https://grower-dashboard-test.invalid';
const out=resolve(process.env.HOST_POLISH_EVIDENCE??'../quality-evidence-v31/host');
const types={'.html':'text/html','.js':'application/javascript','.css':'text/css','.ttf':'font/ttf','.woff2':'font/woff2','.png':'image/png','.webp':'image/webp','.jpg':'image/jpeg','.svg':'image/svg+xml','.json':'application/json'};
await mkdir(out,{recursive:true});
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH??'/usr/bin/chromium',args:['--no-sandbox','--disable-dev-shm-usage','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
const cases=[
 {lang:'en',width:320,height:568,next:'Continue',both:'Both',send:'Send OTP',verify:'Verify',language:'English',stock:'Inventory & Stock',newStock:'விளைபொருள் இருப்பு',newLang:'தமிழ்',apply:'Apply',langNext:'ta'},
 {lang:'ta',width:390,height:844,next:'தொடரவும்',both:'இரண்டும்',send:'குறியீட்டை அனுப்பு',verify:'சரிபார்',language:'தமிழ்',stock:'விளைபொருள் இருப்பு',newStock:'उपज का स्टॉक',newLang:'हिन्दी',apply:'பயன்படுத்து',langNext:'hi'},
 {lang:'hi',width:430,height:932,next:'जारी रखें',both:'दोनों',send:'कोड भेजें',verify:'पुष्टि करें',language:'हिन्दी',stock:'उपज का स्टॉक',newStock:'Inventory & Stock',newLang:'English',apply:'लागू करें',langNext:'en'}
];
const results=[];
try{
 for(const c of cases){
  const ctx=await browser.newContext({viewport:{width:c.width,height:c.height},hasTouch:true,isMobile:true,reducedMotion:'reduce'});
  const writes=[],external=[],errors=[],checks=[];
  let blockGrower=c.lang==='en';
  await ctx.route('**/*',async route=>{
    const u=new URL(route.request().url());
    if(route.request().method()!=='GET'){writes.push(u.pathname);return route.abort();}
    const root=siteRoot?(u.origin===mobileOrigin?siteRoot:null):u.origin===mobileOrigin?mobileRoot:u.origin===growerOrigin?growerRoot:null;
    if(!root){external.push(u.origin);return route.abort();}
    if(blockGrower&&(siteRoot?u.pathname.startsWith('/grower-dashboard/'):root===growerRoot))return route.abort();
    const file=resolve(root,'.'+decodeURIComponent(u.pathname));
    if(file!==root&&!file.startsWith(root+sep))return route.abort();
    for(const f of [file,file+'.html',resolve(file,'index.html')])if(await stat(f).then(x=>x.isFile(),()=>false))return route.fulfill({path:f,contentType:types[extname(f)]??'application/octet-stream'});
    return route.fulfill({status:404});
  });
  const page=await ctx.newPage();page.setDefaultTimeout(45000);page.on('pageerror',e=>errors.push(e.message));
  const by=id=>page.getByTestId(id).filter({visible:true}),btn=name=>page.getByRole('button',{name,exact:true}).filter({visible:true});
  const frame=page.frameLocator('iframe[title="SWABHIMAAN Grower Dashboard"]');
  const shot=stage=>page.screenshot({path:resolve(out,c.lang+'-'+stage+'.png'),timeout:20000});
  try {
   await page.goto(mobileOrigin,{waitUntil:'domcontentloaded',timeout:120000});
   await btn('Get Started').click();
   const english=page.getByRole('radio',{name:'English',exact:true});
   assert.equal(await english.getAttribute('aria-checked'),'true','English initially selected');
   if(c.lang!=='en') await page.getByRole('radio',{name:c.language,exact:true}).click();
   await btn(c.next).click();
   await page.getByRole('radio',{name:c.both,exact:true}).click();
   await btn(c.next).click();
   assert.equal(await page.evaluate(()=>document.documentElement.lang),c.lang);
   await by('phone-number').fill('9000000005');await btn(c.send).click();await by('otp-code').fill('024681');await btn(c.verify).click();await dismissReviewPresentation(page);
   await by('dashboard-deal-summary').waitFor();checks.push('Default and selected locale persist through login and HTML language matches');
   const buyer=by('trading-mode-buyer'),grower=by('trading-mode-grower');assert.equal(await buyer.getAttribute('aria-checked'),'true');
   assert.equal(await buyer.getAttribute('tabindex'),'0');assert.equal(await grower.getAttribute('tabindex'),'-1');
   await buyer.focus();await page.keyboard.press('ArrowRight');await by('grower-dashboard').waitFor();
   if(blockGrower){
    await by('grower-retry').waitFor({timeout:15000});const r=await by('grower-retry').boundingBox();assert(r&&r.height>=48);
    await shot('offline-retry');blockGrower=false;await by('grower-retry').click();checks.push('Unreachable Grower workspace has bounded recovery and retry');
   }
   await frame.getByTestId('seller-dashboard').waitFor();const inGrower=frame.getByTestId('trading-mode-grower');await inGrower.waitFor();assert.equal(await inGrower.getAttribute('aria-checked'),'true');assert.equal(await inGrower.getAttribute('tabindex'),'0');checks.push('Keyboard arrow switches workspace; one radio tab stop');
   await by('grower-load-state').waitFor({state:'hidden'});await shot('workspace');
   await frame.getByTestId('seller-stock-link').click();await frame.getByRole('heading',{name:c.stock,exact:true}).waitFor();
   const heading=frame.getByRole('heading',{name:c.stock,exact:true});
   await heading.evaluate(el=>{el.ownerDocument.defaultView.__v31WorkspaceMarker='keep';});
   await frame.getByTestId('grower-embedded-profile').click();
   await by('profile-experience').waitFor();assert.equal(await page.getByTestId('grower-profile').count(),1,'Anchor stays mounted but non-interactive');
   assert.equal(await page.getByTestId('grower-profile').getAttribute('aria-hidden'),'true');
   await by('profile-language').click();await page.getByRole('radio',{name:c.newLang,exact:true}).click();await btn(c.apply).click();
   await by('app-bottom-sheet').waitFor({state:'hidden'});await by('onboarding-back').click();
   const newHeading=frame.getByRole('heading',{name:c.newStock,exact:true});await newHeading.waitFor();
   assert.equal(await newHeading.evaluate(el=>el.ownerDocument.defaultView.__v31WorkspaceMarker),'keep','No iframe remount on profile or language change');
   assert.equal(await newHeading.evaluate(el=>el.ownerDocument.documentElement.lang),c.langNext);
   assert.equal(await page.evaluate(()=>document.documentElement.lang),c.langNext);
   checks.push('Actual profile control opens; returning preserves stock tab, frame and changed locale');await shot('stock-return');
   assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
   assert.deepEqual(errors,[]);assert.deepEqual(writes,[]);assert.deepEqual(external,[]);
   results.push({case:c.lang,viewport:[c.width,c.height],passed:true,checks});
   console.log('PASS',c.lang,checks.join('; '));
  }catch(e){await shot('failure').catch(()=>{});results.push({case:c.lang,passed:false,checks,error:String(e),errors,writes,external});console.error('FAIL',c.lang,e);process.exitCode=1;}
  finally{await ctx.close();}
 }
}finally{await browser.close();await writeFile(resolve(out,'results.json'),JSON.stringify(results,null,2));}
