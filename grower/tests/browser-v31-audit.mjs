import { chromium } from '../../mobile/node_modules/playwright-core/index.mjs';
import { mkdir,stat,writeFile,readFile } from 'node:fs/promises';
import { resolve,extname,sep } from 'node:path';
import assert from 'node:assert/strict';
const stage=process.argv[2]??'after',root=resolve(process.env.GROWER_DIST??'grower/dist'),out=resolve(process.env.GROWER_PHASE31_SCREENSHOTS??'grower-v31-results',stage);
await mkdir(out,{recursive:true});
const origin='https://grower-v31.invalid';
const types={'.html':'text/html','.js':'text/javascript','.css':'text/css','.webp':'image/webp','.jpg':'image/jpeg','.png':'image/png','.svg':'image/svg+xml','.woff2':'font/woff2','.ttf':'font/ttf'};
const locales={
 en:{notice:'Notifications',close:'Close',add:'Add Produce',sample:'Choose from gallery',remove:'Remove photo',publish:'Save to inventory',active:'Active',all:'All',search:'Search produce or mandi...'},
 ta:{notice:'அறிவிப்புகள்',close:'மூடு',add:'விளைபொருள் சேர்',sample:'படத்தொகுப்பிலிருந்து தேர்ந்தெடு',remove:'படத்தை நீக்கு',publish:'இருப்பில் சேமி',active:'செயலில்',all:'அனைத்தும்',search:'விளைபொருள் அல்லது சந்தையைத் தேடு...'},
 hi:{notice:'सूचनाएँ',close:'बंद करें',add:'उपज जोड़ें',sample:'गैलरी से फ़ोटो चुनें',remove:'फ़ोटो हटाएँ',publish:'स्टॉक में सहेजें',active:'सक्रिय',all:'सभी',search:'उपज या मंडी खोजें...'}
};
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox','--disable-dev-shm-usage']});
const prior=process.env.GROWER_AUDIT_RESUME==='1'?await readFile(resolve(out,'metrics.json'),'utf8').then(JSON.parse,()=>[]):[];
const rows=prior.filter(row=>prior.some(x=>x.locale===row.locale&&x.width===row.width&&x.case==='buyer-empty'));
async function context(width,height,buyer=false){
 const ctx=await browser.newContext({viewport:{width,height},isMobile:true,hasTouch:true,reducedMotion:'reduce'});
 await ctx.route('**/*',async r=>{const u=new URL(r.request().url());if(u.origin!==origin)return r.abort();assert.equal(r.request().method(),'GET');const path=resolve(root,'.'+decodeURIComponent(u.pathname));if(path!==root&&!path.startsWith(root+sep))return r.abort();for(const f of [path,resolve(path,'index.html')])if(await stat(f).then(x=>x.isFile(),()=>false))return r.fulfill({path:f,contentType:types[extname(f)]});return r.fulfill({status:404});});
 if(buyer)await ctx.addInitScript(()=>{if(localStorage.getItem('agriconnect_state_v1'))return;localStorage.setItem('agriconnect_state_v1',JSON.stringify({role:'buyer',listings:[{id:'synthetic-apple',lotCode:'TEST-001',name:'Sample apples',category:'Fruit',grade:'Grade A',pricePerUnit:100,unit:'box',availableStockKg:5,reservedStockKg:2,status:'active',imageUrl:'',sellerName:'Grower',sellerLocation:'',sellerPhone:'',isOwnFarm:false,listedForBids:true,harvestDate:'2026-12-24'},{id:'synthetic-grain',lotCode:'TEST-002',name:'Sample pulses',category:'Pulses',grade:'Grade A',pricePerUnit:40,unit:'kg',availableStockKg:250,reservedStockKg:50,status:'active',imageUrl:'',sellerName:'Grower',sellerLocation:'',sellerPhone:'',isOwnFarm:false,listedForBids:true,harvestDate:'2026-12-24'}],bids:[],orders:[]}))});
 return ctx;
}
try{for(const [locale,c] of Object.entries(locales)) for(const [width,height] of [[320,568],[360,800],[390,844],[430,932]]){
 if(rows.some(x=>x.locale===locale&&x.width===width&&x.case==='buyer-empty'))continue;
 const ctx=await context(width,height);const p=await ctx.newPage();p.setDefaultTimeout(45000);const errors=[];p.on('pageerror',e=>errors.push(e.message));const b=name=>p.getByRole('button',{name,exact:true}).filter({visible:true}).first();
 await p.goto(origin+'/?locale='+locale);await p.getByTestId('seller-dashboard').waitFor();await p.locator('nav button').nth(2).click();
 const filter=p.getByRole('button',{name:new RegExp('^'+c.active+' \\(')}).locator('..');
 const {positions,scroll,client}=await filter.evaluate(el=>({positions:[...el.querySelectorAll('button')].map(b=>({top:Math.round(b.getBoundingClientRect().top),w:b.offsetWidth,h:b.offsetHeight})),scroll:el.scrollWidth,client:el.clientWidth}));
 const wrapped=new Set(positions.map(x=>x.top)).size>1;rows.push({locale,width,case:'filters',wrapped,positions,scroll,client});await p.screenshot({path:resolve(out,locale+'-'+width+'-filters.png')});if(stage==='after'){assert(!wrapped);assert(positions.every(x=>x.h>=48));}
 await p.locator('nav button').nth(0).click();await p.getByTestId('grower-notifications').click();const sheet=p.getByTestId('grower-notification-sheet');await sheet.waitFor();
 const geometry=await sheet.evaluate(el=>{const r=el.getBoundingClientRect(),b=el.querySelector('.notification-close').getBoundingClientRect();return {bottom:r.bottom,height:r.height,viewport:innerHeight,closeW:b.width,closeH:b.height}});
 rows.push({locale,width,case:'notification',geometry,text:await sheet.innerText()});assert(geometry.closeW>=48&&geometry.closeH>=48);assert(Math.abs(geometry.height-height*.62)<3);await p.screenshot({path:resolve(out,locale+'-'+width+'-notification.png')});await p.keyboard.press('Escape');await sheet.waitFor({state:'hidden'});
 await p.getByTestId('seller-add-produce').click();const d=p.getByRole('dialog');await d.waitFor();
 if(stage==='after'){assert(await b(c.publish).isDisabled());await p.locator('#price-per-unit').fill('80');}await b(c.publish).click();if(stage==='after')await p.waitForFunction(()=>document.activeElement?.id==='variety-name');const focus=await p.evaluate(()=>document.activeElement?.id);rows.push({locale,width,case:'blank-form',focus,alerts:await d.getByRole('alert').allTextContents()});if(stage==='after'){assert.equal(focus,'variety-name');assert.equal(await p.locator('#variety-name').getAttribute('aria-invalid'),'true');}
 await p.screenshot({path:resolve(out,locale+'-'+width+'-form-empty.png')});
 await p.locator('#variety-name').fill('Synthetic sample');await p.locator('#price-per-unit').scrollIntoViewIfNeeded();await p.locator('#price-per-unit').fill('80');await p.locator('#available-stock').scrollIntoViewIfNeeded();await p.locator('#available-stock').fill('3');await b(c.publish).click();assert(await d.getByRole('alert').count());
 const picker=p.getByTestId('produce-photo-picker');
 assert.equal(await picker.locator('#produce-sample-grid').count(),0);
 const [chooser]=await Promise.all([p.waitForEvent('filechooser'),picker.getByTestId('produce-photo-add').click()]);
 await chooser.setFiles({name:'synthetic.png',mimeType:'image/png',buffer:Buffer.from(await p.evaluate(()=>{const canvas=document.createElement('canvas');canvas.width=120;canvas.height=80;canvas.getContext('2d').fillRect(0,0,120,80);return canvas.toDataURL('image/png').split(',')[1]}),'base64')});
 const remove=picker.getByRole('button',{name:new RegExp('^'+c.remove+' 1$')});await remove.waitFor();const r=await remove.boundingBox();assert(r.width>=48&&r.height>=48);await p.screenshot({path:resolve(out,locale+'-'+width+'-photo.png')});
 await remove.focus();await remove.press('Enter');await remove.waitFor({state:'detached'});if(stage==='after')await p.waitForFunction(()=>document.activeElement?.getAttribute('data-testid')==='produce-photo-add');const afterFocus=await p.evaluate(()=>document.activeElement?.getAttribute('data-testid'));rows.push({locale,width,case:'photo-remove-focus',focus:afterFocus});if(stage==='after')assert.equal(afterFocus,'produce-photo-add');
 await p.keyboard.press('Escape');assert.deepEqual(errors,[]);await ctx.close();
 const buyer=await context(width,height,true);const q=await buyer.newPage();q.setDefaultTimeout(60000);await q.goto(origin+'/?locale='+locale);await q.locator('main article').first().waitFor();
 const text=await q.locator('main').innerText();rows.push({locale,width,case:'buyer-list-count',text:text.split('\n').slice(0,4).join(' | ')});
 await q.locator('input[type=search]').fill('no-match-test');await q.waitForTimeout(50);const empty=await q.locator('main').innerText();rows.push({locale,width,case:'buyer-empty',text:empty});if(stage==='after'){assert(await q.getByTestId('legacy-market-empty').isVisible());}
 await q.screenshot({path:resolve(out,locale+'-'+width+'-buyer-empty.png')});await buyer.close();
 console.log('PASS',stage,locale,width);
}}finally{await browser.close();await writeFile(resolve(out,'metrics.json'),JSON.stringify(rows,null,2));}
