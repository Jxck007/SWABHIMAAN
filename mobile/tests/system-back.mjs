import assert from 'node:assert/strict';
import {stat,mkdir} from 'node:fs/promises';
import {resolve,extname,sep} from 'node:path';
import {chromium} from 'playwright-core';
const root=resolve(process.env.REVIEW_SITE_DIST);
const out=resolve(process.env.REVIEW_EVIDENCE??'system-back-evidence');
await mkdir(out,{recursive:true});
const host='https://swabhimaan-phone-review.bigbeak5.chatgpt.site';
const mime={'.html':'text/html','.js':'application/javascript','.css':'text/css','.ttf':'font/ttf','.woff2':'font/woff2','.png':'image/png','.jpg':'image/jpeg','.webp':'image/webp','.svg':'image/svg+xml','.json':'application/json'};
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox','--disable-dev-shm-usage']});
try{
 for(const role of ['Buyer','Grower']){
  const ctx=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,reducedMotion:'reduce'});
  await ctx.route('**/*',async route=>{
    const u=new URL(route.request().url());if(u.origin!==host||route.request().method()!=='GET')return route.abort();
    const path=resolve(root,'.'+decodeURIComponent(u.pathname));if(path!==root&&!path.startsWith(root+sep))return route.abort();
    for(const f of [path,path+'.html',resolve(path,'index.html')])if(await stat(f).then(x=>x.isFile(),()=>false))return route.fulfill({path:f,contentType:mime[extname(f)]});
    return route.fulfill({status:404});
  });
  const p=await ctx.newPage();p.setDefaultTimeout(45000);const errors=[];p.on('pageerror',e=>errors.push(e.message));
  const by=id=>p.getByTestId(id).filter({visible:true});const btn=name=>p.getByRole('button',{name,exact:true}).filter({visible:true});
  const back=()=>p.goBack({waitUntil:'domcontentloaded'});
  const assertSignedIn=async()=>{assert.equal(await by('phone-number').count(),0);assert.equal(await by('otp-code').count(),0);assert(!p.url().includes('/auth/'));};
  await p.goto(host,{waitUntil:'domcontentloaded'});await btn('Get Started').click();await p.getByRole('radio',{name:'English'}).click();await btn('Continue').click();await p.getByRole('radio',{name:role,exact:true}).click();await btn('Continue').click();
  await by('phone-number').fill('9000000005');await btn('Continue').click();await by('otp-code').fill('024681');await btn('Verify OTP').click();
  if(role==='Buyer'){
   await by('dashboard-browse').waitFor();await btn('Browse market').click();await by('lot-card-lot-onions').click();await by('lot-preview-sheet').waitFor();
   await by('lot-preview-details').click();await by('buyer-lot-detail-gallery').waitFor();await back();await by('lot-preview-sheet').waitFor();
   await back();await by('lot-card-lot-onions').waitFor();await by('lot-preview-sheet').waitFor({state:'hidden'});
   await back();await by('dashboard-browse').waitFor();await assertSignedIn();
   await by('market-profile').click();await by('profile-security').click();await by('account-security-sheet').waitFor();
   await back();await by('account-security-sheet').waitFor({state:'hidden'});await by('profile-experience').waitFor();
   await back();await by('dashboard-browse').waitFor();await assertSignedIn();
  }else{
   const f=p.frameLocator('iframe[title="SWABHIMAAN Grower Dashboard"]');
   await f.getByTestId('seller-dashboard').waitFor();await f.getByTestId('grower-nav-stock').click();
   await f.getByRole('heading',{name:'Inventory & Stock'}).waitFor();await f.getByRole('button',{name:'Add Produce',exact:true}).click();await f.getByRole('dialog').waitFor();
   await back();await f.getByRole('dialog').waitFor({state:'hidden'});await f.getByRole('heading',{name:'Inventory & Stock'}).waitFor();
   await back();await f.getByTestId('seller-dashboard').waitFor();await assertSignedIn();
  }
  await p.screenshot({path:resolve(out,role+'-home-after-real-back.png')});
  assert.deepEqual(errors,[]);await ctx.close();console.log('PASS',role,'browser Back closes one layer; session survives');
 }
}finally{await browser.close();}
