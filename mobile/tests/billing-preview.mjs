import assert from 'node:assert/strict';
import {chromium} from 'playwright-core';
const base=new URL('../../docs/previews/monetization/index.html',import.meta.url).href;
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',args:['--no-sandbox','--disable-dev-shm-usage']});
try {
for(const width of [320,390,430]){
 const p=await browser.newPage({viewport:{width,height:780},reducedMotion:'reduce'});
 const errors=[];
 p.on('pageerror',e=>errors.push(e.message));
 const b=(name)=>p.getByRole('button',{name,exact:true});
 const fill=async()=>{const box=await p.locator('main').boundingBox();assert.ok(box.y<1&&box.height>=779,JSON.stringify(box));assert.equal(await p.locator('.handle').count(),0);};
 const load=async n=>{await p.goto(base+'?state='+n);await p.evaluate(()=>document.fonts.ready);await fill()};
 await p.goto(base);
 assert.ok((await p.locator('main').boundingBox()).height<620);
 await b('Compare plans').click();assert.equal(await p.locator('.comparison').isVisible(),true);
 await b('Recharge').click();await b('Custom').click();
 await p.getByLabel('Custom amount').fill('125.50');await b('Continue').click();await fill();
 assert.equal(await p.getByText('₹125.50',{exact:true}).count(),2);
 await b('Simulate payment').click();await fill();
 assert.equal(await p.locator('button[disabled]').count(),0);
 assert.equal(await p.getByText(/creating payment order|order created/i).count(),0);
 await b('Return later').click();await b('Check status').click();
 assert.equal(await p.locator('main').getAttribute('data-state'),'20');
 assert.equal(await b('Simulate payment').count(),0);
 await b('Check status').click();await p.waitForFunction(()=>document.querySelector('main').dataset.state==='20');

 await load(23);assert.equal(await p.getByRole('button').count(),1);assert.equal(await p.locator('.badge.cancel').count(),1);

 await b('Back to recharge').click();assert.equal(await p.getByLabel('Custom amount').inputValue(),'125.50');
 await load(24);assert.equal(await p.locator('.badge.error').count(),1);assert.equal(await b('Back to recharge').count(),0);

 await b('Try again').click();assert.equal(await p.locator('main').getAttribute('data-state'),'6');
 for(const id of [7,28]){await load(id);assert.equal(await p.getByRole('button').count(),1);assert.equal(await p.locator('.badge svg').count(),1);await b('Done').click();assert.equal(await p.locator('main').getAttribute('data-state'),id===7?'34':'36');}
 assert.deepEqual(errors,[]);
 console.log('PASS prototype',width,'px: checkout fills screen; progress, pending, cancellation, failure, both successes; no duplicate actions');
 await p.close();
}
} finally {await browser.close()}
