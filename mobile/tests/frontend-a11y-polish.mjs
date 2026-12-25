// Project-scoped test tooling; no app dependency. Run against a synthetic-only staged artifact.
import assert from 'node:assert/strict';
import { resolve,extname,sep } from 'node:path';
import { stat,readFile,writeFile,mkdir } from 'node:fs/promises';
import { chromium } from 'playwright-core';
const root=resolve(process.env.REVIEW_SITE_DIST??'../../swa-v31-review/review-dist');
const origin=process.env.REVIEW_SITE_ORIGIN??'https://swabhimaan-phone-review.bigbeak5.chatgpt.site';
const out=resolve(process.env.A11Y_POLISH_EVIDENCE??'../quality-evidence-v31/a11y');
const axePath=process.env.AXE_SCRIPT;
assert(axePath,'Provide exact installed axe-core JS path; no network fetch at test runtime');
const axe=await readFile(axePath,'utf8');await mkdir(out,{recursive:true});
const mime={'.html':'text/html','.js':'application/javascript','.css':'text/css','.ttf':'font/ttf','.woff2':'font/woff2','.png':'image/png','.webp':'image/webp','.jpg':'image/jpeg','.svg':'image/svg+xml','.json':'application/json'};
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH??'/usr/bin/chromium',args:['--no-sandbox','--disable-dev-shm-usage','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
const r=[],requests=[];
try{
 const ctx=await browser.newContext({viewport:{width:360,height:800},isMobile:true,hasTouch:true,reducedMotion:'reduce',bypassCSP:true});
 await ctx.route('**/*',async route=>{
  const u=new URL(route.request().url());if(u.origin!==origin||route.request().method()!=='GET'){requests.push([route.request().method(),u.pathname]);return route.abort();}
  const path=resolve(root,'.'+decodeURIComponent(u.pathname));if(path!==root&&!path.startsWith(root+sep))return route.abort();
  for(const f of [path,path+'.html',resolve(path,'index.html')])if(await stat(f).then(s=>s.isFile(),()=>false))return route.fulfill({path:f,contentType:mime[extname(f)]??'application/octet-stream'});
  return route.fulfill({status:404});
 });
 const p=await ctx.newPage();p.setDefaultTimeout(90000);const by=id=>p.getByTestId(id).filter({visible:true}),b=n=>p.getByRole('button',{name:n,exact:true}).filter({visible:true});
 const scan=async (label,frame=p.mainFrame())=>{
  await frame.evaluate(()=>document.fonts.ready);
  await frame.evaluate(axe);
  const data=await frame.evaluate(async()=>window.axe.run(document,{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa']},resultTypes:['violations','incomplete','passes']}));
  const entry={label,passRules:data.passes.length,violations:data.violations.map(v=>({id:v.id,impact:v.impact,description:v.description,nodes:v.nodes.map(n=>({target:n.target,summary:n.failureSummary,html:n.html.slice(0,260)}))})),incomplete:data.incomplete.map(v=>({id:v.id,impact:v.impact,nodes:v.nodes.map(n=>({target:n.target,html:n.html.slice(0,400),checks:[...n.any,...n.all,...n.none].map(k=>({id:k.id,data:k.data,message:k.message}))}))}))};
  r.push(entry);console.log(label,JSON.stringify(entry.violations.map(v=>({id:v.id,impact:v.impact,nodes:v.nodes.length}))));
  await p.screenshot({path:resolve(out,label+'.png')}).catch(()=>{});
 };
 await p.goto(origin,{waitUntil:'domcontentloaded',timeout:120000});await b('Get Started').waitFor();await scan('welcome');await b('Get Started').click();await p.getByRole('radio',{name:'English',exact:true}).waitFor();await scan('language');
 await b('Continue').click();await p.getByRole('radio',{name:'Both',exact:true}).waitFor();await scan('trading-preference');await p.getByRole('radio',{name:'Both',exact:true}).click();await b('Continue').click();await by('phone-number').waitFor();await scan('phone');
 await by('phone-number').fill('9000000005');await b('Send OTP').click();await by('otp-code').fill('111111');await b('Verify').click();await p.getByText('Incorrect code. Try again.',{exact:true}).waitFor();await scan('wrong-otp');
 await by('otp-code').fill('024681');await b('Verify').click();await by('dashboard-deal-summary').waitFor();await scan('buyer-home');
 await by('dashboard-browse').click();await p.getByTestId('market-profile').first().waitFor();await scan('buyer-market');
 await by('market-profile').click();await by('profile-experience').waitFor();await scan('profile');
 await by('onboarding-back').click();await by('trading-mode-grower').click();const g=p.frameLocator('iframe[title="SWABHIMAAN Grower Dashboard"]');await g.getByTestId('seller-dashboard').waitFor();const fr=p.frames().find(f=>f.url().includes('grower-dashboard'));assert(fr);await scan('grower-home',fr);
 await g.getByTestId('grower-notifications').click();await g.getByTestId('grower-notification-sheet').waitFor();await scan('grower-notifications',fr);await g.getByTestId('grower-notification-sheet').getByRole('button',{name:'Close',exact:true}).click();
 await g.getByTestId('seller-add-produce').click();await g.getByTestId('produce-photo-picker').waitFor();await scan('grower-add-produce',fr);
}finally{
 await browser.close();await writeFile(resolve(out,'axe-results.json'),JSON.stringify({ruleSet:'WCAG 2.2 AA tags used',states:r,requests},null,2));
}
