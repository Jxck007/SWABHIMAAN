import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';
import { mkdir, stat } from 'node:fs/promises';
import { resolve, extname, sep } from 'node:path';

const mobileRoot = resolve(process.env.DASHBOARD_MOBILE_DIST ?? 'dashboard-test-dist');
const growerRoot = resolve(process.env.DASHBOARD_GROWER_DIST ?? '../grower/dist');
const out = resolve(process.env.DASHBOARD_SCREENSHOTS ?? 'dashboard-test-results');
await mkdir(out, { recursive: true });
const mobileOrigin = 'https://mobile-dashboard-test.invalid';
const growerOrigin = 'https://grower-dashboard-test.invalid';
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.ttf': 'font/ttf',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.json':'application/json' };
const locales = {
  en: { lang: 'English', next: 'Continue', buyer: 'Buyer', grower: 'Grower', send: 'Send OTP', verify: 'Verify', home: 'Home', browse: 'Browse market', add: 'Add Produce' },
  ta: { lang: 'தமிழ்', next: 'தொடரவும்', buyer: 'வாங்குபவர்', grower: 'விவசாயி', send: 'குறியீட்டை அனுப்பு', verify: 'சரிபார்', home: 'முகப்பு', browse: 'சந்தைக்குச் செல்', add: 'விளைபொருள் சேர்' },
  hi: { lang: 'हिन्दी', next: 'जारी रखें', buyer: 'खरीदार', grower: 'उत्पादक', send: 'कोड भेजें', verify: 'पुष्टि करें', home: 'होम', browse: 'बाज़ार देखें', add: 'उपज जोड़ें' },
};
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || '/usr/bin/chromium',
  args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const widths = [320, 360, 390, 412];
try {
  for (const [locale, copy] of Object.entries(locales)) {
    for (const role of ['buyer', 'grower']) {
      if (process.env.DASHBOARD_SKIP_BUYER_EN === '1' && locale === 'en' && role === 'buyer') continue;
      if (process.env.DASHBOARD_ONLY_LOCALE && process.env.DASHBOARD_ONLY_LOCALE !== locale) continue;
      if (process.env.DASHBOARD_ONLY_ROLE && process.env.DASHBOARD_ONLY_ROLE !== role) continue;
      console.log('START', role, locale);
      const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, reducedMotion: 'reduce' });
      await ctx.route('**/*', async route => {
        const url = new URL(route.request().url());
        const root = url.origin === mobileOrigin ? mobileRoot : url.origin === growerOrigin ? growerRoot : null;
        if (!root) return route.abort();
        assert.equal(route.request().method(), 'GET', 'Browser audit must not contact live services');
        const path = resolve(root, '.' + decodeURIComponent(url.pathname));
        if (path !== root && !path.startsWith(root + sep)) return route.abort();
        for (const file of [path, path + '.html', resolve(path, 'index.html')]) {
          if (await stat(file).then(x => x.isFile(), () => false)) return route.fulfill({ path: file, contentType: types[extname(file)] });
        }
        await route.fulfill({ status: 404 });
      });
      const page = await ctx.newPage();
      const errors = [];
      page.on('pageerror', error => errors.push(error.message));
      page.setDefaultTimeout(45000);
      const btn = name => page.getByRole('button', { name, exact: true }).filter({ visible: true });
      await page.goto(mobileOrigin, { waitUntil: 'domcontentloaded', timeout: 120000 });
      await btn('Get Started').click();
      await page.getByRole('radio', { name: copy.lang, exact: true }).click();
      await btn(copy.next).click();
      await page.getByRole('radio', { name: copy[role], exact: true }).click();
      await btn(copy.next).click();
      await page.getByTestId('phone-number').fill('9000000005');
      await btn(copy.send).click();
      await page.getByTestId('otp-code').fill('024681');
      await btn(copy.verify).click();
      const view = role === 'buyer' ? page : page.frameLocator('iframe[title="SWABHIMAAN Grower Dashboard"]');
      const dashboard = view.getByTestId(role === 'buyer' ? 'dashboard-deal-summary' : 'seller-dashboard');
      await dashboard.waitFor({ timeout: 45000 });
      const amount = view.getByTestId(role === 'buyer' ? 'dashboard-deal-value' : 'seller-deal-value');
      assert.equal((await amount.textContent()).trim(), role === 'buyer' ? '₹2,84,000' : '₹46,800');
      if (role === 'grower') {
        await view.getByTestId('seller-add-produce').getByText(copy.add, { exact: true }).waitFor();
        assert.equal(await dashboard.evaluate(el => el.ownerDocument.documentElement.lang), locale);
      } else await page.getByTestId('dashboard-browse').getByText(copy.browse, { exact: true }).waitFor();
      for (const width of widths) {
        await page.setViewportSize({ width, height: 844 });
        await page.waitForTimeout(100);
        const geometry = await amount.evaluate(el => {
          const doc = el.ownerDocument.documentElement;
          const rect = el.getBoundingClientRect();
          return { total: doc.scrollWidth, inner: doc.clientWidth, scroll: el.scrollWidth, client: el.clientWidth, left: rect.left, right: rect.right };
        });
        assert(geometry.total <= geometry.inner + 1, JSON.stringify(geometry));
        assert(geometry.scroll <= geometry.client + 1, JSON.stringify(geometry));
        assert(geometry.left >= 0 && geometry.right <= geometry.inner + 1, JSON.stringify(geometry));
        if (process.env.DASHBOARD_CAPTURE === '1') await page.screenshot({ path: resolve(out, role + '-' + locale + '-' + width + '.png'), timeout: 60000, animations: 'disabled' });
      }
      // Verify focus/activation of the same dashboard action without submitting any trade.
      if (role === 'buyer') {
        await page.getByTestId('dashboard-active-bids').focus();
        assert(await page.getByTestId('dashboard-active-bids').evaluate(el => el === document.activeElement));
        await page.keyboard.press('Enter');
        await page.getByTestId('dashboard-deal-summary').waitFor({ state: 'hidden' });
        // Heading and filters on My Bids should now be visible.
        await page.getByRole('button', { name: copy.home, exact: true }).last().click();
        await dashboard.waitFor();
      } else {
        const stockLink = view.getByTestId('seller-stock-link');
        await stockLink.focus();
        assert(await stockLink.evaluate(el => el === document.activeElement));
        await page.keyboard.press('Enter');
        await dashboard.waitFor({ state:'hidden' });
        const home = view.getByTestId('grower-nav-dashboard');
        await home.click();
        await dashboard.waitFor();
      }
      // Return to host profile and switch locale from the actual language settings.
      const next=locale==='ta'?'hi':'ta';
      if(role==='buyer') await page.getByTestId('market-profile').click();
      else await page.frameLocator('iframe[title="SWABHIMAAN Grower Dashboard"]').getByTestId('grower-embedded-profile').click();
      await page.getByTestId('profile-language').filter({visible:true}).click();
      await page.getByRole('radio',{name:locales[next].lang,exact:true}).click();
      await btn(locale==='en'?'Apply':locale==='ta'?'பயன்படுத்து':'लागू करें').click();
      await page.getByTestId('onboarding-back').filter({visible:true}).click();
      if(role==='grower'){
        await view.getByTestId('seller-add-produce').getByText(locales[next].add,{exact:true}).waitFor();
        assert.equal(await view.getByTestId('seller-dashboard').evaluate(el=>el.ownerDocument.documentElement.lang),next);
      } else {
        await page.getByTestId('dashboard-browse').getByText(locales[next].browse,{exact:true}).waitFor();
        await page.getByTestId('dashboard-browse').click();
        const label=next==='ta'?'தேடல் மற்றும் வடிகட்டிகள்':'खोज और फ़िल्टर';
        await page.getByLabel(label,{exact:true}).click();
        const applyFilters=page.getByTestId('apply-unit-filters');
        await applyFilters.waitFor();
        // The compact Tamil label retains a descriptive accessible name.
        assert.equal(await applyFilters.getAttribute('aria-label'),next==='ta'?'வடிகட்டிகளைப் பயன்படுத்து':'फ़िल्टर लागू करें');
        assert.equal((await applyFilters.textContent()).trim(),next==='ta'?'பயன்படுத்து':'फ़िल्टर लागू करें');
      }
      await page.reload();
      // The synthetic auth draft is intentionally in-memory, so test preference after reauthentication.
      await btn(next==='ta'?'உள்நுழைக':'साइन इन').click();
      await page.getByTestId('phone-number').fill('9000000005');
      await btn(locales[next].send).click();
      await page.getByTestId('otp-code').fill('024681');
      await btn(locales[next].verify).click();
      if(role==='grower'){
        await view.getByTestId('seller-add-produce').getByText(locales[next].add,{exact:true}).waitFor();
      }else await page.getByTestId('dashboard-browse').getByText(locales[next].browse,{exact:true}).waitFor();
      console.log('PASS persisted explicit language change and restart',role,locale,next);
      assert.deepEqual(errors, []);
      console.log('PASS',role,locale,'320/360/390/412, exact money, dashboard keyboard navigation, locale labels');
      await ctx.close();
    }
  }
} finally { await browser.close(); }
