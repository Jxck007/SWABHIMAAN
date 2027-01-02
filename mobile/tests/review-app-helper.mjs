// Opens the fixture export (see android-review-release.yml) as a signed-in reviewer. No request leaves the browser
// unless a test serves it. The phone, business and Aadhaar details here are synthetic.
import { readFile, stat } from 'node:fs/promises';
import { extname, resolve, sep } from 'node:path';
import { chromium } from 'playwright-core';

const mobileRoot = resolve(process.env.REVIEW_MOBILE_DIST ?? 'dashboard-test-dist');
const growerRoot = resolve(process.env.REVIEW_GROWER_DIST ?? '../grower/dist');
export const origin = 'https://mobile-dashboard-test.invalid';
const roots = { [origin]: mobileRoot, 'https://grower-dashboard-test.invalid': growerRoot };
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.ttf': 'font/ttf', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.json': 'application/json' };
export const words = {
  en: { lang: 'English', next: 'Continue', buyer: 'Buyer', send: 'Send OTP', verify: 'Verify' },
  ta: { lang: 'தமிழ்', next: 'தொடரவும்', buyer: 'வாங்குபவர்', send: 'குறியீட்டை அனுப்பு', verify: 'சரிபார்' },
  hi: { lang: 'हिन्दी', next: 'जारी रखें', buyer: 'खरीदार', send: 'कोड भेजें', verify: 'पुष्टि करें' },
};
export const launch = () => chromium.launch({ executablePath: process.env.CHROMIUM_PATH || '/usr/bin/chromium',
  args: ['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--disable-dev-shm-usage'] });

export async function signIn(browser, { locale = 'en', width = 412, height = 844, reducedMotion = 'reduce', identity = 'approved', googleKey = '', scale = 1, serve, context = {}, role } = {}) {
  const ctx = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: scale, isMobile: true, hasTouch: true, reducedMotion,
    userAgent: 'Mozilla/5.0 (Linux; Android 14; Pixel 7) AppleWebKit/537.36 Chrome/130 Mobile Safari/537.36', ...context });
  const outside = [];
  const serveFiles = target => target.route('**/*', async route => {
    const url = new URL(route.request().url());
    const root = roots[url.origin];
    if (!root) {
      outside.push(url.href);
      return serve ? serve(route, url) : route.abort();
    }
    const path = resolve(root, '.' + decodeURIComponent(url.pathname));
    if (path !== root && !path.startsWith(root + sep)) return route.abort();
    for (const file of [path, path + '.html', resolve(path, 'index.html')]) {
      if (!await stat(file).then(x => x.isFile(), () => false)) continue;
      if ((identity !== 'approved' || googleKey) && root === mobileRoot && file.endsWith('.js')) {
        // One export covers every provider answer: change only the inlined environment values.
        const body = (await readFile(file, 'utf8')).replace(/(IDENTITY_TEST_FIXTURE": \{ enumerable: true, value: ")approved" \},/,
          `$1${identity}" },` + (googleKey && `"EXPO_PUBLIC_GOOGLE_MAPS_KEY": { enumerable: true, value: "${googleKey}" },`));
        return route.fulfill({ body, contentType: types['.js'] });
      }
      return route.fulfill({ path: file, contentType: types[extname(file)] });
    }
    return route.fulfill({ status: 404 });
  });
  await serveFiles(ctx);
  const page = await ctx.newPage();
  page.setDefaultTimeout(20000);
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  // Counts every full success celebration, even one that is gone before the test looks.
  await page.addInitScript(() => {
    window.celebrations = [];
    const seen = new WeakSet();
    new MutationObserver(() => document.querySelectorAll('[data-testid="verify-success"]').forEach(node => {
      if (seen.has(node)) return;
      seen.add(node);
      window.celebrations.push(node.closest('[data-testid="verify-overlay"]')?.textContent ?? '');
    })).observe(document, { subtree: true, childList: true });
  });
  const by = id => page.getByTestId(id).filter({ visible: true }).first();
  const btn = name => page.getByRole('button', { name, exact: true }).filter({ visible: true });
  const c = words[locale];
  await page.goto(origin, { waitUntil: 'domcontentloaded' });
  await btn('Get Started').tap();
  await page.waitForTimeout(700);
  await page.getByRole('radio', { name: c.lang, exact: true }).tap();
  await btn(c.next).tap();
  await page.getByRole('radio', { name: role ?? c.buyer, exact: true }).filter({ visible: true }).tap();
  await btn(c.next).tap();
  await by('phone-number').waitFor();
  await page.waitForTimeout(500);
  await by('phone-number').fill('9000000005');
  await btn(c.send).tap();
  await by('otp-code').fill('024681');
  // A later version checks a complete code by itself; tapping Verify is only needed without that.
  await btn(c.verify).tap({ timeout: 700 }).catch(() => {});
  await by('market-profile').waitFor();
  await page.waitForTimeout(500);
  const fits = () => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1);
  return { ctx, serve: serveFiles, page, by, btn, errors, outside, fits, celebrations: () => page.evaluate(() => window.celebrations) };
}
