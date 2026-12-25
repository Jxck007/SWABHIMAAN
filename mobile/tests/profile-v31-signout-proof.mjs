import {chromium} from 'playwright-core';
import assert from 'node:assert/strict';
import {resolve,extname,sep} from 'node:path';
import {mkdir,stat,writeFile} from 'node:fs/promises';
const origin='https://swabhimaan-phone-review.bigbeak5.chatgpt.site',root=resolve(process.env.REVIEW_SITE_DIST??'../../swa-v31-review-final/review-dist'),out=resolve('../quality-evidence-v31/profile-final');await mkdir(out,{recursive:true});
const mime={'.html':'text/html','.js':'application/javascript','.css':'text/css','.ttf':'font/ttf','.woff2':'font/woff2','.png':'image/png','.jpg':'image/jpeg','.webp':'image/webp','.svg':'image/svg+xml','.json':'application/json'};
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox','--disable-dev-shm-usage']});
const rows=[];
try{for(const [locale,label,cancel] of [['en','Sign out','Cancel'],['ta','வெளியேறு','ரத்து'],['hi','साइन आउट','रद्द करें']]){
const ctx=await browser.newContext({viewport:{width:320,height:568},isMobile:true,hasTouch:true,reducedMotion:'reduce'});const errors=[],writes=[];await ctx.route('**/*',async route=>{const u=new URL(route.request().url());if(u.origin!==origin||route.request().method()!=='GET'){writes.push(u.pathname);return route.abort();}const path=resolve(root,'.'+decodeURIComponent(u.pathname));if(path!==root&&!path.startsWith(root+sep))return route.abort();for(const f of [path,path+'.html',resolve(path,'index.html')])if(await stat(f).then(x=>x.isFile(),()=>false))return route.fulfill({path:f,contentType:mime[extname(f)]??'application/octet-stream'});return route.fulfill({status:404});});
const p=await ctx.newPage();p.setDefaultTimeout(30000);p.on('pageerror',e=>errors.push(e.message));await p.goto(origin+'/grower-dashboard/?locale='+locale);await p.getByTestId('seller-dashboard').waitFor();await p.locator('#standalone-sample-access-dismiss').click();
await p.getByTestId('grower-embedded-profile').click();await p.getByRole('button',{name:label,exact:true}).click();
const d=p.getByRole('dialog'),danger=d.getByRole('button',{name:label,exact:true}),safe=d.getByRole('button',{name:cancel,exact:true});
const color=await danger.evaluate(el=>getComputedStyle(el).backgroundColor);const focused=await safe.evaluate(el=>el===document.activeElement);
assert.equal(color,'rgb(157, 47, 38)');assert(focused);await p.screenshot({path:resolve(out,locale+'-signout.png')});await safe.click();await d.waitFor({state:'hidden'});assert.deepEqual(errors,[]);assert.deepEqual(writes,[]);
rows.push({locale,color,safeFocus:focused,cancel:true,errors,writes});await ctx.close();}
}finally{await browser.close();await writeFile(resolve(out,'signout-results.json'),JSON.stringify(rows,null,2));}console.log('PASS',rows.length,'locale signout danger contrast, default safe focus and cancellation');
