import assert from 'node:assert/strict';
import { Buffer } from 'node:buffer';
import { readFile,stat,mkdir } from 'node:fs/promises';
import { resolve,extname,sep } from 'node:path';
import { chromium } from 'playwright-core';
const growerOnly=process.env.PHOTO_GROWER_ONLY==='1';
const mobileRoot=resolve(process.env.PHOTO_MOBILE_DIST||'../photo-test-dist');
const growerRoot=resolve(process.env.PHOTO_GROWER_DIST||'../grower/dist');
const evidence=process.env.PHOTO_EVIDENCE;if(evidence)await mkdir(evidence,{recursive:true});
const hostedReview=process.env.PHOTO_HOSTED_REVIEW==='1';
const mobileOrigin=hostedReview?'https://swabhimaan-phone-review.bigbeak5.chatgpt.site':'https://mobile-photo-test.invalid',growerOrigin=hostedReview?mobileOrigin:process.env.PHOTO_USE_SHARED_FIXTURE==='1'?'https://grower-dashboard-test.invalid':'https://grower-photo-test.invalid';
const mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.ttf':'font/ttf','.woff2':'font/woff2','.png':'image/png','.jpg':'image/jpeg','.webp':'image/webp','.svg':'image/svg+xml','.json':'application/json'};
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox','--disable-dev-shm-usage','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
const ctx=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,reducedMotion:'reduce'});
const writes=[],untrustedImageRequests=[];
await ctx.route('**/*',async route=>{
 const u=new URL(route.request().url());
 const root=u.origin===mobileOrigin?mobileRoot:u.origin===growerOrigin?growerRoot:null;
 if(route.request().method()!=='GET'){writes.push(u.pathname);return route.abort();}
 if(!root){if(u.hostname==='outside-photo.invalid')untrustedImageRequests.push(u.href);return route.abort();}
 const candidate=resolve(root,'.'+decodeURIComponent(u.pathname));if(candidate!==root&&!candidate.startsWith(root+sep))return route.abort();
 for(const f of [candidate,candidate+'.html',resolve(candidate,'index.html')])if(await stat(f).then(x=>x.isFile(),()=>false))return route.fulfill({path:f,contentType:mime[extname(f)]});
 return route.fulfill({status:404});
});
const page=await ctx.newPage();const errors=[];page.on('pageerror',e=>errors.push(e.message));page.setDefaultTimeout(45000);
const btn=name=>page.getByRole('button',{name,exact:true}).filter({visible:true});
const by=id=>page.getByTestId(id).filter({visible:true});
const shot=async (name,locator)=>{if(evidence){if(locator)await locator.screenshot({path:resolve(evidence,name+'.png')});else await page.screenshot({path:resolve(evidence,name+'.png')});}};
try{
 if(growerOnly)await page.goto(growerOrigin,{waitUntil:'domcontentloaded',timeout:120000});
 else{
 await page.goto(mobileOrigin,{waitUntil:'domcontentloaded',timeout:120000});
 await btn('Get Started').click();await page.getByRole('radio',{name:'English',exact:true}).click();await btn('Continue').click();
 await page.getByRole('radio',{name:'Grower',exact:true}).click();await btn('Continue').click();
 await by('phone-number').fill('9000000005');await page.getByRole('button',{name:/^(Send OTP|Continue)$/}).filter({visible:true}).click();await by('otp-code').fill('024681');await page.getByRole('button',{name:/^(Verify|Verify OTP)$/}).filter({visible:true}).click();
 await by('grower-profile').waitFor();
 }
 const frame=growerOnly?page:page.frameLocator('iframe[title="SWABHIMAAN Grower Dashboard"]');
 const frameBtn=name=>frame.getByRole('button',{name,exact:true}).filter({visible:true});
 await frameBtn('Add Produce').first().click();
 const picker=frame.getByTestId('produce-photo-picker');
 const input=frame.getByTestId('produce-photo-input');
 await picker.waitFor();
 const photoError=frame.getByTestId('produce-photo-error');
 const waitSelected=async n=>{await picker.getByRole('heading',{name:new RegExp('^Produce photos\\s*'+n+'\\s*/\\s*3$')}).waitFor();await picker.getByRole('status').waitFor({state:'hidden'});};
 const crop=frame.getByTestId('produce-crop-editor').filter({visible:true});
 const confirmCrop=async()=>{await crop.waitFor();await crop.getByTestId('produce-crop-confirm').click();};
 const choosePhoto=async file=>{const add=picker.getByTestId('produce-photo-add');await add.waitFor();assert.equal(await add.isEnabled(),true,'Retry add remains available');const [dialog]=await Promise.all([page.waitForEvent('filechooser'),add.click()]);await dialog.setFiles(file);};
 await input.setInputFiles({name:'not-a-photo.svg',mimeType:'image/svg+xml',buffer:Buffer.from('<svg/>')});
 await photoError.getByText(/Choose a JPG/).waitFor();await waitSelected(0);await shot('01-invalid-format',picker);
 await input.setInputFiles({name:'corrupt.jpg',mimeType:'image/jpeg',buffer:Buffer.from([255,216,255,0,0])});
 await photoError.getByText(/Could not open/).waitFor();await waitSelected(0);
 await input.setInputFiles({name:'oversized.jpg',mimeType:'image/jpeg',buffer:Buffer.alloc(10*1024*1024+1)});
 await photoError.getByText(/smaller than 10 MB/).waitFor();await waitSelected(0);
 // Synthetic raster made on the test device, no person/data; test actual square crop, position and downsampling.
 const portrait=await page.evaluate(()=>{const c=document.createElement('canvas');c.width=1200;c.height=2400;const g=c.getContext('2d');g.fillStyle='#067647';g.fillRect(0,0,1200,2400);g.fillStyle='#F0BB3C';g.fillRect(0,1100,1200,200);return c.toDataURL('image/png').split(',')[1];});
 assert.equal(await picker.locator('#produce-sample-grid').count(),0);
 const [chooser]=await Promise.all([page.waitForEvent('filechooser'),picker.getByTestId('produce-photo-add').click()]);await chooser.setFiles({name:'synthetic-portrait.png',mimeType:'image/png',buffer:Buffer.from(portrait,'base64')});
 await crop.waitFor();await crop.getByTestId('produce-crop-cancel').click();await crop.waitFor({state:'hidden'});await waitSelected(0);
 await input.setInputFiles({name:'synthetic-portrait.png',mimeType:'image/png',buffer:Buffer.from(portrait,'base64')});await crop.waitFor();
 const cropFrame=crop.getByTestId('produce-crop-frame');await cropFrame.focus();await cropFrame.press('+');await cropFrame.press('+');await cropFrame.press('Home');await confirmCrop();await crop.waitFor({state:'hidden'});await waitSelected(1);
 const photo1=picker.getByRole('img',{name:'Photo 1',exact:true});
 await photo1.evaluate(img=>img.decode());
 const portraitMeta=await photo1.evaluate(img=>{const c=document.createElement('canvas');c.width=c.height=1;const g=c.getContext('2d');g.drawImage(img,0,0,1,1);return {w:img.naturalWidth,h:img.naturalHeight,src:img.getAttribute('src'),pixel:Array.from(g.getImageData(0,0,1,1).data)};});
 assert.equal(portraitMeta.w,640);assert.equal(portraitMeta.h,640);assert.ok(portraitMeta.pixel[1]>portraitMeta.pixel[0]*2,'Vertical crop must select the top green region, not the central yellow band');
 assert.match(portraitMeta.src,/^data:image\/jpeg;base64,/);
 assert.ok(Buffer.from(portraitMeta.src.split(',')[1],'base64').length<=256*1024);
 await picker.getByRole('button',{name:'Remove photo 1',exact:true}).click();await waitSelected(0);
 // Existing bundled fictional/sample apple images, explicitly used as local test fixtures.
 const apple1=await readFile('../grower/src/assets/images/shimla_apples_1797738790516.jpg');
 const apple2=await readFile('assets/market/stitch_apples.png');
 await input.setInputFiles([{name:'sample-apple-front.jpg',mimeType:'image/jpeg',buffer:apple1},{name:'sample-apple-back.png',mimeType:'image/png',buffer:apple2}]);
 await confirmCrop();await waitSelected(1);await confirmCrop();await crop.waitFor({state:'hidden'});await waitSelected(2);
 const photos=picker.getByRole('img');const originalCover=await photos.nth(0).getAttribute('src'),alternate=await photos.nth(1).getAttribute('src');
 assert.notEqual(originalCover,alternate);assert.match(alternate,/^data:image\/jpeg;base64,/);assert.ok(Buffer.from(alternate.split(',')[1],'base64').length<=256*1024);
 await picker.getByRole('button',{name:'Make cover 2',exact:true}).click({position:{x:15,y:55}});
 assert.equal(await picker.getByRole('button',{name:'Cover 1',exact:true}).getAttribute('aria-pressed'),'true');
 assert.equal(await photos.nth(0).getAttribute('src'),alternate);
 const removeSecond=picker.getByRole('button',{name:'Remove photo 2',exact:true});
 const removeBounds=await removeSecond.boundingBox();assert.ok(removeBounds.width>=44&&removeBounds.height>=44,'44px accessible removal target');
 assert.equal(await removeSecond.innerText(),'','Remove control is icon-only');
 await removeSecond.click();await waitSelected(1);
 await choosePhoto({name:'sample-apple-front-again.jpg',mimeType:'image/jpeg',buffer:apple1});await confirmCrop();await crop.waitFor({state:'hidden'});await waitSelected(2);
 assert.equal(await photos.nth(0).getAttribute('src'),alternate);
 for(const width of [320,390,412]){await page.setViewportSize({width,height:844});assert(await frame.locator('html').evaluate(el=>el.scrollWidth<=el.clientWidth+1),'Grower photo picker width '+width);const b=await picker.boundingBox();assert.ok(b.height<290,'Compact photo picker '+width);await shot('02-picker-'+width,picker);}
 await page.setViewportSize({width:390,height:844});
 await choosePhoto({name:'duplicate.jpg',mimeType:'image/jpeg',buffer:apple1});await confirmCrop();await crop.waitFor({state:'hidden'});
 await photoError.getByText(/already selected/).waitFor();await waitSelected(2);
 await shot('02b-duplicate',picker);
 await frame.locator('#variety-name').fill('Review Apple Lot');
 await frame.locator('#price-per-unit').fill('70');
 await frame.locator('#unit-select').selectOption('box');
 await frame.locator('#available-stock').fill('3');
 await frameBtn('Save to inventory').click();
 let row=frame.getByRole('article').filter({hasText:'Review Apple Lot'});await row.waitFor();
 assert.match(await row.innerText(),/3\s*box/i);assert.match(await row.innerText(),/70/);
 assert.equal(await row.getByRole('img',{name:'Review Apple Lot'}).getAttribute('src'),alternate);
 await shot('03-grower-inventory',row);
 await row.getByRole('button',{name:'List in Bids',exact:true}).click();
 if(!growerOnly){
 // Display the same local data through the existing authenticated host bridge
 // by switching from Grower to Buyer in the same app/session.
 await page.frameLocator('iframe[title="SWABHIMAAN Grower Dashboard"]').getByTestId('grower-embedded-profile').click();await by('profile-mode').click();
 await page.getByRole('radio',{name:'Buyer',exact:true}).click();await btn('Apply').click();
 await by('market-profile').waitFor({timeout:45000});await btn('Market').click();
 const search=page.getByRole('textbox',{name:'Search produce or grower ID'});await search.fill('Review Apple Lot');
 const lot=page.getByText('Review Apple Lot',{exact:true}).filter({visible:true});await lot.waitFor();
 const cover=by('buyer-lot-cover-photo');await cover.waitFor();
 const coverSrc=await cover.evaluate(e=>e.querySelector('img')?.getAttribute('src')||e.getAttribute('src')||getComputedStyle(e).backgroundImage);
 assert.ok(coverSrc.includes(alternate),'Buyer cover equals Grower selected cover');
 await shot('04-buyer-list');
 // Controlled broken/missing-image fixture via the actual trusted iframe bridge.
 // This does not create a listing or write to a live service.
 const bridge=page.frames().find(f=>f.url().startsWith(growerOrigin)&&f!==page.mainFrame());
 assert(bridge,'Buyer bridge frame must exist');
 await bridge.evaluate(parentOrigin=>{
   const state=JSON.parse(window.localStorage.getItem('agriconnect_state_v1')||'{}');
   const sample=state.listings?.find(l=>l.name==='Review Apple Lot')??{id:'test',lotCode:'TEST',category:'Fruit',grade:'Grade A',pricePerUnit:70,unit:'box',availableStockKg:3,status:'active',sellerName:'Fictional farm',sellerLocation:'Chennai'};
   window.parent.postMessage({type:'agriconnect:sync',listings:[
      {...sample,id:'missing-photo-fixture',name:'Missing Photo Review',imageUrl:'https://outside-photo.invalid/track.jpg',imageUrls:[],listedForBids:true},
      {...sample,id:'broken-photo-fixture',name:'Broken Photo Review',imageUrl:'data:image/jpeg;base64,AAAA',imageUrls:[],listedForBids:true},
   ],bids:[]},parentOrigin);
 },mobileOrigin);
 await search.fill('Missing Photo Review');await page.getByText('Missing Photo Review',{exact:true}).waitFor();
 await page.getByText('Photo unavailable',{exact:true}).waitFor();await shot('06-buyer-missing-photo');
 await search.fill('Broken Photo Review');await page.getByText('Broken Photo Review',{exact:true}).waitFor();
 await page.getByText('Photo unavailable',{exact:true}).waitFor();
 assert.deepEqual(untrustedImageRequests,[]);
 await bridge.evaluate(parentOrigin=>{const state=JSON.parse(window.localStorage.getItem('agriconnect_state_v1')||'{}');const photos=JSON.parse(window.sessionStorage.getItem('agriconnect_state_v1_photo_session')||'{}');const listings=(state.listings||[]).filter(l=>l.listedForBids!==false).map(l=>({...l,...(photos.listings?.[l.id]||{})}));window.parent.postMessage({type:'agriconnect:sync',listings,bids:state.bids||[]},parentOrigin);},mobileOrigin);
 await search.fill('Review Apple Lot');await lot.waitFor();
 await lot.click();await by('lot-preview-sheet').waitFor();await by('lot-preview-details').click();await by('buyer-lot-detail-photo').waitFor();
 await btn('Next photo').click();
 const detail=by('buyer-lot-detail-photo');await detail.waitFor();
 await page.waitForFunction(expected=>{const e=document.querySelector('[data-testid=buyer-lot-detail-photo]');return e&&(e.querySelector('img')?.getAttribute('src')||e.getAttribute('src')||getComputedStyle(e).backgroundImage).includes(expected);},originalCover);
 for(const width of [320,390,412]){await page.setViewportSize({width,height:844});assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'Buyer detail width '+width);await shot('05-buyer-photo-detail-'+width);}
 await page.setViewportSize({width:390,height:844});


 }
 assert.deepEqual(writes,[]);assert.deepEqual(errors,[]);
 console.log('PASS '+(growerOnly?'standalone Grower':'embedded Grower and Buyer bridge')+' selected local photos, invalid/oversize/corrupt/duplicate rejected, manual crop cancel/confirm and 640×640 cropped JPEG <=256KiB, remove/retry/cover, exact 3 box @ ₹70, no external writes');
}catch(e){await shot('failure').catch(()=>{});throw e;}
finally{await ctx.close();await browser.close();}
