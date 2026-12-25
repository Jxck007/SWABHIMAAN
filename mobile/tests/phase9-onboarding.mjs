import {dismissReviewPresentation} from './review-reward-helper.mjs';
// Compare the actual static review artifact at the same viewport and locale.
// All actions use the pre-existing sample number/code; all external traffic is blocked.
import assert from 'node:assert/strict';
import { mkdir, stat, writeFile } from 'node:fs/promises';
import { resolve, sep, extname } from 'node:path';
import { chromium } from 'playwright-core';
const root = resolve(process.env.PHASE9_STATIC_DIR || 'dist');
const out = resolve(process.env.PHASE9_EVIDENCE_DIR || '../phase9-evidence');
const strict = process.env.PHASE9_STRICT === '1';
const origin = 'https://swabhimaan-phone-review.bigbeak5.chatgpt.site';
const mime = {'.html':'text/html','.js':'text/javascript','.css':'text/css','.ttf':'font/ttf','.woff2':'font/woff2','.png':'image/png','.jpg':'image/jpeg','.webp':'image/webp','.svg':'image/svg+xml','.json':'application/json'};
const locales = [
  ['en','English','Continue','Buyer','Send OTP','Verify','Incorrect code. Try again.','Verify business','Save address'],
  ['ta','தமிழ்','தொடரவும்','வாங்குபவர்','குறியீட்டை அனுப்பு','சரிபார்','தவறான குறியீடு. மீண்டும் முயலுங்கள்.','வணிகத்தைச் சரிபார்','முகவரியைச் சேமி'],
  ['hi','हिन्दी','जारी रखें','खरीदार','कोड भेजें','पुष्टि करें','गलत कोड। फिर कोशिश करें।','व्यवसाय सत्यापित करें','पता सहेजें'],
];
const dims = [[320,568],[360,800],[390,844],[430,932]];
await mkdir(out,{recursive:true});
const b = await chromium.launch({executablePath:process.env.CHROMIUM_PATH || '/usr/bin/chromium',args:['--no-sandbox','--disable-dev-shm-usage','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
const results=[];
let failed=0;
try {
for (const [locale,radio,next,buyer,send,verify,wrong,business,save] of locales.filter(x=>!process.env.PHASE9_LOCALE||x[0]===process.env.PHASE9_LOCALE)) {
for (const [width,height] of dims.filter(x=>!process.env.PHASE9_WIDTH||x[0]===Number(process.env.PHASE9_WIDTH))) {
  const ctx=await b.newContext({viewport:{width,height},isMobile:true,hasTouch:true,reducedMotion:'reduce'});
  const errors=[],external=[],writes=[]; const row={locale,width,height,external,writes,errors};
  await ctx.route('**/*',async route=>{
    const u=new URL(route.request().url());
    if(route.request().method()!=='GET'){writes.push(u.pathname);return route.abort();}
    if(u.origin!==origin){external.push(u.origin);return route.abort();}
    const target=resolve(root,'.'+decodeURIComponent(u.pathname));
    if(target!==root&&!target.startsWith(root+sep))return route.abort();
    for(const file of [target,target+'.html',resolve(target,'index.html')])if(await stat(file).then(x=>x.isFile(),()=>false))return route.fulfill({path:file,contentType:mime[extname(file)]});
    return route.fulfill({status:404});
  });
  const p=await ctx.newPage();p.on('pageerror',e=>errors.push(e.message));p.setDefaultTimeout(25000);
  const by=id=>p.getByTestId(id).filter({visible:true}), btn=name=>p.getByRole('button',{name,exact:true}).filter({visible:true});
  const shot=async name=>{await p.evaluate(()=>document.fonts.ready);await p.screenshot({path:resolve(out,locale+'-'+width+'-'+name+'.png'),timeout:20000});};
  const bounds=async loc=>loc.evaluate(el=>{const r=el.getBoundingClientRect();let parent=el.parentElement;let clipTop=0,clipBottom=innerHeight;while(parent){const c=getComputedStyle(parent),b=parent.getBoundingClientRect();if(['hidden','scroll','auto','clip'].includes(c.overflowY)){clipTop=Math.max(clipTop,b.top);clipBottom=Math.min(clipBottom,b.bottom);}parent=parent.parentElement;}return {top:r.top,bottom:r.bottom,clipTop,clipBottom,visible:r.top>=clipTop-2&&r.bottom<=clipBottom+2,width:r.width,height:r.height};});
  try {
    await p.goto(origin,{waitUntil:'domcontentloaded',timeout:90000}); await btn('Get Started').waitFor({timeout:60000}); await shot('welcome');
    await btn('Get Started').click();await p.getByRole('radio',{name:radio,exact:true}).click();await shot('language');
    await btn(next).click();await p.getByRole('radio',{name:buyer,exact:true}).click();await shot('trading');
    await btn(next).click();await by('phone-number').fill('9000000005');await shot('phone');
    await btn(send).click();const otp=by('otp-code');await otp.fill('111111');await btn(verify).click();const feedback=p.getByText(wrong,{exact:true});await feedback.waitFor();await p.waitForTimeout(180);
    row.otpError=await bounds(feedback);row.otpAction=await bounds(btn(verify));await shot('otp-error');
    await otp.focus();await p.setViewportSize({width,height:345});await by('keyboard-action-region').waitFor();await p.waitForTimeout(220);
    row.keyboardError=await bounds(feedback);row.keyboardAction=await bounds(btn(verify));await shot('otp-keyboard');
    await p.evaluate(()=>document.activeElement?.blur());await p.setViewportSize({width,height});await by('keyboard-action-region').waitFor({state:'hidden'});
    await otp.fill('024681');await btn(verify).click();await dismissReviewPresentation(p);await by('market-profile').click();await by('profile-security').click();await by('profile-business-verification-action').click();
    await by('business-review-notice').waitFor();await by('business-full-name').waitFor();row.businessAction=await bounds(btn(business));await shot('business-initial');
    await by('business-full-name').fill('Sample Grower'); await by('business-market-name').fill('Sample Market');
    row.mixedFont=await by('business-full-name').evaluate(el=>getComputedStyle(el).fontFamily);row.nameAutocomplete=await by('business-full-name').getAttribute('autocomplete');
    await p.evaluate(()=>document.activeElement?.blur());await btn(business).click();await by('business-location-error').waitFor();await p.waitForTimeout(180);
    row.locationError=await bounds(by('business-location-error'));row.mapOffNotice=await by('business-map-unavailable').count();row.mapAction=await by('business-map-expand').count();await shot('business-location-error');
    await by('business-location-manual').click();await by('business-location-address').waitFor();row.mapLink=await by('business-location-choose').count();await shot('manual-initial');
    await by('business-location-address').fill('Sample Road');await by('business-location-city').fill('Sample Town');await by('business-location-state').fill('Tamil Nadu');
    row.addressFont=await by('business-location-address').evaluate(el=>getComputedStyle(el).fontFamily);await btn(save).click();assert.equal(await by('app-bottom-sheet').count(),1,'invalid incomplete address not saved');
    await by('business-location-postcode').fill('600001');await p.evaluate(()=>document.activeElement?.blur());await shot('manual-filled');
    if(strict){
      assert.equal(row.mapAction,0);assert.equal(row.mapLink,0);assert.equal(row.mapOffNotice,1);
      await by('address-extras').click();await by('business-location-landmark').fill('Sample landmark');await by('address-extras').click();assert.equal(await by('business-location-landmark').count(),0);await by('address-extras').click();assert.equal(await by('business-location-landmark').inputValue(),'Sample landmark');await by('address-extras').click();
    }
    await btn(save).click();await by('business-location-summary').waitFor();assert.match(await by('business-location-summary').textContent(),/600001/);
    await btn(business).click();await by('aadhaar-verification').waitFor();await shot('identity');
    row.horizontallyFits=await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1);
    row.passed=true;
    if(strict){
      assert(row.otpError.visible&&row.otpAction.visible,'OTP initial feedback and action visible');
      assert(row.keyboardError.visible&&row.keyboardAction.visible,'OTP keyboard feedback and action visible');
      assert(row.businessAction.visible,'business verify docked');
      assert(row.locationError.visible,'location error revealed');
      assert(row.horizontallyFits,'no horizontal overflow');
      if(locale!=='en'){assert.match(row.mixedFont,/NotoSans400/);assert.match(row.addressFont,/NotoSans400/);}
      assert.deepEqual(writes,[]);assert.deepEqual(external,[]);assert.deepEqual(errors,[]);
    }
  } catch(e){row.passed=false;row.failure=String(e);failed++;await shot('failure').catch(()=>{});}
  finally{results.push(row);console.log(JSON.stringify(row));await ctx.close();}
}
}
} finally{await writeFile(resolve(out,'results.json'),JSON.stringify(results,null,2));await b.close();}
if(failed) process.exitCode=1;
