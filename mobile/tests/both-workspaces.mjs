import assert from 'node:assert/strict';
import { mkdir, stat, writeFile } from 'node:fs/promises';
import { resolve, extname, sep } from 'node:path';
import { chromium } from 'playwright-core';
const mobileRoot=resolve(process.env.REVIEW_MOBILE_DIST||'dashboard-test-dist'),growerRoot=resolve(process.env.REVIEW_GROWER_DIST||'../grower/dist');
const mobileOrigin='https://mobile-dashboard-test.invalid',growerOrigin='https://grower-dashboard-test.invalid';
const out=resolve(process.env.BOTH_EVIDENCE||'../quality-evidence/both');
await mkdir(out,{recursive:true});
const copy={
 en:{lang:'English',both:'Both',next:'Continue',send:'Send OTP',verify:'Verify',mark:'Mark all as read',close:'Close',save:'Save changes'},
 ta:{lang:'தமிழ்',both:'இரண்டும்',next:'தொடரவும்',send:'குறியீட்டை அனுப்பு',verify:'சரிபார்',mark:'அனைத்தையும் படித்ததாகக் குறி',close:'மூடு',save:'மாற்றங்களைச் சேமி'},
 hi:{lang:'हिन्दी',both:'दोनों',next:'जारी रखें',send:'कोड भेजें',verify:'पुष्टि करें',mark:'सभी को पढ़ा हुआ चिह्नित करें',close:'बंद करें',save:'बदलाव सहेजें'}
};
const mime={'.html':'text/html','.js':'application/javascript','.css':'text/css','.ttf':'font/ttf','.woff2':'font/woff2','.png':'image/png','.jpg':'image/jpeg','.webp':'image/webp','.svg':'image/svg+xml','.json':'application/json'};
const b=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',args:['--no-sandbox','--disable-dev-shm-usage','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
const results=[];
try{
 for(const [locale,width,height] of [['en',320,568],['ta',390,844],['hi',430,932]]){
  const ctx=await b.newContext({viewport:{width,height},isMobile:true,hasTouch:true,reducedMotion:'reduce'}),writes=[];
  await ctx.route('**/*',async route=>{
    const u=new URL(route.request().url()),root=u.origin===mobileOrigin?mobileRoot:u.origin===growerOrigin?growerRoot:null;
    if(route.request().method()!=='GET'){writes.push(u.pathname);return route.abort();}
    if(!root)return route.abort();
    const path=resolve(root,'.'+decodeURIComponent(u.pathname));
    if(path!==root&&!path.startsWith(root+sep))return route.abort();
    for(const f of [path,path+'.html',resolve(path,'index.html')])if(await stat(f).then(x=>x.isFile(),()=>false))return route.fulfill({path:f,contentType:mime[extname(f)]});
    return route.fulfill({status:404});
  });
  const page=await ctx.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));page.setDefaultTimeout(45000);
  const by=id=>page.getByTestId(id).filter({visible:true}),btn=name=>page.getByRole('button',{name,exact:true}).filter({visible:true}),c=copy[locale];
  const shot=name=>page.screenshot({path:resolve(out,`${locale}-${width}-${name}.png`),timeout:20000});
  try{
   await page.goto(mobileOrigin,{waitUntil:'domcontentloaded',timeout:120000});await btn('Get Started').click();
   await page.getByRole('radio',{name:c.lang,exact:true}).click();await btn(c.next).click();
   await page.getByRole('radio',{name:c.both,exact:true}).click();await btn(c.next).click();
   await by('phone-number').fill('9000000005');await btn(c.send).click();await by('otp-code').fill('024681');await btn(c.verify).click();
   await by('dashboard-deal-summary').waitFor();await by('trading-mode-buyer').waitFor();
   assert.equal(await by('trading-mode-buyer').getAttribute('aria-checked'),'true');
   const rect=await by('trading-mode-grower').boundingBox();assert(rect.height>=48&&rect.width>=48);
   await shot('buyer-start');
   await by('market-notifications').click();await by('app-bottom-sheet').waitFor();await btn(c.mark).click();await btn(c.mark).waitFor({state:'hidden'});await btn(c.close).click();await by('app-bottom-sheet').waitFor({state:'hidden'});
   await by('market-profile').click();await by('profile-experience').waitFor();const number=await by('profile-phone').textContent();assert(number.includes('0005'));
   await by('profile-edit').click();await by('profile-name').fill('Review Orchard');await btn(c.save).click();await by('app-bottom-sheet').waitFor({state:'hidden'});
   assert.equal(await by('profile-account-name').textContent(),'Review Orchard');
   await by('onboarding-back').click();await by('trading-mode-grower').click();
   await by('grower-dashboard').waitFor();await page.frameLocator('iframe[title="SWABHIMAAN Grower Dashboard"]').getByTestId('seller-dashboard').waitFor();
   assert.equal(await page.frameLocator('iframe[title="SWABHIMAAN Grower Dashboard"]').getByTestId('trading-mode-grower').getAttribute('aria-checked'),'true');await shot('grower');
   await page.frameLocator('iframe[title="SWABHIMAAN Grower Dashboard"]').getByTestId('grower-embedded-profile').click();await by('profile-experience').waitFor();
   assert.equal(await by('profile-account-name').textContent(),'Review Orchard');assert.equal(await by('profile-phone').textContent(),number);await shot('grower-shared-profile');
   await by('onboarding-back').click();await page.frameLocator('iframe[title="SWABHIMAAN Grower Dashboard"]').getByTestId('trading-mode-buyer').click();await by('dashboard-deal-summary').waitFor();
   await by('market-notifications').click();await by('app-bottom-sheet').waitFor();assert.equal(await btn(c.mark).count(),0,'Buyer read state survives switching');await btn(c.close).click();
   await by('trading-mode-buyer').waitFor();
   const pref=await page.evaluate(()=>JSON.parse(localStorage.getItem('swabhimaan.onboarding.preferences.v1')));
   assert.equal(pref.role,'both');assert.equal(pref.activeMode,'buyer');assert.equal(pref.locale,locale);assert.equal(await by('first-bid-reward').count(),0);
   assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
   assert.deepEqual(writes,[]);assert.deepEqual(errors,[]);await shot('buyer-return');
   results.push({locale,width,height,passed:true,sharedProfile:true,readStatePreserved:true,workspacePreference:pref,errors,writes});
   console.log('PASS Both role switch, shared profile and Buyer read state',locale,width);
  }catch(err){await shot('failure').catch(()=>{});results.push({locale,width,height,passed:false,error:String(err),errors,writes});console.error(err);process.exitCode=1;}
  finally{await ctx.close();}
 }
}finally{await b.close();await writeFile(resolve(out,'results.json'),JSON.stringify(results,null,2));}
