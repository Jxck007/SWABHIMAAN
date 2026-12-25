import {chromium} from 'playwright-core';
import assert from 'node:assert/strict';
import {resolve,extname,sep} from 'node:path';
import {mkdir,stat,writeFile} from 'node:fs/promises';
const origin='https://swabhimaan-phone-review.bigbeak5.chatgpt.site';
const root=resolve(process.env.PROFILE_V32_DIST??'../../swa-v32-review-candidate/review-dist');
const out=resolve(process.env.PROFILE_V32_EVIDENCE??'../../profile-v32-standalone-evidence');
await mkdir(out,{recursive:true});
const mime={'.html':'text/html','.js':'application/javascript','.css':'text/css','.ttf':'font/ttf','.woff2':'font/woff2','.png':'image/png','.jpg':'image/jpeg','.webp':'image/webp','.svg':'image/svg+xml','.json':'application/json'};
const b=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox','--disable-dev-shm-usage']});
const rows=[];
try{
 for(const [locale,prefs,inbox,label,cancel] of [
 ['en','Notification preferences','Notifications','Sign out','Cancel'],
 ['ta','அறிவிப்பு விருப்பங்கள்','அறிவிப்புகள்','வெளியேறு','ரத்து'],
 ['hi','सूचना प्राथमिकताएँ','सूचनाएँ','साइन आउट','रद्द करें']
 ]){
  const c=await b.newContext({viewport:{width:320,height:568},isMobile:true,hasTouch:true,reducedMotion:'reduce'});
  const errors=[],writes=[],external=[];
  await c.route('**/*',async route=>{
    const r=route.request(),u=new URL(r.url());
    if(r.method()!=='GET'){writes.push(u.pathname);return route.abort();}
    if(u.origin!==origin){external.push(u.origin);return route.abort();}
    const path=resolve(root,'.'+decodeURIComponent(u.pathname));if(path!==root&&!path.startsWith(root+sep))return route.abort();
    for(const f of [path,path+'.html',resolve(path,'index.html')])if(await stat(f).then(x=>x.isFile(),()=>false))return route.fulfill({path:f,contentType:mime[extname(f)]??'application/octet-stream'});
    return route.fulfill({status:404});
  });
  const p=await c.newPage();p.on('pageerror',e=>errors.push(e.message));p.setDefaultTimeout(30000);
  await p.goto(origin+'/grower-dashboard/?locale='+locale);await p.getByTestId('seller-dashboard').waitFor();
  await p.locator('#standalone-sample-access-dismiss').click();
  await p.getByTestId('grower-embedded-profile').click();const profile=p.getByTestId('grower-profile-main');
  await profile.waitFor();assert.equal(await profile.getByRole('button',{name:prefs,exact:true}).count(),1);
  assert.equal(await profile.getByRole('button',{name:inbox,exact:true}).count(),0);
  await profile.getByRole('button',{name:prefs,exact:true}).click();const d=p.getByRole('dialog');await d.waitFor();await p.screenshot({path:resolve(out,locale+'-standalone-notifications.png')});await p.keyboard.press('Escape');await d.waitFor({state:'hidden'});await profile.waitFor();
  const button=profile.getByTestId('grower-profile-signout');await button.scrollIntoViewIfNeeded();assert.equal(await button.evaluate(el=>getComputedStyle(el).borderColor),'rgb(157, 47, 38)');assert.equal(await button.evaluate(el=>getComputedStyle(el).color),'rgb(157, 47, 38)');
  await p.screenshot({path:resolve(out,locale+'-standalone-signout.png')});await button.click();await d.waitFor();
  assert.equal(await d.getByRole('button',{name:label,exact:true}).evaluate(el=>getComputedStyle(el).backgroundColor),'rgb(157, 47, 38)');
  await d.getByRole('button',{name:cancel,exact:true}).click();await d.waitFor({state:'hidden'});await profile.waitFor();
  assert.deepEqual(errors,[]);assert.deepEqual(writes,[]);assert.deepEqual(external,[]);
  rows.push({locale,duplicateNotificationEntries:false,signoutRed:true,cancel:true,errors,writes,external});await c.close();console.log('PASS standalone',locale);
 }
}finally{await b.close();await writeFile(resolve(out,'results.json'),JSON.stringify(rows,null,2));}
