import assert from 'node:assert/strict';
import { mkdir, stat } from 'node:fs/promises';
import { extname, resolve, sep } from 'node:path';
import { chromium } from 'playwright-core';

// Run against the project's synthetic-only review export, never a live backend.
const base = 'https://rubber-nav.test';
const dist = resolve(process.env.MARKET_NAV_DIST || 'dist');
const results = resolve(process.env.MARKET_NAV_RESULTS || 'test-results/rubber-nav');
const mime = { '.html':'text/html', '.js':'text/javascript', '.css':'text/css', '.json':'application/json', '.ttf':'font/ttf', '.woff2':'font/woff2', '.webp':'image/webp', '.png':'image/png' };
await mkdir(results,{ recursive:true });
const browser = await chromium.launch({ executablePath:process.env.CHROMIUM_PATH || '/usr/bin/chromium', args:['--no-sandbox'] });

try {
  for (const motion of ['no-preference','reduce']) {
    const context = await browser.newContext({ viewport:{ width:390,height:844 }, isMobile:true, hasTouch:true, reducedMotion:motion });
    await context.route('**/*', async request => {
      const url = new URL(request.request().url());
      if (url.origin !== base) return request.abort();
      const path = resolve(dist, '.'+decodeURIComponent(url.pathname));
      if (path !== dist && !path.startsWith(dist+sep)) return request.abort();
      for (const file of [path,path+'.html',resolve(path,'index.html')]) {
        if (await stat(file).then(x=>x.isFile(),()=>false)) return request.fulfill({ path:file,contentType:mime[extname(file)] });
      }
      return request.fulfill({ status:404 });
    });
    const page = await context.newPage();
    page.setDefaultTimeout(45000);
    const errors = [];
    page.on('pageerror',error=>errors.push(error.message));
    const button = name => page.getByRole('button',{ name,exact:true }).filter({ visible:true });
    await page.goto(base,{ waitUntil:'domcontentloaded' });
    await button('Get Started').tap({ timeout:60000 });
    await button('Continue').tap();
    await page.getByRole('radio',{ name:'Buyer',exact:true }).tap();
    await button('Continue').tap();
    await page.getByTestId('phone-number').fill('9000000005');
    await button(/^(Continue|Send OTP)$/).tap();
    await page.getByTestId('otp-code').fill('024681');
    await button(/^Verify(?: OTP)?$/).tap();
    await page.waitForURL(/\/market(?:[?#].*)?$/);
    const reward = page.getByTestId('first-bid-reward');
    if (await reward.isVisible()) await page.getByTestId('reward-backdrop-dismiss').tap({ position:{ x:12,y:12 } });
    const nav = page.getByTestId('floating-market-nav').filter({ visible:true });
    const highlight = nav.getByTestId('market-rubber-nav-highlight');
    const home = nav.getByRole('button',{ name:'Home',exact:true });
    const market = nav.getByRole('button',{ name:'Market',exact:true });
    const bids = nav.getByTestId('market-bids-tab');
    const waitPosition = async tab => {
      await page.waitForFunction(testId=>{
        const marker = document.querySelector('[data-testid="market-rubber-nav-highlight"]');
        const nav = marker?.closest('[data-testid="floating-market-nav"]');
        const buttons = [...(nav?.querySelectorAll('[role="button"]') ?? [])];
        const button = buttons.find(el=>el.dataset.testid === testId || el.getAttribute('aria-label') === testId);
        const a = marker?.getBoundingClientRect(); const b = button?.getBoundingClientRect();
        return a && b && Math.abs(a.x+a.width/2-b.x-b.width/2)<2 && Math.abs(a.width-54)<1 && getComputedStyle(marker).opacity==='1';
      },tab);
    };
    await waitPosition('Home');
    assert.equal(await highlight.getAttribute('aria-hidden'),'true');
    assert.equal(await highlight.evaluate(el=>getComputedStyle(el).pointerEvents),'none');

    // Read the real rendered width per frame, including the travelling rubber stretch.
    await highlight.evaluate(el=>{
      window.__swaRubberFrames = [];
      const record = () => {
        window.__swaRubberFrames.push(el.getBoundingClientRect().width);
        if (window.__swaRubberFrames.length<48) requestAnimationFrame(record);
      };
      requestAnimationFrame(record);
    });
    await market.tap();
    await waitPosition('Market');
    await page.waitForFunction(()=>window.__swaRubberFrames.length===48);
    const maxWidth = await page.evaluate(()=>Math.max(...window.__swaRubberFrames));
    assert.equal(maxWidth>59,motion==='no-preference','stretch is only visible with motion enabled');

    await bids.focus();
    await bids.press('Enter');
    await waitPosition('market-bids-tab');
    assert.equal(await bids.getAttribute('aria-pressed'),'true');
    await home.tap();
    await waitPosition('Home');
    assert.equal(await home.getAttribute('aria-pressed'),'true');
    await market.tap();
    await page.setViewportSize({width:320,height:760});
    await waitPosition('Market');
    const a = await highlight.boundingBox(), b = await nav.boundingBox();
    assert(a&&b&&a.x>=b.x&&a.x+a.width<=b.x+b.width);
    assert.deepEqual(errors,[]);
    await page.screenshot({ path:resolve(results,motion+'.png') });
    await context.close();
    console.log('PASS native-backed Market nav, tab selection, keyboard, viewport resize,',motion);
  }
} finally { await browser.close(); }
