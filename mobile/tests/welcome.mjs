import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { mkdir, readFile } from 'node:fs/promises';
import { extname, resolve, sep } from 'node:path';
import { chromium } from 'playwright-core';

const dist = resolve('dist');
const out = resolve('test-results');
await mkdir(out, { recursive: true });
const mime = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.webp': 'image/webp', '.ttf': 'font/ttf', '.json': 'application/json' };
const server = createServer(async (req, res) => {
  try {
    const pathname = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
    const target = resolve(dist, '.' + pathname);
    if (target !== dist && !target.startsWith(dist + sep)) throw new Error('Outside export directory');
    const file = pathname === '/' ? resolve(dist, 'index.html') : extname(target) ? target : target.replace(/\/$/, '') + '.html';
    res.setHeader('Content-Type', mime[extname(file)] ?? 'application/octet-stream');
    res.end(await readFile(file));
  } catch {
    res.statusCode = 404;
    res.end('Not found');
  }
});
await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
const base = 'http://127.0.0.1:' + server.address().port;
let browser;
try {
  browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined, args: ['--no-sandbox'] });
  for (const [width, height] of [[320, 568], [360, 800], [390, 844], [430, 932]]) {
    const context = await browser.newContext({ viewport: { width, height }, isMobile: true, hasTouch: true, reducedMotion: 'reduce' });
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', error => { errors.push(error.message); console.error(error.message); });
    page.on('response', response => { if (response.status() >= 400) errors.push(response.status() + ' ' + response.url()); });
    const heading = page.getByRole('heading', { name: 'Good things grow together.' });
    const start = page.getByRole('button', { name: 'Get Started', exact: true });
    const signIn = page.getByRole('button', { name: 'Sign In', exact: true });
    await page.goto(base);
    await heading.waitFor();
    await page.waitForFunction(() => ['Manrope700', 'NotoSans400', 'NotoSans600'].every(name => [...document.fonts].some(font => font.family === name && font.status === 'loaded')));
    const brand = page.getByTestId('welcome-brand');
    assert(await brand.isVisible());
    const description = page.getByText('Connecting growers and buyers.', { exact: true });
    assert(await description.isVisible());
    await page.getByRole('img', { name: 'SWABHIMAAN apple mascot' }).waitFor();
    const fallback = page.getByTestId('mascot-fallback');
    assert(await fallback.isVisible());
    await page.waitForFunction(() => [...document.images].some(el => el.complete && el.naturalWidth >= 512));
    assert.equal(await page.evaluate(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches), true);
    assert.equal(await page.locator('lottie-player, dotlottie-player, canvas').count(), 0);
    const layoutWidth = await page.evaluate(() => [window.innerWidth, document.documentElement.scrollWidth,
      ...[...document.querySelectorAll('a, [role=button], [role=heading]')].map(e => e.getBoundingClientRect().right)]);
    assert(layoutWidth.slice(1).every(right => right <= width + 1), 'Horizontal overflow: ' + layoutWidth);
    const oldCompact = height < 740 || width < 355;
    const oldSize = Math.floor(Math.min(width * 0.61, height * (height < 620 ? 0.235 : oldCompact ? 0.29 : 0.32), oldCompact ? 200 : 252));
    await page.waitForFunction(previous => {
      const rect = document.querySelector('[data-testid=mascot-guide]').getBoundingClientRect();
      return rect.width >= previous * 1.27 && rect.width <= previous * 1.34;
    }, oldSize);
    for (const item of [brand, page.getByTestId('mascot-guide'), heading, description]) {
      const box = await item.boundingBox();
      assert(box && Math.abs(box.x + box.width / 2 - width / 2) <= 1, 'Content off center');
    }
    const figure = await page.getByTestId('mascot-guide').evaluate(el => ({
      children: el.parentElement.children.length,
      background: getComputedStyle(el.parentElement).backgroundColor,
    }));
    assert.equal(figure.children, 1, 'Mascot should be the only element in its figure');
    assert.equal(figure.background, 'rgba(0, 0, 0, 0)');
    await page.screenshot({ path: resolve(out, `welcome-${width}.png`) });
    for (const control of [start, signIn]) {
      const box = await control.boundingBox();
      assert(box && box.height >= 48 && box.width >= 48, 'Touch target below 48px');
      assert(Math.abs(box.x - 24) <= 1 && Math.abs(width - box.x - box.width - 24) <= 1, 'Action margins must be 24px');
      assert(box.y + box.height <= height + 1, `Action not visible on initial viewport ${width}×${height}: ${JSON.stringify(box)}`);
    }
    const footer = await page.getByTestId('onboarding-footer').boundingBox();
    const first = await start.boundingBox();
    const last = await signIn.boundingBox();
    assert(Math.abs(first.height - 56) <= 1 && Math.abs(last.height - 56) <= 1, 'Buttons should be 56px high');
    assert(Math.abs(last.y - first.y - first.height - 12) <= 1, 'Buttons should be 12px apart');
    assert(Math.abs(height - footer.y - footer.height - 24) <= 1, 'Footer should sit 24px above the viewport bottom');
    await start.tap();
    await page.waitForURL('**/onboarding/language');
    await page.getByRole('heading', { name: 'Choose your language' }).waitFor();
    const verifyHeader = async () => {
      const active = page.getByTestId('onboarding-header').filter({ visible: true });
      const wordmark = await active.getByTestId('onboarding-brand').boundingBox();
      const arrow = await active.getByTestId('back-arrow-visible').boundingBox();
      const hit = await active.getByTestId('onboarding-back').boundingBox();
      assert(wordmark && arrow && hit, 'Header elements not visible');
      assert(Math.abs(wordmark.x + wordmark.width / 2 - width / 2) <= 1, 'Wordmark not centered across the viewport');
      assert(Math.abs(wordmark.y + wordmark.height / 2 - arrow.y - arrow.height / 2) <= 1, 'Visible arrow canvas not aligned with wordmark');
      assert(hit.width >= 48 && hit.height >= 48, 'Back hit target shrank');
    };
    const verifyRows = async () => {
      const group = page.getByRole('radiogroup').filter({ visible: true });
      const rows = group.getByRole('radio');
      assert.equal(await rows.count(), 3);
      assert.equal(await group.getByRole('img').count(), 0, 'Decorative artwork leaked into accessibility tree');
      assert.equal(await rows.filter({ has: page.getByTestId('choice-artwork') }).count(), 3);
      for (const row of await rows.all()) {
        const box = await row.boundingBox();
        const art = await row.getByTestId('choice-artwork').boundingBox();
        const illustrated = await row.getByTestId('choice-trade-icon').count();
        assert(box && art && box.height >= 55, 'Row must keep its touch target');
        const expectedArt = illustrated ? 48 : 30;
        assert(Math.abs(art.width - expectedArt) <= 1 && art.x < box.x + box.width / 2, 'Artwork is not in the left slot');
      }
      const checked = rows.and(group.locator('[aria-checked=true]'));
      const unchecked = rows.and(group.locator('[aria-checked=false]')).first();
      assert.equal(await checked.count(), 1);
      assert.equal(await unchecked.getByTestId('choice-selection').count(),0);
      const fill = checked.getByTestId('choice-selection');
      assert(await fill.isVisible());
      assert(parseFloat(await fill.evaluate(el => getComputedStyle(el).borderTopWidth)) > parseFloat(await unchecked.evaluate(el => getComputedStyle(el).borderTopWidth)), 'Selection does not increase border weight');
    };
    const langBack = page.getByTestId('onboarding-back').filter({ visible: true });
    const english = page.getByRole('radio', { name: 'English' });
    const tamil = page.getByRole('radio', { name: 'தமிழ்' });
    const hindi = page.getByRole('radio', { name: 'हिन्दी' });
    const primary = page.getByTestId('onboarding-footer').filter({ visible: true }).getByRole('button');
    const coordinates = async () => [
      (await english.boundingBox()).y,
      (await primary.boundingBox()).y,
    ];
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(180);
    const dialogueMessage = page.getByTestId('dialogue-message').filter({visible:true});
    const baseline = await coordinates();
    assert.equal(await english.getAttribute('aria-checked'), 'true');
    assert.equal(await page.getByTestId('onboarding-progress').filter({visible:true}).getAttribute('aria-valuenow'),'0');
    assert.equal(await page.getByText('Step 1 of 4',{exact:true}).count(),0);
    await verifyHeader();
    await verifyRows();
    for (const [name, letter] of [['English', 'A'], ['தமிழ்','அ'], ['हिन्दी','अ']]) {
      assert.equal(await page.getByRole('radio', { name }).getByTestId('choice-artwork').textContent(), letter);
    }
    await tamil.tap();
    await page.getByRole('heading', { name: 'மொழித் தேர்வு' }).waitFor();
    assert.equal(await tamil.getAttribute('aria-checked'), 'true');
    assert.equal(await dialogueMessage.textContent(),'தமிழில் தொடரலாம்.');
    assert.equal(await primary.getAttribute('aria-label'), 'தொடரவும்');
    const tamilGeometry = await coordinates();
    await hindi.tap();
    await page.getByRole('heading', { name: 'भाषा चुनें' }).waitFor();
    assert.equal(await english.getAttribute('aria-checked'), 'false');
    assert.equal(await dialogueMessage.textContent(),'हिन्दी में आगे बढ़ें।');
    assert.equal(await primary.getAttribute('aria-label'), 'जारी रखें');
    const hindiGeometry = await coordinates();
    for (const geometry of [tamilGeometry, hindiGeometry]) {
      assert(geometry.every((value, i) => Math.abs(value - baseline[i]) <= 2), 'Locale switch moved a control: ' + JSON.stringify({ baseline, geometry }));
    }
    await page.waitForFunction(() => ['NotoTamil400', 'NotoTamil700', 'NotoDevanagari400', 'NotoDevanagari700'].every(name => [...document.fonts].some(font => font.family === name && font.status === 'loaded')));
    await page.screenshot({ path: resolve(out, `language-${width}.png`) });
    await primary.tap();
    await page.waitForURL('**/onboarding/trading-preference');
    await page.getByRole('heading', { name: 'व्यापार की पसंद' }).waitFor();
    assert.equal(await dialogueMessage.textContent(),'खरीदें, बेचें, या दोनों?');
    assert.equal(await page.getByTestId('onboarding-progress').filter({visible:true}).getAttribute('aria-valuenow'),'1');
    assert.equal(await page.getByRole('radio', { name: 'खरीदार' }).getAttribute('aria-checked'), 'true');
    await verifyHeader();
    await verifyRows();
    const tradingOffset = async () => {
      const first = await page.getByRole('radio', { name: 'खरीदार' }).boundingBox();
      const header = await page.getByTestId('onboarding-header').filter({visible:true}).boundingBox();
      return first.y - header.y;
    };
    await page.waitForTimeout(180);
    const roleOffset = await tradingOffset();
    for (const name of ['उत्पादक', 'खरीदार', 'दोनों']) {
      const row = page.getByRole('radio', { name });
      await row.tap({ position: { x: 10, y: 28 } });
      assert.equal(await row.getAttribute('aria-checked'), 'true');
      assert(Math.abs(await tradingOffset() - roleOffset) <= 2, 'Trading caption resize moved the choices');
    }
    await page.waitForFunction(() => {
      const icons = [...document.querySelectorAll('[data-testid="choice-trade-icon"] img')];
      return icons.length === 3 && icons.every(el => el.complete && el.naturalWidth > 0);
    });
    const icons = page.getByTestId('choice-trade-icon').filter({ visible: true });
    const sources = await icons.locator('img').evaluateAll(items => items.map(item => item.getAttribute('src')));
    assert.equal(new Set(sources).size, 3, 'Each trading role must have distinct artwork');
    const illustrations = icons.locator('.sw-role-illustration');
    assert.equal(await illustrations.count(), 3);
    assert(await illustrations.evaluateAll(items => items.every(item =>
      getComputedStyle(item).animationName === 'none' && item.getAnimations().length === 0)),
    'Trading preference artwork must respect reduced motion');
    assert.equal(await page.getByTestId('mascot-guide').filter({ visible: true }).count(), 1);
    assert.equal(await page.getByRole('radiogroup').filter({ visible: true }).getByTestId('mascot-guide').count(), 0);
    assert.equal(await page.getByRole('radio', { name: 'दोनों' }).getAttribute('aria-checked'), 'true');
    await langBack.tap();
    await page.waitForURL('**/onboarding/language');
    assert.equal(await hindi.getAttribute('aria-checked'), 'true');
    await tamil.tap();
    await primary.tap();
    await page.waitForURL('**/onboarding/trading-preference');
    await page.getByRole('heading', { name: 'வர்த்தக விருப்பம்' }).waitFor();
    assert.equal(await page.getByRole('radio', { name: 'இரண்டும்' }).getAttribute('aria-checked'), 'true');
    await page.waitForFunction(() => {
      const saved = JSON.parse(localStorage.getItem('swabhimaan.onboarding.preferences.v1') ?? 'null');
      return saved?.locale === 'ta' && saved?.role === 'both';
    });
    await page.reload();
    await page.getByRole('heading', { name: 'வர்த்தக விருப்பம்' }).waitFor();
    assert.equal(await page.getByRole('radio', { name: 'இரண்டும்' }).getAttribute('aria-checked'), 'true');
    const tradeButton = await primary.boundingBox();
    assert(tradeButton);
    if (height > 600) assert(tradeButton.y + tradeButton.height <= height + 1, 'Trading action outside initial standard viewport');
    await page.screenshot({ path: resolve(out, `trading-${width}.png`) });
    await primary.tap();
    await page.waitForURL('**/auth/mobile?entry=trade');
    await page.getByRole('heading', { name: 'உங்கள் மொபைல் எண்' }).waitFor();
    assert(await page.getByText('மொபைல் எண் சரிபார்ப்பு கிடைக்கவில்லை.').isVisible());
    await page.getByRole('button', { name: 'வர்த்தக விருப்பத்துக்குத் திரும்பு' }).tap();
    await page.waitForURL('**/onboarding/trading-preference');
    await langBack.tap();
    await page.waitForURL('**/onboarding/language');
    await langBack.tap();
    await page.waitForURL(base + '/');
    await heading.waitFor();
    await start.tap();
    await page.waitForURL('**/onboarding/language');
    assert.equal(await tamil.getAttribute('aria-checked'), 'true');
    await langBack.tap();
    await heading.waitFor();
    await signIn.tap();
    await page.waitForURL('**/auth/mobile');
    await page.getByRole('heading', { name: 'உங்கள் மொபைல் எண்' }).waitFor();
    await page.getByTestId('phone-number').fill('9000000001');
    assert(await page.getByRole('button', { name: 'குறியீட்டை அனுப்பு' }).isDisabled(), 'Static production build must never enable the preview service');
    await page.goBack();
    await heading.waitFor();
    await page.goto(base + '/auth/mobile');
    await langBack.tap();
    await heading.waitFor();
    assert.deepEqual(errors, []);
    console.log(`PASS ${width}×${height}: all locales, stable selection layout, back and reload persistence, Phone via Trading preference and Sign In`);
    await context.close();
  }

  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  await page.goto(base);
  await page.keyboard.press('Tab');
  const start = page.getByRole('button', { name: 'Get Started', exact: true });
  assert(await start.evaluate(el => el === document.activeElement && getComputedStyle(el).outlineWidth === '2px'));
  await page.keyboard.press('Enter');
  await page.getByRole('heading', { name: 'Choose your language' }).waitFor();
  const english = page.getByRole('radio', { name: 'English' });
  const tamil = page.getByRole('radio', { name: 'தமிழ்' });
  await english.focus();
  await page.keyboard.press('ArrowDown');
  assert.equal(await tamil.getAttribute('aria-checked'), 'true');
  assert(await tamil.evaluate(el => el === document.activeElement && getComputedStyle(el).outlineWidth === '2px'));
  await page.getByTestId('onboarding-back').filter({ visible: true }).click();
  await start.waitFor();
  await start.focus();
  await page.keyboard.press('Tab');
  const signIn = page.getByRole('button', { name: 'Sign In', exact: true });
  assert(await signIn.evaluate(el => el === document.activeElement));
  await page.keyboard.press('Enter');
  await page.getByRole('heading', { name: 'உங்கள் மொபைல் எண்' }).waitFor();
  console.log('PASS visible keyboard focus, focus order and activation');
  // Browser large-text stress test. Native font scaling remains a device QA item.
  const largeText = await browser.newPage({ viewport: { width: 320, height: 568 } });
  await largeText.goto(base);
  await largeText.getByRole('heading', { name: 'Good things grow together.' }).waitFor();
  await largeText.addStyleTag({ content: '[role="heading"] { font-size:42px!important;line-height:1.2!important; } [dir="auto"]:not([role="heading"]) { font-size:24px!important;line-height:1.5!important; }' });
  const accessibleSignIn = largeText.getByRole('button', { name: 'Sign In', exact: true });
  await accessibleSignIn.scrollIntoViewIfNeeded();
  await accessibleSignIn.click();
  await largeText.getByRole('heading', { name: 'Your mobile number' }).waitFor();
  console.log('PASS 320×568 with enlarged text: scroll reaches Sign In');
  await largeText.close();

  const constrained = await browser.newPage({ viewport: { width: 320, height: 320 } });
  await constrained.goto(base);
  await constrained.getByRole('button', { name: 'Get Started' }).click();
  await constrained.getByRole('radio', { name: 'தமிழ்' }).click();
  await constrained.getByRole('button', { name: 'தொடரவும்' }).click();
  await constrained.getByRole('heading', { name: 'வர்த்தக விருப்பம்' }).waitFor();
  await constrained.getByRole('radio', { name: 'விவசாயி' }).click();
  await constrained.getByRole('button', { name: 'தொடரவும்' }).click();
  await constrained.getByRole('heading', { name: 'உங்கள் மொபைல் எண்' }).waitFor();
  console.log('PASS 320px-tall viewport: content and shared footer remain scrollable');
  await constrained.close();

  const zoomed = await browser.newPage({ viewport: { width: 320, height: 568 }, reducedMotion: 'reduce' });
  await zoomed.goto(base + '/onboarding/language');
  await zoomed.addStyleTag({ content: '[role=heading] {font-size:42px!important;line-height:1.25!important} [dir=auto]:not([role=heading]) {font-size:24px!important;line-height:1.55!important}' });
  await zoomed.getByRole('radio', { name: 'தமிழ்' }).click();
  await zoomed.getByRole('button', { name: 'தொடரவும்' }).click();
  await zoomed.getByRole('radio', { name: 'விவசாயி' }).click();
  assert.equal(await zoomed.getByRole('radio', { name: 'விவசாயி' }).getAttribute('aria-checked'), 'true');
  assert.equal(await zoomed.getByTestId('mascot-guide').filter({visible:true}).count(), 1);
  assert(await zoomed.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  await zoomed.getByRole('button', { name: 'தொடரவும்' }).click();
  await zoomed.getByRole('heading', { name: 'உங்கள் மொபைல் எண்' }).waitFor();
  console.log('PASS enlarged Tamil text: options and footer remain reachable, no horizontal overflow');
  await zoomed.close();

  const luminance = hex => {
    const channels = hex.match(/../g).map(channel => parseInt(channel,16) / 255);
    const [r,g,b] = channels.map(n => n <= 0.04045 ? n / 12.92 : ((n + 0.055) / 1.055) ** 2.4);
    return 0.2126*r + 0.7152*g + 0.0722*b;
  };
  const contrast = (a,b) => {
    const [dark,light] = [luminance(a), luminance(b)].sort((x,y) => x-y);
    return (light + 0.05) / (dark + 0.05);
  };
  for (const [a,b,min] of [['18543C','FFFFFF',4.5], ['18543C','F8F8F3',4.5], ['17251E','F8F8F3',4.5], ['526158','F8F8F3',4.5], ['77867B','F8F8F3',3], ['24558A','F8F8F3',3]]) {
    assert(contrast(a,b) >= min, 'Contrast below threshold: '+a+'/'+b);
  }
  console.log('PASS Harvest Ledger text, outline and focus contrast checks');


} finally {
  await browser?.close();
  server.close();
}
