// Synthetic billing fixture only: serve an isolated dev export, never contact payment services.
import assert from 'node:assert/strict';
import { mkdir, stat } from 'node:fs/promises';
import { extname, resolve, sep } from 'node:path';
import { chromium } from 'playwright-core';
const root=resolve(process.env.WALLET_CELEBRATION_DIST||'dist');
const evidence=process.env.WALLET_CELEBRATION_EVIDENCE;
if(evidence)await mkdir(evidence,{recursive:true});
const origin='https://wallet-celebration.test.invalid';
const mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.ttf':'font/ttf','.woff2':'font/woff2','.png':'image/png','.jpg':'image/jpeg','.webp':'image/webp','.svg':'image/svg+xml','.json':'application/json'};
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',args:['--no-sandbox','--disable-dev-shm-usage','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
const cases=[['successful','no-preference'],['successful','reduce'],['failed','reduce'],['pending','reduce'],['cancelled','reduce'],['membership','reduce']].filter(([s,m])=>!process.env.WALLET_CELEBRATION_CASE||process.env.WALLET_CELEBRATION_CASE===`${s}-${m}`);
try {
  for(const [scenario,motion] of cases){
    const context=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:2,reducedMotion:motion});
    const errors=[];
    await context.route('**/*',async route=>{
      const url=new URL(route.request().url());
      if(url.origin!==origin||route.request().method()!=='GET')return route.abort();
      const path=resolve(root,'.'+decodeURIComponent(url.pathname));
      if(path!==root&&!path.startsWith(root+sep))return route.abort();
      for(const f of [path,path+'.html',resolve(path,'index.html')])if(await stat(f).then(x=>x.isFile(),()=>false))return route.fulfill({path:f,contentType:mime[extname(f)]});
      return route.fulfill({status:404});
    });
    const page=await context.newPage();page.setDefaultTimeout(30000);page.on('pageerror',e=>errors.push(e.message));
    const by=id=>page.getByTestId(id).filter({visible:true});
    const button=name=>page.getByRole('button',{name,exact:true}).filter({visible:true});
    const shot=async label=>{if(evidence)await page.screenshot({path:resolve(evidence,`${scenario}-${motion}-${label}.png`)});};
    try {
      console.log('START',scenario,motion);
      await page.goto(origin,{waitUntil:'domcontentloaded',timeout:120000});
      await button('Get Started').tap();await button('Continue').tap();
      await page.getByRole('radio',{name:'Buyer',exact:true}).tap();await button('Continue').tap();
      await by('phone-number').fill('9000000005');await button('Send OTP').tap();
      await by('otp-code').fill('024681');
      await by('market-profile').tap();
      let initialBalance='';
      if(scenario==='membership'){
        await by('profile-passes').tap();await by('passes-manage-membership').tap();await by('billing-plan-continue').tap();await by('billing-verify-note-continue').tap();await by('billing-review').waitFor();
      }else{
        await by('profile-wallet').tap();await by('wallet-sheet').waitFor();
        initialBalance=await by('wallet-balance').textContent();
        await button('Add coins').last().tap();await by('wallet-recharge').waitFor();
        await by('billing-preset-10000').tap();await by('billing-continue').tap();await by('billing-verify-note-continue').tap();await by('billing-review').waitFor();
      }
      await by('billing-demo-'+(scenario==='membership'?'successful':scenario)).tap();await page.waitForTimeout(300);
      const pay=await by('billing-pay').boundingBox(),py=pay.y+pay.height/2;
      const cdp=await context.newCDPSession(page);
      const touch=(type,x,y)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:type==='touchEnd'?[]:[{x,y}]});
      await touch('touchStart',pay.x+28,py);
      for(let i=1;i<=12;i++){await touch('touchMove',pay.x+28+(pay.width-45)*i/12,py);await page.waitForTimeout(16);}
      await touch('touchEnd');await by('billing-pay-step').waitFor();await page.waitForTimeout(500);await by('pay-step-upi-0').tap();
      if(scenario==='membership'){
        await by('membership-gift').waitFor();
        assert.equal(await by('wallet-celebration').count(),0,'membership uses its own gift');
      }else if(scenario==='successful'){
        await by('wallet-celebration').waitFor();
        assert.equal(await by('billing-done').count(),0,'no extra success screen');
        assert.equal(await by('membership-gift').count(),0,'wallet only');
        const credited=by('wallet-celebration').getByText('+100',{exact:true}).waitFor();
        if(motion==='no-preference'){
          await by('wallet-celebration-skip').waitFor();
          await page.waitForTimeout(900);await shot('pour');
        }
        await credited;await by('wallet-celebration-continue').waitFor();await shot('credited');
        assert.match(await by('wallet-celebration-balance').textContent(),/100/);
        await page.waitForTimeout(1500);assert.equal(await by('wallet-celebration').count(),1,'waits for the person');
        await by('wallet-celebration-continue').tap();
        await by('wallet-celebration').waitFor({state:'hidden'});await by('wallet-sheet').waitFor();
        const newBalance=await by('wallet-balance').textContent();
        const number=s=>Number(s.replace(/[^0-9]/g,''));
        assert.equal(number(newBalance)-number(initialBalance),100,'credit exactly once');
        await button('Add coins').last().tap();await by('wallet-recharge').waitFor();
        assert.equal(await by('wallet-celebration').count(),0,'no replay on reopen');
      }else{
        await by('billing-outcome').waitFor();
        const text={failed:'Payment unsuccessful',pending:'Payment confirmation pending',cancelled:'Payment cancelled'}[scenario];
        await page.getByText(text,{exact:true}).first().waitFor();
        assert.equal(await by('wallet-celebration').count(),0,'not a confirmed credit');
      }
      assert.deepEqual(errors,[]);console.log('PASS',scenario,motion);
    }catch(error){await shot('failure').catch(()=>{});console.error((await page.locator('body').innerText().catch(()=>'' )).slice(0,1800));throw error;}
    finally{await context.close();}
  }
}finally{await browser.close();}
