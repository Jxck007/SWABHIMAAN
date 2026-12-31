import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { chromium } from 'playwright-core';
const out=resolve(process.env.BILLING_EVIDENCE||'/tmp/sw-pricing-evidence');
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',args:['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader']});
await mkdir(out,{recursive:true});
const locale=process.env.BILLING_LOCALE||'en';
const motion=process.env.BILLING_MOTION==='1';
const target=Number(process.env.BILLING_WIDTH||0);
const errors=[];
let debugPage;
const widths=target?[target]:[320,360,390,412];
try{
for(const width of widths){
  const height=width===320?650:width<=360?760:844;
  const context=await browser.newContext({viewport:{width,height},deviceScaleFactor:2,isMobile:true,hasTouch:true,reducedMotion:motion?'no-preference':'reduce'});
  await context.route('https://tiles.openfreemap.org/**',r=>r.abort());
  const page=await context.newPage();debugPage=page;
  page.setDefaultTimeout(25000);
  page.on('pageerror',e=>errors.push(e.message));
  const by=id=>page.getByTestId(id).filter({visible:true});
  const tap=id=>by(id).tap();
  const button=name=>page.getByRole('button',{name,exact:true}).filter({visible:true});
  const sample=async (marker,measure)=>{
    if(!motion)return;
    await page.evaluate(({marker,measure})=>{
      const samples=[];window.billingFrames=samples;
      const frame=(started)=>now=>{
        const node=document.querySelector(marker);
        if(node){
          const box=node.getBoundingClientRect();
          samples.push(measure==='opacity'?Number(getComputedStyle(node).opacity):measure==='height'?box.height:box.bottom-innerHeight);
        }
        if(now-started<900)requestAnimationFrame(frame(started));
      };
      requestAnimationFrame(frame(performance.now()));
    },{marker,measure});
  };
  const frames=()=>page.evaluate(()=>window.billingFrames??[]);
  const shot=async label=>{await page.evaluate(()=>document.fonts.ready);await page.screenshot({path:resolve(out,`${locale}-${width}-${label}.png`),caret:'hide'});};
  const entry=new URL(process.env.BILLING_URL||'http://localhost:8111');
  entry.pathname='/auth/mobile';
  await page.goto(entry.href,{waitUntil:'networkidle',timeout:300000});
  if(process.env.BILLING_DEBUG)console.log('Started',locale,width,await page.title());
  const phone=by('phone-number'),send=button('Send OTP');
  for(let i=0;i<8;i++){
    await phone.fill('');await phone.fill('9000000005');
    if(await send.isEnabled())break;
    await page.waitForTimeout(200);
  }
  await send.tap();
  await by('otp-code').fill('024681');await button('Verify').tap();await by('market-profile').click({timeout:45000});
  if(process.env.BILLING_DEBUG)console.log('Settings opened');
  if(locale!=='en'){
    await tap('profile-language');
    await page.getByRole('radio',{name:locale==='ta'?'தமிழ்':'हिन्दी',exact:true}).tap();
    await button('Apply').tap();
  }
  await tap('profile-passes');await tap('passes-manage-membership');
  await sample('[data-testid="app-bottom-sheet"]:has([data-testid="pricing-content"])','bottom');
  await tap('billing-entry');
  const sheet=by('app-bottom-sheet');
  const compare=by('pricing-compare');
  const settledAt=async target=>page.waitForFunction((height)=>{
    const node=document.querySelector('[data-testid="app-bottom-sheet"]');
    const bounds=node?.getBoundingClientRect();
    return !!bounds&&Math.abs(bounds.height-height)<2&&Math.abs(bounds.bottom-innerHeight)<2;
  },target);
  const badgeWords=/development preview|test price|simulate payment|validity not confirmed/i;
  const frameExpected=Math.round(height*(width>=390?.56:.65));
  await settledAt(frameExpected);
  assert.doesNotMatch(await sheet.textContent(),badgeWords);
  if(motion)assert.ok((await frames()).some(v=>v>15&&v<frameExpected-15),'sheet opening has observable intermediate frames');
  const monthly=by('pricing-card-monthly'),wallet=by('pricing-card-wallet');
  const rows=[monthly,wallet];
  assert.equal(await by('pricing-comparison').count(),0);
  assert.equal(await by('sheet-close').count(),0);assert.equal(await by('sheet-back').count(),1);
  const measures=async()=>Promise.all(rows.map(async l=>l.evaluate(node=>{
    const base=node.getBoundingClientRect(),btn=node.querySelector('[data-testid="pricing-monthly"],[data-testid="pricing-wallet"]').getBoundingClientRect();
    return {width:base.width,height:base.height,buttonTop:btn.top-base.top,buttonHeight:btn.height,absoluteTop:base.top,bottom:base.bottom};
  })));
  const a=await measures(), box=await sheet.boundingBox();
  assert.ok(box.height/height>=0.54&&box.height/height<=0.66,JSON.stringify(box));
  assert.ok(Math.abs(a[1].absoluteTop-a[0].absoluteTop-9)<=1,JSON.stringify(a));
  assert.ok(a[0].width>a[1].width);
  assert.ok(Math.abs(a[0].bottom-a[1].bottom)<=1,JSON.stringify(a));
  assert.ok(Math.abs(a[0].buttonTop+a[0].absoluteTop-a[1].buttonTop-a[1].absoluteTop)<=1,JSON.stringify(a));
  assert.ok(a.every(m=>m.buttonHeight>=48));
  assert.ok((await compare.boundingBox()).y-a[0].bottom>=16);
  const original=await monthly.elementHandle();
  await shot('pricing-collapsed');
  for(const [i,card] of rows.entries())await card.screenshot({path:resolve(out,`${locale}-${width}-card-${i}-collapsed.png`),caret:'hide'});
  await sample('[data-testid="app-bottom-sheet"]','height');
  await tap('pricing-compare');
  await by('pricing-comparison').waitFor();await settledAt(height);
  if(motion)assert.ok((await frames()).some(v=>v>frameExpected+15&&v<height-15),'expansion interpolates height');
  assert.ok((await sheet.boundingBox()).height>box.height);
  const after=await measures();
  for(let i=0;i<2;i++){
    for(const prop of ['width','height','buttonTop','buttonHeight'])assert.ok(Math.abs(after[i][prop]-a[i][prop])<1,`${width} ${i} ${prop}`);
    await rows[i].screenshot({path:resolve(out,`${locale}-${width}-card-${i}-expanded.png`),caret:'hide'});
  }
  assert.ok(await original.evaluate(node=>node===document.querySelector('[data-testid="pricing-card-monthly"]')));
  assert.ok((await sheet.boundingBox()).height>=height-1);
  await shot('pricing-expanded');
  await tap('pricing-terms-monthly'); await by('billing-terms').waitFor();
  assert.ok((await sheet.boundingBox()).height>=height-1);await tap('sheet-back'); await by('pricing-comparison').waitFor();
  await tap('pricing-wallet');
  await by('wallet-recharge').waitFor();await settledAt(frameExpected);
  await tap('billing-preset-10000');assert.equal(await by('billing-preset-10000').getAttribute('aria-checked'),'true');
  assert.equal(await by('billing-amount').inputValue(),'100');await shot('recharge-preset');
  assert.equal(await by('billing-preset-50000').count(),0);
  await tap('billing-preset-custom');
  assert.equal(await by('billing-preset-custom').getAttribute('aria-checked'),'true');
  assert.equal(await by('billing-preset-10000').getAttribute('aria-checked'),'false');
  assert.ok(await by('billing-amount').evaluate(node=>node===document.activeElement));
  await by('billing-amount').fill('-50');await by('billing-amount-error').waitFor();assert.equal(await by('billing-continue').isDisabled(),true);
  await by('billing-amount').fill('49');await by('billing-amount-error').waitFor();assert.equal(await by('billing-continue').isDisabled(),true);
  await by('billing-amount').fill('₹125.50');await by('billing-amount-error').waitFor({state:'hidden'});
  await shot('recharge-custom');
  const rechargeBox=await sheet.boundingBox();
  assert.deepEqual(rechargeBox,box);
  const checkoutHandle=await sheet.elementHandle();
  const checkoutScroll=(position)=>by('wallet-recharge').evaluate((node,y)=>{
    let parent=node.parentElement;
    while(parent&&!['scroll','auto'].includes(getComputedStyle(parent).overflowY))parent=parent.parentElement;
    if(!parent)return null;
    if(y!=null)parent.scrollTop=y;
    return parent.scrollTop;
  },position);
  const scrollBeforeConfirm=await checkoutScroll(32);
  await sample('[role="alertdialog"]','opacity');
  await page.getByTestId('sheet-backdrop').click({position:{x:8,y:8},force:true});
  await by('billing-confirm-leave').waitFor();
  if(motion){
    await page.waitForFunction(()=>Number(getComputedStyle(document.querySelector('[role="alertdialog"]')).opacity)>.98);
    assert.ok((await frames()).some(v=>v>.05&&v<.95),'confirmation opening fades');
  }
  await sample('[role="alertdialog"]','opacity');
  await tap('billing-keep-open');await by('billing-confirm-leave').waitFor({state:'hidden'});
  if(motion)assert.ok((await frames()).some(v=>v>.05&&v<.95),'Keep open animates only the confirmation away');
  assert.equal(await by('billing-amount').inputValue(),'125.50');
  assert.deepEqual(await sheet.boundingBox(),rechargeBox);
  assert.equal(await checkoutScroll(null),scrollBeforeConfirm);
  await tap('billing-continue');await by('billing-review').waitFor();
  await tap('sheet-back');assert.equal(await by('billing-amount').inputValue(),'125.50');
  await tap('billing-continue');await by('billing-review').waitFor();
  assert.deepEqual(await sheet.boundingBox(),rechargeBox);await shot('payment-review');
  await tap('billing-pay');await by('billing-outcome').waitFor();
  if(process.env.BILLING_PENDING==='1'){
    await page.getByText('Payment confirmation pending',{exact:true}).waitFor();
    assert.deepEqual(await sheet.boundingBox(),rechargeBox);
    await tap('sheet-back');await by('billing-confirm-leave').waitFor();
    assert.match(await by('billing-confirm-leave').textContent(),/does not cancel the payment/);
    await tap('billing-keep-open');await by('billing-confirm-leave').waitFor({state:'hidden'});
    assert.deepEqual(await sheet.boundingBox(),rechargeBox);
    assert.match(await by('billing-outcome').textContent(),/Payment confirmation pending/);
    assert.equal(await by('billing-pay').count(),0);
    await tap('sheet-back');await tap('billing-leave');await by('subscription-sheet').waitFor();
    await tap('billing-entry');await tap('pricing-wallet');await by('wallet-recharge').waitFor();
    await button('Check status').tap();await page.getByText('Payment confirmation pending',{exact:true}).waitFor();
    assert.equal(await by('billing-pay').count(),0);
    await context.close();console.log('PASS pending does not cancel, checkout stays anchored, and reopening reconciles the same attempt');continue;
  }
  if(locale==='en')await page.getByText('Wallet recharged',{exact:true}).waitFor();
  await by('billing-status-symbol').waitFor();
  assert.equal(await by('sheet-back').count(),1);
  assert.deepEqual(await sheet.boundingBox(),rechargeBox);
  assert.ok(await checkoutHandle.evaluate(node=>node===document.querySelector('[data-testid="app-bottom-sheet"]')));
  assert.equal(await by('finance-transaction').count(),0);
  await tap('sheet-back'); await by('billing-confirm-leave').waitFor();
  await tap('billing-keep-open');await by('billing-outcome').waitFor();
  assert.deepEqual(await sheet.boundingBox(),rechargeBox);
  await shot('payment-success');
  await sample('[data-testid="app-bottom-sheet"]:has([data-testid="billing-outcome"])','bottom');
  await by('billing-done').tap();await by('subscription-sheet').waitFor();
  if(motion)assert.ok((await frames()).some(v=>v>8&&v<frameExpected-8),'Done animates the drawer out before unmount');
  assert.equal(await by('finance-transaction').count(),process.env.BILLING_EXPECT_HISTORY==='1'?1:0);
  await tap('billing-entry');
  await tap('pricing-compare');await by('pricing-comparison').waitFor();
  await tap('pricing-compare');await by('pricing-comparison').waitFor({state:'hidden'});
  const handle=by('pricing-drag-handle'),bounds=await handle.boundingBox();
  const cdp=await context.newCDPSession(page), x=bounds.x+bounds.width/2, y=bounds.y+12;
  await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y}]});
  for(const n of [13,24,38,52,70])await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x,y:y-n}]});
  await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
  await by('pricing-comparison').waitFor();
  await context.close();
  await writeFile(resolve(out,`${locale}-${width}-geometry.json`),JSON.stringify({width,height,collapsed:a,expanded:after},null,2));
  console.log('PASS',locale,width,'stable mounted cards, drag, recharge validation, preserved input, mock success');
}
assert.deepEqual(errors,[]);
}catch(error){
  if(debugPage){console.error((await debugPage.locator('body').innerText().catch(()=>'' )).slice(0,1600));await debugPage.screenshot({path:resolve(out,'failure.png')}).catch(()=>{});}
  throw error;
}finally{await browser.close();}
