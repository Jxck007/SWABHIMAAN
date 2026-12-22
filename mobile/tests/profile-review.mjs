import assert from 'node:assert/strict';
import { Buffer } from 'node:buffer';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { createServer } from 'node:http';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { extname, resolve, sep } from 'node:path';
import { chromium } from 'playwright-core';

const dir=resolve(process.env.PROFILE_BUILD || '../../web-review');
const out=resolve(process.env.PROFILE_RESULTS || '../../review-results');
await mkdir(out,{recursive:true});
const types={'.html':'text/html','.css':'text/css','.js':'text/javascript','.map':'application/json',
  '.json':'application/json','.png':'image/png','.webp':'image/webp','.ttf':'font/ttf','.mp4':'video/mp4','.svg':'image/svg+xml'};
const server=createServer(async(req,res)=>{
  const p=resolve(dir,'.'+decodeURIComponent(new URL(req.url,'http://localhost').pathname));
  if(p!==dir&&!p.startsWith(dir+sep)){res.writeHead(404).end();return;}
  for(const f of [p,p+'.html',resolve(p,'index.html')])try{const body=await readFile(f);res.writeHead(200,{'Content-Type':types[extname(f)]??'application/octet-stream'}).end(body);return;}catch{}
  res.writeHead(404).end();
});
await new Promise(ok=>server.listen(0,'127.0.0.1',ok));
const chrome=resolve(process.env.CHROMIUM_PATH||'../../browser/chrome');
const browser=await chromium.launch({executablePath:chrome,args:['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage',...(process.env.PROFILE_SOFTWARE_GL==='1'?['--use-gl=angle','--in-process-gpu']:[])]});
const base=process.env.PROFILE_DEV_URL || 'http://127.0.0.1:'+server.address().port;
const results=[];
try {
for(const [width,height] of (process.env.PROFILE_DEBUG_SINGLE ? [[390,844]] : [[390,844],[320,568],[430,932]])) {
  const layoutOnly=process.env.PROFILE_LAYOUT_ONLY==='1';
  const main=width===390 && !layoutOnly && process.env.PROFILE_CAPTURE!=='0';
  const recordFlip=width===390 && layoutOnly && process.env.PROFILE_RECORD_FLIP==='1';
  let recordCard=false;
  const context=await browser.newContext({viewport:{width,height},isMobile:true,hasTouch:true,reducedMotion:main||recordFlip?'no-preference':'reduce'});
  const fetchSource=promisify(execFile);
  await context.route('https://tiles.openfreemap.org/**',async route=>{
    if(process.env.PROFILE_TILES!=='1') return route.abort();
    const url=route.request().url();
    try {
      const {stdout}=await fetchSource('curl',['-fsS','--compressed','--max-time','18',url],{encoding:'buffer',maxBuffer:8*1024*1024});
      const ext=extname(new URL(url).pathname);
      await route.fulfill({status:200,body:stdout,contentType:ext==='.pbf'?'application/x-protobuf':(types[ext]??'application/json'),
        headers:{'Access-Control-Allow-Origin':'*'}});
    } catch {await route.abort();}
  });
  if (process.env.PROFILE_LIVE_SEARCH==='1') await context.route('https://photon.komoot.io/api/**',async route=>{
    try {
      const {stdout}=await promisify(execFile)('curl',['-fsS','--max-time','20',route.request().url()]);
      await route.fulfill({status:200,body:stdout,contentType:'application/json',headers:{'Access-Control-Allow-Origin':'*'}});
    } catch {await route.abort();}
  });
  const page=await context.newPage();
  page.setDefaultTimeout(14000);
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  if (process.env.PROFILE_DEBUG) {
    page.on('console',m=>{if(m.type()==='error'||m.type()==='warning')console.log('console',m.text().slice(0,900));});
    page.on('framenavigated',f=>f===page.mainFrame()&&console.log('nav',f.url()));
    page.on('requestfailed',r=>console.log('request-failure',r.url(),r.failure()?.errorText));
    page.on('response',r=>{if(r.status()>=400)console.log('response',r.status(),r.url());});
  }
  const by=id=>page.getByTestId(id).filter({visible:true});
  const btn=name=>page.getByRole('button',{name,exact:true}).filter({visible:true});
  const save=async name=>{if(main)await page.screenshot({path:resolve(out,name+'.png')});};
  const tape=[];
  const cdp=main||recordFlip?await context.newCDPSession(page):null;
  if(cdp){
    cdp.on('Page.screencastFrame',e=>{
      if(main||recordCard) tape.push([e.data,e.metadata.timestamp]);
      void cdp.send('Page.screencastFrameAck',{sessionId:e.sessionId}).catch(()=>{});
    });
    await cdp.send('Page.startScreencast',{format:'jpeg',quality:83,maxWidth:430,maxHeight:932});
  }
  const hold=()=>main?page.waitForTimeout(780):Promise.resolve();
  try {
  await page.goto(base,{waitUntil:'domcontentloaded',timeout:100000});
  await btn('Sign In').waitFor({timeout:35000});
  if (!layoutOnly) {
    await btn('Get Started').tap();
    await btn('Continue').tap();
    assert.equal(await btn('Continue').isEnabled(),false,'Role must start unselected');
    await page.getByRole('radio',{name:'Buyer',exact:true}).tap();
    await btn('Continue').tap();
  } else await btn('Sign In').tap();
  const phone=by('phone-number');
  await phone.fill('+91 90000-00005');
  assert.equal(await phone.inputValue(),'9000000005');
  await phone.press('End');
  await phone.press('4');
  assert.equal((await phone.inputValue()).length,10);
  await phone.fill('9000000005');
  await save('01-phone');await hold();
  await btn('Send OTP').tap();
  const otp=by('otp-code');
  if (layoutOnly) await otp.fill('024681');
  else {
  await otp.fill('023681');
  await btn('Verify').tap();
  await by('otp-rejection-x').waitFor();
  await save('02-wrong-otp');
  await by('otp-retry-warning').waitFor();
  await by('otp-retry-warning').waitFor({state:'hidden'});
  assert.equal(await otp.inputValue(),'023681','Reject must retain digits');
  // Touch the third visible slot, then edit through the same accessible field.
  const third=by('otp-slot').nth(2);
  const pos=await third.boundingBox(); assert(pos);
  await page.touchscreen.tap(pos.x+pos.width/2,pos.y+pos.height/2);
  await page.waitForTimeout(140);
  const selection=await otp.evaluate(el=>[el.selectionStart,el.selectionEnd]);
  assert.deepEqual(selection,[2,3],'Tapping third slot selects only that digit');
  await page.keyboard.press('Backspace');
  assert.equal(await otp.inputValue(),'02 681');
  await page.keyboard.insertText('4');
  assert.equal(await otp.inputValue(),'024681');
  }
  await btn('Verify').tap();
  await by('otp-success-tick').waitFor();
  await by('market-home').waitFor();
  assert.equal(await by('first-bid-reward').count(),0,'No gift after phone OTP alone');
  if(layoutOnly){
    await btn('Profile').tap();
    const edit=btn('Edit profile');
    await edit.waitFor();
    assert.equal(await edit.count(),1);
    assert.equal((await edit.textContent())?.trim(),'','Edit control should be an icon, not a text button');
    const target=await edit.boundingBox();
    assert(target&&target.width>=48&&target.height>=48);
    await edit.tap();
    await by('profile-name').fill('Meera Patil');
    await btn('Save changes').tap();
    await by('profile-identity').getByText('Meera Patil',{exact:true}).waitFor();
    const [phoneBox,cardBox,accountBox]=await Promise.all(['profile-phone','profile-primary-card','profile-security'].map(id=>by(id).boundingBox()));
    assert(phoneBox&&cardBox&&accountBox);
    assert(cardBox.y>=phoneBox.y+phoneBox.height,'Card follows the phone number');
    assert(accountBox.y>=cardBox.y+cardBox.height,'Account follows the card');
    assert(cardBox.x>=0&&cardBox.x+cardBox.width<=width);
    const card=by('benefit-flip');
    assert.equal(await by('profile-primary-card').getByRole('button').count(),1,'Only the card flips; details are grouped under Manage');
    await card.scrollIntoViewIfNeeded();
    recordCard=true;
    await page.screenshot({path:resolve(out,'profile-'+width+'.png')});
    if(recordFlip) await page.waitForTimeout(550);
    await card.tap();
    await page.waitForFunction(()=>Number(getComputedStyle(document.querySelector('[data-testid="wallet-face"]')).opacity)===1);
    await by('wallet-face').getByText('₹425.00',{exact:true}).waitFor();
    assert.equal(Math.round((await by('profile-primary-card').boundingBox()).height),Math.round(cardBox.height));
    await page.screenshot({path:resolve(out,'profile-wallet-'+width+'.png')});
    if(recordFlip) await page.waitForTimeout(800);
    await card.press('Enter');
    await page.waitForFunction(()=>Number(getComputedStyle(document.querySelector('[data-testid="membership-face"]')).opacity)===1);
    if(recordFlip) await page.waitForTimeout(650);
    assert(!errors.length,errors.join('\n'));
    results.push({width,height,passed:true,errors});
    console.log('Passed Profile layout and editor:',width,height);
    continue;
  }
  if(process.env.PROFILE_QUICK!=='1'){
  await btn('Profile').tap();
  await by('profile-experience').waitFor();
  await save('03-profile');await hold();
  await by('benefit-flip').tap();
  await page.waitForTimeout(main?650:80);
  assert.equal(await by('wallet-face').evaluate(el=>Number(getComputedStyle(el).opacity)),1);
  await by('benefit-flip').scrollIntoViewIfNeeded(); await save('04-wallet-card');await hold();
  await by('profile-wallet').tap();
  await by('wallet-sheet').waitFor();
  for(const label of ['Pending','Successful','Failed'])assert((await page.getByText(label,{exact:false}).count())>0);
  await save('05-wallet-history');await hold();
  await btn('Close').tap();
  await by('benefit-flip').tap();await by('profile-membership').tap();
  await by('subscription-sheet').waitFor();
  await save('06-subscription');await hold();
  await btn('Close').tap();
  await by('profile-edit').tap();
  await by('profile-name').fill('Meera Patil');
  await btn('Save changes').tap();
  await page.getByText('Meera Patil',{exact:true}).first().waitFor();
  await by('profile-language').tap();await page.getByRole('radio',{name:'தமிழ்',exact:true}).tap();await btn('Apply').tap();
  await page.getByText('சந்தா',{exact:true}).first().waitFor();await save('07-tamil');await hold();
  await by('profile-language').tap();await page.getByRole('radio',{name:'हिन्दी',exact:true}).tap();await btn('பயன்படுத்து').tap();
  await page.getByText('सदस्यता',{exact:true}).first().waitFor();await save('08-hindi');await hold();
  await by('profile-language').tap();await page.getByRole('radio',{name:'English',exact:true}).tap();await btn('लागू करें').tap();
  await btn('Back to marketplace').tap();
  }
  await by('market-lot-tomato').tap();await btn('Place a bid').tap();await btn('Verify business').tap();
  await by('business-full-name').fill('Meera Patil');
  await by('business-market-name').fill('Orchard Demo');
  await by('business-map-expand').tap();await by('business-map-fullscreen').waitFor();
  await by('business-location-search').fill('Chennai Central'); await hold();
  if (process.env.PROFILE_LIVE_SEARCH==='1') {
    await by('business-location-search-submit').tap();
    await by('business-location-result').first().tap({timeout:25000});
    assert.match(await by('business-location-preview-address').textContent(),/Chennai Central/i);
    assert.match(await by('business-location-preview-postcode').textContent(),/\d{6}/);
  }
  if(process.env.PROFILE_TILES==='1'){
    await by('business-map-zoom-in').waitFor({timeout:26000});
    await hold();
  }
  await save('09-map');
  const mapManual=by('business-map-fullscreen').getByRole('button',{name:'Enter address manually',exact:true});
  if(await mapManual.count()) await mapManual.tap(); else {await page.keyboard.press('Escape').catch(()=>{});await by('business-location-manual').tap();}
  await by('business-location-address').fill('Demo produce market');
  await by('business-location-city').fill('Chennai');
  await by('business-location-state').fill('Tamil Nadu');
  const pin=by('business-location-postcode');
  await pin.fill('00000');await btn('Save address').tap();assert.equal(await by('business-location-address').count(),1);
  await pin.fill('६००००१9');
  assert.equal(await pin.inputValue(),'600001');
  await save('10-address');await hold();await btn('Save address').tap();
  assert.match(await by('business-location-summary').textContent(),/Chennai, Tamil Nadu, 600001/);
  await save('11-business-verification');await hold();
  await btn('Verify business').tap();
  if (!layoutOnly) {
  await by('first-bid-reward').waitFor({timeout:24000});
  await by('reward-box-touch').tap({timeout:26000});
  await by('reward-voucher-save').waitFor({timeout:26000});
  await save('12-voucher');await hold();await by('reward-voucher-save').tap();
  }
  await by('market-lot-detail').waitFor();
  assert.equal(await by('market-bid-confirmed').count(),0,'Verification cannot place a bid');
  await btn('Place a bid').tap();
  await by('bid-price').fill('46');
  await btn('Submit bid').tap();
  await btn('Unlock with membership').tap();
  await by('market-contact-unlocked').waitFor();
  assert.match(await by('market-contact-unlocked').textContent(),/do not reduce/);

  await by('market-close-lot').tap();
  await btn('Profile').tap();
  await by('profile-voucher-art').waitFor();
  await page.getByRole('img',{name:/One free contact/i}).waitFor();
  await by('benefit-flip').tap();
  await page.waitForTimeout(main?650:80);
  await by('wallet-face').getByText('₹425.00',{exact:true}).waitFor();
  await save('13-profile-reward');await hold();
  assert(!errors.length,errors.join('\n'));
  results.push({width,height,passed:true,errors});
  } catch(e) {
    await page.screenshot({path:resolve(out,'failed-'+width+'.png')}).catch(()=>{});
    console.error('FAILED',width,page.url(),(await page.locator('body').innerText().catch(()=>'' )).slice(-1700),errors);
    throw e;
  } finally {
    if(cdp){
      await cdp.send('Page.stopScreencast').catch(()=>{});
      const frames=resolve(out,'frames');await mkdir(frames,{recursive:true});
      const files=tape.map((_,i)=>i.toString().padStart(5,'0')+'.jpg');
      await Promise.all(tape.map(([data],i)=>writeFile(resolve(frames,files[i]),Buffer.from(data,'base64'))));
      const list=files.map((f,i)=>`file '${f}'\nduration ${Math.min(1.2,Math.max(.034,(tape[i+1]?.[1]??tape[i][1]+1)-tape[i][1]))}`).join('\n');
      if(files.length)await writeFile(resolve(frames,'frames.txt'),list+`\nfile '${files.at(-1)}'\n`);
    }
    await context.close();
  }
  console.log('Passed',width,height);
}
await writeFile(resolve(out,'results.json'),JSON.stringify(results,null,2));
} finally {await browser.close();server.close();}
