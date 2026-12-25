import {dismissReviewPresentation} from './review-reward-helper.mjs';
import assert from 'node:assert/strict';
import { mkdir, stat, readFile, writeFile } from 'node:fs/promises';
import { resolve, extname, sep } from 'node:path';
import { chromium } from 'playwright-core';

const root=resolve(process.env.REVIEW_SITE_DIST??'../../swa-final-review-build-v2/review-dist');
const origin=process.env.REVIEW_SITE_ORIGIN??'https://swabhimaan-phone-review.bigbeak5.chatgpt.site';
const out=resolve(process.env.REVIEW_SITE_EVIDENCE??'../quality-evidence/site-smoke');
await mkdir(out,{recursive:true});
const release=JSON.parse(await readFile(resolve(root,'release.json'),'utf8'));
for(const flag of ['contactsEnabled','livePayments','liveIdentity','liveTrading','mapNetwork','fileUpload'])assert.equal(release[flag],false);
const mime={'.html':'text/html','.js':'application/javascript','.css':'text/css','.ttf':'font/ttf','.woff2':'font/woff2','.png':'image/png','.jpg':'image/jpeg','.webp':'image/webp','.svg':'image/svg+xml','.json':'application/json'};
const b=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',args:['--no-sandbox','--disable-dev-shm-usage','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
const ctx=await b.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,reducedMotion:'reduce'});
const writes=[],external=[],errors=[],checks=[];
await ctx.route('**/*',async route=>{
 const u=new URL(route.request().url());
 if(route.request().method()!=='GET'){writes.push(u.pathname);return route.abort();}
 if(u.origin!==origin){external.push(u.origin);return route.abort();}
 const path=resolve(root,'.'+decodeURIComponent(u.pathname));
 if(path!==root&&!path.startsWith(root+sep))return route.abort();
 for(const f of [path,path+'.html',resolve(path,'index.html')])if(await stat(f).then(x=>x.isFile(),()=>false))return route.fulfill({path:f,contentType:mime[extname(f)]});
 return route.fulfill({status:404});
});
const p=await ctx.newPage();p.setDefaultTimeout(45000);p.on('pageerror',e=>errors.push(e.message));
const by=id=>p.getByTestId(id).filter({visible:true}), btn=name=>p.getByRole('button',{name,exact:true}).filter({visible:true});
const shot=name=>p.screenshot({path:resolve(out,name+'.png'),timeout:20000});
try{
 await p.goto(origin,{waitUntil:'domcontentloaded',timeout:120000});
 assert.match(await p.locator('meta[name="robots"]').getAttribute('content'),/noindex/);
 await btn('Get Started').click();await p.getByRole('radio',{name:'English',exact:true}).click();await btn('Continue').click();
 await p.getByRole('radio',{name:'Both',exact:true}).click();await btn('Continue').click();
 await by('phone-number').fill('9000000057');await btn('Continue').click();
 await p.getByText('Mobile number not recognized.',{exact:true}).waitFor();
 assert.equal(await by('otp-code').count(),0);checks.push('Non-sample number blocked');
 await by('phone-number').fill(release.samplePhone);await btn('Continue').click();
 await by('otp-code').fill('024682');await btn('Verify OTP').click();await p.getByText('Incorrect code. Try again.',{exact:true}).waitFor();
 await by('otp-code').fill(release.sampleOtp);await btn('Verify OTP').click();await dismissReviewPresentation(p);
 await by('dashboard-deal-summary').waitFor();assert.equal(await by('trading-mode-buyer').getAttribute('aria-checked'),'true');checks.push('Sample-only OTP path and role selection');
 await shot('buyer');
 await by('market-profile').click();await by('profile-security').click();await by('profile-business-verification-action').click();
 assert.equal(release.offlineRegionalMap,true);
 await by('business-map-expand').click();await by('business-map-fullscreen').waitFor();
 await by('business-map-offline-scope').waitFor();assert.equal(await by('business-map-recenter').count(),0);
 await by('business-location-search').fill('Chennai');await by('business-location-search-submit').click();
 await by('business-location-result').first().click();await by('business-location-preview-address').waitFor();
 assert.equal(await by('business-location-preview-address').textContent(),'Chennai');
 await shot('map-offline');await btn('Confirm location').click();await by('business-location-address').waitFor();
 assert.equal(await by('business-location-city').inputValue(),'Chennai');
 assert.equal(await by('business-location-state').inputValue(),'Tamil Nadu');
 assert.equal(await by('business-location-address').inputValue(),'');
 assert.equal(await by('business-location-postcode').inputValue(),'');
 checks.push('Bundled city map, GPS disabled, no fabricated street or PIN; manual completion reachable');
 await btn('Save address').waitFor();
 await by('business-location-address').fill('Fictional Market Road');await by('business-location-city').fill('Chennai');await by('business-location-state').fill('Tamil Nadu');await by('business-location-postcode').fill('600001');await btn('Save address').click();
 await by('onboarding-back').click();await by('trading-mode-switch').waitFor();
 await by('trading-mode-grower').click();const g=p.frameLocator('iframe[title="SWABHIMAAN Grower Dashboard"]');await g.getByTestId('seller-dashboard').waitFor();
 await g.getByTestId('grower-notifications').click();const sheet=g.getByTestId('grower-notification-sheet');await sheet.waitFor();
 const close=sheet.getByRole('button',{name:'Close',exact:true});const r=await close.boundingBox();assert(r.width>=48&&r.height>=48);
 await close.click();await sheet.waitFor({state:'hidden'});checks.push('Grower notification close target at least 48px');
 await g.getByRole('button',{name:'Add Produce',exact:true}).click();await g.getByTestId('produce-photo-picker').waitFor();
 assert.equal(release.localProducePhotoPicker,true);assert.equal(release.producePhotosSessionOnly,true);
 const picker=g.getByTestId('produce-photo-input');assert.equal(await picker.count(),1);
 assert.match(await picker.getAttribute('accept'),/image\/jpeg/);
 const chooser=p.waitForEvent('filechooser');await g.getByTestId('produce-photo-add').click();await chooser;
 await shot('grower-device-photo');checks.push('Gallery opens device file chooser; no application-origin upload');
 assert.deepEqual(writes,[]);assert.deepEqual(external,[]);assert.deepEqual(errors,[]);
 console.log('PASS exact optimized review artifact: ',checks.join('; '));
}catch(e){await shot('failure').catch(()=>{});console.error(e);process.exitCode=1;}
finally{await writeFile(resolve(out,'results.json'),JSON.stringify({release,checks,writes,external,errors,passed:!process.exitCode},null,2));await b.close();}
