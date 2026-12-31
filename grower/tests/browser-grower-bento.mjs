import {chromium} from '../../mobile/node_modules/playwright-core/index.mjs';
import assert from 'node:assert/strict';
import {mkdir,stat} from 'node:fs/promises';
import {resolve,extname,sep} from 'node:path';
const root=resolve(process.env.GROWER_DIST??'grower/dist');
const origin='https://grower-bento.invalid';
const evidence=resolve(process.env.GROWER_BENTO_EVIDENCE??'grower-bento-evidence');
await mkdir(evidence,{recursive:true});
const types={'.html':'text/html','.js':'text/javascript','.css':'text/css','.jpg':'image/jpeg','.webp':'image/webp','.png':'image/png','.woff2':'font/woff2','.svg':'image/svg+xml'};
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox','--disable-dev-shm-usage']});
const locales={en:{review:'Review offers',add:'Add Produce',stock:'Inventory & Stock',kg:'kg',box:'box'},ta:{review:'ஏலங்களைப் பார்',add:'விளைபொருள் சேர்',stock:'விளைபொருள் இருப்பு',kg:'கிலோ',box:'பெட்டி'},hi:{review:'बोलियाँ देखें',add:'उपज जोड़ें',stock:'उपज का स्टॉक',kg:'किलो',box:'बक्से'}};
try{
 for(const [locale,c] of Object.entries(locales))for(const [width,height] of [[320,568],[360,800],[390,844],[430,932]]){
  const ctx=await browser.newContext({viewport:{width,height},isMobile:true,hasTouch:true,reducedMotion:'reduce'});
  const external=[],writes=[];
  await ctx.route('**/*',async r=>{const req=r.request(),u=new URL(req.url());if(req.method()!=='GET'){writes.push(req.url());return r.abort();}if(u.origin!==origin){external.push(req.url());return r.abort();}const path=resolve(root,'.'+decodeURIComponent(u.pathname));if(path!==root&&!path.startsWith(root+sep))return r.abort();for(const f of [path,resolve(path,'index.html')])if(await stat(f).then(x=>x.isFile(),()=>false))return r.fulfill({path:f,contentType:types[extname(f)]??'application/octet-stream'});return r.fulfill({status:404});});
  await ctx.addInitScript(()=>{
   const lot=(id,unit,qty,reserved)=>({id,lotCode:id,name:'Fixture '+id,category:'Fruit',grade:'Grade A',pricePerUnit:70,unit,availableStockKg:qty,reservedStockKg:reserved,status:'active',imageUrl:'',sellerName:'Farm',sellerLocation:'Chennai',sellerPhone:'',isOwnFarm:true,listedForBids:true,harvestDate:'2026-12-25'});
   const bid=(id,lot,unit,status,qty)=>({id,bidCode:id,listingId:lot,produceName:'Fixture '+lot,grade:'Grade A',buyerName:'Buyer',buyerLocation:'Chennai',buyerPhone:'',buyerVerified:false,sellerName:'Farm',sellerLocation:'Chennai',sellerPhone:'',timestamp:'Just now',requestedQtyKg:qty,unit,offeredPricePerKg:50,listedPricePerKg:70,status,originRole:'incoming',expiresAtMs:Date.now()+600000});
   localStorage.setItem('agriconnect_state_v1',JSON.stringify({role:'seller',listings:[lot('kg-lot','kg',100,25),lot('box-lot','box',5,2),lot('empty-lot','kg',0,0)],bids:[bid('pending-1','kg-lot','kg','pending',15),bid('pending-2','kg-lot','kg','pending',10),bid('counter','box-lot','box','countered',2)],orders:[]}));
  });
  const p=await ctx.newPage();const errors=[];p.on('pageerror',e=>errors.push(e.message));await p.goto(origin+'/?locale='+locale);const by=id=>p.getByTestId(id);
  await by('seller-dashboard').waitFor();
  assert.equal(await by('seller-active-lots-count').innerText(),'3');
  assert.equal(await by('seller-negotiating-lots-count').innerText(),'2'); // unique lots, not duplicate bids
  assert.match(await by('seller-new-offers-count').innerText(),/^2/);
  const verifyStock=async(unit,word,total,available,reserved)=>{
    const graph=by('seller-stock-'+unit);assert.equal((await graph.getByTestId('seller-stock-total').innerText()).trim(),`${total} ${word}`);
    for(const [key,value] of [['ready',available],['reserved',reserved]]){const segment=graph.getByTestId('seller-stock-'+key+'-bar');assert.equal((await graph.getByTestId('seller-stock-'+key+'-value').innerText()).trim(),`${value} ${word}`);const ratio=await segment.evaluate(e=>e.getBoundingClientRect().width/e.parentElement.getBoundingClientRect().width);assert(Math.abs(ratio-value/total)<.012);}
    assert.equal(await graph.getByTestId('seller-stock-segmented').count(),1);
  };
  await verifyStock('kg',c.kg,100,75,25);
  await verifyStock('box',c.box,5,3,2);
  for(const id of ['seller-stock-link','seller-bids-link','seller-add-produce']){const b=await by(id).boundingBox();assert(b&&b.height>=48);}
  assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
  assert(await by('grower-scroll-content').evaluate(el=>el.scrollWidth<=el.clientWidth+1),'No clipped text or horizontal inner scroll');
  await p.screenshot({path:resolve(evidence,`${locale}-${width}.png`)});
  await by('seller-bids-link').click();await by('grower-bid-filters').waitFor();
  await by('grower-nav-dashboard').click();await by('seller-stock-link').click();await p.getByRole('heading',{name:c.stock,exact:true}).waitFor();
  await by('grower-nav-dashboard').click();await by('seller-add-produce').click();await by('produce-photo-picker').waitFor();
  assert.deepEqual(errors,[]);assert.deepEqual(external,[]);assert.deepEqual(writes,[]);
  await ctx.close();
  console.log('PASS',locale,width,'actual unique negotiations, pending offers, segmented kilograms/boxes, 48px controls, navigation');
 }
}finally{await browser.close();}
