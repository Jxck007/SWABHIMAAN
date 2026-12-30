import assert from 'node:assert/strict';
import { mkdir, stat, writeFile } from 'node:fs/promises';
import { resolve, extname, sep } from 'node:path';
import { chromium } from 'playwright-core';

const base=process.env.GIFT_REVIEW_URL||'https://swabhimaan-phone-review.bigbeak5.chatgpt.site';
const root=resolve(process.env.GIFT_STATIC_DIR||'dist');
const growerRoot=resolve(process.env.GIFT_GROWER_DIR||'../grower/dist');
const evidence=resolve(process.env.GIFT_PREVIEW_EVIDENCE||'/tmp/swabhimaan-reward-preview');
await mkdir(evidence,{recursive:true});
const mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.ttf':'font/ttf','.woff2':'font/woff2','.png':'image/png','.jpg':'image/jpeg','.webp':'image/webp','.svg':'image/svg+xml','.json':'application/json'};
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox','--disable-dev-shm-usage','--disable-webgl']});
const results=[];
async function routeStatic(r){
 const u=new URL(r.request().url());
 if(u.origin!==new URL(base).origin||r.request().method()!=='GET')return r.abort();
 const isGrower=u.pathname.startsWith('/grower-dashboard/');
 const host=isGrower?growerRoot:root;
 const relative=isGrower?u.pathname.slice('/grower-dashboard'.length):u.pathname;
 const candidate=resolve(host,'.'+decodeURIComponent(relative));
 if(candidate!==host&&!candidate.startsWith(host+sep))return r.abort();
 for(const f of [candidate,candidate+'.html',resolve(candidate,'index.html')]){
   if(await stat(f).then(x=>x.isFile(),()=>false))return r.fulfill({path:f,contentType:mime[extname(f)]});
 }
 return r.fulfill({status:404});
}
try{
 for(const config of [{role:'Buyer',width:320,height:568,reduced:false,returning:true},{role:'Grower',width:390,height:844,reduced:true,returning:false}]){
  const context=await browser.newContext({viewport:{width:config.width,height:config.height},hasTouch:true,isMobile:true,reducedMotion:config.reduced?'reduce':'no-preference'});
  const errors=[],writes=[],external=[];
  await context.route('**/*',r=>{
   const u=new URL(r.request().url());
   if(r.request().method()!=='GET')writes.push(u.pathname);
   if(u.origin!==new URL(base).origin)external.push(u.origin);
   return routeStatic(r);
  });
  const page=await context.newPage();
  page.on('pageerror',e=>errors.push(e.message));
  const by=id=>page.getByTestId(id).filter({visible:true});
  const btn=name=>page.getByRole('button',{name,exact:true}).filter({visible:true});
  page.setDefaultTimeout(30000);
  await page.goto(base,{waitUntil:'domcontentloaded'});
  await btn('Get Started').waitFor({timeout:90000});
  await page.evaluate(()=>localStorage.setItem('swabhimaan.voucher.used.v1','1'));
  await btn('Get Started').tap();
  await page.getByRole('radio',{name:'English',exact:true}).tap();
  await btn('Continue').tap();
  await page.getByRole('radio',{name:config.role,exact:true}).tap();
  await btn('Continue').tap();
  assert.equal(await by('reward-preview').count(),0,'Never before login');
  async function auth(){
   await by('phone-number').fill('9000000005');
   await btn('Continue').tap();
   await by('otp-code').fill('024681');
   await btn('Continue').tap();
  }
  await auth();
  const profile=config.role==='Buyer'?by('market-profile'):page.frameLocator('iframe[title="SWABHIMAAN Grower Dashboard"]').getByTestId('grower-embedded-profile');
  const preview=by('reward-preview');
  await profile.waitFor({timeout:45000});
  assert.equal(await preview.count(),0,'No post-OTP presentation');
  assert.equal(await by('first-bid-reward').count(),0,'No pre-setup entitlement');
  const data={...config,frames:[]};
  const shot=async suffix=>page.screenshot({path:resolve(evidence,config.role+'-'+suffix+'.png')});
  await profile.tap();
  assert.equal(await by('profile-replay-gift').count(),0,'Replay must wait for setup');
  assert.equal(await by('profile-voucher').count(),0,'No voucher before verification');
  // First gift waits for both verified setup steps.
  // An unverified account goes straight to verification, with no sheet between.
  await by('profile-verification-status').tap();
  await by('business-review-notice').waitFor();
  await by('business-full-name').fill('Review Person');
  await by('business-market-name').fill('Fictional Orchard');
  await by('business-location-manual').tap();
  for(const [id,value] of [['address','Fictional Market Road'],['city','Chennai'],['state','Tamil Nadu'],['postcode','600001']])
    await by('business-location-'+id).fill(value);
  await btn('Save address').tap();
  await btn('Verify business').tap();
  await by('aadhaar-verification').waitFor();
  assert.equal(await by('first-bid-reward').count(),0,'Business approval only');
  await by('verify-sample-identity').tap();
  await by('first-bid-reward').waitFor();
  assert.equal(await preview.count(),0);
  if(!config.reduced){await by('reward-box-touch').waitFor();assert.equal(await by('reward-open-prompt').count(),0);assert.equal(await by('reward-skip-animation').count(),0);await by('reward-box-touch').tap();}
  await by('reward-save-prompt').waitFor();
  assert.equal(await by('reward-save-prompt').textContent(),'Save to Profile');
  await by('reward-voucher-save').tap();
  await by('first-bid-reward').waitFor({state:'hidden'});
  await profile.tap();await by('profile-voucher').waitFor();
  assert.equal(await by('profile-voucher').count(),1);
  await by('profile-replay-gift').tap();
  await preview.waitFor();
  if(!config.reduced){await by('reward-box-touch').waitFor();assert.equal(await by('reward-open-prompt').count(),0);assert.equal(await by('reward-skip-animation').count(),0);await by('reward-box-touch').tap();}
  await by('reward-voucher-save').waitFor();
  assert.equal(await by('reward-save-prompt').count(),0);
  assert.equal(await by('reward-preview-note').textContent(),'Your reward');
  await by('reward-voucher-save').tap();await preview.waitFor({state:'hidden'});
  assert.equal(await by('profile-voucher').count(),1,'Earned voucher still exactly one after replay');
  assert.equal(await by('first-bid-reward').count(),0);
  data.earnedPass=true;
  await shot('earned-voucher-after-replay');
  if(config.returning){
   await by('profile-signout').scrollIntoViewIfNeeded();
   await by('profile-signout').tap();
   await by('profile-panel-signout').getByRole('button',{name:'Sign out',exact:true}).tap();
   await btn('Sign In').waitFor({timeout:45000});
   await btn('Sign In').tap();
   await auth();
   await profile.waitFor({timeout:45000});
   assert.equal(await preview.count(),0,'Returning sign-in never auto-replays grant');
   assert.equal(await by('first-bid-reward').count(),0);
   await profile.tap();assert.equal(await by('profile-replay-gift').count(),0,'Returning sign-in cannot replay until setup');
   assert.equal(await by('profile-voucher').count(),0,'Returning replay also does not issue voucher');
   assert.equal(await page.evaluate(()=>localStorage.getItem('swabhimaan.voucher.used.v1')),'1');
   data.returningPass=true;
  }
  assert.deepEqual(errors,[]);assert.deepEqual(writes,[]);assert.deepEqual(external,[]);
  results.push({...data,pass:true,errors,writes,external});
  await context.close();
 }
}finally{await browser.close();await writeFile(resolve(evidence,'preview-results.json'),JSON.stringify(results,null,2))}
console.log(JSON.stringify(results));
