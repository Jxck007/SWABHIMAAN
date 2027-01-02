import { chromium } from '../../mobile/node_modules/playwright-core/index.mjs';
import { mkdir, stat, writeFile } from 'node:fs/promises';
import { resolve, extname, sep } from 'node:path';
import assert from 'node:assert/strict';
// The Grower Inventory page in its real build: empty, mixed, box-only and edge-case lots, in three languages, light and dark.
const root = resolve(process.env.GROWER_DIST ?? 'grower/dist'), out = resolve(process.env.GROWER_INVENTORY_EVIDENCE ?? 'evidence-inventory');
const origin = 'https://grower-inventory.invalid';
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.png': 'image/png', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.ttf': 'font/ttf' };
const locales = (process.env.INVENTORY_LOCALES ?? 'en,ta,hi').split(','), widths = (process.env.INVENTORY_WIDTHS ?? '320,360').split(',').map(Number);
const themes = (process.env.INVENTORY_THEMES ?? 'light,dark').split(',');
const shots = process.env.INVENTORY_SHOTS !== '0';
const longName = 'Extraordinarilylongheirloomvarietynamewithoutspaces';
await mkdir(out, { recursive: true });
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH, args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const rows = [];

// Scenarios rewrite the saved state that the page loads, starting from the seeded review data.
const scenarios = {
  seed: () => null,
  empty: state => ({ ...state, listings: state.listings.filter(l => !l.isOwnFarm), bids: [] }),
  edges: state => {
    const own = state.listings.filter(l => l.isOwnFarm);
    const [a, b, c, d] = own;
    const listings = state.listings.map(l => l.id === a.id ? { ...l, availableStockKg: 0, listedForBids: true }
      : l.id === b.id ? { ...l, listedForBids: false }
      : l.id === c.id ? { ...l, name: longName, pricePerUnit: 999999, availableStockKg: 999999 }
      : l.id === d.id ? { ...l, pendingStockUpdate: { availableStockKg: 650, pricePerUnit: 42 } } : l);
    const bids = state.bids.filter(x => x.listingId !== a.id && x.listingId !== b.id && x.listingId !== c.id);
    return { ...state, listings, bids };
  },
  boxes: state => ({ ...state, listings: state.listings.filter(l => !l.isOwnFarm).concat(state.listings.filter(l => l.isOwnFarm).slice(0, 2).map((l, i) => ({ ...l, unit: 'box', availableStockKg: 40 + i * 25 }))), bids: [] }),
};

try {
  for (const locale of locales) for (const width of widths) for (const theme of themes) for (const [name, change] of Object.entries(scenarios)) {
    const ctx = await browser.newContext({ viewport: { width, height: 780 }, isMobile: true, hasTouch: true, reducedMotion: 'reduce', colorScheme: theme });
    const errors = [];
    await ctx.route('**/*', async r => {
      const u = new URL(r.request().url());
      if (u.origin !== origin) return r.abort();
      const p = resolve(root, '.' + decodeURIComponent(u.pathname));
      if (p !== root && !p.startsWith(root + sep)) return r.abort();
      for (const f of [p, resolve(p, 'index.html')]) if (await stat(f).then(x => x.isFile(), () => false)) return r.fulfill({ path: f, contentType: types[extname(f)] });
      return r.fulfill({ status: 404 });
    });
    await ctx.addInitScript(theme => { document.addEventListener('DOMContentLoaded', () => { document.documentElement.dataset.theme = theme; }); }, theme);
    const page = await ctx.newPage();
    page.on('pageerror', e => errors.push(e.message));
    page.setDefaultTimeout(20000);
    await page.goto(`${origin}/?locale=${locale}`);
    await page.getByTestId('seller-dashboard').waitFor();
    const state = await page.evaluate(() => JSON.parse(localStorage.getItem('agriconnect_state_v1') ?? 'null'));
    const next = state && change(state);
    if (next) { await page.evaluate(s => localStorage.setItem('agriconnect_state_v1', JSON.stringify(s)), next); await page.reload(); await page.getByTestId('seller-dashboard').waitFor(); }
    await page.evaluate(theme => { document.documentElement.dataset.theme = theme; }, theme);
    await page.locator('nav button').nth(1).click();
    await page.getByTestId('grower-inventory').waitFor();
    await page.waitForTimeout(300);
    const tag = `${locale}-${width}-${theme}-${name}`;
    const check = await page.evaluate(() => {
      const main = document.querySelector('main');
      const text = main.innerText;
      const small = [...main.querySelectorAll('[data-testid=grower-inventory] button')].filter(b => b.getClientRects().length && b.getBoundingClientRect().height < 47.5).map(b => b.innerText || b.getAttribute('aria-label'));
      return { overflow: document.documentElement.scrollWidth > document.documentElement.clientWidth + 1 || main.scrollWidth > main.clientWidth + 1, zeroOffers: /\b0 (offers|ஏலங்கள்|बोलियाँ)/.test(text), zeroMoney: /₹0(?![\d,.])/.test(text), small };
    });
    assert(!check.overflow, `${tag}: horizontal overflow`);
    assert(!check.zeroOffers, `${tag}: shows 0 offers`);
    assert(!check.zeroMoney, `${tag}: shows ₹0`);
    assert.deepEqual(check.small, [], `${tag}: buttons under 48 px`);
    if (name === 'empty') {
      await page.getByTestId('inventory-empty').waitFor();
      assert.equal(await page.getByTestId('state-mascot-grower').count(), 1);
      assert.equal(await page.getByTestId('inventory-summary').count(), 0);
      assert.equal(await page.getByTestId('inventory-filters').count(), 0);
    } else {
      const chips = await page.locator('[data-testid^=inventory-filter-]').evaluateAll(els => els.map(el => el.innerText));
      assert(chips.every(label => !/\s0$/.test(label.trim())), `${tag}: a chip shows 0`);
    }
    if (name === 'edges') {
      assert.equal(await page.locator('[data-state=soldout]').count(), 1);
      assert.equal(await page.getByTestId('lot-queued').count(), 1);
      const long = page.locator('article h3', { hasText: longName });
      const box = await long.evaluate(el => ({ clipped: el.scrollWidth > el.clientWidth + 1 }));
      assert(!box.clipped, `${tag}: long name overflows`);
    }
    if (name === 'boxes') assert.equal(await page.getByTestId('stock-summary-kg').count(), 0, `${tag}: an empty kg row`);
    if (shots) await page.screenshot({ path: resolve(out, `${tag}.png`), fullPage: false });
    if (shots && name !== 'empty') {
      await page.locator('main article').first().scrollIntoViewIfNeeded();
      await page.screenshot({ path: resolve(out, `${tag}-cards.png`) });
      if (name === 'edges' || name === 'seed') {
        await page.evaluate(() => document.querySelector('main').scrollTo(0, document.querySelector('main').scrollHeight));
        await page.waitForTimeout(150);
        await page.screenshot({ path: resolve(out, `${tag}-cards-end.png`) });
      }
    }
    if (name === 'seed') {
      // Lot actions sheet, the update sheet with a change, and the unlist sheet.
      const listed = page.locator('article[data-state=listed]').first();
      await listed.getByTestId('lot-more').click();
      await page.getByTestId('lot-actions').waitFor();
      if (shots) { await page.waitForTimeout(250); await page.screenshot({ path: resolve(out, `${tag}-actions.png`) }); }
      await page.getByTestId('lot-action-unlist').click();
      const unlist = page.getByTestId('unlist-confirmation');
      await unlist.waitFor();
      assert(await page.getByTestId('confirm-unlist').isDisabled());
      await unlist.locator('button[aria-pressed]').first().click();
      assert(await page.getByTestId('confirm-unlist').isEnabled());
      if (shots) { await page.waitForTimeout(250); await page.screenshot({ path: resolve(out, `${tag}-unlist.png`) }); }
      await page.keyboard.press('Escape');
      await unlist.waitFor({ state: 'detached' });
      await listed.getByTestId('lot-main-action').click();
      const sheet = page.getByTestId('update-stock-sheet');
      await sheet.waitFor();
      assert(await page.getByTestId('stock-save').isDisabled(), `${tag}: save enabled with no change`);
      await page.getByTestId(`stock-quick-${(await sheet.locator('[data-testid^=stock-quick-]').first().getAttribute('data-testid')).split('-').pop()}`).click();
      await page.getByTestId('stock-change-preview').waitFor();
      assert(await page.getByTestId('stock-save').isEnabled());
      if (shots) { await page.waitForTimeout(250); await page.screenshot({ path: resolve(out, `${tag}-update.png`) }); }
      await page.getByTestId('stock-save').click();
      await sheet.waitFor({ state: 'detached' });
    }
    assert.deepEqual(errors, [], `${tag}: page errors`);
    rows.push({ tag, ...check });
    await ctx.close();
    console.log('PASS', tag);
  }
} finally {
  await browser.close();
  await writeFile(resolve(out, 'metrics.json'), JSON.stringify(rows, null, 2));
}
