import assert from 'node:assert/strict';
import { stat, mkdir } from 'node:fs/promises';
import { extname, resolve, sep } from 'node:path';
import { chromium } from 'playwright-core';
const mobileRoot=resolve(process.env.REVIEW_MOBILE_DIST || 'dashboard-test-dist'),growerRoot=resolve(process.env.REVIEW_GROWER_DIST||'../grower/dist'), evidence=process.env.REVIEW_EVIDENCE;
if(evidence) await mkdir(evidence,{recursive:true});
const mobileOrigin='https://mobile-dashboard-test.invalid',growerOrigin='https://grower-dashboard-test.invalid';
const locales={en:{lang:'English',next:'Continue',buyer:'Buyer',grower:'Grower',send:'Send OTP',verify:'Verify',wrong:'Incorrect code. Try again.',verified:'Verified',save:'Save address',business:'Verify business'},ta:{lang:'தமிழ்',next:'தொடரவும்',buyer:'வாங்குபவர்',grower:'விவசாயி',send:'குறியீட்டை அனுப்பு',verify:'சரிபார்',wrong:'தவறான குறியீடு. மீண்டும் முயலுங்கள்.',verified:'சரிபார்க்கப்பட்டது',save:'முகவரியைச் சேமி',business:'வணிகத்தைச் சரிபார்'},hi:{lang:'हिन्दी',next:'जारी रखें',buyer:'खरीदार',grower:'उत्पादक',send:'कोड भेजें',verify:'पुष्टि करें',wrong:'गलत कोड। फिर कोशिश करें।',verified:'सत्यापित',save:'पता सहेजें',business:'व्यवसाय सत्यापित करें'}};
const mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.ttf':'font/ttf','.woff2':'font/woff2','.png':'image/png','.jpg':'image/jpeg','.webp':'image/webp','.svg':'image/svg+xml','.json':'application/json'};
// All roles and locales are exercised against the same isolated integrated build; no external writes.
const cases=[['en','buyer',320],['hi','buyer',360],['ta','buyer',390],['ta','buyer',412]];
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox','--disable-dev-shm-usage','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
let failures=0;
try{for(const [locale,role,width] of cases){const copy=locales[locale]; const ctx=await browser.newContext({viewport:{width,height:844},isMobile:true,hasTouch:true,reducedMotion:'reduce'});const writes=[];await ctx.route('**/*',async route=>{const u=new URL(route.request().url());const root=u.origin===mobileOrigin?mobileRoot:u.origin===growerOrigin?growerRoot:null;if(route.request().method()!=='GET'){writes.push(u.pathname);return route.abort();}if(!root)return route.abort();const path=resolve(root,'.'+decodeURIComponent(u.pathname));if(path!==root&&!path.startsWith(root+sep))return route.abort();for(const f of [path,path+'.html',resolve(path,'index.html')])if(await stat(f).then(x=>x.isFile(),()=>false))return route.fulfill({path:f,contentType:mime[extname(f)]});return route.fulfill({status:404});});
const page=await ctx.newPage();const errors=[];page.on('pageerror',e=>errors.push(e.message));page.setDefaultTimeout(35000);
const by=id=>page.getByTestId(id).filter({visible:true});const btn=name=>page.getByRole('button',{name,exact:true}).filter({visible:true});const shot=async n=>{if(evidence)await page.screenshot({path:resolve(evidence,`${locale}-${role}-${width}-${n}.png`),timeout:15000});};
async function fits(label){assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),label+' overflow')}
try{
 await page.addInitScript(()=>{window.reviewObserved={verified:false,oldTick:false,oldX:false};const watch=()=>{if(document.querySelector('[data-testid=otp-verified-status]'))window.reviewObserved.verified=true;if(document.querySelector('[data-testid=otp-success-tick]'))window.reviewObserved.oldTick=true;if(document.querySelector('[data-testid=otp-rejection-x]'))window.reviewObserved.oldX=true;};new MutationObserver(watch).observe(document,{subtree:true,childList:true,attributes:true});});
 await page.goto(mobileOrigin,{waitUntil:'domcontentloaded',timeout:120000});await btn('Get Started').waitFor();await by('sample-welcome-note').waitFor();assert.equal(await by('sample-welcome-note').textContent(),'Sample access · No live operations');assert.equal(await page.getByText(/REVIEW ONLY|DEVELOPMENT PREVIEW/).count(),0);await btn('Get Started').click();await page.getByRole('radio',{name:copy.lang,exact:true}).click();await btn(copy.next).click();await page.getByRole('radio',{name:copy[role],exact:true}).click();await btn(copy.next).click();assert.equal(await by('first-bid-reward').count(),0);await fits('phone');const accessCopy={en:'Sample access only · No SMS, live trades, payments or contacts.',ta:'மாதிரி அணுகல் · SMS, நேரடி வர்த்தகம், பணம் அல்லது தொடர்பு இல்லை.',hi:'नमूना प्रवेश · कोई SMS, वास्तविक व्यापार, भुगतान या संपर्क नहीं।'}[locale];await by('sample-access-note').waitFor();assert.equal(await by('sample-access-note').textContent(),accessCopy);assert.equal(await page.getByText(/REVIEW ONLY|DEVELOPMENT PREVIEW/).count(),0);await by('phone-number').fill('9000000005');
 const phone=by('phone-number');await phone.focus();assert.equal(await by('sample-access-note').count(),1,'Access notice stays in the scrollable layout during input focus');await page.setViewportSize({width,height:345});await by('keyboard-action-region').waitFor();await fits('keyboard');await page.evaluate(()=>document.activeElement?.blur());await page.setViewportSize({width,height:844});await by('keyboard-action-region').waitFor({state:'hidden'});await phone.focus();assert.equal(await by('sample-access-note').count(),1);await btn(copy.send).tap();await by('otp-code').fill('111111');await btn(copy.verify).click();await page.getByText(copy.wrong,{exact:true}).waitFor();assert.equal(await by('otp-code').inputValue(),'111111');await fits('wrong OTP');
 await by('otp-code').fill('024681');await btn(copy.verify).click();const profile=by(role==='buyer'?'market-profile':'grower-profile');await profile.waitFor({timeout:45000});assert.equal(await by('first-bid-reward').count(),0);assert.equal(await by('sample-access-note').count(),0);assert.equal(await by('sample-welcome-note').count(),0);assert.equal(await page.getByText(/REVIEW ONLY|DEVELOPMENT PREVIEW/).count(),0);const probe=await page.evaluate(()=>window.reviewObserved);assert.deepEqual(probe,{verified:true,oldTick:false,oldX:false});await fits('dashboard');console.log('AUTH PASS',locale,role,width);
 // The nav is explicitly identified by its selected-state semantic role in the actual app.
 await by('market-bids-tab').click();
 const chips=['all','active','accepted','withdrawn'].map(x=>by('bid-filter-'+x));
 const bounds=await Promise.all(chips.map(x=>x.boundingBox()));
 assert(bounds.every(x=>x&&x.height>=44),'all chips retain 44px touch targets');
 assert(bounds.every(x=>Math.abs(x.y-bounds[0].y)<2),'filters must remain one row');
 await chips[3].scrollIntoViewIfNeeded();await chips[3].tap();assert.equal(await chips[3].getAttribute('aria-selected'),'true');
 await chips[0].scrollIntoViewIfNeeded();await chips[0].tap();
 const card=by('bid-card-bid-1');await card.waitFor();
 assert.match(await card.getByTestId('bid-rate').textContent(),/28/);
 assert.match(await card.getByTestId('bid-total').textContent(),/28,000/);
 const withdraw=by('withdraw-bid-1'), reason=by('withdraw-reason'), confirm=by('withdraw-confirm');
 await withdraw.tap();await reason.waitFor();assert.equal(await confirm.isEnabled(),false);
 await reason.fill('   ');assert.equal(await confirm.isEnabled(),false);
 await reason.fill('Sample reason');await by('withdraw-cancel').tap();
 await withdraw.tap();assert.equal(await reason.inputValue(),'');assert.equal(await confirm.isEnabled(),false);
 await reason.fill('  Sample reason  ');assert.equal(await confirm.isEnabled(),true);assert((await confirm.boundingBox()).height>=44);
 await fits('withdraw');await shot('withdraw');if(width===360){await confirm.focus();await page.keyboard.press('Enter');}else{await confirm.tap();}await reason.waitFor({state:'hidden'});
 await chips[3].scrollIntoViewIfNeeded();await chips[3].tap();await card.waitFor();assert.equal(await withdraw.count(),0,'terminal bid cannot be withdrawn again');
 await page.waitForFunction(()=>JSON.parse(localStorage.getItem('swabhimaan.buyer.bids.v1')||'[]').some(b=>b.id==='bid-1'&&b.status==='withdrawn'));
 const saved=await page.evaluate(()=>JSON.parse(localStorage.getItem('swabhimaan.buyer.bids.v1')||'[]'));
 const withdrawn=saved.find(b=>b.id==='bid-1');assert.equal(withdrawn?.status,'withdrawn');assert.equal(withdrawn?.withdrawalReason,'Sample reason');
 assert.deepEqual(writes,[]);assert.deepEqual(errors,[]);console.log('WITHDRAW PASS',locale,width);

}catch(e){failures++;console.log('FAIL',locale,role,width,e.stack?.slice(0,2000)||String(e));try{await shot('failure')}catch{}}
finally{await ctx.close();}}
}finally{await browser.close();}
if(failures)process.exitCode=1;
