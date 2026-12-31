import { chromium } from '../../mobile/node_modules/playwright-core/index.mjs';
import { mkdir,stat } from 'node:fs/promises';
import { resolve,extname,sep } from 'node:path';
import assert from 'node:assert/strict';
const stage=process.argv[2]??'after';
const root=resolve(process.env.GROWER_DIST??'grower/dist');
const out=resolve(process.env.GROWER_PHASE5_SCREENSHOTS??'grower-phase5-results',stage); await mkdir(out,{recursive:true});
const origin='https://grower-test.invalid';
const types={'.html':'text/html','.js':'text/javascript','.css':'text/css','.webp':'image/webp','.jpg':'image/jpeg','.png':'image/png','.svg':'image/svg+xml','.ttf':'font/ttf'};
const copy={en:{update:'Update Stock',counter:'Counter',accept:'Accept',reject:'Reject'},ta:{update:'இருப்பைப் புதுப்பி',counter:'எதிர் விலை',accept:'ஏற்கவும்',reject:'நிராகரி'},hi:{update:'स्टॉक अपडेट करें',counter:'नई दर दें',accept:'स्वीकारें',reject:'अस्वीकारें'}};
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH??'/usr/bin/chromium',args:['--no-sandbox','--disable-dev-shm-usage']});
const rows=[];
try {for(const [locale,c] of Object.entries(copy)) for(const [width,height] of [[320,568],[360,800],[390,844],[430,932]]){
 const ctx=await browser.newContext({viewport:{width,height},isMobile:true,hasTouch:true,reducedMotion:'reduce'});
 await ctx.route('**/*',async r=>{const u=new URL(r.request().url());if(u.origin!==origin)return r.abort();assert.equal(r.request().method(),'GET');const path=resolve(root,'.'+decodeURIComponent(u.pathname));if(path!==root&&!path.startsWith(root+sep))return r.abort();for(const f of [path,resolve(path,'index.html')])if(await stat(f).then(x=>x.isFile(),()=>false))return r.fulfill({path:f,contentType:types[extname(f)]});return r.fulfill({status:404});});
 const p=await ctx.newPage();const errors=[];p.on('pageerror',e=>errors.push(e.message));p.setDefaultTimeout(7000);
 const grab=async(name)=>{await p.waitForTimeout(40);const geometry=await p.evaluate(()=>({page:document.documentElement.scrollWidth,viewport:document.documentElement.clientWidth,dialogs:[...document.querySelectorAll('[role=dialog]')].filter(x=>x.getBoundingClientRect().width>0).map(x=>({w:x.clientWidth,scroll:x.scrollWidth,rect:x.getBoundingClientRect().toJSON(),scrolls:[...x.querySelectorAll('form,.overflow-y-auto')].map(y=>({w:y.clientWidth,s:y.scrollWidth}))})),fields:[...document.querySelectorAll('input:not([type=hidden]):not([type=file]),select')].filter(x=>x.getBoundingClientRect().width>0).map(x=>({id:x.id,left:x.getBoundingClientRect().left,right:x.getBoundingClientRect().right,w:x.getBoundingClientRect().width}))}));rows.push({stage,locale,width,name,geometry});await p.screenshot({path:resolve(out,locale+'-'+width+'-'+name+'.png')});if(stage==='after'){assert(geometry.page<=geometry.viewport+1,JSON.stringify(geometry));for(const d of geometry.dialogs){assert(d.scroll<=d.w+1,JSON.stringify(d));assert(d.rect.x>=-1&&d.rect.right<=width+1,JSON.stringify(d));for(const f of d.scrolls)assert(f.s<=f.w+1,JSON.stringify(f));}for(const f of geometry.fields)assert(f.left>=-1&&f.right<=width+1,JSON.stringify(f));}};
 const dialog=p.getByRole('dialog');
 await p.goto(origin+'/?locale='+locale);await p.getByTestId('seller-dashboard').waitFor();await grab('dashboard');
 await p.getByTestId('seller-add-produce').click();await dialog.waitFor();await grab('add');
 await p.locator('#unit-select').selectOption('box');await p.locator('#available-stock').fill('3');assert.equal(await p.locator('#available-stock').inputValue(),'3');await p.locator('#available-stock').fill('12.5');await grab('add-decimal');if(stage==='after'){assert.equal(await p.locator('#available-stock').getAttribute('aria-invalid'),'true');assert(await dialog.locator('button[type=submit]').isDisabled());}
 await p.keyboard.press('Escape');await dialog.waitFor({state:'hidden'});
 await p.locator('nav button').nth(1).click();await grab('stock');await p.getByRole('button',{name:c.update,exact:true}).first().click();await dialog.waitFor();await grab('stock-update');await p.keyboard.press('Escape');await dialog.waitFor({state:'hidden'});
 await p.locator('nav button').nth(2).click();await grab('bids');await p.locator('article').first().getByRole('button').first().click();await dialog.waitFor();await grab('bid-detail');await p.keyboard.press('Escape');if(stage==='after')await dialog.waitFor({state:'hidden'});else if(await dialog.isVisible())await dialog.locator('button').first().click();
 await p.locator('article').first().getByRole('button').first().click();await dialog.getByRole('button',{name:c.counter,exact:true}).click();await dialog.waitFor();await grab('counter');await p.locator('#counter-rate-input').fill('12.5');await grab('counter-decimal');if(stage==='after'){assert.equal(await p.locator('#counter-rate-input').getAttribute('aria-invalid'),'true');assert(await dialog.getByRole('button',{name:{en:'Send Counteroffer',ta:'எதிர் விலை அனுப்பு',hi:'नई दर भेजें'}[locale],exact:true}).isDisabled());}
 await p.keyboard.press('Escape');await dialog.waitFor({state:'hidden'});
 assert.deepEqual(errors,[]);console.log('PASS',stage,locale,width);await ctx.close();
 }}finally{await browser.close();await import('node:fs/promises').then(fs=>fs.writeFile(resolve(out,'metrics.json'),JSON.stringify(rows,null,2)))}
