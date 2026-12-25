import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';
import { mkdir, stat, writeFile } from 'node:fs/promises';
import { resolve, extname, sep } from 'node:path';

const origin='https://harvest-theme.test';
const roots={before:resolve(process.env.HARVEST_BASELINE_GROWER ?? '../../swabhimaan-phase5-grower/grower-baseline-dist'),after:resolve(process.env.HARVEST_FINAL_GROWER ?? '../grower/dist')};
const out=resolve(process.env.HARVEST_EVIDENCE ?? '../quality-evidence/theme');
await mkdir(out,{recursive:true});
const types={'.html':'text/html','.js':'application/javascript','.css':'text/css','.webp':'image/webp','.jpg':'image/jpeg','.png':'image/png','.svg':'image/svg+xml','.ttf':'font/ttf','.woff2':'font/woff2'};
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH??'/usr/bin/chromium',args:['--no-sandbox','--disable-dev-shm-usage','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
const results=[];
try{
  for(const [phase,root] of Object.entries(roots)){
    if(!await stat(root).then(s=>s.isDirectory(),()=>false)) throw new Error('Missing '+phase+' build');
    for(const locale of ['en','ta','hi']){
      for(const viewport of [{width:320,height:568},{width:390,height:844}]){
        const context=await browser.newContext({viewport,isMobile:true,hasTouch:true,reducedMotion:'reduce'});
        const external=new Set(), errors=[];
        await context.route('**/*',async route=>{
          const url=new URL(route.request().url());
          if(url.origin!==origin){external.add(url.origin);return route.abort();}
          assert.equal(route.request().method(),'GET');
          const path=resolve(root,'.'+decodeURIComponent(url.pathname));
          if(path!==root&&!path.startsWith(root+sep))return route.abort();
          for(const file of [path,resolve(path,'index.html')]){
            if(await stat(file).then(x=>x.isFile(),()=>false))return route.fulfill({path:file,contentType:types[extname(file)]??'application/octet-stream'});
          }
          return route.fulfill({status:404});
        });
        const page=await context.newPage(); page.on('pageerror',e=>errors.push(e.message));
        await page.goto(origin+'/?locale='+locale,{waitUntil:'domcontentloaded'});
        await page.getByTestId('seller-dashboard').waitFor({timeout:20000});
        await page.evaluate(()=>document.fonts.ready);
        const evidence=await page.evaluate(()=>{
          const body=getComputedStyle(document.body);
          const fonts=Array.from(document.fonts).map(f=>({family:f.family,status:f.status,weight:f.weight}));
          return {language:document.documentElement.lang,background:body.backgroundColor,color:body.color,fontFamily:body.fontFamily,fonts,
            width:{inner:innerWidth,scroll:document.documentElement.scrollWidth},
            timingMs:{dcl:Math.round(performance.getEntriesByType('navigation')[0]?.domContentLoadedEventEnd??0)},
          };
        });
        assert.equal(evidence.language,locale);
        if(phase==='after'){
          assert.equal(evidence.background,'rgb(248, 248, 243)');
          assert.equal(evidence.color,'rgb(23, 37, 30)');
          assert.equal(external.size,0,'Fonts and assets must not request external network');
          assert.ok(evidence.width.scroll<=evidence.width.inner+1,'No page horizontal overflow');
          const family=locale==='ta'?'Noto Sans Tamil':locale==='hi'?'Noto Sans Devanagari':'Noto Sans';
          assert.ok(evidence.fonts.some(f=>f.family.includes(family)&&f.status==='loaded'),'local font loaded');
        }
        assert.deepEqual(errors,[]);
        await page.screenshot({path:resolve(out,`${phase}-${locale}-${viewport.width}x${viewport.height}.png`)});
        results.push({phase,locale,viewport,...evidence,external:[...external],errors});
        console.log('PASS',phase,locale,viewport.width,evidence.background,evidence.fonts.filter(f=>f.status==='loaded').map(f=>f.family).join(','));
        await context.close();
      }
    }
  }
}finally{await browser.close();await writeFile(resolve(out,'theme-results.json'),JSON.stringify(results,null,2));}
