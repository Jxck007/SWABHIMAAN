import assert from 'node:assert/strict';
import { mkdir, stat } from 'node:fs/promises';
import { extname, resolve, sep } from 'node:path';
import { chromium } from 'playwright-core';

const base = process.env.AUTH_BASE_URL ?? 'http://127.0.0.1:18920';
const staticBuild = process.env.AUTH_STATIC_DIR && resolve(process.env.AUTH_STATIC_DIR);
const record = process.env.RECORD_AUTH === '1';
const out = resolve('test-results');
await mkdir(out, { recursive: true });
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || '/usr/bin/chromium', args: ['--no-sandbox'] });
const c = {
  en: { phone: 'Enter your mobile number', send: 'Send OTP', verify: 'Verify', otp: 'Verify your number', change: 'Change number',
    invalid: 'Enter a valid 10-digit Indian mobile number.', network: 'Couldn’t connect. Try again.', verified: 'Verified' },
  ta: { phone: 'மொபைல் எண்ணை உள்ளிடுங்கள்', send: 'குறியீட்டை அனுப்பு', verify: 'சரிபார்', otp: 'மொபைல் எண்ணைச் சரிபார்க்கவும்', change: 'எண்ணை மாற்று',
    expired: 'குறியீட்டின் காலம் முடிந்தது. கீழே புதிய குறியீட்டைக் கோருங்கள்.', resend: 'மீண்டும் அனுப்பு', verified: 'சரிபார்க்கப்பட்டது' },
  hi: { phone: 'अपना मोबाइल नंबर डालें', send: 'कोड भेजें', verify: 'पुष्टि करें', otp: 'अपना नंबर सत्यापित करें', change: 'नंबर बदलें',
    network: 'कनेक्शन नहीं हो सका। फिर कोशिश करें।', verified: 'सत्यापित' },
};
const delay = ms => new Promise(resolve => setTimeout(resolve, ms));
const show = () => record ? delay(1150) : Promise.resolve();

async function scenario(locale, viewport, run) {
  const capture = record && locale !== 'hi';
  const ctx = await browser.newContext({
    viewport, isMobile: true, hasTouch: true, reducedMotion: record && locale === 'en' ? 'no-preference' : 'reduce',
    ...(capture ? { recordVideo: { dir: out, size: viewport } } : {}),
  });
  // Use the exact static export when preview routing is only reachable in the cloud browser.
  if (staticBuild) await ctx.route(base + '/**', async route => {
    const url = new URL(route.request().url());
    const candidate = resolve(staticBuild, '.' + decodeURIComponent(url.pathname));
    if (candidate !== staticBuild && !candidate.startsWith(staticBuild + sep)) return route.abort();
    for (const path of [candidate, candidate + '.html', resolve(candidate, 'index.html')]) {
      if (await stat(path).then(info => info.isFile(), () => false)) {
        const mime = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css',
          '.woff2': 'font/woff2', '.ttf': 'font/ttf', '.png': 'image/png', '.webp': 'image/webp' };
        return route.fulfill({ path, contentType: mime[extname(path)] });
      }
    }
    return route.fulfill({ status: 404 });
  });
  await ctx.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: base });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  const video = page.video();
  try {
    await page.goto(base, { waitUntil: 'domcontentloaded', timeout: 120000 });
    await page.getByRole('button',{name:'Get Started', exact:true}).waitFor({timeout:180000});
    const heading = name => page.getByRole('heading', { name, exact: true });
    const button = name => page.getByRole('button', { name, exact: true });
    const phone = page.getByTestId('phone-number').filter({visible:true});
    const otp = page.getByTestId('otp-code').filter({visible:true});
    const choose = async label => {
      await button('Get Started').tap();
      await page.getByRole('radio', {name:label,exact:true}).tap();
    };
    const paste = async (locator, value) => {
      await locator.focus();
      await page.evaluate(v => navigator.clipboard.writeText(v), value);
      await locator.press('Control+V');
    };
    const waitValue = async (locator, value) => {
      for (let i = 0; i < 30; i++) {
        if (await locator.inputValue() === value) return;
        await delay(30);
      }
      assert.equal(await locator.inputValue(), value);
    };
    const helpers = async step => {
      await page.getByTestId('auth-helper').filter({visible:true}).waitFor();
      assert.equal(await page.getByTestId('auth-mascot').filter({visible:true}).count(), 1, step);
    };
    // Exercise the keyboard layout by reducing the focused viewport, not by claiming native IME playback.
    const keyboard = async (input, label) => {
      const initial = await input.inputValue();
      // Let the route and input focus settle before simulating the visual viewport resize.
      await input.tap();
      await page.waitForTimeout(150);
      if (!await input.evaluate(el => document.activeElement === el)) await input.focus();
      assert(await input.evaluate(el => document.activeElement === el), 'Input must be focused before viewport changes: ' + await page.evaluate(() => document.activeElement?.outerHTML.slice(0,200)));
      await page.setViewportSize({ width: viewport.width, height: 345 });
      const bottom = page.getByTestId('keyboard-action-region').filter({visible:true});
      await bottom.waitFor();
      const header = await page.getByTestId('auth-header-region').filter({visible:true}).boundingBox();
      const brand = await page.getByTestId('onboarding-brand').filter({visible:true}).boundingBox();
      assert(header && brand && header.y >= -1 && brand.y >= header.y && brand.y + brand.height <= header.y + header.height);
      assert.equal(await page.getByTestId('auth-mascot').filter({visible:true}).count(), 0);
      assert.equal(await page.getByTestId('auth-helper').filter({visible:true}).count(), 1);
      const resend = bottom.getByTestId('otp-resend-region');
      if (await input.getAttribute('data-testid') === 'otp-code') {
        const box = await resend.boundingBox();
        assert(box && box.y >= 0 && box.y+box.height <= 345, 'Resend must be above the keyboard');
      }
      assert(await input.evaluate(el => document.activeElement === el));
      assert.equal(await input.inputValue(), initial);
      await button(label).scrollIntoViewIfNeeded();
      await page.waitForFunction(label => {
        const controls = [...document.querySelectorAll('[role=button]')];
        return controls.some(el => {
          const b = el.getBoundingClientRect();
          return el.getAttribute('aria-label') === label && b.height > 0 && b.top >= -2 && b.bottom <= (visualViewport?.height ?? innerHeight) + 2;
        });
      }, label, {timeout:3000});
      assert(await input.evaluate(el => document.activeElement === el));
      await page.setViewportSize(viewport);
      await bottom.waitFor({state:'hidden'});
      await helpers('keyboard dismissed');
    };
    await run({ ctx,page,heading,button,phone,otp,choose,paste,waitValue,helpers,keyboard, copy:c[locale] });
    assert.deepEqual(errors, []);
    console.log('PASS',locale,viewport.width+'×'+viewport.height);
  } finally {
    await ctx.close();
    if (capture) await video.saveAs(resolve(out, 'auth-walkthrough-'+locale+'.webm'));
  }
}

try {
 await scenario('en',{width:390,height:844},async ({page,heading,button,phone,otp,paste,waitValue,helpers,keyboard,copy})=>{
    await show();
    await button('Sign In').tap();
    await heading(copy.phone).waitFor();
    assert.equal(await phone.getAttribute('inputmode'),'tel');
    assert.equal(await phone.getAttribute('placeholder'),'00000 00000');
    assert(await page.getByTestId('phone-india-flag').filter({visible:true}).isVisible());
    await helpers('phone');
    assert.equal(await button(copy.send).isDisabled(),true);
    await show();
    await phone.fill('123');
    await heading(copy.phone).tap();
    assert(await page.getByText(copy.invalid,{exact:true}).isVisible());
    await phone.fill('');
    await paste(phone,'+91 (90000) 00001');
    await waitValue(phone,'90000 00001');
    assert.equal(await page.getByText(copy.invalid,{exact:true}).count(),0);
    await keyboard(phone,copy.send);
    await page.screenshot({path:resolve(out,'phone-en.png')});
    await button(copy.send).tap();
    await page.getByText(copy.network,{exact:true}).waitFor();
    await show();
    assert.equal(await phone.inputValue(),'90000 00001');
    await button(copy.send).tap();
    await heading(copy.otp).waitFor();
    assert.equal(await otp.getAttribute('autocomplete'),'one-time-code');
    assert.equal(await otp.count(),1);
    const slots=page.getByTestId('otp-slot').filter({visible:true});
    assert.equal(await slots.count(),6);
    for(const slot of await slots.all()) { const bounds=await slot.boundingBox(); assert(bounds && bounds.x>=0 && bounds.x+bounds.width<=390); }
    assert.equal(await otp.getAttribute('inputmode'),'numeric');
    await helpers('otp');
    assert.equal(await page.getByTestId('otp-destination').textContent(),'+91 ••• ••• 0001');
    assert.equal(await button(copy.verify).isDisabled(),true);
    await paste(otp,'0246817');
    await waitValue(otp,'0246817');
    assert.equal(await button(copy.verify).isDisabled(),true);
    await otp.fill('');
    await otp.pressSequentially('111112');
    await otp.press('Backspace');
    assert.equal(await otp.inputValue(),'11111');
    assert.equal(await button(copy.verify).isDisabled(),true);
    await otp.pressSequentially('1');
    await page.evaluate(() => {
      window.__observedRejection = false;
      new MutationObserver(() => {
        if (document.querySelector('[data-testid=otp-rejection]')) window.__observedRejection = true;
      }).observe(document.body,{subtree:true,childList:true,attributes:true,attributeFilter:['data-testid']});
    });
    await button(copy.verify).tap();
    try { await page.waitForFunction(() => window.__observedRejection, undefined, { timeout: 6000 }); }
    catch (error) { console.error('OTP after invalid attempt:', await otp.inputValue(),(await page.locator('body').innerText()).slice(-650)); throw error; }
    const rejectX = page.getByTestId('otp-rejection-x').filter({visible:true});
    const retryWarning = page.getByTestId('otp-retry-warning').filter({visible:true});
    await rejectX.waitFor();
    assert.equal(await retryWarning.count(),0,'Start rejection with just the red cross');
    await page.waitForTimeout(800);
    assert(await rejectX.isVisible());
    await retryWarning.waitFor({timeout:2400});
    assert.equal(await rejectX.count(),0,'Replace the symbol with the retry text');
    await page.getByText('That code is incorrect. Enter the code again.').waitFor();
    await page.waitForFunction(()=>document.activeElement?.getAttribute('data-testid')==='otp-code');
    assert.equal(await otp.inputValue(),'');
    await show();
    const devtools = await page.context().newCDPSession(page);
    // Browser insertText exercises an autofill-style full text insertion. It is not OS SMS autofill.
    await devtools.send('Input.insertText',{text:'024681'});
    await waitValue(otp,'024681');
    await keyboard(otp,copy.verify);
    await page.screenshot({path:resolve(out,'otp-en.png')});
    await show();
    await button(copy.verify).tap();
    const verifiedField = page.getByTestId('otp-success').filter({visible:true});
    const tick = verifiedField.getByTestId('otp-success-tick');
    await tick.waitFor();
    assert.equal(await verifiedField.getByTestId('otp-verified-status').count(),0,'Start success with just the green tick');
    await page.waitForTimeout(850);
    assert(await tick.isVisible(), 'Show the success tick long enough to read');
    await tick.waitFor({state:'detached',timeout:2500});
    assert.equal(await verifiedField.getByTestId('otp-verified-status').textContent(), copy.verified);
    assert(!await button(copy.verified).count(), 'No redundant action once verified');
    assert(await page.getByText('DEVELOPMENT PREVIEW',{exact:true}).filter({visible:true}).isVisible());
    assert.equal(await page.getByText('Verification preview complete',{exact:true}).count(),0);
    assert.equal(await page.getByTestId('onboarding-progress').filter({visible:true}).count(),0,'Sign In must not show a stepper');
    await heading('Marketplace').waitFor();
    await show();
  });
 await scenario('ta',{width:320,height:568},async ({page,heading,button,phone,otp,choose,paste,waitValue,keyboard,copy})=>{
    await choose('தமிழ்');
    const guideDimensions = async () => {
      const box = await page.getByTestId('mascot-bubble').filter({visible:true}).boundingBox();
      const mascot = await page.getByTestId(/^(auth|onboarding)-mascot$/).filter({visible:true}).boundingBox();
      assert(box && mascot);
      return [box.width, box.height, mascot.width, mascot.height].map(Math.round);
    };
    const languageDimensions = await guideDimensions();
    await button('தொடரவும்').tap();
    const tradeDimensions = await guideDimensions();
    assert.deepEqual(tradeDimensions, languageDimensions);
    await page.getByRole('radio',{name:'இரண்டும்',exact:true}).tap();
    assert.deepEqual(await guideDimensions(), tradeDimensions);
    await page.screenshot({path:resolve(out,'trade-ta.png')});
    await show();
    await button('தொடரவும்').tap();
    await heading(copy.phone).waitFor();
    assert.deepEqual(await guideDimensions(), tradeDimensions);
    await paste(phone,'௯௦௦௦௦-௦௦௦௦௨');
    await waitValue(phone,'90000 00002');
    await keyboard(phone,copy.send);
    await page.screenshot({path:resolve(out,'phone-'+copy.send.length+'.png')});
    await show();
    await button(copy.send).tap();
    await heading(copy.otp).waitFor();
    assert.deepEqual(await guideDimensions(), tradeDimensions);
    await paste(otp,'௦௨௪ ௬௮௧');
    await waitValue(otp,'024681');
    await button(copy.verify).tap();
    await page.getByText(copy.expired,{exact:true}).waitFor();
    await page.screenshot({path:resolve(out,'otp-ta-expired.png')});
    await show();
    assert.equal(await button(copy.verify).isDisabled(),true);
    await otp.tap();
    await page.setViewportSize({width:320,height:345});
    await page.getByTestId('keyboard-action-region').waitFor();
    const pinnedResend = page.getByTestId('keyboard-action-region').getByRole('button',{name:copy.resend,exact:true});
    await pinnedResend.waitFor({timeout:13000});
    const pinned = await pinnedResend.boundingBox();
    assert(pinned && pinned.y >= 0 && pinned.y + pinned.height <= 345, 'Resend must be tappable with the keyboard open');
    await pinnedResend.tap({timeout:13000});
    await waitValue(otp,'');
    await page.setViewportSize({width:320,height:568});
    await page.getByTestId('keyboard-action-region').waitFor({state:'hidden'});
    const timer = page.getByRole('timer').filter({visible:true});
    assert(await timer.isVisible());
    assert.equal(await page.getByRole('button',{name:/விநாடிகளில்/}).count(),0);
    assert.equal(await timer.evaluate(el=>getComputedStyle(el.parentElement).outlineWidth),'0px');
    await otp.fill('135790');
    await keyboard(otp,copy.verify);
    await button(copy.change).tap();
    await heading(copy.phone).waitFor();
    assert.equal(await phone.inputValue(),'90000 00002');
    await page.getByTestId('onboarding-back').filter({visible:true}).tap();
    assert.equal(await page.getByRole('radio',{name:'இரண்டும்',exact:true}).getAttribute('aria-checked'),'true');
    await button('தொடரவும்').tap();
    await heading(copy.phone).waitFor();
    await button(copy.send).tap();
    await heading(copy.otp).waitFor();
    assert.equal(await otp.inputValue(),'');
    await otp.fill('024681');
    await button(copy.verify).tap();
    await page.getByText(copy.expired,{exact:true}).waitFor();
    await button(copy.resend).tap({timeout:13000});
    await waitValue(otp,'');
    await otp.fill('135790');
    await button(copy.verify).tap();
    await page.getByTestId('otp-verified-status').filter({visible:true}).waitFor();
    assert.equal(await button('தொடரவும்').filter({visible:true}).count(),0);
    await heading('சந்தை').waitFor();
    await show();
  });
 await scenario('hi',{width:360,height:800},async ({page,heading,button,phone,otp,choose,paste,waitValue,keyboard,copy})=>{
    await choose('हिन्दी');
    await page.getByTestId('onboarding-back').filter({visible:true}).tap();
    await button('Sign In').tap();
    await heading(copy.phone).waitFor();
    await paste(phone,'००९१ ९०००० ००००३');
    await waitValue(phone,'90000 00003');
    await keyboard(phone,copy.send);
    await button(copy.send).tap();
    await heading(copy.otp).waitFor();
    await paste(otp,'०२४-६८१');
    await waitValue(otp,'024681');
    await keyboard(otp,copy.verify);
    await button(copy.verify).tap();
    await page.getByText(copy.network,{exact:true}).waitFor();
    assert.equal(await otp.inputValue(),'024681');
    await button(copy.verify).tap();
    await page.getByTestId('otp-verified-status').filter({visible:true}).waitFor();
    await heading('बाज़ार').waitFor();
  });
}finally { await browser.close(); }
