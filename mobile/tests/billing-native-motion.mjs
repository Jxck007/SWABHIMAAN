import assert from 'node:assert/strict';
import { mkdir, stat } from 'node:fs/promises';
import { extname, resolve, sep } from 'node:path';
import { chromium } from 'playwright-core';

const base = 'http://127.0.0.1:18949';
const dir = resolve(process.env.BILLING_STATIC_DIR || 'dist');
const evidence = process.env.BILLING_MOTION_SCREENSHOTS;
if (evidence) await mkdir(evidence, { recursive:true });
const mime = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.ttf': 'font/ttf',
  '.png': 'image/png', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.json': 'application/json' };
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || '/usr/bin/chromium',
  args: ['--no-sandbox', '--disable-dev-shm-usage', '--disable-gpu'],
});
const errors = [];
try {
  for (const reducedMotion of ['no-preference', 'reduce']) {
    const context = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, reducedMotion });
    await context.route('**/*', async route => {
      const url = new URL(route.request().url());
      if (url.origin !== base) return route.abort();
      const requested = resolve(dir, '.' + decodeURIComponent(url.pathname));
      if (requested !== dir && !requested.startsWith(dir + sep)) return route.abort();
      for (const path of [requested, requested + '.html', resolve(requested, 'index.html'), resolve(dir, 'index.html')]) {
        if (await stat(path).then(info => info.isFile(), () => false)) return route.fulfill({path, contentType:mime[extname(path)]});
      }
      return route.fulfill({status:404});
    });
    const page = await context.newPage();
    page.setDefaultTimeout(25_000);
    page.on('pageerror', e => errors.push(e.message));
    const by = id => page.getByTestId(id).filter({visible:true});
    const tap = id => by(id).tap();
    const show = id => by(id).waitFor();
    const hidden = id => by(id).waitFor({state:'hidden'});
    const button = name => page.getByRole('button',{name,exact:true});
    const checkout = async () => {
      await tap('market-profile');
      await tap('profile-membership');
      await tap('billing-entry');
    };
    const cdp = await context.newCDPSession(page);
    const slide = async (ratio, abort = false) => {
      const handle = await by('billing-slide-handle').boundingBox();
      const track = await by('billing-slider').boundingBox();
      assert.ok(handle && track, 'handle and track are visible');
      const x = handle.x + handle.width / 2, y = handle.y + handle.height / 2;
      const label = by('billing-slide-label');
      const titleBox = await label.boundingBox();
      const title = await label.textContent();
      assert.ok(titleBox && titleBox.y+titleBox.height<=handle.y, 'label never shares the thumb lane');
      const total = (track.width - handle.width - 8) * ratio;
      await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y}]});
      for (let i=1; i<=8; i++) {
        await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:x+total*i/8,y}]});
        if(i===4) {
          assert.equal(await label.textContent(),title);
          assert.deepEqual(await label.boundingBox(),titleBox,'text stays still and readable mid-drag');
          if(evidence&&reducedMotion==='no-preference'&&ratio===.32) await page.screenshot({path:resolve(evidence,'01-slide-label.png')});
        }
      }
      await cdp.send('Input.dispatchTouchEvent',{type:abort?'touchCancel':'touchEnd',touchPoints:[]});
    };
    await page.goto(new URL('/auth/mobile',base).href,{waitUntil:'domcontentloaded',timeout:300000});
    const phone = by('phone-number'), send = button('Continue');
    for (let i=0; i<8; i++) {
      await phone.fill('');
      await phone.fill('9000000005');
      if (await send.isEnabled()) break;
      await page.waitForTimeout(200);
    }
    await send.tap();
    await by('otp-code').fill('024681');
    await button('Verify OTP').tap();
    await checkout();
    await tap('pricing-monthly');
    await show('billing-review-disclosure');
    await by('billing-review').getByText('₹499',{exact:true}).first().waitFor();
    await slide(.32);
    await show('billing-review');
    assert.equal(await by('billing-outcome').count(),0);
    await slide(.96, true);
    await show('billing-review');
    assert.equal(await by('billing-outcome').count(),0);

    await tap('billing-demo-failed');
    await slide(.97);
    await page.getByText('Payment unsuccessful',{exact:true}).waitFor();
    assert.equal(await by('membership-gift').count(),0);
    // Reloading creates a clean synthetic checkout after each outcome.
    await page.reload({waitUntil:'domcontentloaded',timeout:300000});
    await show('market-profile');
    await checkout();
    await tap('pricing-monthly');
    await show('billing-review');

    await tap('billing-demo-pending');
    await by('billing-pay').focus();
    await page.keyboard.press('Enter');
    await page.getByText('Payment confirmation pending',{exact:true}).waitFor();
    assert.equal(await by('membership-gift').count(),0);
    assert.equal(await by('billing-pay').count(),0);
    await tap('sheet-back');
    await show('billing-confirm-leave');
    await tap('billing-keep-open');
    await hidden('billing-confirm-leave');
    assert.equal(await by('membership-gift').count(),0);

    // A fresh synthetic app session is independent of the intentionally unresolved order.
    await page.reload({waitUntil:'domcontentloaded',timeout:300000});
    await show('market-profile');
    await checkout();
    await tap('pricing-monthly');
    await tap('billing-demo-successful');
    if (reducedMotion==='no-preference') {
      await slide(.97);
      await show('membership-envelope');
      await show('membership-gift-blur');
      if(evidence){
        await page.waitForTimeout(700);
        await page.screenshot({path:resolve(evidence,'02-membership-envelope.png')});
        await page.waitForTimeout(1450);
        await page.screenshot({path:resolve(evidence,'03-membership-opening.png')});
      }
    } else await tap('billing-pay');
    await show('membership-gift-card');
    await show('membership-gift-blur');
    if(evidence&&reducedMotion==='no-preference') await page.screenshot({path:resolve(evidence,'04-membership-card.png')});
    assert.equal(await by('membership-envelope').count(),0);
    await tap('membership-gift-save');
    await show('subscription-sheet');
    await tap('billing-entry');
    assert.equal(await by('membership-gift').count(),0);
    await tap('pricing-wallet');
    await tap('billing-preset-10000');
    await tap('billing-continue');
    await show('billing-review');
    if (reducedMotion==='no-preference') await slide(.97); else await tap('billing-pay');
    await page.getByText('Wallet recharged',{exact:true}).waitFor();
    assert.equal(await by('membership-gift').count(),0);
    assert.equal(await by('billing-pay').count(),0);
    await tap('billing-done');
    await show('subscription-sheet');
    await context.close();
    console.log('PASS', reducedMotion, 'monthly failure/pending/success, review consent and checkout resume, wallet success, no replay');
  }
  assert.deepEqual(errors,[]);
} finally {
  await browser.close();
}
