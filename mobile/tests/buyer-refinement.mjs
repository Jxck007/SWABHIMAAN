import assert from 'node:assert/strict';
import { stat, mkdir, writeFile } from 'node:fs/promises';
import { extname, resolve, sep } from 'node:path';
import { chromium } from 'playwright-core';
const dir = resolve(process.env.REVIEW_MOBILE_DIST);
const out = resolve(process.env.REVIEW_EVIDENCE);
await mkdir(out,{recursive:true});
const baseline = process.env.REVIEW_BASELINE === '1';
const origin = 'http://buyer-review.invalid';
const mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.ttf':'font/ttf','.woff2':'font/woff2','.png':'image/png','.jpg':'image/jpeg','.webp':'image/webp','.svg':'image/svg+xml','.json':'application/json'};
const locales={
 en:{lang:'English',next:'Continue',buyer:'Buyer',send:'Send OTP',verify:'Verify',save:'Save address',business:'Verify business',market:'Market',offer:'Make an offer',search:'Search and Filters',review:'Review',deal:'View Deal'},
 ta:{lang:'தமிழ்',next:'தொடரவும்',buyer:'வாங்குபவர்',send:'குறியீட்டை அனுப்பு',verify:'சரிபார்',save:'முகவரியைச் சேமி',business:'வணிகத்தைச் சரிபார்',market:'சந்தை',offer:'விலை முன்வை',search:'தேடல் மற்றும் வடிகட்டிகள்',review:'பரிசீலி',deal:'ஒப்பந்தத்தைப் பார்'},
 hi:{lang:'हिन्दी',next:'जारी रखें',buyer:'खरीदार',send:'कोड भेजें',verify:'पुष्टि करें',save:'पता सहेजें',business:'व्यवसाय सत्यापित करें',market:'बाज़ार',offer:'प्रस्ताव भेजें',search:'खोज और फ़िल्टर',review:'समीक्षा',deal:'सौदा देखें'},
};
const marketOnly=process.env.REVIEW_MARKET_ONLY==='1';
const widths=process.env.REVIEW_WIDTHS?process.env.REVIEW_WIDTHS.split(',').map(Number):[320,360,390,430];
const cases=Object.entries(locales).filter(([locale])=>!process.env.REVIEW_LOCALE||locale===process.env.REVIEW_LOCALE).flatMap(([locale,c])=>(marketOnly?[widths[0]]:widths).map(width=>({locale,c,width})));
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox','--disable-dev-shm-usage','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
const result=[];
async function run({locale,c,width}){
 const height=width===320?568:width===360?800:width===390?844:932;
 const ctx=await browser.newContext({viewport:{width,height},isMobile:true,hasTouch:true,reducedMotion:'reduce'});
 const writes=[];
 await ctx.route('**/*',async route=>{
   const u=new URL(route.request().url());
   if(route.request().method()!=='GET'){writes.push(u.pathname);return route.abort();}
   if(u.origin!==origin)return route.abort();
   const path=resolve(dir,'.'+decodeURIComponent(u.pathname));
   if(path!==dir&&!path.startsWith(dir+sep))return route.abort();
   for(const f of [path,path+'.html',resolve(path,'index.html')])if(await stat(f).then(x=>x.isFile(),()=>false))return route.fulfill({path:f,contentType:mime[extname(f)]||'application/octet-stream'});
   return route.fulfill({status:404});
 });
 const page=await ctx.newPage();page.setDefaultTimeout(25000);
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 const by=id=>page.getByTestId(id).filter({visible:true});
 const btn=name=>page.getByRole('button',{name,exact:true}).filter({visible:true});
 const shot=async n=>page.screenshot({path:resolve(out,`${locale}-${width}-${n}.png`)});
 const fits=async label=>assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),label+' overflow');
 const metrics={locale,width,height};
 try{
  await page.goto(origin,{waitUntil:'domcontentloaded',timeout:120000});
  await btn('Get Started').click();await page.getByRole('radio',{name:c.lang,exact:true}).click();await btn(c.next).click();
  await page.getByRole('radio',{name:c.buyer,exact:true}).click();await btn(c.next).click();
  await by('phone-number').fill('9000000005');await btn(c.send).click();await by('otp-code').fill('024681');await btn(c.verify).click();
  const profile=by('market-profile');await profile.waitFor();
  await btn(c.market).click();await fits('market');await shot('market');
  const firstOffer=baseline?page.getByText(c.offer,{exact:true}).first():by('lot-offer-lot-onions');
  await page.evaluate(()=>document.fonts.ready);
  metrics.marketCta=await firstOffer.evaluate(el=>({font:getComputedStyle(el.lastElementChild || el).fontFamily,height:el.getBoundingClientRect().height,text:el.textContent}));
  if (!baseline) {assert(metrics.marketCta.height>=48);if(locale==='ta')assert.match(metrics.marketCta.font,/NotoTamil/);}
  if(marketOnly){
    for (const targetWidth of widths) {
      const targetHeight=targetWidth===320?568:targetWidth===360?800:targetWidth===390?844:932;
      await page.setViewportSize({width:targetWidth,height:targetHeight});await fits('market '+targetWidth);
      await page.screenshot({path:resolve(out,`${locale}-${targetWidth}-market.png`)});
      const marketCta=await firstOffer.evaluate((el,isBaseline)=>{
        const target=isBaseline?el.parentElement:el;const textNode=isBaseline?el:el.lastElementChild||el;
        return {font:getComputedStyle(textNode).fontFamily,height:target.getBoundingClientRect().height,text:el.textContent};
      },baseline);
      if(!baseline){assert(marketCta.height>=48);if(locale==='ta')assert.match(marketCta.font,/NotoTamil/);}
      if(process.env.REVIEW_LOCALIZED_MARKET==='1'){
        const onionCard=by('lot-card-lot-onions');
        const localized={en:'Red Onions',ta:'சிவப்பு வெங்காயம்',hi:'लाल प्याज़'}[locale];
        const unit={en:'Kg',ta:'கிலோ',hi:'किलो'}[locale];
        assert(await onionCard.getByText(localized,{exact:true}).isVisible());
        assert.match(await onionCard.textContent(),new RegExp(unit));
        const search=page.getByRole('textbox').first();
        await search.fill(localized);assert(await onionCard.isVisible());
        await search.fill('no matching sample');await page.getByText({en:'No produce found',ta:'விளைபொருட்கள் கிடைக்கவில்லை',hi:'कोई उपज नहीं मिली'}[locale],{exact:true}).waitFor();
        await page.screenshot({path:resolve(out,`${locale}-${targetWidth}-empty.png`)});
        await search.fill('');await onionCard.waitFor();
      }
      const row={locale,width:targetWidth,height:targetHeight,marketCta,pass:true,marketOnly:true};result.push(row);console.log('MARKET PASS',row);
    }
    return;
  }
  if(!baseline) {
    await by('lot-card-lot-onions').click();await by('lot-preview-sheet').waitFor();await shot('preview');
    await by('lot-preview-details').click();await page.keyboard.press('Escape');await by('lot-preview-sheet').waitFor();
    await by('lot-preview-offer').click();await by('market-verification-gate').waitFor();await fits('gate');await shot('gate');
  } else {
    await firstOffer.click();await by('market-verification-gate').waitFor();
  }
  await page.getByText(c.business,{exact:true}).filter({visible:true}).first().click();
  await by('business-full-name').fill('Review Person');await by('business-market-name').fill('Fictional Orchard');
  await by('business-location-manual').click();
  for(const [field,value] of [['address','Fictional Market Road'],['city','Chennai'],['state','Tamil Nadu'],['postcode','600001']])await by('business-location-'+field).fill(value);
  await btn(c.save).click();await btn(c.business).click();await by('aadhaar-verification').waitFor();
  await by('verify-sample-identity').click();await by('first-bid-reward').waitFor({timeout:45000});
  // Reduced-motion reward goes straight to its voucher; the animated branch may still need the box tap.
  await Promise.race([by('reward-voucher-save').waitFor({timeout:45000}),by('reward-box-touch').waitFor({timeout:45000})]);
  if(await by('reward-box-touch').isVisible()) await by('reward-box-touch').click();
  await by('reward-voucher-save').click({timeout:45000});
  await by('first-bid-reward').waitFor({state:'hidden'});
  // The existing verification return may already have opened the offer sheet.
  const quantity=baseline?page.getByLabel('Offer quantity in kg',{exact:true}):by('offer-quantity');
  if(!await quantity.isVisible().catch(()=>false)){await btn(c.market).click();await firstOffer.click();}
  await quantity.waitFor();await fits('offer');await shot('offer');
  await quantity.fill('12.5');metrics.decimalOnInput=await quantity.inputValue();await quantity.blur();
  metrics.decimalAfterBlur=await quantity.inputValue();
  metrics.decimalSubmitDisabled=baseline?await page.getByText(/Send offer|விலை அனுப்பு|बोली भेजें/).last().evaluate(el=>el.closest('[aria-disabled]')?.getAttribute('aria-disabled')==='true'):!await by('offer-submit').isEnabled();
  await shot('quantity-decimal');
  if(!baseline){
    assert.equal(metrics.decimalAfterBlur,'12.5');
    assert.equal(metrics.decimalSubmitDisabled,true);
    assert.equal(await by('offer-total').textContent(),'—');
    await quantity.fill('74');await quantity.blur();assert.equal(await quantity.inputValue(),'74');
    await by('offer-rate').fill('12.5');assert.equal(await by('offer-submit').isEnabled(),false);
    await by('offer-rate').fill('24');assert.equal(await by('offer-submit').isEnabled(),true);assert.match(await by('offer-total').textContent(),/1,776/);
    await page.keyboard.press('Escape');await quantity.waitFor({state:'hidden'});
    await by('lot-offer-lot-onions').click();await quantity.waitFor();assert.equal(await quantity.inputValue(),'74');
    await page.keyboard.press('Escape');await quantity.waitFor({state:'hidden'});
    await page.getByLabel(c.search,{exact:true}).click();await by('unit-filter-all').waitFor();
    assert.equal(await by('filter-min-price').count(),0);
    await by('unit-filter-kg').click();await by('filter-min-price').fill('100');await by('filter-max-price').fill('5');
    assert.equal(await by('apply-unit-filters').isEnabled(),false);await by('filter-max-price').fill('150');
    assert.equal(await by('apply-unit-filters').isEnabled(),true);await shot('filters');await by('apply-unit-filters').click();
  } else {
    await page.keyboard.press('Escape');await quantity.waitFor({state:'hidden'});
  }
  await by('market-bids-tab').click();await by('bid-card-bid-1').getByRole('button').first().click();await shot('bid-detail');
  metrics.fabricatedRank=await page.getByText('Buyer #B-904',{exact:false}).count();
  if(!baseline){
    assert.equal(metrics.fabricatedRank,0);await fits('bid detail');
    if(process.env.REVIEW_STICKY_BID_ACTIONS==='1'){
      const modal=await by('buyer-bid-detail-modal').boundingBox();
      const terms=page.getByTestId('buyer-detail-terms'); const total=page.getByTestId('buyer-detail-total');
      const tbox=await total.boundingBox(),whole=await terms.boundingBox();
      assert(tbox&&whole&&tbox.y>=0&&tbox.y+tbox.height<=height+1,'Full transaction total remains in viewport');
      assert(whole.y>=0&&whole.y+whole.height<=height+1,'All transaction terms are visible');
      for(const key of ['buyer-detail-accept','buyer-detail-withdraw']){
        const rect=await by(key).boundingBox();
        assert(rect && modal && rect.height>=48 && rect.y>=modal.y && rect.y+rect.height<=modal.y+modal.height && rect.y+rect.height<=height+1,JSON.stringify({key,rect,modal}));
      }
    }
  }
  await page.keyboard.press('Escape');
  const accepted=by('bid-card-bid-4');await accepted.waitFor();if(baseline)await accepted.getByText(c.deal,{exact:true}).click();else await accepted.getByTestId('bid-deal-detail-bid-4').click();
  await shot('deal');metrics.businessBadge=await page.getByText(locale==='en'?'Business verified':locale==='ta'?'வணிகம் சரிபார்க்கப்பட்டது':'व्यवसाय सत्यापित है',{exact:true}).count();
  if(!baseline){assert.equal(metrics.businessBadge,0);assert.equal(await by('deal-call-phone').count(),0);await fits('deal');}
  assert.deepEqual(writes,[]);assert.deepEqual(errors,[]);
  result.push({...metrics,pass:true});console.log('PASS',metrics);
 }catch(error){result.push({...metrics,pass:false,error:String(error)});console.log('FAIL',locale,width,error.stack);try{await shot('failed');}catch{}}
 finally{await ctx.close();}
}
// Two cases concurrently keeps tests bounded without saturating the runner.
try {for(let i=0;i<cases.length;i+=1)await Promise.all(cases.slice(i,i+1).map(run));}
finally{await browser.close();await writeFile(resolve(out,'results.json'),JSON.stringify(result,null,2));}
if(result.some(x=>!x.pass))process.exitCode=1;
