import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import { mkdir,stat,writeFile } from 'node:fs/promises';
import { extname,resolve,sep } from 'node:path';
import { chromium } from 'playwright-core';

const dist=resolve(process.env.FRESH_MOBILE_DIST||'dist');
const evidence=resolve(process.env.FRESH_EVIDENCE||'/tmp/swabhimaan-fresh-proof');
await mkdir(evidence,{recursive:true});
const origin='https://fresh-prelogin.invalid/';
const type={'.html':'text/html','.js':'application/javascript','.css':'text/css','.ttf':'font/ttf','.woff2':'font/woff2','.png':'image/png','.jpg':'image/jpeg','.webp':'image/webp','.svg':'image/svg+xml','.json':'application/json'};
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox','--disable-dev-shm-usage']});
const langs={
 en:{language:'English',next:'Continue',send:/^(Send OTP|Continue)$/,role:'Buyer',verify:/^(Verify|Verify OTP)$/,wrong:'Incorrect code. Try again.'},
 ta:{language:'தமிழ்',next:'தொடரவும்',send:/^(குறியீட்டை அனுப்பு|தொடரவும்)$/,role:'விவசாயி',verify:/^(சரிபார்|OTP-ஐ சரிபார்)$/,wrong:'தவறான குறியீடு. மீண்டும் முயலுங்கள்.'},
 hi:{language:'हिन्दी',next:'जारी रखें',send:/^(कोड भेजें|जारी रखें)$/,role:'दोनों',verify:/^(पुष्टि करें|OTP की पुष्टि करें)$/,wrong:'गलत कोड। फिर कोशिश करें।'},
};
async function open(width,height,reducedMotion){
 const context=await browser.newContext({viewport:{width,height},isMobile:true,hasTouch:true,reducedMotion});
 const external=[],errors=[],writes=[];
 await context.route('**/*',async route=>{
  const req=route.request(),u=new URL(req.url());
  if(req.method()!=='GET'){writes.push(req.method());return route.abort();}
  if(u.origin!==new URL(origin).origin){external.push(u.origin);return route.abort();}
  const p=resolve(dist,'.'+decodeURIComponent(u.pathname));if(p!==dist&&!p.startsWith(dist+sep))return route.abort();
  for(const file of [p,p+'.html',resolve(p,'index.html')])if(await stat(file).then(v=>v.isFile(),()=>false))return route.fulfill({path:file,contentType:type[extname(file)]??'application/octet-stream'});
  return route.fulfill({status:404});
 });
 const page=await context.newPage();page.setDefaultTimeout(45000);page.on('pageerror',e=>errors.push(e.message));
 return {context,page,external,errors,writes};
}
const results=[],sceneResults=[];
try{
 for(const [locale,width,height] of [['en',320,568],['ta',390,844],['hi',430,932]]){
  const {context,page,external,errors,writes}=await open(width,height,'reduce');
  const l=langs[locale],by=id=>page.getByTestId(id).filter({visible:true}),btn=name=>page.getByRole('button',{name,exact:!(name instanceof RegExp)}).filter({visible:true});
  const shot=async name=>{await page.evaluate(()=>document.fonts.ready);await page.screenshot({path:resolve(evidence,locale+'-'+name+'.png')});};
  const fit=async(name,locator)=>{const box=await locator.boundingBox();assert.ok(box&&box.width>=44&&box.height>=44&&box.x>=-1&&box.x+box.width<=width+1&&box.y+box.height<=height+1,name+': '+JSON.stringify(box));};
  await page.goto(origin,{waitUntil:'domcontentloaded'});await btn('Get Started').waitFor();await by('mascot-fallback').waitFor();assert.equal(await by('mascot-motion').count(),0);
  await fit('Welcome Get Started',btn('Get Started'));await fit('Welcome Sign In',btn('Sign In'));
  await page.waitForFunction(()=>document.querySelectorAll('[data-testid=fresh-master-scene]').length===1);
  const geometry=async(name,action)=>{const measured=await page.evaluate(({name})=>{
   const master=document.querySelector('[data-testid=fresh-master-scene]'),base=document.querySelector('[data-testid=fresh-farm-base]'),hero=[...document.querySelectorAll('[data-testid=fresh-hero-slot]')].find(el=>el.getBoundingClientRect().height>0);
   if(!window.__freshMaster){window.__freshMaster=master;window.__freshBase=base;}
   const box=el=>{const r=el.getBoundingClientRect();return [r.x,r.y,r.width,r.height].map(x=>Math.round(x*100)/100)};
   const b=box(base),f=box(master);
   return {name,nodeStable:window.__freshMaster===master&&window.__freshBase===base,masterCount:document.querySelectorAll('[data-testid=fresh-master-scene]').length,frame:f,base:b,hero:box(hero),sun:[b[0]+b[2]*760/960,b[1]+b[3]*138/500,b[2]*134/960,b[3]*134/500].map(x=>Math.round(x*100)/100)};
  },{name});if(action){const a=await action.boundingBox();assert.ok(a&&a.height>=44&&a.width>=44,'usable primary');measured.action=[a.x,a.y,a.width,a.height].map(x=>Math.round(x*100)/100);}return measured;};
  const stages=[]; const capture=async(name,action)=>{const m=await geometry(name,action);const [cx,cy,sw,sh]=m.sun;const x=Math.floor(cx-sw/2),y=Math.floor(cy-sh/2),clip={x,y,width:Math.ceil(cx+sw/2)-x,height:Math.ceil(cy+sh/2)-y};m.sunPixelHash=createHash('sha256').update(await page.screenshot({clip})).digest('hex');assert.equal(m.masterCount,1);assert.ok(m.nodeStable,'background must be same mounted node');assert.ok(Math.abs(m.sun[2]-m.sun[3])<.12,'sun must stay circular');assert.ok(Math.abs(m.hero[1]-m.frame[1])<.5&&Math.abs(m.hero[3]-m.frame[3])<.5,'foreground hero aligns with persistent backdrop');if(stages.length){assert.deepEqual(m.frame,stages[0].frame,name+' fixed scene frame');assert.deepEqual(m.base,stages[0].base,name+' fixed artboard');assert.deepEqual(m.sun,stages[0].sun,name+' fixed sun geometry');assert.equal(m.sunPixelHash,stages[0].sunPixelHash,name+' actually rendered sun crop is pixel-identical');if(m.action)assert.ok(m.action.every((v,i)=>Math.abs(v-stages[0].action[i])<1.1),name+' same primary action geometry '+JSON.stringify(m.action)+' vs '+JSON.stringify(stages[0].action));}stages.push(m);};
  await capture('welcome',btn('Get Started'));await shot('welcome');
  const leaf=by('fresh-leaf-left');const still=await leaf.evaluate(e=>getComputedStyle(e).transform);await page.waitForTimeout(350);assert.equal(await leaf.evaluate(e=>getComputedStyle(e).transform),still,'reduced-motion leaf stays still');
  await btn('Get Started').tap();await page.getByRole('radio',{name:l.language,exact:true}).tap();await capture('language',btn(l.next));await shot('language');
  await btn(l.next).tap();await page.getByRole('radiogroup').waitFor();assert.equal(await btn(l.next).isEnabled(),false);
  await page.getByRole('radio',{name:l.role,exact:true}).tap();assert.equal(await btn(l.next).isEnabled(),true);await capture('role',btn(l.next));if(locale==='en'){const a=await btn(l.next).boundingBox();for(const radio of await page.getByRole('radio').filter({visible:true}).all()){const b=await radio.boundingBox();assert.ok(b&&b.height>=48&&b.y+b.height<=a.y-8,'compact role option fully visible '+JSON.stringify(b));}}await shot('role');
  await btn(l.next).tap();await by('phone-number').waitFor();await by('fresh-pose-phone').waitFor();
  assert.ok(await by('fresh-pose-phone').locator('img').evaluate(async n=>{await n.decode();return n.naturalWidth===420}));
  assert.equal(await btn(l.send).isEnabled(),false);
  await capture('phone',btn(l.send));await shot('phone');await by('phone-number').fill('9000000005');assert.equal(await btn(l.send).isEnabled(),true);
  await by('phone-number').focus();await page.setViewportSize({width,height:345});await by('keyboard-action-region').waitFor();
  assert.equal(await by('auth-mascot').count(),0);assert.equal(await by('phone-number').inputValue(),'90000 00005');assert.ok(await by('phone-number').evaluate(e=>document.activeElement===e));
  await page.setViewportSize({width,height});await by('keyboard-action-region').waitFor({state:'hidden'});await btn(l.send).tap();
  await by('otp-code').waitFor();await by('fresh-pose-shield').waitFor();await capture('otp',btn(l.verify));assert.equal(await by('fresh-pose-confirmed').count(),0);assert.equal(await by('otp-slot').count(),6);
  await by('otp-code').fill('111111');await btn(l.verify).tap();await page.getByText(l.wrong,{exact:true}).waitFor();assert.equal(await by('fresh-pose-confirmed').count(),0);await shot('incorrect');
  await by('otp-code').fill('024681');await shot('otp');await btn(l.verify).tap();
  // Actual provider's asynchronous verification controls success. Never fabricate a code or delay.
  await by('action-loading-indicator').waitFor();await by('otp-success').waitFor();await by('fresh-pose-confirmed').waitFor();await capture('confirmed');await shot('confirmed');
  await page.waitForURL(url=>url.pathname===(locale==='ta'?'/grower':'/market'));await (locale==='ta'?by('grower-profile'):by('market-profile')).waitFor();
  assert.deepEqual(external,[]);assert.deepEqual(errors,[]);assert.deepEqual(writes,[]);
  sceneResults.push({locale,width,height,stages});results.push({locale,width,height,passed:true});console.log('PASS complete prelogin, actual rejection and confirmation, keyboard, reduced motion',locale,width);await context.close();
 }
 // Actual non-reduced motion: anchored approved character with internal life and independently
 // moving scenery over complete different-period cycles; no hidden bobbing.
 const {context,page,errors,external,writes}=await open(390,844,'no-preference');
 const by=id=>page.getByTestId(id).filter({visible:true}),btn=name=>page.getByRole('button',{name,exact:true}).filter({visible:true});
 await page.goto(origin,{waitUntil:'domcontentloaded'});await by('mascot-fallback').waitFor();await by('fresh-cloud-drift').waitFor();
 const launch=page.getByTestId('launch-skip');if(await launch.isVisible())await launch.tap();
 await page.waitForFunction(()=>!document.querySelector('[data-testid=launch-first],[data-testid=launch-returning],[data-testid=launch-preparing]'));
 await by('mascot-motion').locator('svg').waitFor();
 await page.waitForFunction(()=>document.querySelector('[data-testid=mascot-motion]')?.dataset.mascotSegment==='idle');
 const artwork=await by('mascot-fallback').evaluate(e=>e.getAttribute('src'));
 const metrics=await page.evaluate(()=>new Promise(resolve=>{
  const select=id=>document.querySelector('[data-testid="'+id+'"]');
  const body=select('mascot-guide'),player=select('mascot-motion'),cloud=select('fresh-cloud-drift'),sun=select('fresh-sun-glow'),crop=select('fresh-crop-light'),mid=select('fresh-crop-mid'),rightCrop=select('fresh-crop-right'),leaf=select('fresh-leaf-left'),right=select('fresh-leaf-right'),samples=[];
  const matrix=e=>{const t=getComputedStyle(e).transform;return t==='none'?new DOMMatrix():new DOMMatrix(t)};
  const start=performance.now();
  const sample=t=>{const b=body.getBoundingClientRect();const internals=[...player.querySelectorAll('g,path')];let hash=0;for(const node of internals){for(const attr of ['d','transform','opacity','display']){const val=node.getAttribute(attr)||'';for(let j=0;j<val.length;j++)hash=(hash*31+val.charCodeAt(j))|0;}}samples.push({t:t-start,x:b.x,y:b.y,w:b.width,h:b.height,internal:hash,cloud:matrix(cloud).m41,sun:Number(getComputedStyle(sun).opacity),cropX:matrix(crop).m41,cropOpacity:Number(getComputedStyle(crop).opacity),middleOpacity:Number(getComputedStyle(mid).opacity),rightOpacity:Number(getComputedStyle(rightCrop).opacity),leaf:getComputedStyle(leaf).transform,right:getComputedStyle(right).transform});if(t-start<19000)requestAnimationFrame(sample);else resolve(samples)};
  requestAnimationFrame(sample);
 }));
 const range=(key)=>Math.max(...metrics.map(v=>v[key]))-Math.min(...metrics.map(v=>v[key]));
 const dense=metrics.slice(1).map((x,i)=>({dt:x.t-metrics[i].t,dx:Math.abs(x.cloud-metrics[i].cloud)})).filter(x=>x.dt<=110);
 assert.ok(['x','y','w','h'].every(k=>range(k)<.3),'approved mascot geometry must stay fixed');
 assert.equal(await by('mascot-fallback').evaluate(e=>e.getAttribute('src')),artwork);
 assert.ok(range('cloud')>14&&range('sun')===0&&range('cropX')>2.3&&range('cropOpacity')>.14,'cloud drifts, sunlight stays steady, and each crop traces a subtle breeze');
 assert.ok(metrics.some(x=>Math.abs(x.cropOpacity-x.middleOpacity)>.07&&Math.abs(x.middleOpacity-x.rightOpacity)>.07),'wind traverses crop rows at staggered phases');
 assert.ok(new Set(metrics.map(x=>x.internal)).size>5,'rendered internal character motion must exist');
 assert.ok(new Set(metrics.map(x=>x.leaf)).size>20&&new Set(metrics.map(x=>x.right)).size>20,'both planted leaves sway');
 assert.ok(dense.length>200&&Math.max(...dense.map(x=>x.dx))<2.5,'seamless lateral cloud motion across cycles');
 await writeFile(resolve(evidence,'motion-samples.json'),JSON.stringify({fixedMascot:[range('x'),range('y'),range('w'),range('h')],cloudRange:range('cloud'),sunRange:range('sun'),cropRange:range('cropX'),internalUnique:new Set(metrics.map(x=>x.internal)).size,maxDenseCloudStep:Math.max(...dense.map(x=>x.dx)),samples:metrics},null,2));
 await page.screenshot({path:resolve(evidence,'normal-welcome.png')});
 // Observe real directional card movement after forward and backward navigation.
 const sampleCards=()=>page.evaluate(()=>{window.__freshArrivals=[];const until=performance.now()+1200;function check(t){for(const id of ['fresh-step-content','fresh-auth-card','fresh-welcome-intro']){const el=[...document.querySelectorAll('[data-testid="'+id+'"]')].find(n=>n.getBoundingClientRect().width>0);if(el){const s=getComputedStyle(el),m=s.transform==='none'?new DOMMatrix():new DOMMatrix(s.transform);window.__freshArrivals.push({id,x:m.m41,opacity:Number(s.opacity)});}}if(performance.now()<until)requestAnimationFrame(check);}requestAnimationFrame(check);});
 await page.evaluate(()=>{const master=document.querySelector('[data-testid=fresh-master-scene]'),cloud=document.querySelector('[data-testid=fresh-cloud-drift]');window.__freshContinuity=[];const until=performance.now()+1500;function sample(t){const m=getComputedStyle(cloud).transform;window.__freshContinuity.push({t,x:m==='none'?0:new DOMMatrix(m).m41,same:document.querySelector('[data-testid=fresh-master-scene]')===master&&document.querySelector('[data-testid=fresh-cloud-drift]')===cloud});if(performance.now()<until)requestAnimationFrame(sample)}requestAnimationFrame(sample)});
 await sampleCards();await btn('Get Started').tap();await by('fresh-step-content').waitFor();await page.waitForTimeout(450);
 assert.ok((await page.evaluate(()=>window.__freshArrivals)).some(x=>x.id==='fresh-step-content'&&x.x>1),'forward controls arrive from right');
 await sampleCards();await by('onboarding-back').tap();await by('fresh-welcome-intro').waitFor();await page.waitForTimeout(450);
 assert.ok((await page.evaluate(()=>window.__freshArrivals)).some(x=>x.id==='fresh-welcome-intro'&&x.x < -1),'back intro arrives from left');
 const trace=await page.evaluate(()=>window.__freshContinuity);assert.ok(trace.length>15&&trace.every(x=>x.same),'background and moving layer never remount on navigation');assert.ok(trace.slice(1).every((x,i)=>x.t-trace[i].t>100||Math.abs(x.x-trace[i].x)<1),'no cloud phase jump across navigation');await writeFile(resolve(evidence,'scene-transition-samples.json'),JSON.stringify(trace));
 await btn('Sign In').tap();await by('fresh-pose-phone').waitFor();await page.waitForTimeout(350);
 const fixedBefore=await by('fresh-pose-phone').boundingBox();const poseMotion=by('fresh-pose-rooted-art');const firstPose=await poseMotion.evaluate(e=>getComputedStyle(e).transform);await page.waitForTimeout(450);assert.notEqual(await poseMotion.evaluate(e=>getComputedStyle(e).transform),firstPose,'actual anchored pose motion');await by('phone-number').focus();await page.waitForTimeout(200);
 const cloudStill=await by('fresh-cloud-drift').evaluate(e=>getComputedStyle(e).transform);const poseStill=await poseMotion.evaluate(e=>getComputedStyle(e).transform);await page.waitForTimeout(500);assert.equal(await poseMotion.evaluate(e=>getComputedStyle(e).transform),poseStill,'input quiets pose motion without resetting its root');
 assert.equal(await by('fresh-cloud-drift').evaluate(e=>getComputedStyle(e).transform),cloudStill,'typing quiets scene without reset');
 const fixedAfter=await by('fresh-pose-phone').boundingBox();assert.deepEqual(fixedBefore,fixedAfter,'phone artwork remains constant during focus');
 await page.screenshot({path:resolve(evidence,'normal-phone-focused.png')});
 assert.deepEqual(errors,[]);assert.deepEqual(external,[]);assert.deepEqual(writes,[]);
 console.log('PASS anchored internally animated mascot, natural farm breeze, steady sun, directional forward/back, typing pauses the scene');await context.close();
}finally{await writeFile(resolve(evidence,'scene-geometry.json'),JSON.stringify(sceneResults,null,2));await writeFile(resolve(evidence,'results.json'),JSON.stringify(results,null,2));await browser.close();}
