import assert from 'node:assert/strict';
import {stat} from 'node:fs/promises';
import {resolve,extname,sep} from 'node:path';
import {chromium} from 'playwright-core';
import {dismissReviewPresentation} from './review-reward-helper.mjs';
const root=resolve(process.env.REVIEW_SITE_DIST);
const origin='https://swabhimaan-phone-review.bigbeak5.chatgpt.site';
const mime={'.html':'text/html','.js':'application/javascript','.css':'text/css','.ttf':'font/ttf','.woff2':'font/woff2','.png':'image/png','.jpg':'image/jpeg','.webp':'image/webp','.svg':'image/svg+xml','.json':'application/json'};
const banned=/\b(?:sample|demo|mock|prototype|development placeholder|review only|test service)\b|மாதிரி|முன்னோட்டம்|சோதனைத் திரை|नमूना|परीक्षण स्क्रीन/i;
const labels=[
 ['en','English','Continue','Buyer','Continue','Continue','Choose from gallery'],
 ['ta','தமிழ்','தொடரவும்','வாங்குபவர்','தொடரவும்','தொடரவும்','படத்தொகுப்பிலிருந்து தேர்ந்தெடு'],
 ['hi','हिन्दी','जारी रखें','खरीदार','जारी रखें','जारी रखें','गैलरी से फ़ोटो चुनें']
];
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH??'/usr/bin/chromium',args:['--no-sandbox','--disable-dev-shm-usage']});
let count=0;
try{
 for(const [locale,lang,next,buyer,send,verify,gallery] of labels){
 const ctx=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,reducedMotion:'reduce'});
 await ctx.route('**/*',async r=>{
  const u=new URL(r.request().url()); if(u.origin!==origin||r.request().method()!=='GET')return r.abort();
  const path=resolve(root,'.'+decodeURIComponent(u.pathname));if(path!==root&&!path.startsWith(root+sep))return r.abort();
  for(const f of [path,path+'.html',resolve(path,'index.html')])if(await stat(f).then(x=>x.isFile(),()=>false))return r.fulfill({path:f,contentType:mime[extname(f)]});
  return r.fulfill({status:404});
 });
 const p=await ctx.newPage();p.setDefaultTimeout(45000);
 const by=id=>p.getByTestId(id).filter({visible:true}),btn=name=>p.getByRole('button',{name,exact:true}).filter({visible:true});
 const clean=async (name,loc=p.locator('body'))=>{assert.doesNotMatch(await loc.innerText(),banned,locale+' '+name);count++;console.log('PASS',locale,name);};
 await p.goto(origin);await btn('Get Started').waitFor();await clean('Welcome');
 assert.equal(await by('sample-welcome-note').count(),0);
 await btn('Get Started').click();await p.getByRole('radio',{name:lang,exact:true}).click();await clean('Language');await btn(next).click();await p.getByRole('radio',{name:buyer,exact:true}).click();await clean('Trading preference');await btn(next).click();
 await by('phone-number').waitFor();await clean('Phone');assert.equal(await by('sample-access-note').count(),0);assert.equal(await by('phone-number').getAttribute('autocomplete'),'off');
 await by('phone-number').fill('9000000005');await btn(send).click();await by('otp-code').fill('024681');await clean('OTP');await btn(verify).click();
 await dismissReviewPresentation(p);await by('market-profile').waitFor();await clean('Buyer dashboard');
 await by('market-profile').click();await by('profile-security').waitFor();await clean('Buyer profile');await by('profile-security').click();await by('account-security-sheet').waitFor();await clean('Security');
 await p.goto(origin+'/grower-dashboard/?locale='+locale);await p.getByTestId('seller-dashboard').waitFor();await clean('Standalone Grower');
 const dismiss=p.locator('#standalone-sample-access-dismiss');if(await dismiss.isVisible())await dismiss.click();
 const add=p.getByTestId('produce-photo-add'); const addLabel={en:'Add Produce',ta:'விளைபொருள் சேர்',hi:'उपज जोड़ें'}[locale];
 await p.getByRole('button',{name:addLabel,exact:true}).click();await add.waitFor();assert.equal(await add.getAttribute('aria-label'),gallery);await clean('Grower produce photos');
 await ctx.close();
 }
 console.log('PASS',count,'visible copy states');
}finally{await browser.close()}
