/* Exact hosted-style, isolated synthetic review artifact. Never connects to live services. */
import assert from 'node:assert/strict';
import {chromium} from 'playwright-core';
import {mkdir,stat,writeFile} from 'node:fs/promises';
import {resolve,extname,sep} from 'node:path';
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH??'/usr/bin/chromium',args:['--no-sandbox','--disable-dev-shm-usage']});
const root=resolve(process.env.REVIEW_SITE_DIST??'../review-dist'),out=resolve(process.env.REVIEW_EVIDENCE??'market-actions-evidence'),origin='https://swabhimaan-phone-review.bigbeak5.chatgpt.site';
await mkdir(out,{recursive:true});
const mime={'.html':'text/html','.js':'application/javascript','.css':'text/css','.ttf':'font/ttf','.woff2':'font/woff2','.png':'image/png','.jpg':'image/jpeg','.webp':'image/webp','.svg':'image/svg+xml','.json':'application/json'};
const results=[];
try{
for(const [width,locale,dpr] of [[358,'en',2],[320,'ta',1],[390,'hi',1]]){
 const context=await browser.newContext({viewport:{width,height:width===358?708:844},deviceScaleFactor:dpr,isMobile:true,hasTouch:true,reducedMotion:'reduce'});
 const writes=[],external=[],errors=[];
 await context.route('**/*',async route=>{const r=route.request(),u=new URL(r.url());if(r.method()!=='GET'){writes.push(r.method()+u.pathname);return route.abort();}if(u.origin!==origin){external.push(u.origin);return route.abort();}const x=resolve(root,'.'+decodeURIComponent(u.pathname));if(x!==root&&!x.startsWith(root+sep))return route.abort();for(const f of [x,x+'.html',resolve(x,'index.html')])if(await stat(f).then(z=>z.isFile(),()=>false))return route.fulfill({path:f,contentType:mime[extname(f)]??'application/octet-stream'});return route.fulfill({status:404});});
 const p=await context.newPage();p.setDefaultTimeout(12000);p.on('pageerror',e=>errors.push(e.message));
 const by=id=>p.getByTestId(id).filter({visible:true});const b=name=>p.getByRole('button',{name,exact:true}).filter({visible:true});
 const f=p.frameLocator('iframe[title="SWABHIMAAN Grower Dashboard"]');const g=id=>f.getByTestId(id).filter({visible:true});
 const shot=async name=>p.screenshot({path:resolve(out,width+'-'+name+'.png'),timeout:12000}).catch(e=>console.log('Screenshot limited',name,String(e).slice(0,100)));
 const c={en:{lang:'English',next:'Continue',both:'Both',verify:'Verify OTP',accepted:'Accepted',close:'Close'},ta:{lang:'தமிழ்',next:'தொடரவும்',both:'இரண்டும்',verify:'OTP-ஐ சரிபார்',accepted:'ஏற்கப்பட்டது',close:'மூடு'},hi:{lang:'हिन्दी',next:'जारी रखें',both:'दोनों',verify:'OTP की पुष्टि करें',accepted:'स्वीकृत',close:'बंद करें'}}[locale];
 const rect=async q=>{const v=await q.boundingBox();assert.ok(v);return v;};
 const geometry=async(sel,prefix,profileId)=>{
  const bell=await rect(sel(prefix+'-notifications')),profile=await rect(sel(profileId)),s=await rect(sel(prefix+'-notification-surface')),v=await rect(sel(prefix+'-profile-surface'));
  assert.ok(bell.width>=44&&bell.height>=44&&profile.width>=44&&profile.height>=44);
  assert.equal(s.width,40);assert.equal(v.width,40);assert.ok(v.x-s.x-s.width>=8);assert.ok(profile.x>=bell.x+bell.width);
  if(await sel(prefix+'-notification-badge').count()){const k=await rect(sel(prefix+'-notification-badge'));assert.ok(k.x+k.width<=profile.x);}
  return {bell,profile,visibleGap:v.x-s.x-s.width,surface:s};
 };
 try{
 await p.goto(origin,{waitUntil:'domcontentloaded',timeout:90000});await b('Get Started').click();if(locale!=='en')await p.getByText(c.lang,{exact:true}).filter({visible:true}).first().click();await b(c.next).click();await p.getByRole('radio',{name:c.both,exact:true}).click();await b(c.next).click();await by('phone-number').fill('9000000005');await b(c.next).click();await by('otp-code').fill('024681');await b(c.verify).click();await by('dashboard-deal-summary').waitFor();await p.evaluate(()=>document.fonts.ready);
 await by('dashboard-browse').click();await p.locator('[data-testid^="lot-offer-"]').first().waitFor();
 assert.equal(await p.getByTestId('market-category-row').count(),0);assert.equal(await by('market-filter-button').count(),1);
 console.log('MARKET',width,locale);const buyer=await geometry(by,'market','market-profile');await shot('buyer-market');
 await p.touchscreen.tap(buyer.bell.x+1,buyer.bell.y+buyer.bell.height/2);await by('buyer-notification-list').waitFor();assert.equal(await by('profile-experience').count(),0);await by('sheet-close').click();
 await p.touchscreen.tap(buyer.profile.x+buyer.profile.width-1,buyer.profile.y+buyer.profile.height/2);await by('profile-experience').waitFor();assert.equal(await by('buyer-notification-list').count(),0);await by('onboarding-back').click();await by('market-filter-button').waitFor();
 const lots=p.locator('[data-testid^="lot-offer-"]').filter({visible:true});const before=await lots.count();assert.ok(before>1);
 await by('market-filter-button').click();await by('market-filter-sheet').waitFor();await by('filter-category-fruits').click();assert.equal(await by('filter-category-fruits').getAttribute('aria-checked'),'true');await shot('filter-category');await by('apply-unit-filters').click();await by('market-filter-active').waitFor();assert.ok(await lots.count()<before);
 await by('market-filter-button').click();await by('filter-reset').click();await by('market-filter-active').waitFor({state:'hidden'});assert.equal(await lots.count(),before);
 console.log('FILTER DONE',width,locale);await by('market-bids-tab').click();await by('bid-filter-accepted').click();const arrow=p.locator('[data-testid^="bid-deal-detail-"]').filter({visible:true}).first();await arrow.waitFor();
 const id=await arrow.getAttribute('data-testid'),card=by(id.replace('bid-deal-detail-','bid-card-'));assert.equal(await card.getByRole('button').count(),1);const ar=await rect(arrow);assert.ok(ar.width>=44&&ar.height>=44);assert.ok(ar.y<(await rect(card.getByTestId('bid-rate'))).y);assert.equal(await card.getByTestId('bid-total').count(),1);await shot('buyer-deal');
 await arrow.click();await by('buyer-recorded-deal-detail').waitFor();await by('buyer-recorded-deal-back').click();await arrow.waitFor();await arrow.focus();await arrow.press('Enter');await by('buyer-recorded-deal-detail').waitFor();await by('buyer-recorded-deal-back').click();
 console.log('BUYER DEAL DONE',width,locale);await by('trading-mode-grower').click();await g('seller-dashboard').waitFor();
 const grower=await geometry(g,'grower','grower-embedded-profile');await shot('grower-dashboard');
 await p.touchscreen.tap(grower.bell.x+1,grower.bell.y+grower.bell.height/2);await g('grower-notification-sheet').waitFor();assert.equal(await by('profile-experience').count(),0);await f.locator('.notification-close').click();await g('grower-notification-sheet').waitFor({state:'hidden'});
 await g('grower-embedded-profile').click({position:{x:46,y:24}});await by('profile-experience').waitFor();await by('onboarding-back').click();await g('seller-dashboard').waitFor();
 console.log('GROWER TOP DONE',width,locale);await g('grower-nav-bids').click();await g('grower-bid-filters').waitFor();console.log('GROWER BIDS',width,locale);const ga=f.locator('[data-testid^="grower-deal-detail-"]').filter({visible:true}).first();await ga.waitFor();const gid=await ga.getAttribute('data-testid');const gc=g(gid.replace('grower-deal-detail-','grower-bid-card-'));assert.equal(await gc.getByRole('button').count(),1);assert.equal(await gc.locator('dl > div').count(),3);const gar=await rect(ga);assert.ok(gar.width>=44&&gar.height>=44);await ga.scrollIntoViewIfNeeded();await shot('grower-deal');await ga.click();await f.locator('#incoming-bid-detail-title').waitFor();await f.getByRole('dialog').getByRole('button',{name:c.close,exact:true}).click();await f.locator('#incoming-bid-detail-title').waitFor({state:'hidden'});await ga.focus();await ga.press('Enter');await f.locator('#incoming-bid-detail-title').waitFor();await p.goBack();await f.locator('#incoming-bid-detail-title').waitFor({state:'hidden'});
 assert.deepEqual(writes,[]);assert.deepEqual(external,[]);assert.deepEqual(errors,[]);results.push({width,locale,passed:true,buyer,grower,before});console.log('PASS',width,locale,JSON.stringify({buyer,grower,before}));
 }catch(e){console.log('FAIL',width,String(e), (await p.locator('body').innerText({timeout:1000}).catch(()=>'' )).slice(-700));await shot('failure');results.push({width,passed:false,error:String(e),external,writes,errors});}
 await writeFile(resolve(out,'metrics.json'),JSON.stringify(results,null,2));await context.close();
}
}finally{await browser.close();if(results.some(x=>!x.passed))process.exitCode=1;}
