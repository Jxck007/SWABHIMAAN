import { Buffer } from 'node:buffer';
import assert from 'node:assert/strict';
import { mkdir, stat, writeFile } from 'node:fs/promises';
import { extname, resolve, sep } from 'node:path';
import { chromium } from 'playwright-core';

const base=process.env.REWARD_ORIGIN||'https://phase7.test';
const grower=process.env.REWARD_GROWER_ORIGIN||'http://localhost:3000';
const root=resolve(process.env.REWARD_STATIC_DIR||'dist');
const growerRoot=resolve(process.env.REWARD_GROWER_DIR||'../grower/dist');
const output=resolve(process.env.REWARD_EVIDENCE_DIR||'test-results/reward-refinement');
const baseline=process.env.REWARD_BASELINE==='1';
const adaptive=process.env.REWARD_V30_BASELINE!=='1'&&!baseline;
const cases=[
  {locale:'en',role:'buyer',width:320,height:568,mode:'normal',record:true},
  {locale:'ta',role:'grower',width:390,height:844,mode:'tap'},
  {locale:'hi',role:'buyer',width:430,height:932,mode:'reduce'},
  {locale:'en',role:'grower',width:360,height:800,mode:'interrupt'},
  {locale:'ta',role:'buyer',width:320,height:568,mode:'reduce'},
  {locale:'hi',role:'grower',width:360,height:800,mode:'reduce'},
];
const copy={
  en:{lang:'English',next:'Continue',buyer:'Buyer',grower:'Grower',send:'Send OTP',verify:'Verify',save:'Save address',business:'Verify business',open:'Open gift',collect:'Save to Profile'},
  ta:{lang:'தமிழ்',next:'தொடரவும்',buyer:'வாங்குபவர்',grower:'விவசாயி',send:'குறியீட்டை அனுப்பு',verify:'சரிபார்',save:'முகவரியைச் சேமி',business:'வணிகத்தைச் சரிபார்',open:'பரிசைத் திற',collect:'சுயவிவரத்தில் சேமி'},
  hi:{lang:'हिन्दी',next:'जारी रखें',buyer:'खरीदार',grower:'उत्पादक',send:'कोड भेजें',verify:'पुष्टि करें',save:'पता सहेजें',business:'व्यवसाय सत्यापित करें',open:'इनाम खोलें',collect:'प्रोफ़ाइल में सहेजें'},
};
const mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.ttf':'font/ttf','.woff2':'font/woff2','.png':'image/png','.jpg':'image/jpeg','.webp':'image/webp','.svg':'image/svg+xml','.json':'application/json'};
await mkdir(output,{recursive:true});
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',args:['--no-sandbox','--disable-dev-shm-usage','--use-angle=swiftshader','--enable-unsafe-swiftshader',...(process.env.REWARD_NO_WEBGL==='1'?['--disable-webgl']:[])]});
const results=[];
try{
  for(const c of cases.filter((item,i)=>(!baseline||i<3)&&(!process.env.REWARD_CASE||process.env.REWARD_CASE===item.locale+'-'+item.role+'-'+item.mode))){
    const dir=resolve(output,c.locale+'-'+c.role+'-'+c.width+'-'+c.mode);await mkdir(dir,{recursive:true});
    const ctx=await browser.newContext({viewport:{width:c.width,height:c.height},isMobile:true,hasTouch:true,reducedMotion:c.mode==='reduce'?'reduce':'no-preference'});
    const writes=[];
    await ctx.route('**/*',async route=>{
      const u=new URL(route.request().url()),host=u.origin===base?root:u.origin===grower?growerRoot:null;
      if(route.request().method()!=='GET'){writes.push(u.pathname);return route.abort();}
      if(!host)return route.abort();
      const candidate=resolve(host,'.'+decodeURIComponent(u.pathname));
      if(candidate!==host&&!candidate.startsWith(host+sep))return route.abort();
      for(const f of [candidate,candidate+'.html',resolve(candidate,'index.html')]){
        if(await stat(f).then(x=>x.isFile(),()=>false))return route.fulfill({path:f,contentType:mime[extname(f)]});
      }
      return route.fulfill({status:404});
    });
    const page=await ctx.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
    page.setDefaultTimeout(28000);
    const by=id=>page.getByTestId(id).filter({visible:true}),btn=name=>page.getByRole('button',{name,exact:true}).filter({visible:true}),radio=name=>page.getByRole('radio',{name,exact:true}).filter({visible:true});
    const t=copy[c.locale], data={...c,baseline,errors,writes};
    const shot=async name=>page.screenshot({path:resolve(dir,name+'.png'),caret:'hide',timeout:20000});
    const fits=async (id,min=48)=>{
      const el=by(id),rect=await el.boundingBox();
      assert(rect&&rect.width>=min-1&&rect.height>=min-1,id+' touch');
      assert(rect.x>=-1&&rect.y>=-1&&rect.x+rect.width<=c.width+1&&rect.y+rect.height<=c.height+1,id+' fits viewport '+JSON.stringify(rect));
      return rect;
    };
    let capture, frames=[];
    try{
      await page.goto(base,{waitUntil:'domcontentloaded',timeout:120000});await btn('Get Started').waitFor({timeout:100000});await btn('Get Started').tap();
      await radio(t.lang).tap();await btn(t.next).tap();await radio(t[c.role]).tap();await btn(t.next).tap();
      assert.equal(await by('first-bid-reward').count(),0,'No pre-login gift');
      await by('phone-number').fill('9000000005');await btn(t.send).tap();await by('otp-code').fill('024681');await btn(t.verify).tap();
      const profile=c.role==='buyer'?by('market-profile'):page.frameLocator('iframe[title="SWABHIMAAN Grower Dashboard"]').getByTestId('grower-embedded-profile');await profile.waitFor({timeout:45000});
      assert.equal(await by('first-bid-reward').count(),0,'OTP alone does not grant the gift');
      await profile.tap();await by('profile-security').tap();await by('profile-business-verification-action').tap();await by('business-review-notice').waitFor();
      await by('business-full-name').fill('Review Person');await by('business-market-name').fill('Fictional Orchard');await by('business-location-manual').tap();
      for(const [id,v] of [['address','Fictional Market Road'],['city','Chennai'],['state','Tamil Nadu'],['postcode','600001']])await by('business-location-'+id).fill(v);
      await btn(t.save).tap();await btn(t.business).tap();await by('aadhaar-verification').waitFor();
      assert.equal(await by('first-bid-reward').count(),0,'Business approval alone does not grant the gift');
      assert.equal(await page.locator('input[type=file]').count(),0);
      if(c.record&&process.env.REWARD_RECORD==='1'){
        capture=await ctx.newCDPSession(page);
        capture.on('Page.screencastFrame',f=>{frames.push([f.data,f.metadata.timestamp]);void capture.send('Page.screencastFrameAck',{sessionId:f.sessionId}).catch(()=>{});});
        await capture.send('Page.startScreencast',{format:'jpeg',quality:70,maxWidth:c.width,maxHeight:c.height});
      }
      const start=Date.now();await by('verify-sample-identity').tap();await by('first-bid-reward').waitFor({timeout:45000});
      if(!baseline&&c.mode==='reduce'){
        await by('reward-voucher-save').waitFor();
        assert.equal(await by('reward-box-touch').count(),0);
        assert.equal(await page.locator('canvas[data-testid="reward-gift-3d"]').count(),0);
        data.staticRevealMs=Date.now()-start;
      }else{
        if(!baseline)await by('reward-box-touch').or(by('reward-save-prompt')).first().waitFor({timeout:28000});
        const staticFallback=!baseline&&await by('reward-save-prompt').isVisible();
        if(staticFallback){
          // A low-performance renderer can fall back directly to the same
          // entitlement. Don't count this case as observed 3D choreography.
          data.normalMotionObserved=false;data.fallbackMs=Date.now()-start;
        }else {
        await by('reward-box-touch').waitFor({timeout:28000});data.readyMs=Date.now()-start;
        if(!baseline){
          assert.equal(await by('reward-open-prompt').count(),0);
          data.openPrompt=await fits('reward-box-touch');
          assert.equal(await by('reward-skip-animation').count(),0);
          const canvas=page.locator('canvas[data-testid="reward-gift-3d"]');
          const actualCanvas=await canvas.count()&&await canvas.evaluate(el=>Number(getComputedStyle(el).opacity)>0);
          data.normalMotionObserved=!!actualCanvas;
          data.rendererMode=await page.locator('[data-gift-state]').first().getAttribute('data-gift-mode');
          if(adaptive){
            assert(['3d','poster'].includes(data.rendererMode),'Actual chosen scene mode is reported');
            if(data.rendererMode==='poster')assert.equal(await canvas.count(),0,'Poster path neither allocates nor retains canvas');
          }
          // Tab must stay inside the reward controls, even with an animated gift.
          await page.keyboard.press('Tab');
          assert(await page.evaluate(()=>!!document.activeElement?.closest('[role="dialog"]')));
          if(c.mode==='normal'&&actualCanvas){
            await page.waitForFunction(()=>document.querySelector('[data-gift-state]')?.getAttribute('data-gift-hint')==='done',{},{timeout:16000});
            const still1=await page.locator('canvas[data-testid="reward-gift-3d"]').screenshot();
            await page.waitForTimeout(650);
            const still2=await page.locator('canvas[data-testid="reward-gift-3d"]').screenshot();
            assert.deepEqual(still1,still2,'Idle scene stops moving after its one-time cue');
            data.idleSceneStillAfterCue=true;
          }
        }
        await shot('sealed');
        const opening=Date.now();await by('reward-box-touch').tap();
        if(!baseline&&c.mode==='interrupt'){
          await page.emulateMedia({reducedMotion:'reduce'});
          await by('reward-voucher-save').waitFor();
          assert.equal(await page.locator('canvas[data-testid="reward-gift-3d"]').count(),0);
        }else await by('reward-save-prompt').waitFor({timeout:28000});
        data.openToVoucherMs=Date.now()-opening;
        }
      }
      await by('reward-voucher-save').waitFor({timeout:28000});
      if(!baseline){
        await by('reward-save-prompt').waitFor({timeout:28000});
        assert.equal(await by('reward-save-prompt').textContent(),t.collect);
        data.collectPrompt=await fits('reward-save-prompt');
        assert.equal(await by('reward-skip-animation').count(),0);
        if(adaptive){await page.locator('canvas[data-testid="reward-gift-3d"]').waitFor({state:'detached',timeout:3000});
          const voucher=await by('reward-voucher-save').boundingBox();assert(voucher&&voucher.width>=Math.min(276,c.width-52)-2,'Readable final ticket');data.voucherBounds=voucher;}
      }
      await shot('voucher');
      await (baseline?by('reward-voucher-save'):by('reward-save-prompt')).tap();
      await by('first-bid-reward').waitFor({state:'hidden'});
      await profile.tap();const flip=by('profile-voucher-flip');await flip.waitFor();assert.equal(await flip.count(),1);
      assert.equal(await flip.getAttribute('aria-expanded'),'false');await flip.tap();
      await page.waitForFunction(()=>document.querySelector('[data-testid="profile-voucher-flip"]')?.getAttribute('aria-expanded')==='true');
      await shot('profile-voucher-back');
      assert.equal(await by('first-bid-reward').count(),0,'Collecting or viewing reward never replays grant');
      assert.deepEqual(writes,[]);assert.deepEqual(errors,[]);
      data.pass=true;
    }catch(e){data.pass=false;data.failure=e.stack?.slice(0,2400)||String(e);try{await shot('failure');}catch{}}
    finally{
      if(capture){
        try{await capture.send('Page.stopScreencast');await capture.detach();}catch{}
        await writeFile(resolve(dir,'screencast-timestamps.json'),JSON.stringify(frames.map(x=>x[1])));
        await Promise.all(frames.map(([image],i)=>writeFile(resolve(dir,`frame-${i.toString().padStart(5,'0')}.jpg`),Buffer.from(image,'base64'))));
        data.frames=frames.length;
      }
      results.push(data);console.log(JSON.stringify(data));await ctx.close();
    }
  }
}finally{await browser.close();await writeFile(resolve(output,'results.json'),JSON.stringify(results,null,2));}
if(results.some(x=>!x.pass))process.exitCode=1;
