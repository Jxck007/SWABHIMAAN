import assert from 'node:assert/strict';
import { mkdir, stat } from 'node:fs/promises';
import { extname, resolve, sep } from 'node:path';
import { chromium } from 'playwright-core';
const base='https://role-artwork.test';
const dir=resolve(process.env.ROLE_ARTWORK_DIST||'dist');
const out=resolve(process.env.ROLE_ARTWORK_RESULTS||'test-results/role-artwork');
await mkdir(out,{recursive:true});
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',args:['--no-sandbox']});
const cases=[
 ['en',320,'English','Continue',['Buyer','Grower','Both']],
 ['ta',360,'தமிழ்','தொடரவும்',['வாங்குபவர்','விவசாயி','இரண்டும்']],
 ['hi',390,'हिन्दी','जारी रखें',['खरीदार','उत्पादक','दोनों']]
];
try{
 for(const [locale,width,language,go,names] of cases){
  const ctx=await browser.newContext({viewport:{width,height:760},isMobile:true,hasTouch:true,reducedMotion:'reduce'});
  await ctx.route('**/*',async route=>{
   const url=new URL(route.request().url());
   if(url.origin!==base)return route.abort();
   const path=resolve(dir,'.'+decodeURIComponent(url.pathname));
   if(path!==dir&&!path.startsWith(dir+sep))return route.abort();
   for(const file of [path,path+'.html',resolve(path,'index.html')]){
    if(await stat(file).then(r=>r.isFile(),()=>false)){
     const mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.woff2':'font/woff2','.ttf':'font/ttf','.png':'image/png','.webp':'image/webp','.svg':'image/svg+xml','.json':'application/json'};
     return route.fulfill({path:file,contentType:mime[extname(file)]});
    }
   }
   return route.fulfill({status:404});
  });
  const p=await ctx.newPage();const errors=[];p.on('pageerror',e=>errors.push(e.message));
  const btn=name=>p.getByRole('button',{name,exact:true});
  const radio=name=>p.getByRole('radio',{name,exact:true});
  await p.goto(base,{waitUntil:'domcontentloaded'});
  await btn('Get Started').tap({timeout:60000});await radio(language).tap();await btn(go).tap();
  const illustrations=p.getByTestId('choice-trade-icon');
  assert.equal(await illustrations.count(),3);
  const images=await illustrations.evaluateAll(nodes=>nodes.map(n=>({width:n.getBoundingClientRect().width,height:n.getBoundingClientRect().height,src:n.querySelector('img')?.src||n.getAttribute('src')||getComputedStyle(n.querySelector('div')||n).backgroundImage})));
  assert.equal(new Set(images.map(i=>i.src)).size,3);
  for(const i of images)assert.ok(i.width>=41&&i.height>=41,'42dp art fits');
  assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),true);
  for(const name of names){
   const r=radio(name);const box=await r.boundingBox();assert.ok(box&&box.height>=44&&box.x>=0&&box.x+box.width<=width+1);
   await r.tap();assert.equal(await r.getAttribute('aria-checked'),'true');
  }
  assert.deepEqual(errors,[]);
  await p.screenshot({path:resolve(out,locale+'-'+width+'.png')});
  console.log('PASS',locale,width,'three distinct local illustrations and accessible role radios');
  await ctx.close();
 }
} finally{await browser.close()}
