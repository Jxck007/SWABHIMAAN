import assert from 'node:assert/strict';
import { stat, mkdir } from 'node:fs/promises';
import { extname, resolve, sep } from 'node:path';
import { chromium } from 'playwright-core';
import { dismissReviewPresentation } from './review-reward-helper.mjs';
const mobileRoot=resolve(process.env.REVIEW_MOBILE_DIST || 'dashboard-test-dist'),growerRoot=resolve(process.env.REVIEW_GROWER_DIST||'../grower/dist'), evidence=process.env.REVIEW_EVIDENCE;
if(evidence) await mkdir(evidence,{recursive:true});
const mobileOrigin='https://mobile-dashboard-test.invalid',growerOrigin='https://grower-dashboard-test.invalid';
const locales={en:{lang:'English',next:'Continue',buyer:'Buyer',grower:'Grower',send:'Send OTP',verify:'Verify',wrong:'Incorrect code. Try again.',verified:'Verified',save:'Save address',business:'Verify business'},ta:{lang:'தமிழ்',next:'தொடரவும்',buyer:'வாங்குபவர்',grower:'விவசாயி',send:'குறியீட்டை அனுப்பு',verify:'சரிபார்',wrong:'தவறான குறியீடு. மீண்டும் முயலுங்கள்.',verified:'சரிபார்க்கப்பட்டது',save:'முகவரியைச் சேமி',business:'வணிகத்தைச் சரிபார்'},hi:{lang:'हिन्दी',next:'जारी रखें',buyer:'खरीदार',grower:'उत्पादक',send:'कोड भेजें',verify:'पुष्टि करें',wrong:'गलत कोड। फिर कोशिश करें।',verified:'सत्यापित',save:'पता सहेजें',business:'व्यवसाय सत्यापित करें'}};
const mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.ttf':'font/ttf','.woff2':'font/woff2','.png':'image/png','.jpg':'image/jpeg','.webp':'image/webp','.svg':'image/svg+xml','.json':'application/json'};
// All roles and locales are exercised against the same isolated integrated build; no external writes.
const cases=[['en','buyer',320],['ta','buyer',320],['hi','buyer',320],['en','buyer',390],['ta','buyer',390],['hi','buyer',390]].filter(([locale])=>!process.env.REVIEW_WITHDRAW_LOCALE||locale===process.env.REVIEW_WITHDRAW_LOCALE);
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox','--disable-dev-shm-usage','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
let failures=0;
try{for(const [locale,role,width] of cases){const copy=locales[locale]; const ctx=await browser.newContext({viewport:{width,height:844},isMobile:true,hasTouch:true,reducedMotion:'reduce'});const writes=[];await ctx.route('**/*',async route=>{const u=new URL(route.request().url());const root=u.origin===mobileOrigin?mobileRoot:u.origin===growerOrigin?growerRoot:null;if(route.request().method()!=='GET'){writes.push(u.pathname);return route.abort();}if(!root)return route.abort();const path=resolve(root,'.'+decodeURIComponent(u.pathname));if(path!==root&&!path.startsWith(root+sep))return route.abort();for(const f of [path,path+'.html',resolve(path,'index.html')])if(await stat(f).then(x=>x.isFile(),()=>false))return route.fulfill({path:f,contentType:mime[extname(f)]});return route.fulfill({status:404});});
const page=await ctx.newPage();const errors=[];page.on('pageerror',e=>errors.push(e.message));page.setDefaultTimeout(35000);
const by=id=>page.getByTestId(id).filter({visible:true});const btn=name=>page.getByRole('button',{name,exact:true}).filter({visible:true});const shot=async n=>{if(evidence)await page.screenshot({path:resolve(evidence,`${locale}-${role}-${width}-${n}.png`),timeout:15000});};
async function fits(label){assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),label+' overflow')}
try{
 await page.addInitScript(()=>{window.reviewObserved={verified:false,oldTick:false,oldX:false};const watch=()=>{if(document.querySelector('[data-testid=otp-verified-status]'))window.reviewObserved.verified=true;if(document.querySelector('[data-testid=otp-success-tick]'))window.reviewObserved.oldTick=true;if(document.querySelector('[data-testid=otp-rejection-x]'))window.reviewObserved.oldX=true;};new MutationObserver(watch).observe(document,{subtree:true,childList:true,attributes:true});});
 await page.goto(mobileOrigin,{waitUntil:'domcontentloaded',timeout:120000});await btn('Get Started').waitFor();assert.equal(await by('sample-welcome-note').count(),0);assert.equal(await page.getByText(/REVIEW ONLY|DEVELOPMENT PREVIEW/).count(),0);await btn('Get Started').click();await page.getByRole('radio',{name:copy.lang,exact:true}).click();await btn(copy.next).click();await page.getByRole('radio',{name:copy[role],exact:true}).click();await btn(copy.next).click();assert.equal(await by('first-bid-reward').count(),0);await fits('phone');const accessCopy={en:'Use the provided access number. SMS, live trades, payments and contacts are unavailable.',ta:'வழங்கப்பட்ட அணுகல் எண்ணைப் பயன்படுத்தவும். SMS, நேரடி வர்த்தகம், பணம் செலுத்துதல், தொடர்புகள் கிடைக்காது.',hi:'दिया गया प्रवेश नंबर इस्तेमाल करें। SMS, वास्तविक व्यापार, भुगतान और संपर्क उपलब्ध नहीं हैं।'}[locale];await by('sample-access-note').waitFor();assert.equal(await by('sample-access-note').textContent(),accessCopy);assert.equal(await page.getByText(/REVIEW ONLY|DEVELOPMENT PREVIEW/).count(),0);await by('phone-number').fill('9000000005');
 const phone=by('phone-number');await phone.focus();assert.equal(await by('sample-access-note').count(),1,'Access notice stays in the scrollable layout during input focus');await page.setViewportSize({width,height:345});await by('keyboard-action-region').waitFor();await fits('keyboard');await page.evaluate(()=>document.activeElement?.blur());await page.setViewportSize({width,height:844});await by('keyboard-action-region').waitFor({state:'hidden'});await phone.focus();assert.equal(await by('sample-access-note').count(),1);await btn(copy.send).tap();await by('otp-code').fill('111111');await btn(copy.verify).click();await page.getByText(copy.wrong,{exact:true}).waitFor();assert.equal(await by('otp-code').inputValue(),'111111');await fits('wrong OTP');
 await by('otp-code').fill('024681');await btn(copy.verify).click();const profile=role==='buyer'?by('market-profile'):page.frameLocator('iframe[title="SWABHIMAAN Grower Dashboard"]').getByTestId('grower-embedded-profile');await profile.waitFor({timeout:45000});await dismissReviewPresentation(page);assert.equal(await by('first-bid-reward').count(),0);assert.equal(await by('sample-access-note').count(),0);assert.equal(await by('sample-welcome-note').count(),0);assert.equal(await page.getByText(/REVIEW ONLY|DEVELOPMENT PREVIEW/).count(),0);const probe=await page.evaluate(()=>window.reviewObserved);assert.deepEqual(probe,{verified:true,oldTick:false,oldX:false});await fits('dashboard');console.log('AUTH PASS',locale,role,width);
 if(process.env.REVIEW_WITHDRAW_V32==='1'&&width===320){await page.setViewportSize({width,height:568});await fits('compact trading viewport');}
 // The nav is explicitly identified by its selected-state semantic role in the actual app.
 if(process.env.REVIEW_WITHDRAW_V32==='1'){
 const widget=by('dashboard-profile-progress'), meter=by('profile-progress'), next=by('dashboard-profile-next');
 assert.equal(await meter.getAttribute('aria-valuenow'),'1');assert.equal(await meter.getAttribute('aria-valuemax'),'3');
 assert.equal(await meter.getByTestId('progress-step').count(),3);
 assert((await next.boundingBox()).height>=48);
 await shot('profile-progress-initial');
 await next.tap();await by('business-full-name').waitFor();
 const backLabel={en:'Back to marketplace',ta:'சந்தைக்குத் திரும்பு',hi:'बाज़ार पर लौटें'}[locale];
 await btn(backLabel).tap();await widget.waitFor();
 assert.equal(await meter.getAttribute('aria-valuenow'),'1','Cancel does not fake profile progress');
 await by('market-profile').click();await by('profile-experience').waitFor();
 await by('profile-security').click();await by('account-security-sheet').waitFor();
 await page.keyboard.press('Escape');await by('account-security-sheet').waitFor({state:'hidden'});
 assert.equal(await by('profile-experience').count(),1,'First Escape closes only the account sheet');
 await page.keyboard.press('Escape');await by('profile-experience').waitFor({state:'hidden'});await widget.waitFor();
 }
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
 const withdraw=by('buyer-detail-withdraw'), reason=by('withdraw-reason'), confirm=by('withdraw-confirm');
 const openWithdraw=async()=>{await card.getByRole('button').first().tap();await by('buyer-bid-detail-modal').waitFor();await withdraw.tap();};
 if(process.env.REVIEW_WITHDRAW_V32==='1'){
   const red=(el)=>{const st=getComputedStyle(el);return {background:st.backgroundColor,border:st.borderColor};};
   assert.equal(await by('withdraw-bid-1').count(),0,'compact card exposes withdrawal through details only');
   await card.getByRole('button').first().tap();const modal=by('buyer-bid-detail-modal'), detailWithdraw=by('buyer-detail-withdraw');
   await modal.waitFor();assert.deepEqual(await detailWithdraw.evaluate(red),{background:'rgb(248, 233, 230)',border:'rgb(157, 47, 38)'});
   await detailWithdraw.tap();await by('withdraw-sheet').waitFor();await modal.waitFor({state:'hidden'});
   assert.equal(await confirm.isEnabled(),false);await by('withdraw-cancel').tap();
   await by('withdraw-sheet').waitFor({state:'hidden'});
 }
 await openWithdraw();await reason.waitFor();assert.equal(await confirm.isEnabled(),false);
 await reason.fill('   ');assert.equal(await confirm.isEnabled(),false);
 if(process.env.REVIEW_WITHDRAW_V32==='1'){
  const preset=by('withdraw-reason-price');
  await preset.tap();assert.equal(await preset.getAttribute('aria-checked'),'true');
  assert.equal(await reason.inputValue(),{en:'Price changed',ta:'விலை மாறியது',hi:'दर बदल गई'}[locale]);
  assert.equal(await confirm.isEnabled(),true);
  await shot('preset');
 }
 await reason.fill('Sample reason');await by('withdraw-cancel').tap();
 await openWithdraw();assert.equal(await reason.inputValue(),'');assert.equal(await confirm.isEnabled(),false);
 let expectedReason='Sample reason';
 if(process.env.REVIEW_WITHDRAW_V32==='1'&&width===390){
   await by('withdraw-reason-needs').tap();expectedReason={en:'No longer needed',ta:'இனி தேவையில்லை',hi:'अब ज़रूरत नहीं'}[locale];
 }else await reason.fill('  Sample reason  ');
 assert.equal(await confirm.isEnabled(),true);assert((await confirm.boundingBox()).height>=44);
 if(process.env.REVIEW_WITHDRAW_V32==='1'){
  assert.equal(await confirm.evaluate(el=>getComputedStyle(el).backgroundColor),'rgb(157, 47, 38)');
  const sheet=await by('withdraw-sheet').boundingBox(), action=await confirm.boundingBox();
  assert(sheet&&action&&action.y+action.height<=sheet.y+sheet.height&&action.y+action.height<=(width===320?568:844));
 }
 await fits('withdraw');await shot('withdraw');if(width===360){await confirm.focus();await page.keyboard.press('Enter');}else{await confirm.tap();}await reason.waitFor({state:'hidden'});
 await chips[3].scrollIntoViewIfNeeded();await chips[3].tap();await card.waitFor();assert.equal(await withdraw.count(),0,'terminal bid cannot be withdrawn again');
 await page.waitForFunction(()=>JSON.parse(localStorage.getItem('swabhimaan.buyer.bids.v1')||'[]').some(b=>b.id==='bid-1'&&b.status==='withdrawn'));
 const saved=await page.evaluate(()=>JSON.parse(localStorage.getItem('swabhimaan.buyer.bids.v1')||'[]'));
 const withdrawn=saved.find(b=>b.id==='bid-1');assert.equal(withdrawn?.status,'withdrawn');assert.equal(withdrawn?.withdrawalReason,expectedReason);
 if(process.env.REVIEW_WITHDRAW_V32==='1'){
   await card.getByRole('button').first().tap();
   const recorded=by('withdrawal-reason-recorded');await recorded.waitFor();assert((await recorded.textContent()).includes(expectedReason));
   await shot('withdrawal-recorded');await page.keyboard.press('Escape');
 }
 assert.deepEqual(writes,[]);assert.deepEqual(errors,[]);console.log('WITHDRAW PASS',locale,width);

}catch(e){failures++;console.log('FAIL',locale,role,width,e.stack?.slice(0,2000)||String(e));try{await shot('failure')}catch{}}
finally{await ctx.close();}}
}finally{await browser.close();}
if(failures)process.exitCode=1;
