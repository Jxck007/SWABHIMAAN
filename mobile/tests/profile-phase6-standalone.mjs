import assert from 'node:assert/strict';
import {chromium} from 'playwright-core';
import {resolve} from 'node:path';
import {mkdir} from 'node:fs/promises';
const out=resolve(process.env.PROFILE_EVIDENCE??'../../profile-phase6-evidence/after'); await mkdir(out,{recursive:true});
const baseline=process.env.PROFILE_BASELINE==='1';
const url='https://grower-profile-test.invalid';
const dist=resolve(process.env.PROFILE_GROWER_DIST??'../grower/dist');
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox','--disable-dev-shm-usage']});
const names={en:['Profile','Account','Wallet','Subscription','Close','Notification preferences','Language'],ta:['சுயவிவரம்','கணக்கு','பணப்பை','சந்தா','மூடு','அறிவிப்பு விருப்பங்கள்','மொழி'],hi:['प्रोफ़ाइल','खाता','वॉलेट','सदस्यता','बंद करें','सूचना प्राथमिकताएँ','भाषा']};
try {
 for(const locale of ['en','ta','hi'])for(const [width,height] of [[320,568],[360,800],[390,844],[430,932]]) {
  const ctx=await browser.newContext({viewport:{width,height},reducedMotion:'reduce'});await ctx.route('**/*',async route=>{const u=new URL(route.request().url());if(u.origin!==url)return route.abort();const file=resolve(dist,u.pathname==='/'?'index.html':u.pathname.slice(1));if(!file.startsWith(dist+'/'))return route.abort();try{await route.fulfill({path:file});}catch{await route.fulfill({status:404,body:'Not found'});}});const page=await ctx.newPage();const errors=[];page.on('pageerror',e=>errors.push(e.message));await page.goto(`${url}/?locale=${locale}`);await page.getByRole('button',{name:{en:'Grower profile',ta:'விவசாயி விவரம்',hi:'उत्पादक प्रोफ़ाइल'}[locale],exact:true}).click();await page.waitForTimeout(200);await page.evaluate(()=>document.fonts.ready);
  const [profile,account,wallet,,close,notify]=names[locale];
  const shot=async name=>{await page.screenshot({path:resolve(out,`${locale}-${width}-${name}.png`),fullPage:false});};
  await shot('profile');
  const profileText=await page.locator('main').innerText();
  if(!baseline){assert.ok(profileText.includes(profile));assert.ok(await page.getByTestId('grower-local-voucher').locator('img').evaluate(img=>img.complete&&img.naturalWidth>0));assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));}
  const accountButton=page.locator('main').getByRole('button',{name:baseline?new RegExp(account):account,exact:!baseline}).first();await accountButton.click();const dialog=page.getByRole('dialog');await dialog.waitFor();await shot('account');
  if(!baseline){assert.equal(await dialog.locator('input[type=tel]').count(),0);assert.equal(await dialog.getByRole('button',{name:/Edit mobile|தொலைபேசி எண்ணை மாற்று|मोबाइल नंबर बदलें/}).count(),0);assert.doesNotMatch(await dialog.innerText(),/Number verified|எண் சரிபார்க்கப்பட்டது|नंबर सत्यापित/);await page.keyboard.press('Escape');await dialog.waitFor({state:'hidden'});assert.equal(await accountButton.evaluate(el=>document.activeElement===el),true);}
  else await dialog.getByRole('button',{name:close,exact:true}).click();
  await page.locator('main').getByRole('button',{name:baseline?new RegExp(wallet):wallet,exact:!baseline}).first().click();await dialog.waitFor();await shot('wallet');
  if(!baseline){assert.doesNotMatch(await dialog.innerText(),/₹500|₹0|\+ Add|₹499/);assert.equal(await dialog.getByRole('button').count(),1);await page.keyboard.press('Escape');await dialog.waitFor({state:'hidden'});await page.locator('main').getByRole('button',{name:notify,exact:true}).click();await dialog.waitFor();await shot('notifications');await page.keyboard.press('Escape');await dialog.waitFor({state:'hidden'});assert.deepEqual(errors,[]);}
  console.log('PASS',baseline?'baseline capture':'safe standalone account, keyboard close/restore, wallet, locale and viewport',locale,width);await ctx.close();
 }
} finally {await browser.close()}
