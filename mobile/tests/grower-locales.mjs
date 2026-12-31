import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';
import { resolve,extname,sep } from 'node:path';
import { stat,mkdir } from 'node:fs/promises';
const root=resolve(process.env.GROWER_DIST??'../grower/dist');
const out=resolve(process.env.GROWER_LOCALE_SCREENSHOTS??'grower-locale-results');
await mkdir(out,{recursive:true});
const origin='https://grower-locales.invalid';
const types={'.html':'text/html','.js':'text/javascript','.css':'text/css','.webp':'image/webp','.jpg':'image/jpeg','.png':'image/png'};
const labels={
 en:{stock:'Stock', heading:'Inventory & Stock',update:'Update Stock',updateHeader:'Update Inventory & Rate',close:'Close',bids:'Bids',bidHeader:'Incoming Bids',counter:'Counter',counterHeader:'Send Counteroffer',reject:'Reject',rejectHeader:'Reject Bid?',accept:'Accept',acceptHeader:'Accept Bid?',cancel:'Cancel',add:'Add Produce',addHeader:'Add produce',review:'Review offer',profile:'Grower profile',language:'Language',notification:'Notifications'},
 ta:{stock:'இருப்பு',heading:'விளைபொருள் இருப்பு',update:'இருப்பைப் புதுப்பி',updateHeader:'இருப்பும் விலையும் புதுப்பி',close:'மூடு',bids:'ஏலம்',bidHeader:'வரும் ஏலங்கள்',counter:'எதிர் விலை',counterHeader:'எதிர் விலை அனுப்பு',reject:'நிராகரி',rejectHeader:'ஏலத்தை நிராகரிக்கவா?',accept:'ஏற்கவும்',acceptHeader:'ஏலத்தை ஏற்கவா?',cancel:'ரத்து',add:'விளைபொருள் சேர்',addHeader:'விளைபொருள் சேர்',review:'ஏலத்தைப் பார்',profile:'விவசாயி விவரம்',language:'மொழி',notification:'அறிவிப்புகள்'},
 hi:{stock:'स्टॉक',heading:'उपज का स्टॉक',update:'स्टॉक अपडेट करें',updateHeader:'स्टॉक और दर अपडेट करें',close:'बंद करें',bids:'बोलियाँ',bidHeader:'आई हुई बोलियाँ',counter:'नई दर दें',counterHeader:'नई दर भेजें',reject:'अस्वीकारें',rejectHeader:'बोली अस्वीकारें?',accept:'स्वीकारें',acceptHeader:'बोली स्वीकारें?',cancel:'रद्द करें',add:'उपज जोड़ें',addHeader:'उपज जोड़ें',review:'बोली देखें',profile:'उत्पादक प्रोफ़ाइल',language:'भाषा',notification:'सूचनाएँ'}
};
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH??'/usr/bin/chromium',args:['--no-sandbox','--disable-dev-shm-usage']});
try{
 for(const [locale,c] of Object.entries(labels)){
 const ctx=await browser.newContext({viewport:{width:320,height:844},isMobile:true,hasTouch:true,reducedMotion:'reduce'});
 await ctx.route('**/*',async r=>{const u=new URL(r.request().url());if(u.origin!==origin)return r.abort();assert.equal(r.request().method(),'GET');const path=resolve(root,'.'+decodeURIComponent(u.pathname));if(path!==root&&!path.startsWith(root+sep))return r.abort();for(const f of [path,resolve(path,'index.html')])if(await stat(f).then(x=>x.isFile(),()=>false))return r.fulfill({path:f,contentType:types[extname(f)]});return r.fulfill({status:404});});
 const p=await ctx.newPage();const errors=[];p.on('pageerror',e=>errors.push(e.message));
 await p.goto(origin+'/?locale='+locale);await p.getByTestId('seller-dashboard').waitFor();
 assert.equal(await p.locator('html').getAttribute('lang'),locale);
 const btn=(name)=>p.getByRole('button',{name,exact:true}).filter({visible:true}).first();
 const title=async(t)=>p.getByRole('heading',{name:t,exact:true}).waitFor();
 async function geometry(){const dimensions=await p.evaluate(()=>({scroll:document.documentElement.scrollWidth,width:document.documentElement.clientWidth}));assert(dimensions.scroll<=dimensions.width+1,JSON.stringify(dimensions))}
 for(const width of [320,360,390,412]){
 await p.setViewportSize({width,height:844});await p.locator('nav button').nth(1).click();await title(c.heading);await geometry();
 await btn(c.update).click();await title(c.updateHeader);await geometry();await p.getByRole('dialog').getByRole('button',{name:c.close,exact:true}).click();
 await btn(c.add).click();await title(c.addHeader);await geometry();
 const unitSelect=p.locator('#unit-select'),stock=p.locator('#available-stock');
 const unitText={en:{kg:'kg',box:'box'},ta:{kg:'கிலோ',box:'பெட்டி'},hi:{kg:'किलो',box:'बक्सा'}}[locale];
 await unitSelect.selectOption('box');assert.equal(await unitSelect.inputValue(),'box');
 assert.equal(await unitSelect.locator('option:checked').textContent(),unitText.box);
 await stock.fill('0');assert.equal(await stock.getAttribute('aria-invalid'),'true','Zero quantity must not be accepted');
 await stock.fill('3');assert.equal(await stock.inputValue(),'3');assert.equal(await stock.getAttribute('aria-invalid'),'false');
 await stock.fill('2');assert.equal(await stock.inputValue(),'2');
 await stock.fill('3');assert.equal(await stock.inputValue(),'3');
 await unitSelect.selectOption('kg');assert.equal(await unitSelect.inputValue(),'kg');
 assert.equal(await unitSelect.locator('option:checked').textContent(),unitText.kg);
 assert.equal(await stock.inputValue(),'','Changing unit must clear previous quantity');
 await p.keyboard.press('Escape');
 await p.locator('nav button').nth(2).click();await title(c.bidHeader);await geometry();
 const review=p.getByText(c.review,{exact:true}).filter({visible:true}).first();
 for(const action of ['counter','reject','accept']){
 await review.click();await p.locator('#incoming-bid-detail-title').waitFor();await geometry();
 const pendingDialog=p.getByRole('dialog').filter({has:p.locator('#incoming-bid-detail-title')});
 assert.equal(await pendingDialog.locator('[data-emphasis=primary]').count(),1);
 assert.equal(await pendingDialog.locator('[data-emphasis=secondary]').count(),1);
 assert.equal(await pendingDialog.getByRole('button',{name:c.reject,exact:true}).getAttribute('data-emphasis'),null);
 await pendingDialog.getByRole('button',{name:c[action],exact:true}).click();await title(c[action+'Header']);await geometry();await p.getByRole('dialog').getByRole('button',{name:c.cancel,exact:true}).click();
 }
 await p.getByTestId('grower-notifications').click();await title(c.notification);await geometry();await p.getByRole('dialog').getByRole('button',{name:c.close,exact:true}).click();
 await btn(c.profile).click();await geometry();
 if(process.env.CAPTURE==='1') await p.screenshot({path:resolve(out,locale+'-'+width+'.png')});
 console.log('PASS locale stock/bids/dialogs/account',locale,width);
 }
 await p.goto(origin+'/');await p.getByTestId('seller-dashboard').waitFor();assert.equal(await p.locator('html').getAttribute('lang'),locale);
 await btn(c.profile).click();await p.getByText(c.language,{exact:true}).click();
 const apply=p.getByTestId('grower-profile-apply');assert.equal(await apply.isDisabled(),true);
 const choice=btn(locale==='ta'?'हिन्दी':'தமிழ்');await choice.click();
 assert.equal(await choice.getAttribute('aria-pressed'),'true');
 // The language sheet intentionally uses an uncommitted draft and Apply.
 assert.equal(await p.locator('html').getAttribute('lang'),locale);
 assert.equal(await apply.isEnabled(),true);await apply.click();
 const next=locale==='ta'?'hi':'ta';await p.waitForFunction(x=>document.documentElement.lang===x,next);await p.reload();await p.getByTestId('seller-dashboard').waitFor();assert.equal(await p.locator('html').getAttribute('lang'),next);assert.deepEqual(errors,[]);
 await ctx.close();
 }
}finally{await browser.close();}
