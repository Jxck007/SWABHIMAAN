import { Buffer } from 'node:buffer';
import {chromium} from 'playwright-core';
import assert from 'node:assert/strict';
import {resolve,extname,sep} from 'node:path';
import {mkdir,stat,writeFile} from 'node:fs/promises';
const root=resolve(process.env.PROFILE_V32_DIST??'../../profile-v32-stage/mobile/public-dist');
const out=resolve(process.env.PROFILE_V32_EVIDENCE??'../../profile-v32-evidence');
const publicReview=process.env.PROFILE_V32_PUBLIC!=='0';
const origin='https://swabhimaan-phone-review.bigbeak5.chatgpt.site';
await mkdir(out,{recursive:true});
const mime={'.html':'text/html','.js':'application/javascript','.css':'text/css','.ttf':'font/ttf','.woff2':'font/woff2','.png':'image/png','.jpg':'image/jpeg','.webp':'image/webp','.svg':'image/svg+xml','.json':'application/json'};
const b=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox','--disable-dev-shm-usage']});
const rows=[];
try{
 for(const [locale,label,wallet,noPlan,noWallet,lang,apply] of [
 ['en','Notifications','Wallet','No membership yet','Wallet not enabled',null,null],
 ['ta','அறிவிப்புகள்','பணப்பை','இன்னும் உறுப்பினர் திட்டம் இல்லை','பணப்பை இயக்கப்படவில்லை','தமிழ்','Apply'],
 ['hi','सूचनाएँ','वॉलेट','अभी कोई सदस्यता नहीं','वॉलेट चालू नहीं है','हिन्दी','Apply']
 ]){
  if(process.env.PROFILE_V32_LOCALE&&locale!==process.env.PROFILE_V32_LOCALE)continue;
  for(const width of (publicReview?[320,390]:[390])){
   const ctx=await b.newContext({viewport:{width,height:width===320?568:844},isMobile:true,hasTouch:true,reducedMotion:'reduce'});
   const errors=[],writes=[],external=[];
   await ctx.route('**/*',async route=>{
    const r=route.request(),u=new URL(r.url());if(r.method()!=='GET'){writes.push(u.pathname);return route.abort();}
    if(u.origin!==origin){external.push(u.origin);return route.abort();}
    const path=resolve(root,'.'+decodeURIComponent(u.pathname));if(path!==root&&!path.startsWith(root+sep))return route.abort();
    for(const f of [path,path+'.html',resolve(path,'index.html')])if(await stat(f).then(x=>x.isFile(),()=>false))return route.fulfill({path:f,contentType:mime[extname(f)]??'application/octet-stream'});
    return route.fulfill({status:404});
   });
   const p=await ctx.newPage();p.setDefaultTimeout(30000);p.on('pageerror',e=>errors.push(e.message));
   const by=id=>p.getByTestId(id).filter({visible:true}),btn=name=>p.getByRole('button',{name,exact:true}).filter({visible:true});
   const shot=async(name)=>{await p.evaluate(()=>document.fonts.ready);await p.screenshot({path:resolve(out,[publicReview?'public':'local',locale,width,name].join('-')+'.png')});};
   const close=async()=>{await by('sheet-close').tap();await by('app-bottom-sheet').waitFor({state:'hidden'});};
   await p.goto(origin,{waitUntil:'domcontentloaded'});
   await btn('Sign In').tap();await by('phone-number').fill('9000000005');await btn(publicReview?'Continue':'Send OTP').tap();
   await by('otp-code').fill('024681');await btn(publicReview?'Verify OTP':'Verify').tap();await by('market-profile').tap();await by('profile-identity').waitFor();
   if(lang){await by('profile-language').tap();await p.getByRole('radio',{name:lang,exact:true}).tap();await btn(apply).tap();}
   const flip=by('benefit-flip');await flip.waitFor();
   assert.match(await flip.getAttribute('aria-label'),new RegExp(noPlan));
   assert.doesNotMatch(await flip.textContent(),/₹\s*0(?:\.00)?/);
   assert.equal(await by('profile-notification-preferences').count(),0);
   assert.equal(await btn(label).count(),1);
   await flip.scrollIntoViewIfNeeded();await shot('benefits-front');
   const first=await flip.boundingBox();await flip.tap();await p.waitForFunction(wallet=>document.querySelector('[data-testid="benefit-visible-side"]')?.textContent===wallet,wallet);
   assert.match(await flip.getAttribute('aria-label'),new RegExp(noWallet));
   await shot('benefits-wallet');const second=await flip.boundingBox();assert.ok(Math.abs(first.height-second.height)<=1);
   await flip.tap();
   await by('profile-notifications').tap();await by('profile-panel-notifications').waitFor();await shot('single-notifications');await close();
   await by('profile-edit').tap();await by('profile-name').waitFor();await shot('edit-empty');
   const fileInput=p.getByTestId('profile-photo-input');
   assert.equal(await fileInput.count(),1);
   // Synthetic landscape artwork, so the crop can be compared without personal photos.
   const buffer=await p.evaluate(async()=>{const c=document.createElement('canvas');c.width=600;c.height=300;const ctx=c.getContext('2d');ctx.fillStyle='#D84535';ctx.fillRect(0,0,300,300);ctx.fillStyle='#18543C';ctx.fillRect(300,0,300,300);return c.toDataURL('image/png').split(',')[1];});
   const image={name:'crop-fixture.png',mimeType:'image/png',buffer:Buffer.from(buffer,'base64')};
   const select=async()=>{
     await by('profile-choose-photo').tap();
     const [chooser]=await Promise.all([p.waitForEvent('filechooser'),by('profile-photo-files').tap()]);
     await chooser.setFiles(image);await by('profile-crop-preview').waitFor();
     const before=await by('profile-crop-preview').evaluate(c=>c.toDataURL());
     await by('profile-crop-x').fill('1');await by('profile-crop-zoom').fill('2');
     assert.notEqual(await by('profile-crop-preview').evaluate(c=>c.toDataURL()),before);
     await shot('crop');
     await by('profile-apply-crop').tap();await by('profile-photo-preview').waitFor();
   };
   await fileInput.setInputFiles({name:'invalid.jpg',mimeType:'image/jpeg',buffer:Buffer.from('<svg/>')});await by('profile-photo-error').waitFor();
   assert.equal(await by('profile-photo-preview').count(),0);
   await fileInput.setInputFiles({name:'oversize.png',mimeType:'image/png',buffer:Buffer.alloc(6*1024*1024+1)});await by('profile-photo-error').waitFor();
   await fileInput.setInputFiles(image);await by('profile-crop-preview').waitFor();
   await by('sheet-close').tap();await by('profile-name').waitFor();
   assert.equal(await by('profile-photo-preview').count(),0);
   await select();
   await by('profile-name').fill('Sample Grower');
   await shot('edit-photo-selected');
   const editBox=await by('profile-choose-photo').boundingBox();assert(editBox.height>=48);
   await by('profile-save-edits').tap();await by('app-bottom-sheet').waitFor({state:'hidden'});
   assert.equal(await by('profile-account-name').textContent(),'Sample Grower');
   await by('profile-avatar-photo').waitFor();await shot('saved-profile-photo');
   const okImage=await by('profile-avatar-photo').evaluate(el=>!!el.querySelector('img')&&el.querySelector('img').naturalWidth>0||el instanceof HTMLImageElement&&el.naturalWidth>0);assert(okImage);
   await by('profile-edit').tap();await by('profile-remove-photo').tap();await by('profile-name').fill('Discard this');await close();
   assert.equal(await by('profile-account-name').textContent(),'Sample Grower');assert.equal(await by('profile-avatar-photo').count(),1);
   await by('profile-edit').tap();await by('profile-remove-photo').tap();await by('profile-save-edits').tap();await by('app-bottom-sheet').waitFor({state:'hidden'});
   assert.equal(await by('profile-avatar-photo').count(),0);
   await by('profile-edit').tap();await select();await by('profile-save-edits').tap();await by('app-bottom-sheet').waitFor({state:'hidden'});
   await by('onboarding-back').tap();await by('market-profile').tap();await by('profile-avatar-photo').waitFor();
   assert.equal(await by('profile-account-name').textContent(),'Sample Grower');
   assert(await p.evaluate(()=>Object.values(localStorage).every(v=>!v.includes('data:image/jpeg;base64')&&!v.includes('sample-orchard'))));
   const signout=by('profile-signout');await signout.scrollIntoViewIfNeeded();
   assert.equal(await signout.evaluate(el=>getComputedStyle(el).borderColor),'rgb(157, 47, 38)');
   await shot('signout-red');
   if(process.env.PROFILE_V32_ESCAPE==='1'){
     await by('profile-security').tap();await by('account-security-sheet').waitFor();
     await p.keyboard.press('Escape');await by('app-bottom-sheet').waitFor({state:'hidden'});
     await by('profile-identity').waitFor(); // first Escape must retain profile
     await p.keyboard.press('Escape');await by('profile-experience').waitFor({state:'hidden'});
     await by('market-profile').tap();await by('profile-avatar-photo').waitFor();
   }
   assert.deepEqual(errors,[]);assert.deepEqual(writes,[]);assert.deepEqual(external,[]);
   rows.push({locale,width,publicReview,emptyCard:true,flip:true,photos:true,onceNotifications:true,cancel:true,remove:true,sessionContinuity:true,safeStorage:true,signout:true,errors,writes,external});
   await ctx.close();console.log('PASS profile',publicReview?'public':'local',locale,width);
  }
 }
}finally{await b.close();await writeFile(resolve(out,publicReview?'public-results.json':'local-results.json'),JSON.stringify(rows,null,2));}
