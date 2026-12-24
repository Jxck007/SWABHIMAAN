import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';
import { mkdir, stat } from 'node:fs/promises';
import { resolve, extname, sep } from 'node:path';

const mobileRoot = resolve(process.env.DASHBOARD_MOBILE_DIST ?? 'dashboard-test-dist');
const growerRoot = resolve(process.env.DASHBOARD_GROWER_DIST ?? '../grower/dist');
const out = resolve(process.env.NOTIFICATION_SCREENSHOTS ?? 'notification-test-results');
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
const notificationCopy={
 en:{title:'Notifications',close:'Close',markRead:'Mark all as read',unread:'Unread'},
 ta:{title:'அறிவிப்புகள்',close:'மூடு',markRead:'அனைத்தையும் படித்ததாகக் குறி',unread:'படிக்காதது'},
 hi:{title:'सूचनाएँ',close:'बंद करें',markRead:'सभी को पढ़ा हुआ चिह्नित करें',unread:'अपठित'},
};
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

      const c=notificationCopy[locale];
      const bell=role==='buyer' ? page.getByTestId('market-notifications') : view.getByRole('button',{name:c.title,exact:true});
      const sheet=view.getByTestId(role==='buyer'?'app-bottom-sheet':'grower-notification-sheet');
      const mark=sheet.getByRole('button',{name:c.markRead,exact:true}),close=sheet.getByRole('button',{name:c.close,exact:true});
      for(const width of widths){
        await page.setViewportSize({width,height:844}); await bell.click(); await sheet.waitFor();
        const g=await sheet.evaluate(e=>{const r=e.getBoundingClientRect(),v=e.ownerDocument.defaultView;return {x:r.x,right:r.right,y:r.y,bottom:r.bottom,h:r.height,w:r.width,viewport:v.innerHeight,viewportWidth:v.innerWidth,scroll:e.scrollWidth,client:e.clientWidth}});
        assert(Math.abs(g.bottom-g.viewport)<=2, 'bottom anchored: '+JSON.stringify(g));
        assert(Math.abs(g.h-g.viewport*.62)<8,'same sheet height: '+JSON.stringify(g));
        assert(g.x>=-1&&g.right<=g.viewportWidth+1&&g.scroll<=g.client+1,'no horizontal overflow '+JSON.stringify(g));
        const target=await close.boundingBox();assert(target.width>=44&&target.height>=44,'close touch target');
        const markTarget=await mark.boundingBox();assert(markTarget.width>=44&&markTarget.height>=44,'mark-read touch target');
        await sheet.getByText(c.unread,{exact:true}).waitFor();
        if(process.env.NOTIFICATION_CAPTURE==='1') await page.screenshot({path:resolve(out,role+'-'+locale+'-'+width+'.png'),animations:'disabled'});
        await close.click(); await sheet.waitFor({state:'hidden'});
        await bell.click(); await sheet.waitFor();
        await page.keyboard.press('Escape'); await sheet.waitFor({state:'hidden'});
        console.log('PASS notification bottom geometry/localization/dismissal',role,locale,width);
      }
      await bell.click(); await sheet.waitFor(); await mark.click(); await mark.waitFor({state:'hidden'});
      assert.equal(await sheet.getByTestId('notification-unread').count(),0);
      assert(await sheet.getByTestId('notification-read').count()>=1);
      await close.click(); await sheet.waitFor({state:'hidden'});
      await bell.click(); await sheet.waitFor(); assert.equal(await mark.count(),0);
      await page.mouse.click(10,10); await sheet.waitFor({state:'hidden'});
      assert.deepEqual(errors,[]);
      await ctx.close();
    }
  }
} finally { await browser.close(); }
