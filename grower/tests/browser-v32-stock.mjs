import { chromium } from '../../mobile/node_modules/playwright-core/index.mjs';
import { mkdir,stat,writeFile } from 'node:fs/promises';
import { resolve,extname,sep } from 'node:path';
import assert from 'node:assert/strict';
// Exercises the exact synthetic-only review build, not a component mock.
const stage=process.argv[2]??'after', root=resolve(process.env.GROWER_DIST??'grower/dist'), out=resolve(process.env.GROWER_STOCK_V32_EVIDENCE??'grower-v32-results',stage);
const grower='https://grower-stock-v32.invalid',host='https://parent-stock-v32.invalid';
const types={'.html':'text/html','.js':'text/javascript','.css':'text/css','.webp':'image/webp','.jpg':'image/jpeg','.png':'image/png','.svg':'image/svg+xml','.woff2':'font/woff2','.ttf':'font/ttf'};
const labels={en:{sample:'Choose from gallery',remove:'Remove photo 1',save:'Save to inventory',prior:'Publish',kg:'kg',box:'box',list:'List for offers',reject:'Reject',cancel:'Cancel'},ta:{sample:'படத்தொகுப்பிலிருந்து தேர்ந்தெடு',remove:'படத்தை நீக்கு 1',save:'இருப்பில் சேமி',prior:'வெளியிடு',kg:'கிலோ',box:'பெட்டி',list:'ஏலத்தில் சேர்',reject:'நிராகரி',cancel:'ரத்து'},hi:{sample:'गैलरी से फ़ोटो चुनें',remove:'फ़ोटो हटाएँ 1',save:'स्टॉक में सहेजें',prior:'प्रकाशित करें',kg:'किलो',box:'बक्से',list:'बोली में डालें',reject:'अस्वीकारें',cancel:'रद्द करें'}};
await mkdir(out,{recursive:true});const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox','--disable-dev-shm-usage']});const rows=[];
try{for(const [locale,c] of Object.entries(labels))for(const [width,height] of [[320,568],[390,844]]){
 const ctx=await browser.newContext({viewport:{width,height},isMobile:true,hasTouch:true,reducedMotion:'reduce'}),errors=[],untrusted=[],writes=[];
 await ctx.route('**/*',async r=>{const req=r.request(),u=new URL(req.url());if(req.method()!=='GET'){writes.push(u.href);return r.abort();}if(u.origin===host)return r.fulfill({contentType:'text/html',body:`<meta name="viewport" content="width=device-width,initial-scale=1"><style>html,body{margin:0;width:100%;height:100%;}iframe{width:100%;height:100%;border:0;display:block}</style><script>window.receipts=[];window.addEventListener('message',e=>window.receipts.push(e.data));</script><iframe src="${grower}/?locale=${locale}"></iframe>`});if(u.origin!==grower){untrusted.push(u.href);return r.abort();}const path=resolve(root,'.'+decodeURIComponent(u.pathname));if(path!==root&&!path.startsWith(root+sep))return r.abort();for(const f of [path,resolve(path,'index.html')])if(await stat(f).then(x=>x.isFile(),()=>false))return r.fulfill({path:f,contentType:types[extname(f)]});return r.fulfill({status:404});});
 await ctx.addInitScript(({grower})=>{if(location.origin!==grower||localStorage.getItem('agriconnect_state_v1'))return;const lot=(id,unit,qty,reserved)=>({id,lotCode:id,name:'Synthetic lot '+id,category:'Fruit',grade:'Grade A',pricePerUnit:70,unit,availableStockKg:qty,status:'active',imageUrl:'',sellerName:'Synthetic farm',sellerLocation:'Chennai',sellerPhone:'',isOwnFarm:true,listedForBids:true,harvestDate:'2026-12-25'});const makeBid=(listingId,unit,qty)=>({id:'test-bid-'+listingId,bidCode:listingId,listingId,produceName:'Synthetic lot '+listingId,grade:'Grade A',buyerName:'Sample buyer',buyerLocation:'Chennai',buyerPhone:'',buyerVerified:false,sellerName:'Synthetic farm',sellerLocation:'Chennai',sellerPhone:'',timestamp:'Just now',requestedQtyKg:qty,unit,offeredPricePerKg:50,listedPricePerKg:70,status:'pending',originRole:'incoming',expiresAtMs:Date.now()+600000});localStorage.setItem('agriconnect_state_v1',JSON.stringify({role:'seller',listings:[lot('kg-lot','kg',100,25),lot('box-lot','box',5,2)],bids:[makeBid('kg-lot','kg',25),makeBid('box-lot','box',2)],orders:[]}));},{grower});
 const p=await ctx.newPage();p.on('pageerror',e=>errors.push(e.message));p.setDefaultTimeout(15000);await p.goto(host);const frame=p.frameLocator('iframe');await frame.getByTestId('seller-dashboard').waitFor();
 const stock=frame.getByTestId('seller-stock-kg');await stock.scrollIntoViewIfNeeded();await stock.screenshot({path:resolve(out,`${locale}-${width}-kg-graph.png`)});const boxes=frame.getByTestId('seller-stock-box');await boxes.screenshot({path:resolve(out,`${locale}-${width}-box-graph.png`)});
 const metrics={locale,width,stockText:await stock.innerText(),boxText:await boxes.innerText()};
 if(stage==='after'){
  const graph=async (locator,qty,ready,hold,unit)=>{assert.equal((await locator.getByTestId('seller-stock-total').innerText()).trim(),`${qty} ${unit}`);assert.equal((await locator.getByTestId('seller-stock-ready-value').innerText()).trim(),`${ready} ${unit}`);assert.equal((await locator.getByTestId('seller-stock-reserved-value').innerText()).trim(),`${hold} ${unit}`);for(const [key,value] of [['ready',ready],['reserved',hold]]){const ratio=await locator.getByTestId(`seller-stock-${key}-bar`).evaluate(el=>el.getBoundingClientRect().width/el.parentElement.getBoundingClientRect().width);assert(Math.abs(ratio-value/qty)<0.01);}};
  await graph(stock,100,75,25,c.kg);await graph(boxes,5,3,2,c.box);
  // A child-frame source and invalid/malformed host messages must not invent progress.
  const progress=frame.getByTestId('profile-progress');assert.equal(await progress.count(),0);
  await frame.locator('html').evaluate(()=>window.postMessage({type:'agriconnect:profile-progress',phoneConfirmed:true,businessVerified:true,identityVerified:false},location.origin));
  await p.waitForTimeout(50);assert.equal(await progress.count(),0);
  const send=message=>p.evaluate(({grower,message})=>document.querySelector('iframe').contentWindow.postMessage({type:'agriconnect:profile-progress',...message},grower),{grower,message});
  await send({phoneConfirmed:true,businessVerified:'true',identityVerified:false});await p.waitForTimeout(50);assert.equal(await progress.count(),0);
  await send({phoneConfirmed:true,businessVerified:false,identityVerified:false});await progress.waitFor();assert.equal(await progress.getAttribute('aria-valuenow'),'1');
  await frame.getByTestId('dashboard-profile-progress').screenshot({path:resolve(out,`${locale}-${width}-profile-progress.png`)});
  await frame.getByTestId('dashboard-profile-next').click();await p.waitForFunction(()=>window.receipts.some(x=>x?.type==='agriconnect:continue-profile'));
  await send({phoneConfirmed:true,businessVerified:true,identityVerified:false});await p.waitForFunction(()=>true);await progress.waitFor();assert.equal(await progress.getAttribute('aria-valuenow'),'2');
  await send({phoneConfirmed:true,businessVerified:true,identityVerified:true});await progress.waitFor({state:'detached'});
  await send({phoneConfirmed:true,businessVerified:false,identityVerified:true});await progress.waitFor();assert.equal(await progress.getAttribute('aria-valuenow'),'1');
 }
 await frame.getByTestId('seller-add-produce').click();const picker=frame.getByTestId('produce-photo-picker'),dialog=frame.getByRole('dialog');await picker.waitFor();
 metrics.emptyHeight=(await picker.boundingBox()).height;metrics.sampleButtons=await picker.getByRole('button',{name:c.sample,exact:true}).count();metrics.fileInputs=await frame.locator('input[type=file]').count();assert(metrics.fileInputs>=1);
 await p.screenshot({path:resolve(out,`${locale}-${width}-produce-empty.png`)});
 if(stage==='after'){
  assert.equal(metrics.sampleButtons,1);assert(metrics.emptyHeight<160);assert.equal(await picker.locator('#produce-sample-grid').count(),0);
  const testPhoto={name:'synthetic.png',mimeType:'image/png',buffer:Buffer.from(await p.evaluate(()=>{const canvas=document.createElement('canvas');canvas.width=120;canvas.height=80;canvas.getContext('2d').fillRect(0,0,120,80);return canvas.toDataURL('image/png').split(',')[1]}),'base64')};
  const choosePhoto=async()=>{const [chooser]=await Promise.all([p.waitForEvent('filechooser'),frame.getByTestId('produce-photo-add').click()]);await chooser.setFiles(testPhoto);await picker.getByTestId('produce-photo-cover').waitFor();};
  await choosePhoto();assert.equal(await picker.locator('#produce-sample-grid').count(),0);
  await p.screenshot({path:resolve(out,`${locale}-${width}-produce-photo.png`)});
  const remove=picker.getByRole('button',{name:c.remove,exact:true});const b=await remove.boundingBox();assert(b.width>=48&&b.height>=48);await remove.click();await picker.getByTestId('produce-photo-cover').waitFor({state:'detached'});await choosePhoto();
  const submit=dialog.getByRole('button',{name:c.save,exact:true});assert(await submit.isVisible());assert((await submit.boundingBox()).height>=48);assert.equal(await dialog.getByRole('button',{name:c.prior,exact:true}).count(),0);
  await submit.click();assert.equal(await dialog.locator('#variety-name').getAttribute('aria-invalid'),'true');await frame.locator('#variety-name').fill('Synthetic safe lot');await frame.locator('#price-per-unit').fill('70');await frame.locator('#unit-select').selectOption('box');await frame.locator('#available-stock').fill('3');await submit.click();await dialog.waitFor({state:'detached'});
  const newLot=await frame.locator('html').evaluate(()=>JSON.parse(localStorage.getItem('agriconnect_state_v1')).listings.find(l=>l.name==='Synthetic safe lot'));assert(newLot&&newLot.unit==='box'&&newLot.availableStockKg===3&&newLot.listedForBids===false);metrics.newLot={unit:newLot.unit,quantity:newLot.availableStockKg,listedForBids:newLot.listedForBids};assert(!JSON.stringify(newLot).includes('data:image/jpeg'));const session=await frame.locator('html').evaluate(()=>sessionStorage.getItem('agriconnect_state_v1_photo_session'));assert(session?.includes('data:image/jpeg'));
  assert.equal(await frame.locator('html').evaluate(el=>el.scrollWidth<=el.clientWidth+1),true);
  const currentState=()=>frame.locator('html').evaluate(()=>JSON.parse(localStorage.getItem('agriconnect_state_v1')));
  const newRow=frame.locator('article').filter({hasText:'Synthetic safe lot'});
  await newRow.getByRole('button',{name:c.list,exact:true}).click();
  await frame.getByTestId('grower-bid-filters').waitFor();await frame.locator('nav button').nth(1).click();
  const kgRow=frame.locator('article').filter({hasText:'Synthetic lot kg-lot'});
  // A lot with a live offer cannot leave the offers list; its sheet says why.
  await kgRow.getByTestId('lot-more').click();assert(await frame.getByTestId('lot-action-unlist').isDisabled());await p.keyboard.press('Escape');await frame.getByTestId('lot-actions').waitFor({state:'detached'});
  const openUnlist=async()=>{await newRow.getByTestId('lot-more').click();await frame.getByTestId('lot-action-unlist').click();await frame.getByTestId('unlist-confirmation').waitFor();};await openUnlist();
  const confirm=frame.getByTestId('confirm-unlist');assert(await confirm.isDisabled());const visibleToast=frame.locator('div[role=status]').filter({hasText:'Synthetic safe lot'});if(await visibleToast.count()){const style=await visibleToast.evaluate(el=>({z:getComputedStyle(el).zIndex,pointer:getComputedStyle(el).pointerEvents}));assert(Number(style.z)<50&&style.pointer==='none','Earlier toast cannot cover or capture modal buttons');}await frame.locator('#unlist-reason').fill('   ');assert(await confirm.isDisabled());
  await frame.getByTestId('unlist-confirmation').getByRole('button',{name:c.cancel,exact:true}).click();assert.equal((await currentState()).listings.find(l=>l.id===newLot.id).listedForBids,true);
  await openUnlist();await frame.locator('#unlist-reason').fill('  Synthetic reason  ');assert(await confirm.isEnabled());await p.screenshot({path:resolve(out,`${locale}-${width}-unlist-reason.png`)});
  assert.equal(await confirm.evaluate(el=>getComputedStyle(el).backgroundColor),'rgb(157, 47, 38)');await confirm.click();await confirm.waitFor({state:'detached'});
  const updated=(await currentState()).listings.find(l=>l.id===newLot.id);assert.equal(updated.listedForBids,false);assert.equal(updated.lastUnlistReason,'Synthetic reason');assert.equal(updated.availableStockKg,3);
  // Relist without losing the private local reason; it must not enter the public projection.
  await newRow.getByRole('button',{name:c.list,exact:true}).click();await frame.getByTestId('grower-bid-filters').waitFor();assert(!(await p.evaluate(()=>JSON.stringify(window.receipts))).includes('Synthetic reason'));
  // Seller rejection (not a contact unlock) requires a nonblank reason and releases the exact reservation.
  await frame.locator('nav button').nth(0).click();await frame.getByTestId('seller-bids-link').click();
  const openReject=async()=>{await frame.locator('article').filter({hasText:'Synthetic lot kg-lot'}).getByRole('button').click();await frame.getByRole('dialog').getByRole('button',{name:c.reject,exact:true}).click();};await openReject();const confirmReject=frame.getByTestId('confirm-reject-bid');await confirmReject.waitFor();assert(await confirmReject.isDisabled());await frame.locator('#rejection-reason').fill('   ');assert(await confirmReject.isDisabled());
  await frame.getByRole('dialog').getByRole('button',{name:c.cancel,exact:true}).click();assert.equal((await currentState()).bids.find(b=>b.listingId==='kg-lot').status,'pending');
  await openReject();await frame.locator('#rejection-reason').fill('  Price too low  ');assert(await confirmReject.isEnabled());await p.screenshot({path:resolve(out,`${locale}-${width}-reject-reason.png`)});await confirmReject.click();await confirmReject.waitFor({state:'detached'});
  const afterReject=await currentState();assert.equal(afterReject.bids.find(b=>b.listingId==='kg-lot').status,'rejected');assert.equal(afterReject.bids.find(b=>b.listingId==='kg-lot').rejectionReason,'Price too low');
  metrics.destructiveChecks='Blank and whitespace disabled; cancel preserves; exact unlist and rejection; reason local; active bid unlist blocked';
 }else assert.equal(await dialog.getByRole('button',{name:c.prior,exact:true}).count(),1);
 metrics.errors=errors;metrics.externalRequests=untrusted;metrics.writes=writes;assert.deepEqual(errors,[]);assert.deepEqual(writes,[]);assert.deepEqual(untrusted,[]);rows.push(metrics);console.log('PASS',stage,locale,width,JSON.stringify({height:metrics.emptyHeight,buttons:metrics.sampleButtons,files:metrics.fileInputs,newLot:metrics.newLot}));await ctx.close();
}}finally{await browser.close();await writeFile(resolve(out,'metrics.json'),JSON.stringify(rows,null,2));}
