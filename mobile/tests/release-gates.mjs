import assert from 'node:assert/strict';
import { stat } from 'node:fs/promises';
import { extname, resolve } from 'node:path';
import { chromium } from 'playwright-core';

const dir = resolve(process.env.RELEASE_STATIC_DIR ?? 'dist');
const base = 'http://127.0.0.1:18940';
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || '/usr/bin/chromium', args: ['--no-sandbox'] });
const context = await browser.newContext({reducedMotion:'reduce'});
await context.route(base+'/**', async route => {
  const path = resolve(dir,'.'+new URL(route.request().url()).pathname);
  for (const file of [path,path+'.html',resolve(path,'index.html')]) {
    if (await stat(file).then(r=>r.isFile(),()=>false)) {
      const contentType = ({'.html':'text/html','.js':'text/javascript','.css':'text/css','.ttf':'font/ttf','.png':'image/png'})[extname(file)];
      return route.fulfill({path:file,contentType});
    }
  }
  return route.fulfill({status:404});
});
const page = await context.newPage();
try {
  for (const path of ['/market','/setup/business','/setup/aadhaar','/setup/verify-business']) {
    await page.goto(base+path,{waitUntil:'domcontentloaded'});
    await page.getByRole('button',{name:'Sign In',exact:true}).waitFor();
    assert.equal(await page.locator('input').count(),0);
    assert.equal(await page.getByTestId('sample-welcome-note').count(),0,'Production must not expose sample welcome UI');
  }
  await page.getByRole('button',{name:'Sign In',exact:true}).click();
  await page.getByTestId('phone-number').fill('9000000005');
  assert(await page.getByRole('button',{name:'Send OTP',exact:true}).isDisabled());
  assert.equal(await page.getByTestId('sample-access-note').count(),0,'Production must not expose sample access UI');
  console.log('PASS release fails closed even when dev flag was set at build time');
} finally { await browser.close(); }
