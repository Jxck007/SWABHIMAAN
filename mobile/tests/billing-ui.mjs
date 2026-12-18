import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { chromium } from 'playwright-core';
const out=resolve(process.env.BILLING_EVIDENCE||'/tmp/sw-pricing-evidence');
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',args:['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader']});
await mkdir(out,{recursive:true});
const locale=process.env.BILLING_LOCALE||'en';
const target=Number(process.env.BILLING_WIDTH||0);
const errors=[];
let debugPage;
const widths=target?[target]:[320,360,390,412];
try{
for(const width of widths){
  const height=width===320?650:width<=360?760:844;
  const context=await browser.newContext({viewport:{width,height},deviceScaleFactor:2,isMobile:true,hasTouch:true,reducedMotion:'reduce'});
  await context.route('https://tiles.openfreemap.org/**',r=>r.abort());
  const page=await context.newPage();debugPage=page;
  page.setDefaultTimeout(25000);
  page.on('pageerror',e=>errors.push(e.message));
  const by=id=>page.getByTestId(id).filter({visible:true});
  const tap=id=>by(id).tap();
  const button=name=>page.getByRole('button',{name,exact:true}).filter({visible:true});
  const shot=async label=>{await page.evaluate(()=>document.fonts.ready);await page.screenshot({path:resolve(out,`${locale}-${width}-${label}.png`),caret:'hide'});};
  const entry=new URL(process.env.BILLING_URL||'http://localhost:8111');
  entry.pathname='/auth/mobile';
  await page.goto(entry.href,{waitUntil:'domcontentloaded',timeout:180000});
  if(process.env.BILLING_DEBUG)console.log('Started',locale,width,await page.title());
  await by('phone-number').fill('9000000005');await button('Send OTP').tap();
  await by('otp-code').fill('024681');await button('Verify').tap();await tap('market-profile');
  if(process.env.BILLING_DEBUG)console.log('Settings opened');
  if(locale!=='en'){
    await tap('profile-language');
    await page.getByRole('radio',{name:locale==='ta'?'தமிழ்':'हिन्दी',exact:true}).tap();
    await button('Apply').tap();
  }
  await tap('profile-membership');await tap('billing-entry');
  const sheet=by('app-bottom-sheet');
  const compare=by('pricing-compare');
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
  assert.ok(Math.abs(a[1].absoluteTop-a[0].absoluteTop-7)<=1,JSON.stringify(a));
  assert.ok(Math.abs(a[0].bottom-a[1].bottom)<=1,JSON.stringify(a));
  assert.ok(Math.abs(a[0].buttonTop+a[0].absoluteTop-a[1].buttonTop-a[1].absoluteTop)<=1,JSON.stringify(a));
  assert.ok(a.every(m=>m.buttonHeight>=48));
  assert.ok((await compare.boundingBox()).y-a[0].bottom>=16);
  const original=await monthly.elementHandle();
  await shot('pricing-collapsed');
  for(const [i,card] of rows.entries())await card.screenshot({path:resolve(out,`${locale}-${width}-card-${i}-collapsed.png`),caret:'hide'});
  await tap('pricing-compare');
  await by('pricing-comparison').waitFor();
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
  await by('wallet-recharge').waitFor();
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
  await shot('recharge-custom');await tap('billing-continue');await by('billing-review').waitFor();
  await tap('sheet-back');assert.equal(await by('billing-amount').inputValue(),'125.50');
  await tap('billing-continue');await by('billing-review').waitFor();
  assert.ok((await sheet.boundingBox()).height<height);await shot('payment-review');
  await tap('billing-pay');await by('billing-outcome').waitFor();if(locale==='en')await page.getByText('Wallet recharged',{exact:true}).waitFor();
  await by('billing-status-symbol').waitFor();
  assert.equal(await by('sheet-back').count(),1);
  assert.ok((await sheet.boundingBox()).height<height);
  await shot('payment-success');
  await by('billing-done').tap();await by('subscription-sheet').waitFor();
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
