// Notification rows open their event, can be deleted and restored, and drawers drag between sizes.
// REVIEW_MOBILE_DIST is an `expo export --dev` made with the approved fixtures.
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { resolve } from 'node:path';
import { launch, signIn } from './review-app-helper.mjs';

const out = resolve(process.env.PHASE4_SCREENSHOTS ?? 'test-results/phase4-notifications');
await mkdir(out, { recursive: true });
const browser = await launch();
const grower = { en: 'Grower', ta: 'விவசாயி', hi: 'उत्पादक' };

const drag = async (page, box, dx, dy) => {
  const x = box.x + box.width / 2, y = box.y + box.height / 2;
  await page.mouse.move(x, y); await page.mouse.down();
  await page.mouse.move(x + dx, y + dy, { steps: 12 }); await page.waitForTimeout(150); await page.mouse.up();
  await page.waitForTimeout(700);
};

try {
  for (const [locale, width] of [['en', 412], ['ta', 320], ['hi', 320]]) {
    const app = await signIn(browser, { locale, width, height: 844, scale: 2, reducedMotion: 'no-preference' }), { page, by, errors } = app;
    const shot = async label => { await page.waitForTimeout(700); await page.screenshot({ path: resolve(out, `${locale}-${width}-${label}.png`) }); assert(await app.fits(), label + ' fits the width'); };
    const rows = () => page.locator('[data-testid="notification-read"], [data-testid="notification-unread"]').filter({ visible: true });
    const openList = async () => { await by('market-notifications').tap(); await rows().first().waitFor(); await page.waitForTimeout(700); };
    const height = async () => Math.round((await by('app-bottom-sheet').boundingBox()).height);

    await openList();
    await shot('list');
    const grab = async () => { const sheet = await by('app-bottom-sheet').boundingBox(); return { x: sheet.x, y: sheet.y, width: sheet.width, height: 22 }; };
    const start = await height();
    await drag(page, await grab(), 0, -90);
    const tall = await height();
    assert(tall > start + 100, `drag up grows the sheet ${start} -> ${tall}`);
    await shot('list-tall');
    await drag(page, await grab(), 0, -90);
    assert(await height() >= 840, 'second drag reaches full screen');
    await drag(page, await grab(), 0, 90);
    await drag(page, await grab(), 0, 90);
    assert(Math.abs(await height() - start) < 4, 'drag down returns to the first size');

    await drag(page, await rows().first().boundingBox(), -110, 0);
    await by('swipe-delete').waitFor();
    assert.equal(await rows().count(), 2, 'a short swipe only shows Delete');
    await shot('swipe');
    await by('swipe-delete').tap();
    assert.equal(await rows().count(), 1);
    await shot('undo');
    await by('notification-undo').tap();
    assert.equal(await rows().count(), 2);
    await page.waitForTimeout(900);
    const box = await rows().first().boundingBox();
    await drag(page, { x: box.x + box.width - 60, y: box.y, width: 40, height: box.height }, -box.width * .75, 0);
    assert.equal(await rows().count(), 1, 'a full swipe deletes');
    await by('notification-undo').tap();

    await by('notification-edit').tap();
    await by('notification-delete').tap();
    assert.equal(await rows().count(), 1, 'the button deletes without a gesture');
    const stored = await page.evaluate(() => Object.entries(localStorage).find(([key]) => key.includes('buyer.notifications'))?.[1]);
    assert.equal(JSON.parse(stored).length, 1, 'the deletion is saved');
    await by('notification-undo').tap();

    await rows().first().click();
    await by('buyer-notification-list').waitFor({ state: 'hidden' }).catch(async () => { await by('notification-problem').waitFor(); });
    await shot('opened-bid');
    assert.equal(await page.getByTestId('buyer-notification-list').filter({ visible: true }).count(), 0, 'the row opens its bid');
    await page.keyboard.press('Escape'); await page.waitForTimeout(600);

    assert.deepEqual(errors, []);
    await app.ctx.close();
    console.log('PASS buyer notifications and sheet sizes', locale, width);
  }

  // A saved row whose bid has gone, opened from a fresh start.
  {
    const seeded = { newContext: async options => {
      const context = await browser.newContext(options);
      await context.addInitScript(() => localStorage.setItem('swabhimaan.buyer.notifications.v1', JSON.stringify([
        { id: 'gone', kind: 'counteroffer', type: 'counteroffer', entityId: 'bid-removed', destination: 'bid', workspace: 'buyer', title: 'Counteroffer Received', detail: 'Removed lot', time: '2d ago', at: 1, read: false }])));
      return context;
    } };
    const app = await signIn(seeded, { width: 320, scale: 2 }), { page, by } = app;
    await by('market-notifications').tap(); await by('notification-unread').waitFor(); await page.waitForTimeout(700);
    await by('notification-unread').click();
    await by('notification-problem').waitFor();
    assert.match(await by('notification-problem').textContent(), /no longer available/);
    await page.screenshot({ path: resolve(out, 'en-320-unavailable.png') });
    await app.ctx.close();
    console.log('PASS a missing destination says so');
  }

  const offer = await signIn(browser, { width: 412, scale: 2, reducedMotion: 'no-preference' });
  {
    const { page, by } = offer;
    await page.getByRole('button', { name: /^Market/ }).or(page.getByRole('tab', { name: /^Market/ })).filter({ visible: true }).first().tap();
    await page.locator('[data-testid^="lot-card-"]').filter({ visible: true }).first().waitFor();
    await page.waitForTimeout(800);
    await page.screenshot({ path: resolve(out, 'en-412-market.png') });
    await page.getByRole('button', { name: /make (an )?offer|place bid/i }).filter({ visible: true }).first().tap();
    await by('buyer-offer-sheet').waitFor(); await page.waitForTimeout(700);
    await page.getByLabel(/Offer price per/).filter({ visible: true }).fill('30');
    await page.screenshot({ path: resolve(out, 'en-412-offer.png') });
    const sheet = await by('app-bottom-sheet').boundingBox();
    await drag(page, { x: sheet.x, y: sheet.y, width: sheet.width, height: 22 }, 0, -90);
    const grown = await by('app-bottom-sheet').boundingBox();
    assert(grown.height >= sheet.height, 'the offer drawer can grow');
    assert.equal(await page.getByLabel(/Offer price per/).filter({ visible: true }).inputValue(), '30', 'the typed offer stays');
    await page.screenshot({ path: resolve(out, 'en-412-offer-tall.png') });
    assert.deepEqual(offer.errors, []);
    await offer.ctx.close();
    console.log('PASS quick offer drawer', Math.round(sheet.height), '->', Math.round(grown.height));
  }

  for (const [locale, width] of [['en', 412], ['ta', 320]]) {
    const app = await signIn(browser, { locale, width, role: grower[locale] }), { page } = app;
    const frame = page.frameLocator('iframe[title="SWABHIMAAN Grower Dashboard"]');
    await frame.getByTestId('seller-dashboard').waitFor({ timeout: 45000 });
    const sheet = frame.getByTestId('grower-notification-sheet');
    const rows = sheet.locator('[data-testid="notification-read"], [data-testid="notification-unread"]');
    await page.getByTestId('market-notifications').click(); await rows.first().waitFor(); await page.waitForTimeout(1000);
    await page.screenshot({ path: resolve(out, `grower-${locale}-${width}-list.png`) });
    const box = await rows.first().boundingBox();
    await drag(page, box, -110, 0);
    await sheet.getByTestId('swipe-delete').click();
    assert.equal(await rows.count(), 1);
    await page.screenshot({ path: resolve(out, `grower-${locale}-${width}-undo.png`) });
    await sheet.getByTestId('notification-undo').click();
    assert.equal(await rows.count(), 2);
    await sheet.getByTestId('notification-edit').click();
    await sheet.getByTestId('notification-delete').first().click();
    assert.equal(await rows.count(), 1);
    await sheet.getByTestId('notification-undo').click();
    await rows.first().click();
    await sheet.waitFor({ state: 'hidden' }).catch(async () => { await sheet.getByTestId('notification-problem').waitFor(); });
    await page.waitForTimeout(500);
    await page.screenshot({ path: resolve(out, `grower-${locale}-${width}-opened.png`) });
    assert.deepEqual(app.errors, []);
    await app.ctx.close();
    console.log('PASS grower notifications', locale, width);
  }
} finally { await browser.close(); }
