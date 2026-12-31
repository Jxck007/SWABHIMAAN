import assert from 'node:assert/strict';
import {mkdir, stat, writeFile} from 'node:fs/promises';
import {extname, resolve, sep} from 'node:path';
import {chromium} from 'playwright-core';

const base = process.env.OTP_TEST_ORIGIN || 'https://otp-slot-test.example';
const publicReview=process.env.OTP_PUBLIC_REVIEW==='1';
const root = resolve(process.env.OTP_STATIC_DIR ?? 'dist');
const out = resolve(process.env.OTP_EVIDENCE_DIR ?? 'test-results/otp-slot-edit');
await mkdir(out,{recursive:true});
const copy={
  en:{lang:'English',next:'Continue',role:'Buyer',send:'Send OTP',verify:'Verify',invalid:'Incorrect code. Try again.'},
  ta:{lang:'தமிழ்',next:'தொடரவும்',role:'வாங்குபவர்',send:'குறியீட்டை அனுப்பு',verify:'சரிபார்',invalid:'தவறான குறியீடு. மீண்டும் முயலுங்கள்.'},
  hi:{lang:'हिन्दी',next:'जारी रखें',role:'खरीदार',send:'कोड भेजें',verify:'पुष्टि करें',invalid:'गलत कोड। फिर कोशिश करें।'},
};
const cases=[['en',390,844],['ta',320,568],['hi',360,800],['en',844,390]];
const mime={'.html':'text/html','.js':'application/javascript','.css':'text/css','.woff2':'font/woff2','.ttf':'font/ttf','.png':'image/png','.jpg':'image/jpeg','.webp':'image/webp','.svg':'image/svg+xml','.json':'application/json'};
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',args:['--no-sandbox','--disable-dev-shm-usage']});
const results=[];
try {
 for(const [locale,width,height] of cases.filter(c=>!process.env.OTP_CASE || `${c[0]}-${c[1]}`===process.env.OTP_CASE)){
  const dir=resolve(out,`${locale}-${width}x${height}`);await mkdir(dir,{recursive:true});
  const ctx=await browser.newContext({viewport:{width,height},isMobile:true,hasTouch:true,reducedMotion:'reduce'});
  const external=[],writes=[],errors=[];
  await ctx.route('**/*',async route=>{
    const u=new URL(route.request().url());
    if(route.request().method()!=='GET'){writes.push(u.pathname);return route.abort();}
    if(u.origin!==base){external.push(u.origin);return route.abort();}
    const candidate=resolve(root,'.'+decodeURIComponent(u.pathname));
    if(candidate!==root&&!candidate.startsWith(root+sep))return route.abort();
    for(const f of [candidate,candidate+'.html',resolve(candidate,'index.html')])if(await stat(f).then(s=>s.isFile(),()=>false))return route.fulfill({path:f,contentType:mime[extname(f)]});
    return route.fulfill({status:404});
  });
  await ctx.grantPermissions(['clipboard-read','clipboard-write'],{origin:base});
  const p=await ctx.newPage(),row={locale,width,height,external,writes,errors};
  p.on('pageerror',err=>errors.push(err.message));p.setDefaultTimeout(25000);
  const btn=name=>p.getByRole('button',{name,exact:true}).filter({visible:true});
  const by=name=>p.getByTestId(name).filter({visible:true});
  const otp=by('otp-code'), slots=p.getByTestId('otp-slot');
  const value=expected=>p.waitForFunction(expected=>document.querySelector('[data-testid="otp-code"]')?.value===expected,expected,{timeout:5000});
  const select=async i=>{
    await otp.scrollIntoViewIfNeeded();await p.waitForTimeout(200);
    const box=await slots.nth(i).boundingBox(),inputBox=await otp.boundingBox(); assert(box&&inputBox, 'slot and actual input present');
    await otp.tap({position:{x:Math.round(box.x+box.width/2-inputBox.x),y:Math.round(box.y+box.height/2-inputBox.y)}});
    await p.waitForFunction(i=>{const input=document.querySelector('[data-testid="otp-code"]');const slot=document.querySelectorAll('[data-testid=otp-slot]')[i];return document.activeElement===input && input.selectionStart===i && input.selectionEnd===Math.min(input.value.length,i+1) && getComputedStyle(slot).borderTopWidth==='2px';},i,{timeout:5000});
    assert.equal(await slots.nth(i).evaluate(e=>getComputedStyle(e).borderTopWidth),'2px','active selection is the tapped slot');
  };
  const paste=async text=>{await otp.focus();await otp.press('Control+A');await p.evaluate(s=>navigator.clipboard.writeText(s),text);await otp.press('Control+V');};
  // A whole code checks itself. Let the wrong answer finish before editing it.
  const settled=async()=>{await by('verify-error').waitFor();await by('verify-error').waitFor({state:'hidden'});};
  const screenshot=name=>p.screenshot({path:resolve(dir,name+'.png')});
  try{
    const t={...copy[locale],...(publicReview?{en:{send:'Continue',verify:'Verify OTP'},ta:{send:'தொடரவும்',verify:'OTP-ஐ சரிபார்'},hi:{send:'जारी रखें',verify:'OTP की पुष्टि करें'}}[locale]:{})}; await p.goto(base,{waitUntil:'domcontentloaded',timeout:120000});
    await btn('Get Started').tap();await p.getByRole('radio',{name:t.lang,exact:true}).tap();await btn(t.next).tap();await p.getByRole('radio',{name:t.role,exact:true}).tap();await btn(t.next).tap();
    await by('phone-number').fill('9000000005');await btn(t.send).tap();await otp.waitFor();
    assert.equal(await otp.count(),1);assert.equal(await slots.count(),6);assert.equal(await otp.getAttribute('autocomplete'),publicReview?'off':'one-time-code');assert.equal(await otp.getAttribute('inputmode'),'numeric');
    assert.equal(await otp.evaluate(e=>getComputedStyle(e).opacity),'0','the browser input must not paint selected characters');
    assert.equal(await otp.evaluate(e=>e.parentElement.querySelector('[aria-hidden=true]')?.getAttribute('aria-hidden')),'true','decorative slots hidden from a11y');
    await otp.fill('2538');await value('2538');await select(2);await screenshot('middle-selected');
    await otp.pressSequentially('4');await value('2548');assert.deepEqual(await slots.allTextContents(),['2','5','4','8','','']);
    await select(0);await otp.pressSequentially('0');await value('0548');
    await otp.fill('023681');await settled();await select(2);await otp.press('Backspace');await value('02 681');assert.deepEqual(await slots.allTextContents(),['0','2','','6','8','1']);await screenshot('middle-cleared');
    await otp.pressSequentially('4');await value('024681');assert.deepEqual(await slots.allTextContents(),['0','2','4','6','8','1']);
    await select(4);await otp.press('Delete');await value('0246 1');await otp.pressSequentially('8');await value('024681');
    await otp.fill('111111');await settled();await select(2);await otp.press('Backspace');await value('11 111');await otp.pressSequentially('7');await value('117111');
    await paste(locale==='ta'?'௧௩௫ ௭௯௦':locale==='hi'?'१३५-७९०':'135790');await value('135790');await settled();
    await paste('0246817');await value('0246817');assert.equal(await btn(t.verify).isDisabled(),true);await otp.press('Backspace');await value('024681');
    await otp.fill('');await otp.focus();const cdp=await ctx.newCDPSession(p);await cdp.send('Input.insertText',{text:'135790'});await value('135790');await settled();assert.equal(await btn(t.verify).isDisabled(),false);
    if(height>500){await select(2);await p.setViewportSize({width,height:345});await by('keyboard-action-region').waitFor();await value('135790');await p.waitForFunction(()=>{const a=document.querySelector('[data-testid=otp-slot]')?.getBoundingClientRect(),f=document.querySelector('[data-testid=keyboard-action-region]')?.getBoundingClientRect(),h=document.querySelector('[data-testid=auth-header-region]')?.getBoundingClientRect();return !!a&&!!f&&!!h&&a.top>=h.bottom-1&&a.bottom<=f.top+1;},{},{timeout:5000});await screenshot('keyboard-open');const b=await btn(t.verify).boundingBox();assert(b&&b.y>=-1&&b.y+b.height<=346,'Verify stays above simulated IME');await p.setViewportSize({width,height});await by('keyboard-action-region').waitFor({state:'hidden'});await value('135790');}
    // Rejected code must retain the field and become correctable; no security rule changed.
    await otp.fill('023681');await settled();await p.waitForFunction(()=>document.querySelector('[data-testid="otp-code"]')?.getAttribute('aria-invalid')==='true');await value('023681');await select(2);await otp.pressSequentially('4');await value('024681');
    await btn(t.verify).tap();await by('otp-verified-status').waitFor();await screenshot('verified');
    assert.deepEqual(errors,[]);assert.deepEqual(writes,[]);assert.deepEqual(external,[]);row.pass=true;
  } catch(e){row.pass=false;row.error=e.stack;await screenshot('failure').catch(()=>{});}
  finally{results.push(row);console.log(JSON.stringify(row));await ctx.close();}
 }
}finally{await browser.close();await writeFile(resolve(out,'results.json'),JSON.stringify(results,null,2));}
if(results.some(row=>!row.pass))process.exitCode=1;
