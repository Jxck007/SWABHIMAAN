import assert from 'node:assert/strict';
import { Buffer } from 'node:buffer';
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { chromium } from 'playwright-core';
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',args:['--no-sandbox']});
const out=process.env.MASCOT_RESULTS_DIR||'/tmp/sw-welcome-motion';
await mkdir(out,{recursive:true});
const root=process.env.MASCOT_DEV_URL||'http://127.0.0.1:19025';
try{
  const context=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
  const page=await context.newPage();
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.goto(root,{waitUntil:'domcontentloaded',timeout:120000});
  const original=page.getByTestId('launch-first');
  await original.waitFor();
  assert.equal(await page.getByTestId('mascot-motion').count(),0,'Mascot waits for launch');

  const client=await context.newCDPSession(page);
  const frames=[];
  client.on('Page.screencastFrame',e=>{
    frames.push([e.data,e.metadata.timestamp]);
    void client.send('Page.screencastFrameAck',{sessionId:e.sessionId}).catch(()=>{});
  });
  await client.send('Page.startScreencast',{format:'jpeg',quality:86});
  await page.getByTestId('launch-skip').tap();
  const motion=page.getByTestId('mascot-motion');
  await page.waitForFunction(()=>document.querySelector('[data-mascot-segment="welcome"]'),{},{timeout:12000});
  assert(await motion.locator('svg image').count()>2,'Approved Lottie layers rendered');
  const getPose=()=>motion.locator('svg g[transform]').evaluateAll(nodes=>nodes.map(n=>n.getAttribute('transform')).join(','));
  const before=await getPose();
  await page.waitForTimeout(260);
  assert.notEqual(await getPose(),before,'Welcome segment should genuinely move');
  await page.waitForFunction(()=>document.querySelector('[data-mascot-segment="idle"]'));
  await page.screenshot({path:join(out,'welcome.png')});
  await page.waitForTimeout(2050);
  await client.send('Page.stopScreencast');
  const fileNames=await Promise.all(frames.map(async ([b],i)=>{
    const path='capture-'+String(i).padStart(4,'0')+'.jpg';
    await writeFile(join(out,path),Buffer.from(b,'base64'));
    return path;
  }));
  if(fileNames.length)await writeFile(join(out,'frames.txt'),fileNames.map((p,i)=>`file '${p}'\nduration ${i+1<frames.length?Math.min(.12,Math.max(.03,frames[i+1][1]-frames[i][1])):.5}`).join('\n')+`\nfile '${fileNames.at(-1)}'\n`);
  await page.getByRole('button',{name:'Get Started',exact:true}).tap();
  await page.getByRole('heading',{name:'Choose your language'}).waitFor();
  assert.equal(await page.locator('[data-mascot-segment="welcome"]').count(),0,'Release Welcome animation when navigated away');
  assert.deepEqual(errors,[]);
  console.log('PASS actual Welcome playback, neutral idle, launch handoff and Get Started');
  await context.close();

  const compact=await browser.newContext({viewport:{width:320,height:568},isMobile:true,hasTouch:true,reducedMotion:'reduce'});
  const reduced=await compact.newPage();
  await reduced.goto(root,{timeout:90000});
  await reduced.getByTestId('mascot-fallback').waitFor();
  assert.equal(await reduced.getByTestId('mascot-motion').count(),0);
  await reduced.getByRole('button',{name:'Sign In',exact:true}).tap();
  await reduced.getByTestId('phone-number').waitFor();
  console.log('PASS compact reduced motion fallback and Sign In');
  await compact.close();
}finally{await browser.close();}
