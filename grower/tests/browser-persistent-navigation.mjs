import assert from 'node:assert/strict';
import {mkdir,stat,writeFile} from 'node:fs/promises';
import {resolve,extname,sep} from 'node:path';
import {chromium} from '../../mobile/node_modules/playwright-core/index.mjs';

const root=resolve(process.env.GROWER_DIST??'grower/dist');
const out=resolve(process.env.GROWER_NAV_EVIDENCE??'evidence-navigation');
const baseline=process.env.GROWER_NAV_BASELINE==='1';
const origin='https://grower-nav-review.invalid';
const mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.woff2':'font/woff2','.png':'image/png','.jpg':'image/jpeg','.webp':'image/webp','.svg':'image/svg+xml'};
await mkdir(out,{recursive:true});
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox','--disable-dev-shm-usage']});
const rows=[];
try{
 for(const [width,height] of [[320,568],[360,800],[390,844],[539,591]]){
  const ctx=await browser.newContext({viewport:{width,height},isMobile:true,hasTouch:true,reducedMotion:'reduce'});
  await ctx.route('**/*',async r=>{const u=new URL(r.request().url());assert.equal(r.request().method(),'GET');if(u.origin!==origin)return r.abort();const path=resolve(root,'.'+decodeURIComponent(u.pathname));if(path!==root&&!path.startsWith(root+sep))return r.abort();for(const file of [path,resolve(path,'index.html')])if(await stat(file).then(x=>x.isFile(),()=>false))return r.fulfill({path:file,contentType:mime[extname(file)]});return r.fulfill({status:404});});
  const page=await ctx.newPage();page.setDefaultTimeout(30000);
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto(origin+'/?locale=en');await page.getByTestId('seller-dashboard').waitFor();
  const nav=page.getByRole('navigation',{name:'Primary navigation'}),stock=page.getByTestId('grower-nav-stock'),bids=page.getByTestId('grower-nav-bids');
  const main=page.locator('main');
  const metrics=()=>nav.evaluate(el=>{const doc=el.ownerDocument,b=el.getBoundingClientRect(),m=doc.querySelector('main'),v=doc.documentElement,bid=el.querySelector('[data-testid="grower-nav-bids"]'),r=bid.getBoundingClientRect(),hit=doc.elementFromPoint(r.x+r.width/2,r.y+r.height/2);return {top:b.top,bottom:b.bottom,height:b.height,viewportHeight:v.clientHeight,viewportWidth:v.clientWidth,documentHeight:v.scrollHeight,documentWidth:v.scrollWidth,docScroll:doc.scrollingElement.scrollTop,mainScroll:m.scrollTop,mainHeight:m.clientHeight,mainContentHeight:m.scrollHeight,bidInViewport:r.bottom<=v.clientHeight+1&&r.top>=0,bidHit:!!hit&&bid.contains(hit)};});
  const assertBar=m=>{assert(m.top>=0&&m.bottom<=m.viewportHeight+1&&m.height>=50);assert(m.bidInViewport&&m.bidHit);assert(m.documentWidth<=m.viewportWidth+1);if(!baseline)assert(m.documentHeight<=m.viewportHeight+1);};
  await stock.click();await page.getByRole('heading',{name:'Inventory',exact:true}).waitFor();
  const top=await metrics();assertBar(top);await page.screenshot({path:resolve(out,`${width}-stock-top.png`)});
  // Click the actual visible navigation before scrolling. No locator-induced scroll.
  const clickBid=async()=>{const b=await bids.boundingBox();assert(b&&b.y>=0&&b.y+b.height<=height+1);await page.mouse.click(b.x+b.width/2,b.y+b.height/2);await page.getByTestId('grower-bid-filters').waitFor();};
  await clickBid();await stock.click();await page.getByRole('heading',{name:'Inventory',exact:true}).waitFor();
  await page.mouse.move(width/2,Math.min(height-100,350));await page.mouse.wheel(0,500);await page.waitForFunction(()=>document.querySelector('main').scrollTop>0||document.scrollingElement.scrollTop>0);
  const middle=await metrics();assertBar(middle);assert(middle.mainScroll>0||middle.docScroll>0);await page.screenshot({path:resolve(out,`${width}-stock-scrolled.png`)});
  await page.mouse.wheel(0,10000);await page.waitForFunction(()=>{const m=document.querySelector('main'),d=document.scrollingElement;return m.scrollTop>0?m.scrollTop+m.clientHeight>=m.scrollHeight-3:d.scrollTop+d.clientHeight>=d.scrollHeight-3;});
  const bottom=await metrics();assertBar(bottom);await page.screenshot({path:resolve(out,`${width}-stock-bottom.png`)});
  await clickBid();await stock.click();await page.getByRole('heading',{name:'Inventory',exact:true}).waitFor();
  const returned=await metrics();assert(returned.mainScroll===0&&returned.docScroll===0);
  await page.getByRole('button',{name:'Add Produce',exact:true}).click();const dialog=page.getByRole('dialog');await dialog.waitFor();
  // At the nav position the sheet/backdrop, not a background tab, must receive input.
  const covered=await metrics();assert.equal(covered.bidHit,false);
  await page.screenshot({path:resolve(out,`${width}-stock-add-sheet.png`)});
  await dialog.getByRole('button',{name:'Close modal',exact:true}).click();await dialog.waitFor({state:'hidden'});assertBar(await metrics());
  await bids.press('Enter');await page.getByTestId('grower-bid-filters').waitFor();
  assert.deepEqual(errors,[]);rows.push({width,height,top,middle,bottom,returned,overlayBlocked:!covered.bidHit,keyboardNavigation:true});
  await ctx.close();console.log('PASS',width,height,'visible Bids at top/mid/bottom, click, keyboard and drawer guards');
 }
}finally{await browser.close();await writeFile(resolve(out,'metrics.json'),JSON.stringify(rows,null,2));}
