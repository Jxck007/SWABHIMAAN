import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { chromium } from 'playwright-core';
const base=process.env.PASS_URL??'http://localhost:18081';
const out=process.env.PASS_EVIDENCE;
if(out)await mkdir(out,{recursive:true});
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox','--disable-dev-shm-usage','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
const widths=(process.env.PASS_WIDTH?[+process.env.PASS_WIDTH]:[320,412]);
const mode=process.env.PASS_CASE??'membership';
const sample='999999999990';
const mul=['0123456789','1234067895','2340178956','3401289567','4012395678','5987604321','6598710432','7659821043','8765932104','9876543210'],per=['0123456789','1576283094','5803796142','8916043527','9453126870','4286573901','2793806415','7046913258'];
const aadhaar=[...'0123456789'].map(d=>sample.slice(0,11)+d).find(v=>{let k=0;for(let i=0;i<12;i++)k=+mul[k][+per[i%8][+v[11-i]]];return !k;});
try{
 for(const width of widths){
  const context=await browser.newContext({viewport:{width,height:844},deviceScaleFactor:+(process.env.PASS_SCALE??1),isMobile:true,hasTouch:true,reducedMotion:'reduce'});
  await context.route('**/*',route=>new URL(route.request().url()).origin===new URL(base).origin?route.continue():route.abort());
  const page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));page.setDefaultTimeout(+(process.env.PASS_TIMEOUT??30000));
  const by=id=>page.getByTestId(id).filter({visible:true}),btn=name=>page.getByRole('button',{name,exact:true}).filter({visible:true}),tap=id=>by(id).tap();
  const cdp=await context.newCDPSession(page);
  const pay=async()=>{
    const n=by('billing-pay');await n.scrollIntoViewIfNeeded();
    const b=await n.boundingBox(),y=b.y+b.height/2,x=b.x+28;
    await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y}]});
    for(let i=1;i<=12;i++){await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:x+(b.width-48)*i/12,y}]});await page.waitForTimeout(16);}
    await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
    await by('billing-pay-step').waitFor();await page.waitForTimeout(500);await tap('pay-step-upi-0');
  };
  const shot=async name=>{if(!out)return;await page.evaluate(()=>document.fonts.ready);await page.screenshot({path:out+'/'+width+'-'+name+'.png'});};
  const sectionShot=async name=>{if(!out)return;await by('profile-primary-card').scrollIntoViewIfNeeded();await by('profile-primary-card').screenshot({path:out+'/'+width+'-'+name+'.png'});};
  const fit=async id=>{const box=await by(id).boundingBox();assert.ok(box&&box.x>=-1&&box.x+box.width<=width+1,id+' fits viewport');};
  try {
    await page.goto(base,{waitUntil:'domcontentloaded',timeout:120000});
    await btn('Get Started').tap();await btn('Continue').tap();await page.getByRole('radio',{name:'Buyer',exact:true}).tap();await btn('Continue').tap();
    await by('phone-number').waitFor();await page.waitForTimeout(2500);await by('phone-number').fill('9000000005');await btn('Send OTP').tap();await by('otp-code').fill('024681');
    await tap('market-profile');await by('profile-primary-card').waitFor();await page.waitForTimeout(500);await sectionShot('before-verify');
    await tap('profile-verification-status');
    await by('business-full-name').fill('Review Person');await by('business-market-name').fill('Fictional Orchard');await tap('business-location-manual');
    for(const [key,value] of [['address','Fictional Market Road'],['city','Chennai'],['state','Tamil Nadu'],['postcode','600001']])await by('business-location-'+key).fill(value);
    await btn('Save address').tap();await btn('Verify business').tap();
    await by('aadhaar-number').fill(aadhaar);await tap('verify-sample-identity');await page.getByText('246810').waitFor();await page.locator('input').last().fill('246810');
    await by('reward-voucher-save').waitFor();await tap('reward-voucher-save');await by('first-bid-reward').waitFor({state:'hidden'});
    if(!await by('profile-primary-card').count())await tap('market-profile');
    await by('profile-primary-card').waitFor();await page.waitForTimeout(300);
    if(mode==='baseline'){await sectionShot('baseline-profile');await shot('baseline-viewport');continue;}
    await by('profile-pass').waitFor();assert.match(await by('profile-pass').textContent(),/Ready/);await fit('profile-pass');await sectionShot('b-ready-pass');
    if(mode==='tear'){
      await page.goBack();await tap('dashboard-accepted-deals');await tap('bid-deal-detail-bid-4');await tap('unlock-contact');await tap('tear-ticket-auto');await by('tear-ticket').waitFor({state:'hidden'});
      await by('deal-sample-contact').waitFor();await tap('buyer-recorded-deal-back');await page.goBack();if(!await by('profile-primary-card').count())await tap('market-profile');
      await by('profile-primary-card').waitFor();assert.equal(await by('profile-pass').count(),0);await sectionShot('l-used-pass');await by('profile-plan-action').waitFor();assert.match(await by('next-contact').textContent(),/choose membership or coins/);
      await tap('profile-passes');await tap('passes-history');await by('used-pass-history').waitFor();await shot('l-history');
      await tap('used-pass-history');await by('voucher-card-state').first().waitFor();assert.match(await by('pass-summary').textContent(),/Used/);await shot('l-used-voucher');continue;
    }
    await tap('profile-wallet');await by('wallet-summary').waitFor();await tap('wallet-add-coins');await by('wallet-recharge').waitFor();
    await tap('billing-preset-custom');await by('billing-amount').fill('75');await tap('billing-continue');await by('billing-pay').waitFor();await pay();await by('wallet-celebration-continue').waitFor();await page.waitForTimeout(400);await tap('wallet-celebration-continue');
    await by('subscription-sheet').waitFor();await tap('sheet-back');await by('subscription-sheet').waitFor({state:'hidden'});
    assert.match(await by('profile-pass').textContent(),/Ready/);assert.match(await by('profile-wallet').textContent(),/75 ?coins/);await sectionShot('e-pass-and-coins');
    assert.match(await by('next-contact').textContent(),/uses your one-time voucher/);
    await tap('profile-passes');await by('passes-overview').waitFor();await shot('overview-no-plan');await tap('passes-manage-membership');await tap('billing-plan-continue');assert.equal(await by('billing-verify-note').count(),0,'verified: no verify note');
    await by('membership-saved-benefits').waitFor();assert.match(await by('membership-saved-benefits').textContent(),/one-time voucher and 75 coins stay saved/i);
    assert.equal(await by('billing-use-wallet').getAttribute('aria-checked'),'false');await shot('checkout-saved');
    await pay();await by('membership-gift-continue').waitFor();await tap('membership-gift-continue');await by('profile-membership').waitFor();
    assert.match(await by('profile-pass').textContent(),/Saved/);assert.match(await by('profile-wallet').textContent(),/75 ?coins.*Saved/s);assert.match(await by('next-contact').textContent(),/included in membership/);
    assert.equal(await by('membership-card').count(),1,'one large card');await by('mini-wallet').waitFor();await by('mini-voucher').waitFor();await sectionShot('i-active-saved');
    await tap('profile-passes');await by('passes-overview').waitFor();assert.match(await by('passes-overview').textContent(),/Voucher and coins stay saved while membership is active/);await shot('overview-all-three');
    await tap('passes-wallet');await by('wallet-sheet').waitFor();assert.equal(await page.getByRole('button',{name:'Add coins',exact:true}).filter({visible:true}).count(),1,'one payment action');await shot('detail-wallet');
    await tap('sheet-back');await tap('passes-membership');await by('membership-card-dates').first().waitFor();await shot('detail-membership');
    await tap('sheet-back');await tap('sheet-back');await by('subscription-sheet').waitFor({state:'hidden'});
    await tap('profile-pass');await by('pass-summary').waitFor();assert.match(await by('pass-summary').textContent(),/Saved while your membership is active/);await shot('merged-sheet-pass');await tap('profile-voucher-flip');await by('profile-voucher-back').waitFor();await shot('merged-sheet-flipped');await tap('sheet-back');
    await page.goBack();await tap('dashboard-accepted-deals');await tap('bid-deal-detail-bid-4');await tap('unlock-contact');await by('deal-sample-contact').waitFor();assert.equal(await by('tear-ticket').count(),0);
    await tap('buyer-recorded-deal-back');await page.goBack();
    await by('floating-market-nav').waitFor();await by('floating-market-nav').getByText('Market',{exact:true}).tap();await page.locator('[data-testid^=lot-offer-]').first().tap();
    await by('buyer-offer-sheet').waitFor();assert.equal(await page.getByText('Membership or Wallet Required',{exact:true}).count(),0);await shot('bid-with-membership');
    assert.deepEqual(errors,[]);console.log('PASS paid membership preserves the voucher and all 75 coins, unlock + bid allowed',width);
  }catch(e){await shot('failure');throw e;}finally{await context.close();}
 }
}finally{await browser.close();}
