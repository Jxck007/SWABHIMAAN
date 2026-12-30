import assert from 'node:assert/strict';
import { mkdir, readFile, stat } from 'node:fs/promises';
import { extname, resolve, sep } from 'node:path';
import { chromium } from 'playwright-core';

const base = process.env.AUTH_BASE_URL || 'https://onboarding.test';
const staticBuild = process.env.AUTH_STATIC_DIR && resolve(process.env.AUTH_STATIC_DIR);
const out = resolve(process.env.ONBOARDING_RESULTS_DIR || 'test-results/onboarding-polish');
await mkdir(out, {recursive:true});
const mascot = JSON.parse(await readFile(new URL('../assets/mascot/onboarding-player.json',import.meta.url),'utf8'));
const mouth = mascot.assets.find(a=>a.id==='character')?.layers.find(l=>l.nm==='Language | speaking');
assert(mouth&&mouth.ip===486&&mouth.op===526&&mouth.ks.s.a===1&&mouth.ks.s.k.length>4,'approved speech asset has a moving mouth, not merely a generic selection pose');
const browser = await chromium.launch({executablePath: process.env.CHROMIUM_PATH || '/usr/bin/chromium',args:['--no-sandbox']});
const locales = [
  {locale:'en',width:390,height:844,radio:'English',go:'Continue',buyer:'Buyer',send:'Send OTP',verify:'Verify',rejected:'Incorrect code. Try again.',confirmed:'Verified',helper:'Enter your mobile number to continue.',reduced:false},
  {locale:'ta',width:320,height:680,radio:'தமிழ்',go:'தொடரவும்',buyer:'வாங்குபவர்',send:'குறியீட்டை அனுப்பு',verify:'சரிபார்',rejected:'தவறான குறியீடு. மீண்டும் முயலுங்கள்.',confirmed:'சரிபார்க்கப்பட்டது',helper:'மொபைல் எண்ணை உள்ளிடவும்.',reduced:false},
  {locale:'hi',width:412,height:844,radio:'हिन्दी',go:'जारी रखें',buyer:'खरीदार',send:'कोड भेजें',verify:'पुष्टि करें',rejected:'गलत कोड। फिर कोशिश करें।',confirmed:'सत्यापित',helper:'आगे बढ़ने के लिए मोबाइल नंबर भरें।',reduced:true},
];
try {
  for (const l of locales.filter(item=>!process.env.ONBOARDING_LOCALE||process.env.ONBOARDING_LOCALE===item.locale)) {
    const ctx = await browser.newContext({viewport:{width:l.width,height:l.height},isMobile:true,hasTouch:true,reducedMotion:l.reduced?'reduce':'no-preference'});
    if (staticBuild) await ctx.route('**/*',async route=>{
      const url = new URL(route.request().url());
      if(url.origin!==new URL(base).origin) return route.abort();
      const candidate=resolve(staticBuild,'.'+decodeURIComponent(url.pathname));
      if(candidate!==staticBuild&&!candidate.startsWith(staticBuild+sep))return route.abort();
      for(const path of [candidate,candidate+'.html',resolve(candidate,'index.html')]){
        if(await stat(path).then(i=>i.isFile(),()=>false)){
          const mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.woff2':'font/woff2','.ttf':'font/ttf','.png':'image/png','.webp':'image/webp','.svg':'image/svg+xml','.json':'application/json'};
          return route.fulfill({path,contentType:mime[extname(path)]});
        }
      }
      return route.fulfill({status:404});
    });
    const page=await ctx.newPage();const errors=[];page.on('pageerror',e=>errors.push(e.message));
    page.on('console',m=>{if(m.type()==='error' && !m.text().includes('WebSocket')) console.log('BROWSER',m.text().slice(0,280))});
    const test=id=>page.getByTestId(id).filter({visible:true});
    const button=name=>page.getByRole('button',{name,exact:true}).filter({visible:true});
    const radio=name=>page.getByRole('radio',{name,exact:true}).filter({visible:true});
    const quiet=async()=>{await test('dialogue-typing').waitFor({state:'hidden',timeout:5000});};
    const bounds=async label=>{
      assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),label+' horizontally overflows');
      const bounds=await page.getByRole('heading').filter({visible:true}).first().boundingBox();
      assert(bounds&&bounds.x>=-1&&bounds.x+bounds.width<=l.width+1,label+' heading fits');
    };
    await page.goto(base,{waitUntil:'domcontentloaded',timeout:120000});
    await button('Get Started').waitFor({timeout:120000});await button('Get Started').tap();
    await quiet();
    if(!l.reduced) {
      // Wait for the actual asynchronous Lottie player before changing language.
      await page.locator('[data-mascot-segment]:visible').waitFor({timeout:30000});
      // Choose two different locales so the same mouth cue is restarted for each.
      for(const name of ['தமிழ்','हिन्दी',l.radio]){
        const target=radio(name);
        if(await target.getAttribute('aria-checked')==='true')continue;
        await page.evaluate(()=>{
          window.__speechSamples=[];
          const until=performance.now()+4500;
          function sample(){
            const host=[...document.querySelectorAll('[data-mascot-segment="speech"]')].find(n=>n.getBoundingClientRect().width>0);
            const text=[...document.querySelectorAll('[data-testid="dialogue-typing"]')].find(n=>n.getBoundingClientRect().width>0);
            if(host&&text&&text.textContent)window.__speechSamples.push({text:text.textContent,frame:[...host.querySelectorAll('svg [transform],svg path[d]')].map(n=>n.getAttribute('transform')||n.getAttribute('d')).join('|')});
            if(performance.now()<until)requestAnimationFrame(sample);
          }requestAnimationFrame(sample);
        });
        await target.tap();await page.waitForTimeout(1450);
        const observed=await page.evaluate(()=>window.__speechSamples);
        assert(observed.length>2&&new Set(observed.map(x=>x.text)).size>1&&new Set(observed.map(x=>x.frame)).size>1,'language mouth gesture visibly moves while message reveals');
        await quiet();
      }
    } else await radio(l.radio).tap();
    await bounds('language');
    await button(l.go).tap();await radio(l.buyer).tap();await quiet();await bounds('role');
    await button(l.go).tap();const phone=test('phone-number');await phone.waitFor();await quiet();
    assert.equal(await test('auth-helper').textContent(),l.helper);
    // Validate complete caption survives focus + keyboard viewport shrinks + blur three times.
    for(let i=0;i<3;i++){
      await phone.focus();await page.waitForTimeout(150);await page.setViewportSize({width:l.width,height:345});await test('keyboard-action-region').waitFor();
      assert.equal(await test('dialogue-typing').count(),0);
      await page.evaluate(()=>document.activeElement?.blur());
      await page.evaluate(()=>{window.__captionReplay=false;const until=performance.now()+1200;function monitor(){if([...document.querySelectorAll('[data-testid="dialogue-typing"]')].some(n=>n.getBoundingClientRect().width>0&&n.getBoundingClientRect().height>0))window.__captionReplay=true;if(performance.now()<until)requestAnimationFrame(monitor);}requestAnimationFrame(monitor);});
      await page.setViewportSize({width:l.width,height:l.height});await test('keyboard-action-region').waitFor({state:'hidden'});await page.waitForTimeout(1250);
      assert.equal(await page.evaluate(()=>window.__captionReplay),false,'caption never replayed after keyboard closes');
      assert.equal(await test('auth-helper').textContent(),l.helper);
    }
    await bounds('phone');await page.screenshot({path:resolve(out,l.locale+'-phone.png')});
    await phone.fill('9123456789');assert.equal(await phone.inputValue(),'91234 56789');
    // Real browser key edits exercise separator skipping and caret restoration.
    const position = async n => {
      await phone.focus();
      await phone.press('Home');
      for(let i=0;i<n;i++) await phone.press('ArrowRight');
      assert.equal(await phone.evaluate(el=>el.selectionStart),n);
    };
    await position(6);await phone.press('Backspace');
    assert.equal(await phone.inputValue(),'91235 6789');
    assert.equal(await phone.evaluate(el=>el.selectionStart),4);
    await phone.fill('9123456789');await position(5);await phone.press('Delete');
    assert.equal(await phone.inputValue(),'91234 6789');
    assert.equal(await phone.evaluate(el=>el.selectionStart),5);
    await phone.fill('9123456789');await position(2);await phone.pressSequentially('9');
    assert.equal(await phone.inputValue(),'91234 56789','extra insertion does not replace final digit');
    assert.equal(await phone.evaluate(el=>el.selectionStart),2);
    await phone.fill('9123456789');await position(2);await phone.press('Shift+ArrowRight');await phone.pressSequentially('7');
    assert.equal(await phone.inputValue(),'91734 56789');
    assert.equal(await phone.evaluate(el=>el.selectionStart),3);
    await phone.fill('9000000005');assert.equal(await phone.inputValue(),'90000 00005');
    await button(l.send).tap();const otp=test('otp-code');await otp.waitFor();await quiet();await bounds('otp');
    const motionSamples=()=>page.evaluate(()=>{window.__otpSamples=[];const until=performance.now()+2500;function sample(){for(const id of ['otp-slot-feedback','otp-success']){const el=[...document.querySelectorAll('[data-testid="'+id+'"]')].find(n=>n.getBoundingClientRect().width>0);if(el){const css=getComputedStyle(el);const m=css.transform==='none'?new DOMMatrix():new DOMMatrix(css.transform);window.__otpSamples.push({id,x:m.m41,scale:m.m11,opacity:Number(css.opacity)});}}if(performance.now()<until)requestAnimationFrame(sample);}requestAnimationFrame(sample);});
    await otp.fill('0246817');
    assert.equal(await otp.inputValue(),'0246817');
    assert(await button(l.verify).isDisabled(),'overlong code never silently becomes valid');
    await otp.fill('111111');await motionSamples();await button(l.verify).tap();
    await page.getByText(l.rejected,{exact:true}).waitFor();await page.waitForTimeout(1300); // the cross shows first, then the boxes nudge
    assert.equal(await otp.inputValue(),'111111','rejected code stays editable');
    const rejected=await page.evaluate(()=>window.__otpSamples.filter(x=>x.id==='otp-slot-feedback'));
    if(l.reduced) assert(rejected.every(x=>Math.abs(x.x)<0.01),'reduced motion has no shake');
    else assert(rejected.some(x=>Math.abs(x.x)>0.4),'actual incorrect-code nudge');
    await page.screenshot({path:resolve(out,l.locale+'-rejected.png')});
    await otp.fill('024681');await motionSamples();await button(l.verify).tap();
    await test('otp-verified-status').waitFor({timeout:5000});assert.equal(await test('otp-verified-status').textContent(),l.confirmed);
    await page.waitForTimeout(160);
    const success=await page.evaluate(()=>window.__otpSamples.filter(x=>x.id==='otp-success'));
    if(l.reduced) assert(success.length&&success.every(x=>Math.abs(x.scale-1)<0.01&&x.opacity>0.99),'reduced motion has static success');
    else assert(success.some(x=>x.scale<0.995||x.opacity<0.98),'actual success scale/opacity motion');
    await page.screenshot({path:resolve(out,l.locale+'-after-success.png')});
    await page.waitForURL(/\/market/,{timeout:12000});
    assert.deepEqual(errors,[]);
    console.log('PASS',l.locale,l.width,'language, keyboard x3, OTP recovery & feedback, market navigation',l.reduced?'reduced motion':'motion');
    await ctx.close();
  }
}finally{await browser.close()}
