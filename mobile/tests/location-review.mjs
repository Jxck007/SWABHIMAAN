import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { mkdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { chromium } from 'playwright-core';

const exec=promisify(execFile);
const out=resolve(process.env.LOCATION_RESULTS||'../../location-results');
await mkdir(out,{recursive:true});
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:[
  '--no-sandbox','--use-gl=angle','--in-process-gpu','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage',
]});
const src=process.env.LOCATION_URL||'http://127.0.0.1:18957';
const voices={
  en:['Continue','Buyer','Send OTP','Verify','Verify business','Confirm location','Save address'],
  ta:['தொடரவும்','வாங்குபவர்','குறியீட்டை அனுப்பு','சரிபார்','வணிகத்தைச் சரிபார்','இருப்பிடத்தை உறுதிசெய்','முகவரியைச் சேமி'],
  hi:['जारी रखें','खरीदार','कोड भेजें','पुष्टि करें','व्यवसाय सत्यापित करें','लोकेशन की पुष्टि करें','पता सहेजें'],
};
const providerFixtures=[
  {name:'Chennai Central',street:'Peoples Park Road',locality:'Periamet',city:'Chennai',district:'Chennai District',state:'Tamil Nadu',postcode:'600012'},
  {name:'Demo Wholesale Market',street:'Market Road',locality:'Old Town',city:'Chennai',district:'Chennai District',state:'Tamil Nadu'},
  {name:'Demo Produce Yard',state:'Tamil Nadu'},
];
const results=[];
try{
for(const [w,h,locale] of (process.env.LOCATION_LOCALES ? [[360,800,"ta"],[430,932,"hi"]] : process.env.LOCATION_SINGLE ? [[390,844,'en']] : [[390,844,'en'],[320,568,'en'],[360,800,'ta'],[430,932,'hi']])) {
  const main=w===390;
  const [next,buyer,send,verify,complete,confirm,save]=voices[locale];
  const ctx=await browser.newContext({viewport:{width:w,height:h},deviceScaleFactor:main?2:1,isMobile:true,hasTouch:true,
    reducedMotion:main?'no-preference':'reduce'});
  const page=await ctx.newPage();page.setDefaultTimeout(15000);
  let liveTiles=0;let mapFailure=!main;
  const errors=[];page.on('pageerror',error=>errors.push(error.message));
  const by=id=>page.getByTestId(id).filter({visible:true});
  const btn=name=>page.getByRole('button',{name,exact:true}).filter({visible:true});
  const shot=async filename=>{if(main){await page.waitForTimeout(340);await page.screenshot({path:resolve(out,filename+'.png'),caret:'hide'});}};
  const tileCache=new Map();
  await ctx.route('https://tiles.openfreemap.org/**',async r=>{
    if(mapFailure)return r.abort();
    const url=r.request().url();
    try {
      if(!tileCache.has(url))tileCache.set(url,exec('curl',['-fsS','--compressed','--max-time','14',url],{encoding:'buffer',maxBuffer:9*1024*1024}));
      const {stdout}=await tileCache.get(url);
      if(/\.pbf/.test(url))liveTiles++;
      await r.fulfill({body:stdout,contentType:/\.pbf/.test(url)?'application/x-protobuf':'application/json',headers:{'Access-Control-Allow-Origin':'*'}});
    } catch { await r.abort(); }
  });
  let queryFixture=0;
  await ctx.route('https://photon.komoot.io/**',r=>{
    const u=new URL(r.request().url()),q=u.searchParams.get('q')||'';
    if(q==='Server unavailable')return r.fulfill({status:503,headers:{'Access-Control-Allow-Origin':'*'}});
    const props=providerFixtures[queryFixture];
    const features=q==='No matching address'||u.pathname.includes('reverse')?[]:[
      {type:'Feature',geometry:{type:'Point',coordinates:[80.2707+queryFixture*.004,13.0827]},properties:{countrycode:'IN',country:'India',...props}},
    ];
    return r.fulfill({json:{type:'FeatureCollection',features},headers:{'Access-Control-Allow-Origin':'*'}});
  });
  async function search(i, takeShots=false){
    queryFixture=i;
    await by('business-location-search').fill(providerFixtures[i].name);
    await by('business-location-search-submit').tap();
    await by('business-location-result').first().waitFor();
    if(takeShots)await shot('15-location-search-results');
    await by('business-location-result').first().tap();
    await by('business-location-preview-address').waitFor();
    assert.equal(await by('business-location-preview-address').textContent(),providerFixtures[i].name);
    if(takeShots)await shot('16-selected-address');
    await btn(confirm).tap();
  }
  const tape=[];
  const cdp=main&&process.env.LOCATION_VIDEO==='1'?await ctx.newCDPSession(page):null;
  await page.goto(src,{waitUntil:'domcontentloaded',timeout:95000});
  await btn('Get Started').waitFor({timeout:40000});
  await page.evaluate(()=>document.fonts.ready);
  await btn('Get Started').tap();
  if(locale!=='en')await page.getByRole('radio',{name:locale==='ta'?'தமிழ்':'हिन्दी',exact:true}).tap();
  await btn(next).tap();
  await page.getByRole('radio',{name:buyer,exact:true}).tap();
  await btn(next).tap();await by('phone-number').fill('9000000005');
  await btn(send).tap();await by('otp-code').fill('024681');await btn(verify).tap();
  await by('market-lot-tomato').tap();
  await page.getByTestId('market-lot-detail').waitFor();
  const bidText={en:'Place a bid',ta:'விலை முன்வை',hi:'बोली लगाएँ'};
  const bid=btn(bidText[locale]);
  if(await bid.count()) await bid.tap();
  else await by('market-lot-detail').getByRole('button').last().tap();
  await by('market-verification-gate').waitFor();
  const completeButton=btn(complete);
  if(await completeButton.count())await completeButton.tap();
  else await by('market-verification-gate').getByRole('button').first().tap();
  await by('business-full-name').waitFor();
  if(cdp){
    cdp.on('Page.screencastFrame',frame=>{
      tape.push([frame.data,frame.metadata.timestamp]);
      void cdp.send('Page.screencastFrameAck',{sessionId:frame.sessionId}).catch(()=>{});
    });
    await cdp.send('Page.startScreencast',{format:'jpeg',quality:87,maxWidth:520,maxHeight:1125});
  }
  await shot('13-business-location-widget');
  if(process.env.LOCATION_WIDGET_ONLY==='1'){
    const map=by('business-map-expand'), manual=by('business-location-manual');
    const preview=by('business-map-thumbnail');
    assert.equal(await by('business-map-pan').count(),0);
    const frame=await preview.boundingBox();
    assert.equal(frame.width,68);
    assert.equal(frame.height,50);
    assert.ok((await map.boundingBox()).height>=48 && (await manual.boundingBox()).height>=48);
    if(w===390) {
      const nextButton=await btn(next).boundingBox();
      assert.ok(nextButton.y+nextButton.height<=h);
    }
    if(w===320){
      await page.addStyleTag({content:'[data-testid="business-map-expand"] *, [data-testid="business-location-manual"] * {font-size:22px!important;line-height:29px!important}'});
      await manual.scrollIntoViewIfNeeded();
    }
    await page.screenshot({path:resolve(out,`widget-${w}-${locale}.png`),caret:'hide'});
    // Tap the preview pixels, not merely the label.
    await preview.scrollIntoViewIfNeeded();
    const tap=await preview.boundingBox();
    await page.touchscreen.tap(tap.x+tap.width/2,tap.y+tap.height/2);
    await by('business-map-fullscreen').waitFor();
    await by('business-map-fullscreen').getByTestId('onboarding-back').tap();
    await by('business-map-fullscreen').waitFor({state:'hidden'});
    await manual.tap();
    await by('app-bottom-sheet').waitFor();
    assert.equal(await by('business-map-fullscreen').count(),0);
    await by('sheet-close').tap();
    assert.deepEqual(errors,[]);
    results.push({viewport:[w,h],locale,previewOpensMap:true,manualOpensAddressDirectly:true,enlargedText:w===320});
    console.log(JSON.stringify(results.at(-1)));
    await ctx.close();
    continue;
  }
  await by('business-full-name').fill('Meera Patil');await by('business-market-name').fill('Orchard Demo');
  if(main){
    await by('business-map-expand').tap();await by('business-map-fullscreen').waitFor();
    // Live provider tiles are relayed byte-for-byte. No fake rendered map.
    const drawn=await page.getByText('© OpenStreetMap',{exact:true}).waitFor({timeout:27000}).then(()=>true,()=>false);
    if(drawn)assert.ok(liveTiles>0);
    await shot('14-location-fullscreen');
    await by('business-map-recenter').tap();
    await page.getByText(/Location permission is off|Couldn’t get your location/i).waitFor();
    await shot('A-location-permission');
    await search(0,true);
    assert.equal(await by('app-bottom-sheet').count(),0);
    assert.match(await by('business-location-summary').textContent(),/600012/);
    await by('business-location-edit').tap();
    assert.equal(await by('business-location-postcode').inputValue(),'600012');
    await shot('A-edit-address');
    await by('address-extras').tap();
    assert.equal(await by('business-location-locality').inputValue(),'Periamet');
    await by('business-location-address').fill('Updated demo market');
    assert.equal(await btn(save).isEnabled(),false);
    await by('address-clear-pin').tap();
    await btn(save).tap();assert.match(await by('business-location-summary').textContent(),/Updated demo market/);
    await by('business-location-edit').tap();
    await by('business-location-choose').tap();await by('business-map-fullscreen').waitFor();
    await search(1);await by('app-bottom-sheet').waitFor();
    // Return to the editor from its map preserves the existing form.
    assert.equal(await by('business-location-address').inputValue(),'Updated demo market');
    assert.equal(await by('business-location-postcode').inputValue(),'600012');
    await by('sheet-close').tap();
    assert.match(await by('business-location-summary').textContent(),/Updated demo market/);
    results.push({viewport:[w,h],locale,liveTiles,attributionVisible:drawn,completeSelection:true,editAndPinClear:true,denied:true});
  }
  // Restart the brand-new account's draft by returning to the same lot without saving.
  if(main){
    await by('onboarding-back').tap();
    await by('market-lot-tomato').tap().catch(()=>{});
    await btn('Place a bid').tap();await btn('Verify business').tap();await by('business-full-name').waitFor();
    await by('business-full-name').fill('Meera Patil');await by('business-market-name').fill('Orchard Demo');
    mapFailure=true;
    await by('business-map-expand').tap();await btn('Retry map').waitFor();
    await shot('A-tile-failure');
    await by('business-location-search').fill('No matching address');await by('business-location-search-submit').tap();
    await page.getByText(/No places found/).waitFor();
    await page.waitForTimeout(1050);
    await by('business-location-search').fill('Server unavailable');await by('business-location-search-submit').tap();
    await page.getByText(/Search is unavailable/).waitFor();
    await page.waitForTimeout(1050);
    await search(1);
    await by('app-bottom-sheet').waitFor();
    assert.equal(await by('business-location-postcode').inputValue(),'');
    assert.equal(await by('business-location-city').inputValue(),'Chennai');
    await shot('A-missing-pin');
    await by('business-location-postcode').fill('600013');await btn(save).tap();
    assert.match(await by('business-location-summary').textContent(),/600013/);
    await by('onboarding-back').tap();await by('market-lot-tomato').tap().catch(()=>{});
    await btn('Place a bid').tap();await btn('Verify business').tap();await by('business-full-name').waitFor();
    await by('business-map-expand').tap();await search(2);
    await by('app-bottom-sheet').waitFor();
    assert.equal(await by('business-location-city').inputValue(),'');
    assert.equal(await by('business-location-state').inputValue(),'Tamil Nadu');
    await shot('A-multiple-missing');
    await by('business-location-city').fill('Chennai');await by('business-location-postcode').fill('600014');
    await btn(save).tap();assert.match(await by('business-location-summary').textContent(),/600014/);
    await by('onboarding-back').tap();await by('market-lot-tomato').tap().catch(()=>{});
    await btn('Place a bid').tap();await btn('Verify business').tap();await by('business-full-name').waitFor();
  }
  await by('business-full-name').fill('Meera Patil');await by('business-market-name').fill('Orchard Demo');
  await by('business-location-manual').tap();await by('app-bottom-sheet').waitFor();
  if(w===320){
    await page.addStyleTag({content:'[data-testid="app-bottom-sheet"] input, [data-testid="app-bottom-sheet"] [role="button"], [data-testid="app-bottom-sheet"] [role="heading"], [data-testid="app-bottom-sheet"] [id$="-label"] {font-size:22px!important;line-height:29px!important}'});
    const box=await by('app-bottom-sheet').boundingBox();
    assert.ok(box.y>=0 && box.y+box.height<=h+1);
    assert.ok(await btn(save).isVisible());
  }
  assert.equal(await by('business-map-fullscreen').count(),0);
  await by('business-location-address').fill('Demo produce market');
  await by('sheet-close').tap();await by('business-location-manual').tap();
  assert.equal(await by('business-location-address').inputValue(),'Demo produce market');
  await by('business-location-city').fill('Chennai');await by('business-location-state').fill('Tamil Nadu');
  await by('business-location-postcode').fill(locale==='hi'?'६००००१':locale==='ta'?'௬௦௦௦௦௧':'600001');
  assert.equal(await by('business-location-postcode').inputValue(),'600001');
  await page.evaluate(()=>document.activeElement?.blur());await shot('17-manual-address-sheet');
  await btn(save).tap();await by('business-location-summary').waitFor();
  assert.match(await by('business-location-summary').textContent(),/Demo produce market.*600001/);
  assert.equal(await by('business-market-name').inputValue(),'Orchard Demo');
  await shot('18-saved-address');
  await btn(complete).waitFor(); await shot('19-business-verification');
  if(main){
    await btn(complete).tap();await by('market-home').waitFor();
    assert.equal(await by('first-bid-reward').count(),0,'Location approval does not confirm Aadhaar identity');
  }
  assert.deepEqual(errors,[]);
  results.push({viewport:[w,h],locale,manual:true,draftRecovery:true,businessReview:true});
  console.log(JSON.stringify(results.at(-1)));
  if(cdp){
    await page.waitForTimeout(600);
    await cdp.send('Page.stopScreencast');
    await writeFile(resolve(out,'tape.json'),JSON.stringify(tape));
  }
  await ctx.close();
}
await writeFile(resolve(out,'results.json'),JSON.stringify(results,null,2));
}finally{await browser.close();}
