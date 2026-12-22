import assert from 'node:assert/strict';
import { Buffer } from 'node:buffer';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { mkdir, stat, writeFile } from 'node:fs/promises';
import { extname, resolve, sep } from 'node:path';
import { chromium } from 'playwright-core';

const base = process.env.MARKET_DEV_URL || 'http://127.0.0.1:18930';
const dir = resolve(process.env.MARKET_STATIC_DIR ?? 'dist');
const out = resolve(process.env.MARKET_RESULTS_DIR ?? 'test-results');
const requiresLive = process.env.MARKET_REQUIRE_LIVE === '1';
const execute = promisify(execFile);
await mkdir(out, { recursive: true });
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || '/usr/bin/chromium',
  ...(process.env.MARKET_PROXY ? { proxy: { server: process.env.MARKET_PROXY, bypass: 'localhost,127.0.0.1' } } : {}),
  args: ['--no-sandbox', '--enable-webgl', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const mime = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css',
  '.ttf': 'font/ttf', '.png': 'image/png', '.webp': 'image/webp', '.json': 'application/json' };

async function setup(viewport, obstructMap = false) {
  const context = await browser.newContext({ viewport, ignoreHTTPSErrors: !!process.env.MARKET_PROXY, isMobile: true, hasTouch: true, reducedMotion: obstructMap && process.env.MARKET_KEEP_MOTION !== '1' ? 'reduce' : 'no-preference' });
  if (!process.env.MARKET_DEV_URL) await context.route(base + '/**', async route => {
    const requested = resolve(dir, '.' + decodeURIComponent(new URL(route.request().url()).pathname));
    if (requested !== dir && !requested.startsWith(dir + sep)) return route.abort();
    for (const path of [requested, requested + '.html', resolve(requested, 'index.html')]) {
      if (await stat(path).then(info => info.isFile(), () => false)) {
        return route.fulfill({ path, contentType: mime[extname(path)] });
      }
    }
    return route.fulfill({ status: 404 });
  });
  // Optional independent transport for real Photon responses when Chromium cannot use the cloud egress proxy.
  // Not a fixture: test must fail if the actual endpoint does not return data.
  if (process.env.MARKET_LIVE_SEARCH_RELAY === '1') await context.route('https://photon.komoot.io/api/**', async route => {
    try {
      const { stdout } = await execute('curl',['-fsS','--max-time','15',route.request().url()]);
      await route.fulfill({ status: 200, contentType: 'application/json', headers: {'Access-Control-Allow-Origin':'*'}, body: stdout });
    } catch { await route.abort(); }
  });
  if (obstructMap) await context.route('https://tiles.openfreemap.org/**', r => r.abort());
  const page = await context.newPage();
  if (process.env.MARKET_CHECK_3D === '1') await page.addInitScript(() => {
    const original = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function(type, opts) {
      if (type === 'webgl2' && this.closest('[data-testid="reward-paper-burst"]')) {
        return original.call(this, type, { ...opts, preserveDrawingBuffer: true });
      }
      return original.call(this, type, opts);
    };
  });
  if (process.env.MARKET_NO_WEBGL === '1') await page.addInitScript(() => {
    const original = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function(type, opts) {
      return /^webgl/.test(type) ? null : original.call(this, type, opts);
    };
  });
  const errors = [];
  if (process.env.MARKET_DEBUG) {
    page.on('console', m => console.log('CONSOLE:',m.type(),m.text()));
    page.on('request', q => { if (q.resourceType()==='document') console.log('DOCUMENT',q.url()); });
    page.on('framenavigated', f => console.log('NAV',f.url()));
    page.on('requestfailed', q => console.log('NETWORK',q.url(),q.failure()?.errorText));
  }
  page.on('pageerror', err => { console.error('PAGE ERROR',err.message); errors.push(err.message); });
  page.setDefaultTimeout(12000);
  await page.goto(base, {waitUntil:'domcontentloaded',timeout:120000});
  const by = id => page.getByTestId(id).filter({visible:true});
  const btn = name => page.getByRole('button', {name, exact:true}).filter({visible:true});
  const heading = name => page.getByRole('heading', {name, exact:true}).filter({visible:true});
  return { context, page, by, btn, heading, errors };
}

async function capture(page, name, action) {
  if (process.env.MARKET_CAPTURE !== '1') return action();
  const client = await page.context().newCDPSession(page);
  const frames = [];
  client.on('Page.screencastFrame', event => {
    frames.push([event.data, event.metadata.timestamp]);
    void client.send('Page.screencastFrameAck', { sessionId: event.sessionId }).catch(() => {});
  });
  await client.send('Page.startScreencast', {format:'jpeg',quality:84,everyNthFrame:1});
  try {
    await page.waitForTimeout(400);
    await action();
    await page.waitForTimeout(850);
  } finally {
    await client.send('Page.stopScreencast');
    const folder = resolve(out, name);
    await mkdir(folder,{recursive:true});
    const paths = frames.map((_,i) => String(i).padStart(4,'0')+'.jpg');
    await Promise.all(frames.map(([data],i) => writeFile(resolve(folder,paths[i]),Buffer.from(data,'base64'))));
    const listing = paths.map((path,i) => `file '${path}'\nduration ${Math.max(0.030, i + 1 < frames.length ? frames[i+1][1]-frames[i][1] : 0.8)}`).join('\n');
    if (paths.length) await writeFile(resolve(folder,'frames.txt'), listing + `\nfile '${paths.at(-1)}'\n`);
    await client.detach();
  }
}

async function toBusiness({page, by, btn, heading}) {
  await btn('Get Started').tap();
  await btn('Continue').tap();
  await page.getByRole('radio',{name:'Buyer',exact:true}).tap();
  await btn('Continue').tap();
  await by('phone-number').fill('9000000005');
  await btn('Send OTP').tap();
  await by('otp-code').fill('024681');
  await btn('Verify').tap();
  await by('otp-success-tick').waitFor();
  assert.equal(await btn('Continue').count(),0);
  await by('otp-verified-status').waitFor();
  await by('market-home').waitFor();
  assert.equal(await by('first-bid-reward').count(),0,'OTP must not create a registration gift');

  assert.equal(await page.getByText(/development preview|use sample details/i).filter({visible:true}).count(),0);
  await capture(page,'lot-drawer',async () => {
    await by('market-lot-tomato').tap();
    await by('market-lot-detail').waitFor();
    if (process.env.MARKET_CAPTURE === '1') await page.waitForTimeout(850);
    await page.screenshot({path:resolve(out,'lot-drawer.png')});
    await btn('Place a bid').tap();
    await by('market-verification-gate').waitFor();
    await page.screenshot({path:resolve(out,'verification-prompt.png')});
  });
  assert.equal(await by('market-lot-detail').count(),0,'Dialog must replace the drawer');
  await btn('Not now').tap();
  assert.equal(await by('market-verification-gate').count(),0);
  await by('market-lot-detail').waitFor();
  await btn('Place a bid').tap();
  await btn('Verify business').tap();
  await heading('Business details').waitFor();
  assert.equal(await by('business-location-address').count(),0, 'Manual address must not be visible before map failures');
  try { await by('business-full-name').fill('Meera Patil'); }
  catch (error) {
    console.log('BUSINESS DEBUG',page.url(),await page.locator('body').innerText(),await page.locator('input').count());
    await page.screenshot({path:resolve(out,'debug.png')});
    throw error;
  }
  await by('business-market-name').fill('Konkan Orchard');
  await by('business-gst-number').fill('BAD');
  await by('business-gst-number').press('Tab');
  await page.getByText(/correct format/).filter({visible:true}).waitFor();
  await by('business-gst-number').fill('');
}

async function finishFlow({page,by,btn,heading}) {
  await heading('Business details').waitFor();
  assert.equal(await by('business-market-name').isVisible(),true);
  assert.equal(await page.locator('input[type=file]').count(),0);
  await page.screenshot({path:resolve(out,'business-verification.png'),fullPage:true});
  await btn('Verify business').tap();
  await capture(page,'gift-reveal',async () => {
    await by('first-bid-reward').waitFor();
    assert.equal(await by('reward-voucher-title').count(),0);
    if (process.env.MARKET_CHECK_3D === '1') {
      await page.waitForFunction(()=>document.querySelector('[data-gift-state="entering"] canvas')?.style.opacity==='1',{},{timeout:18000});
      await page.waitForFunction(()=>!!document.querySelector('[data-gift-state="idle"]'),{},{timeout:20000});
    }
    await by('reward-box-touch').waitFor({timeout:25000});
    assert.match(await by('reward-backdrop-blur').evaluate(el => getComputedStyle(el).backdropFilter), /blur/);
    await page.screenshot({path:resolve(out, 'reward-sealed.png')});
    await by('reward-box-touch').tap();
    if (process.env.MARKET_CHECK_3D === '1') await page.waitForFunction(()=>!!document.querySelector('[data-gift-state="opening"]'));
    await page.getByTestId('reward-voucher-title').waitFor({state:'attached',timeout:25000});
    assert.match(await page.getByTestId('reward-voucher-title').textContent(),/1 free contact/);
    await by('reward-voucher-save').waitFor();
    assert.equal(await page.locator('canvas[data-testid="reward-gift-3d"]').evaluate(canvas=>Number(getComputedStyle(canvas).opacity)),0,"No second 3D card behind the UI during collection");
    page.revealedVoucherArt = await by('reward-voucher-save').locator('img').evaluate(img=>img.src);
    await page.screenshot({path:resolve(out, 'voucher-open.png')});
    if (process.env.MARKET_DISMISS_VOUCHER === '1') await by('reward-voucher-save').tap();
    else await page.getByTestId('reward-backdrop-dismiss').tap({position:{x:12,y:12}});
    await by('first-bid-reward').waitFor({state:'hidden'});
  });
  await by('market-lot-detail').getByRole('heading',{name:'Country tomatoes'}).waitFor();
  assert.equal(await by('market-bid-confirmed').count(),0,'Verification must never submit a bid');
  await by('market-close-lot').tap();
  assert.equal(await by('market-profile-unread').count(),0);
  await btn('Profile').tap();
  await page.getByRole('img',{name:/One free contact/i}).waitFor();
  assert.equal(await by('profile-voucher').getByText('Available',{exact:true}).count(),0,'No visible availability badge');
  assert.equal(await by('profile-reward-bell').count(),0);
  assert.equal(await by('profile-rewards-row').count(),0);
  const savedArt=by('profile-voucher-art');
  await savedArt.waitFor();
  const actualSrc=await savedArt.evaluate(el=>el instanceof HTMLImageElement ? el.src : el.querySelector('img')?.src);
  assert.equal(actualSrc,page.revealedVoucherArt,'The Profile ticket must reuse the exact revealed art');
  const artRect=await savedArt.boundingBox();
  assert(artRect&&artRect.height>80&&Math.abs(artRect.width/artRect.height-1.6)<0.05,'Ticket keeps its approved aspect ratio: '+JSON.stringify(artRect));
  await page.screenshot({path:resolve(out,'profile-voucher.png')});
  await btn('Back to marketplace').tap();
  assert.equal(await by('market-profile-unread').count(),0);
  await by('market-lot-tomato').tap();
  await by('market-lot-detail').getByRole('heading',{name:'Country tomatoes'}).waitFor();
  await btn('Place a bid').tap();
  await by('bid-price').fill('35');
  await by('market-close-lot').tap();
  await by('market-lot-tomato').tap();
  await btn('Place a bid').tap();
  assert.equal(await by('bid-price').inputValue(),'35','Draft restored on reopening the lot');
  await btn('Submit bid').tap();
  await by('market-bid-confirmed').waitFor();
  await btn('Use free contact unlock').tap();
  await by('market-contact-unlocked').waitFor();
  assert.equal(await btn('Use free contact unlock').count(),0);
  await by('market-close-lot').tap();
  await btn('Profile').tap();
  await page.getByRole('img',{name:/One free contact.*Used/i}).waitFor();
  const usedSrc=await by('profile-voucher-art').evaluate(el=>el instanceof HTMLImageElement ? el.src : el.querySelector('img')?.src);
  assert.notEqual(usedSrc,page.revealedVoucherArt,'Used ticket has separate monochrome art');
  const maxChroma=await page.evaluate(async url=>{
    const image=new Image(); image.src=url; await image.decode();
    const ctx=document.createElement('canvas').getContext('2d');
    ctx.canvas.width=image.width;ctx.canvas.height=image.height;ctx.drawImage(image,0,0);
    const pixels=ctx.getImageData(0,0,image.width,image.height).data;let highest=0;
    for(let i=0;i<pixels.length;i+=4) if(pixels[i+3]===255)highest=Math.max(highest, Math.abs(pixels[i]-pixels[i+1]),Math.abs(pixels[i+1]-pixels[i+2]));
    return highest;
  },usedSrc);
  assert(maxChroma<=3,'Fully opaque used voucher pixels are grayscale');
  await page.screenshot({path:resolve(out,'profile-voucher-used.png')});
  await by('profile-voucher-art').waitFor();
  assert.equal(await by('profile-reward-unread').count(),0);
  await btn('Back to marketplace').tap();
  await by('market-lot-banana').tap();
  await btn('Place a bid').tap();
  await by('bid-price').fill('47');
  await btn('Submit bid').tap();
  await by('market-bid-confirmed').waitFor();
  assert.equal(await btn('Use free contact unlock').count(),0,'Never grant or redeem a second voucher');
  assert.equal(await by('market-contact-unlocked').count(),0,'Unrelated bid is not unlocked');
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 2), false);
}

try {
  if (process.env.MARKET_FALLBACK_ONLY !== '1') {
  const live = await setup({width:390,height:844});
  await toBusiness(live);
  const mapReady = await live.by('business-map-zoom-in').waitFor({timeout:27000}).then(()=>true,()=>false);
  if (!mapReady && requiresLive) throw new Error('Live map did not render in browser; use map provider network diagnostics');
  if (mapReady) {
    const {page,by,btn}=live;
    const card=by('business-map-widget');
    assert.equal(await card.getByTestId('business-location-search').count(),1);
    assert.equal(await card.getByTestId('business-map-surface').count(),1);
    const sent=[];
    page.on('request',req=>{if(req.url().includes('photon.komoot.io/api/'))sent.push(req.url());});
    await capture(page,'map-selection',async()=>{
      await btn('Open full-screen map').tap();
      await by('business-map-fullscreen').waitFor();
      await by('business-map-zoom-in').waitFor({timeout:27000});
      assert.equal(await btn('Confirm pin').isDisabled(),true);
      await by('business-location-search').fill('Chennai Central');
      assert.equal(sent.length,0,'Search must not send as the person types');
      await btn('Search').tap();
      await card.getByTestId('business-location-result').first().waitFor({timeout:24000});
      await page.screenshot({path:resolve(out,'live-map-search.png')});
      await card.getByTestId('business-location-result').first().tap();
      await by('business-location-preview-address').getByText('Chennai Central',{exact:true}).waitFor();
      assert.match(await by('business-location-preview-detail').textContent(),/Royapuram|Peoples Park Road/);
      assert.match(await by('business-location-preview-postcode').textContent(),/PIN code [1-9][0-9]{5}/);
      const summaryBox=await by('business-location-preview').boundingBox(),confirmBox=await btn('Confirm pin').boundingBox();
      assert(summaryBox.y+summaryBox.height<=confirmBox.y,'Preview must appear above Confirm pin');
      await page.getByRole('link',{name:'© OpenMapTiles',exact:true}).waitFor();
      const credit=page.getByRole('link',{name:'© OpenStreetMap',exact:true});
      await credit.waitFor();
      const creditBox=await credit.boundingBox();
      assert(creditBox.y+creditBox.height<=summaryBox.y,'Required credits must not be covered by the footer');
      await page.screenshot({path:resolve(out,'live-location.png')});
      await btn('Confirm pin').tap();
      await by('business-map-fullscreen').waitFor({state:'hidden'});
      const saved=by('business-location-summary');
      await saved.filter({hasText:/Chennai Central/}).waitFor();
      const originalSaved=await saved.textContent();
      await btn('Open full-screen map').tap();
      await by('business-map-zoom-in').waitFor({timeout:27000});
      await btn('Recenter map').tap();
      await btn('Close map').tap();
      await by('business-map-fullscreen').waitFor({state:'hidden'});
      assert.equal(await saved.textContent(),originalSaved,'Cancelling a map draft must preserve the committed location');
    });
    await finishFlow(live);
    assert.deepEqual(live.errors,[]);
    console.log('PASS live searched India map, signup, business-only demo review, original-lot return, reward and two bids');
  } else console.log('SKIP live external map render (not substituted)');
  await live.context.close();
  }

  const fallback = await setup(process.env.MARKET_STANDARD === '1' ? {width:390,height:844} : {width:320,height:568},true);
  await toBusiness(fallback);
  await fallback.btn('Retry map').waitFor({timeout:28000});
  assert.equal(await fallback.by('business-location-address').count(),0);
  await fallback.btn('Retry map').tap();
  await fallback.by('business-location-fallback').waitFor({timeout:28000});
  await fallback.by('business-location-address').fill('Market Road, Chennai 600042');
  await finishFlow(fallback);
  assert.deepEqual(fallback.errors,[]);
  await fallback.page.goto(base + '/setup/aadhaar');
  await fallback.heading('Good things grow together.').waitFor();
  assert.equal(await fallback.by('aadhaar-upload-widget').count(),0,'No direct KYC or market access without a session');
  console.log('PASS '+(process.env.MARKET_STANDARD === '1' ? '390×844' : '320×568')+' sign-in, two-failure manual fallback, business-only review, voucher, no duplicate unlock, deep-link guard');
  await fallback.context.close();
} finally { await browser.close(); }
