'use strict';
const root=document.querySelector('main');
const params=new URLSearchParams(location.search);
const simulation={min:50,presets:[50,100,200],monthly:650,revised:675,balance:120,fees:0};
const format=(value)=>new Intl.NumberFormat('en-IN',{style:'currency',currency:'INR'}).format(value);
const escape=(s)=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
const paths={
 back:'<path d="m11 5-7 7 7 7m-7-7h16"/>',up:'<path d="m5 15 7-7 7 7"/>',success:'<path d="m5 12 4 4 10-10"/>',
 error:'<path d="m6 6 12 12M18 6 6 18"/>',cancel:'<path d="M7 12h10"/>',pending:'<circle cx="12" cy="12" r="8"/><path d="M12 7v5l3 2"/>',
 refund:'<path d="m10 7-4 4 4 4m-4-4h9a4 4 0 0 1 0 8h-3"/>',work:'<g class="pulse" fill="currentColor" stroke="none"><circle cx="5" cy="12" r="1.4"/><circle cx="12" cy="12" r="1.4"/><circle cx="19" cy="12" r="1.4"/></g>'
};
const icon=(key)=>`<svg aria-hidden="true" width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${paths[key]}</svg>`;
const btn=(label,action,klass='',disabled=false)=>`<button type="button" class="button ${klass}" data-action="${action}" ${disabled?'disabled':''}>${escape(label)}</button>`;
const handle='<div class="handle" aria-hidden="true"></div>';
const heading=(text='')=>`<header class="header"><button class="back" type="button" aria-label="Back" data-action="back">${icon('back')}</button>${text?`<h1 class="h1" tabindex="-1">${text}</h1>`:''}</header>`;
const dl=(entries)=>entries.length?`<dl class="rows">${entries.map(([k,v,total])=>`<div class="line${total?' total':''}"><dt>${escape(k)}</dt><dd>${escape(v)}</dd></div>`).join('')}</dl>`:'';
const controls=(...b)=>b.some(Boolean)?`<div class="controls">${b.join('')}</div>`:'';
const copy=(s)=>s?`<p class="copy">${escape(s)}</p>`:'';
const h2=(s)=>`<h2 class="h2">${escape(s)}</h2>`;
const contours=(stroke)=>`<svg class="contours" viewBox="0 0 68 58" aria-hidden="true" fill="none" stroke="${stroke}" stroke-width="1"><path d="M20-5C25 10 42 11 50 20S57 42 73 48M29-5C33 5 47 7 55 16S63 32 73 37M39-5C45 1 54 4 61 11S66 24 73 26M12-5C16 15 34 17 42 25S48 47 73 57M4-5C6 18 26 22 34 29S41 52 66 62"/></svg>`;
const full=new Set([2,11,12]), status=new Set([7,16,19,20,21,22,23,24,25,26,27,28,29,39]);
const flow=new Set([1,3,4,5,6,8,9,10,13,17,18,40,...status]);
const groups=[
 ['Plans & recharge',[[1,'Plans & pricing'],[2,'Detailed plan comparison'],[40,'Recharge: no amount selected'],[4,'Recharge: preset'],[5,'Recharge: custom amount'],[8,'Recharge: below minimum'],[9,'Recharge: extra decimal places'],[3,'Recharge: empty custom amount'],[10,'Insufficient wallet balance'],[11,'Wallet terms'],[12,'Monthly subscription terms']]],
 ['Checkout',[[6,'Wallet payment review'],[13,'Subscription payment review'],[16,'Offline before checkout'],[17,'Price changed'],[18,'Payment service unavailable'],[19,'Checking your payment'],[20,'Payment confirmation pending'],[21,'Payment status unavailable'],[22,'Checkout closed, payment unconfirmed'],[23,'Payment cancelled'],[24,'Payment unsuccessful'],[25,'Payment expired'],[7,'Wallet recharged'],[28,'Subscription activated'],[26,'Payment received, wallet credit pending'],[27,'Payment received, activation pending'],[29,'Refund confirmed'],[39,'Recharge complete, return to original action']]],
 ['Wallet & subscription',[[30,'Wallet not enabled'],[31,'Wallet loading'],[32,'Wallet balance unavailable'],[33,'Wallet with no transactions'],[34,'Wallet with transactions'],[35,'Transaction: pending credit'],[41,'Transaction: completed'],[42,'Transaction: refunded'],[36,'No active subscription'],[37,'Active subscription'],[38,'Expired subscription'],[43,'Subscription payment: active plan'],[44,'Subscription payment: expired plan']]]
];
const manifest=groups.flatMap(([group,list])=>list.map(([id,title])=>({id,title,group,mode:full.has(id)?'Full screen':'Bottom drawer'})));
window.screenManifest=manifest;
const named=new Map(manifest.map(x=>[x.id,x.title]));
const closeDialog=document.querySelector('#close-checkout');
let closeTrigger=null;
const poseSources=Object.fromEntries(['focused','pending','cancelled','unsuccessful','success'].map(pose=>[pose,'assets/'+pose+'.png']));
Object.values(poseSources).forEach(src=>{const image=new Image();image.src=src;});
let demoCredit=null, demoMembership=false;
let current=0, stack=[], type='wallet', preset='', raw='', touched=false, context=false, requoted=false, attempt=null, timer, pointerY;
const presets=new Set(simulation.presets.map(String));
const selectedAmount=()=>preset==='custom'?parse(raw):preset?Number(preset):NaN;
function parse(value){
 const s=value.trim().replace(/^₹\s*/,'').trim();
 if(!/^(?:\d+|\d{1,3}(?:,\d{3})+|\d{1,2}(?:,\d{2})+,\d{3})(?:\.\d{1,2})?$/.test(s))return NaN;
 return Number(s.replace(/,/g,''));
}
function validate(){
 if(!preset||preset==='custom'&&!raw.trim())return 'Enter a recharge amount.';
 if(preset==='custom'&&/\.\d{3,}$/.test(raw.trim()))return 'Use up to two decimal places.';
 const value=selectedAmount();
 if(!Number.isFinite(value))return 'Enter a valid amount in rupees.';
 if(!Number.isSafeInteger(Math.round(value*100)))return 'This amount is too large.';
 if(value<simulation.min)return `Minimum recharge is ₹${simulation.min}.`;
 return '';
}
const planTerms=(id,label,extra='')=>`<button class="plan-terms" type="button" data-action="nav:${id}" aria-label="${id===11?'Wallet terms':'Monthly subscription terms'}">${label}<span>Terms</span>${extra?`<small class="policy-label">${extra}</small>`:''}</button>`;
function pricing(){
 return `<div class="deck" aria-label="Pricing options"><article class="plan monthly">${contours('#BBD5BE')}<h2>Monthly subscription</h2><span class="price">₹${simulation.monthly}</span><span class="unit">Per month · example</span><ul><li>Seller contacts included while active</li><li>Review expiry before paying</li></ul><div class="actions">${btn('Subscribe','subscribe')} ${planTerms(12,'','Validity unconfirmed')}</div></article><article class="plan wallet">${contours('#47785A')}<h2>Wallet</h2><span class="price">₹${simulation.min}</span><span class="unit">Minimum recharge</span><ul><li>Pay from wallet balance</li><li>Use it for seller contacts</li></ul><div class="actions">${btn('Recharge','recharge')} ${planTerms(11,'','Validity unconfirmed')}</div></article></div>
 <button class="compare" type="button" aria-expanded="false" aria-controls="comparison" data-action="compare">${icon('up')}<span>Compare plans</span></button>
 <table class="comparison" id="comparison" hidden><thead><tr><th scope="col">Features</th><th scope="col">Monthly</th><th scope="col">Wallet</th></tr></thead><tbody><tr><th scope="row">Seller contacts</th><td>No per-contact deduction while active</td><td>Charges are deducted from balance</td></tr><tr><th scope="row">When it ends</th><td>Coverage ends at plan expiry</td><td>Balance expiry not confirmed</td></tr><tr><th scope="row">Payment timing</th><td>Review and pay for the plan</td><td>Top up first; pay per use</td></tr></tbody></table>`;
}
const walletTerms=[
 ['Minimum recharge','₹50 in this review build. The live minimum and any provider limits must be confirmed before launch.'],
 ['Validity','Wallet balance expiry or inactivity rules have not been confirmed.'],
 ['Using the balance','Use it for eligible seller-contact charges. Other restrictions, transfers and withdrawals have not been confirmed.'],
 ['Charges','Any taxes and charges must be shown before you confirm a payment. Live rates are not yet available.'],
 ['Cancellation and refunds','Refund eligibility, timing and cancellation conditions have not been confirmed.']
];
const monthlyTerms=[
 ['Validity','Seller contacts are covered while the plan is active. Check the confirmed expiry before purchase; live start and expiry rules have not been confirmed.'],
 ['Renewal','The example is a one-time purchase. Automatic renewal is not confirmed or enabled.'],
 ['Usage restrictions','Coverage applies to eligible seller contacts while active. Additional live restrictions have not been confirmed.'],
 ['Charges','Review the base amount, applicable taxes and charges, and the total before paying. Live pricing and fees are not available.'],
 ['Cancellation and refunds','Live cancellation and refund eligibility and timing have not been confirmed.']
];
const termsSections=(rows)=>rows.map(([title,body])=>`<section class="policy-section"><h2>${title}</h2><p>${body}</p></section>`).join('');
const termsLink=(id)=>`<div class="terms"><button type="button" data-action="nav:${id}">${id===11?'Wallet terms':'Monthly subscription terms'}</button></div>`;
function recharge(){
 return `${context?`${h2('Not enough wallet balance')}${copy('Recharge, then return to your action to continue it yourself.')}${dl([['Current balance',format(40)],['Required amount',format(75)],['Suggested recharge',format(50)]])}`:dl([['Available balance',format(simulation.balance)]])}
 <div class="field"><div class="presets" aria-label="Recharge amount options">${[...simulation.presets,'custom'].map(v=>`<button type="button" class="preset" data-preset="${v}" aria-pressed="false">${v==='custom'?'Custom':'₹'+v}</button>`).join('')}</div>
 <div class="custom-slot" hidden><label class="amount-label" for="recharge-amount">Custom amount</label><div class="moneyfield"><strong aria-hidden="true">₹</strong><input id="recharge-amount" inputmode="decimal" autocomplete="off" placeholder="Enter amount" aria-describedby="recharge-help"></div></div>
 <p class="fielderror" id="recharge-help" aria-live="polite" hidden></p><p class="recharge-selected" aria-live="polite" hidden></p></div>
 <div class="terms">Min. ₹${simulation.min} · <button type="button" data-action="nav:11">Terms</button></div>${controls(btn('Continue','review','',true))}`;
}
function updateRecharge(){
 const input=root.querySelector('input');if(!input)return;
 for(const el of root.querySelectorAll('[data-preset]')){
   const active=el.dataset.preset===preset;el.classList.toggle('selected',active);el.setAttribute('aria-pressed',active);
 }
 root.querySelector('.custom-slot').hidden=preset!=='custom';
 const error=validate();const help=root.querySelector('#recharge-help'); const displayError=preset==='custom'&&touched&&!!error;
 input.setAttribute('aria-invalid',String(displayError));input.parentElement.classList.toggle('error',displayError);
 help.hidden=!displayError;help.textContent=displayError?error:'';
 const selected=root.querySelector('.recharge-selected');selected.hidden=!!error;
 selected.textContent=error?'':context?`Recharge ${format(selectedAmount())} · Balance after recharge ${format(40+selectedAmount())}`:`Selected amount: ${format(selectedAmount())}`;
 root.querySelector('[data-action=review]').disabled=!!error;
}
function quote(){
 return type==='monthly'?(requoted?simulation.revised:simulation.monthly):(Number.isFinite(selectedAmount())?selectedAmount():125.5);
}
function review(){
 const m=type==='monthly', q=quote();
 return `${h2(m?'Monthly subscription':'Wallet recharge')}${dl([[m?'Base amount':'Recharge amount',format(q)],['Taxes & charges',format(simulation.fees)],['Total payable',format(q+simulation.fees),true],...(m?[['Validity','1 month (example)'],['Renewal','One-time (example)']]:[])])}${termsLink(m?12:11)}${controls(btn(attempt?.unresolved?'Check status':'Simulate payment',attempt?.unresolved?'resume':'pay'))}`;
}
const outcomes={
 7:['Wallet recharged','Your recharge is reflected in the wallet balance.','success','success','success','Amount credited','complete','Done'],
 16:['You’re offline','No payment started. Reconnect before trying again.','cancelled','cancel','cancel','Total payable','review','Back to review'],
 19:['Checking your payment','We’re checking this attempt. Don’t start another payment.','focused','neutral','work','Amount',null,null],
 20:['Payment confirmation pending','We haven’t confirmed the payment. Don’t pay again yet.','pending','pending','pending','Amount','check','Check status'],
 21:['Payment status unavailable','Reconnect to check whether your payment went through. Don’t pay again yet.','pending','pending','pending','Amount','check','Check status'],
 22:['Checkout closed','We haven’t confirmed whether the payment went through. Don’t pay again yet.','pending','pending','pending','Amount','check','Check status'],
 23:['Payment cancelled','No payment was made.','cancelled','cancel','cancel','Amount','review','Back to review'],
 24:['Payment unsuccessful','The payment provider declined this attempt.','unsuccessful','error','error','Amount','review','Try again'],
 25:['Payment expired','This attempt expired. Review the amount before starting a new payment.','cancelled','cancel','cancel','Amount','review','Back to review'],
 26:['Wallet credit pending','The payment was confirmed. Your wallet balance hasn’t updated yet.','pending','pending','pending','Amount paid','check','Check status'],
 27:['Subscription activation pending','The payment was confirmed. Your subscription is still being activated.','pending','pending','pending','Amount paid','check','Check status'],
 28:['Subscription activated','Your monthly subscription is active.','success','success','success','Amount paid','complete','Done'],
 29:['Refund confirmed','The refund was issued to the original payment method.','cancelled','success','refund','Refunded amount','complete','Done'],
 39:['Wallet recharged','Recharge is complete. Review the original action before continuing.','success','success','success','Amount credited','original','Return to action']
};
function updateStatus(id){
 const [title,message,pose,tone,mark,amountLabel,action,label]=outcomes[id];
 const art=root.querySelector('.status-art');
 art.dataset.pose=pose;art.dataset.tone=tone;const img=art.querySelector('img');const src=poseSources[pose];if(img.getAttribute('src')!==src)img.src=src;
 art.querySelector('.status-badge').innerHTML=icon(mark);
 root.querySelector('.status-heading').textContent=title;root.querySelector('.status-copy').textContent=message;
 const amt=id===39?50:attempt?.amount??quote();
 root.querySelector('.status-summary').innerHTML=`<div class="money-summary"><span>${amountLabel}</span><strong>${format(amt)}</strong></div>`;
 const ref=id===29?'DEMO-RF-104':id===39?'DEMO-2064':type==='monthly'?'DEMO-1118':'DEMO-2048';
 const details=id===7?[['Updated balance',format(simulation.balance+amt)]]:id===28?[['Expires on','17 Jan 2027']]:id===39?[['Updated balance',format(40+amt)]]:[];
 if(![16,19,23].includes(id))details.push([id===29?'Refund reference':'Reference',ref]);
 root.querySelector('.status-details').innerHTML=dl(details);
 root.querySelector('.status-actions').innerHTML=controls(action?btn(label,action,tone==='error'?'danger':id===23?'dangerQuiet':''):'');
}
const statusMarkup=()=>`${handle}${heading()}<div class="flow-content"><div class="status-body"><div class="status-art" aria-hidden="true"><img alt=""><span class="status-badge"></span></div><div role="status" aria-atomic="true"><h1 class="h1 status-heading" tabindex="-1"></h1><p class="copy status-copy"></p></div><div class="status-summary"></div><div class="status-details"></div></div></div><div class="status-actions flow-footer"></div>`;
const transactions={
 46:['Wallet recharge','18 Dec 2026',125.50,'Completed','DEMO-2048'],
 35:['Wallet recharge','17 Dec 2026',125.5,'Pending','DEMO-2048'],
 41:['Wallet recharge','10 Dec 2026',100,'Completed','DEMO-1620'],
 42:['Wallet recharge','6 Dec 2026',50,'Refunded','DEMO-RF-104'],
 43:['Monthly subscription','17 Dec 2026',650,'Completed','DEMO-1118'],
 44:['Monthly subscription','16 Nov 2026',650,'Completed','DEMO-0901']
};
const tx=(id)=>{const [title,date,value,state]=transactions[id];return `<button class="tx" type="button" data-action="nav:${id}"><span>${title}<small>${date}</small></span><span class="amt">${format(value)}<small class="${state==='Pending'?'pending':'ok'}">${state}</small></span></button>`;};
const activity=(title,body)=>`<section class="activity"><h2 style="font:16px/22px Manrope;margin:0 0 7px">${title}</h2>${body}</section>`;
function wallet(id){
 if(id===30)return h2('Wallet isn’t enabled')+copy('There’s no wallet balance or transaction history to show.');
 if(id===31)return `<div aria-busy="true" aria-label="Loading wallet balance and transactions"><div class="balance-card" aria-hidden="true"><span class="skel s-label"></span><span class="skel s-money"></span></div><span class="skel s-action" aria-hidden="true"></span>${activity('Transactions',Array.from({length:3},()=>'<div class="s-row" aria-hidden="true"><span class="skel s-label"></span><span class="skel s-label"></span></div>').join(''))}</div>`;
 if(id===32)return h2('Balance unavailable')+copy('We couldn’t load a confirmed balance.')+controls(btn('Check again','walletRetry'));
 const known=id===33?0:simulation.balance+(demoCredit??0);
 return `<div class="balance-card"><span class="balance-caption">Available balance</span><strong>${format(known)}</strong></div>
 ${controls(btn(attempt?.unresolved?'Check status':'Recharge',attempt?.unresolved?'resume':'recharge'))}
 ${activity('Transactions',id===33?copy('No transactions yet.'):(demoCredit!==null?tx(46):tx(35))+tx(41)+tx(42))}`;
}
function membership(id){
 return id===36?h2('No active subscription')+activity('Payment history',copy('No subscription payments yet.'))+controls(btn(attempt?.unresolved?'Check status':'View plans',attempt?.unresolved?'resume':'plans')):
 h2(id===37?'Monthly subscription active':'Monthly subscription expired')+
 dl([[id===37?'Expires on':'Expired on',id===37?'17 Jan 2027':'16 Dec 2026'],['Renewal','Not automatic in this example']])+
 termsLink(12)+activity('Payment history',tx(id===37?43:44))+(id===38?controls(btn('View plans','plans')):'');
}
function transaction(id){
 const [name,date,value,state,reference]=transactions[id];
 return h2(name)+`<div class="money-summary"><span>Amount</span><strong>${format(value)}</strong></div>`+
 copy(id===35?'Payment is confirmed. The wallet credit is pending.':'')+dl([['Status',state],['Date',date],['Reference',reference]])+
 (id===35?controls(btn('Check status','transactionCheck')):'');
}
function render(id,{push=true,focus=true}={}){
 const before=current;
 if(id!==before&&push)stack.push(before);
 current=id;
 root.removeAttribute('aria-label');root.dataset.state=id;root.dataset.presentation=full.has(id)?'full':'drawer';
 if([1,2].includes(id)&&[1,2].includes(before)&&root.querySelector('.deck')){
   root.classList.toggle('full',id===2);
   root.classList.toggle('flow-sheet',id===1);
   root.querySelector('.handle').hidden=id===2;
   root.querySelector('h1').textContent=id===2?'Compare plans':'Plans & pricing';
   root.setAttribute('aria-label',root.querySelector('h1').textContent);
   root.querySelector('.compare').hidden=id===2;
   root.querySelector('.compare').setAttribute('aria-expanded',String(id===2));
   root.querySelector('.comparison').hidden=id===1;
   root.scrollTop=0;if(focus)root.querySelector('h1').focus({preventScroll:true});return;
 }
 if(status.has(id)){
   root.className='sheet status-sheet flow-sheet';
   const fresh=!root.querySelector('.status-body');
   if(fresh){root.innerHTML=statusMarkup();root.scrollTop=0;}
   updateStatus(id);
   if(fresh&&focus)root.querySelector('h1').focus({preventScroll:true});
   return;
 }
 let title,contents,klass='';
 if(id===0){
   title='Settings';klass='settings-menu';contents=controls(attempt?.unresolved?btn('Check payment status','resume'):'',btn('Plans & pricing','plans','secondary'),btn('Wallet','wallet','secondary'),btn('Subscription','subscription','secondary'));
 }else if(id===1||id===2){title=id===1?'Plans & pricing':'Compare plans';klass='pricing';contents=pricing();}
 else if([3,4,5,8,9,10,40].includes(id)){title='Recharge';klass='recharge';contents=recharge();}
 else if(id===11||id===12){title=id===11?'Wallet terms':'Monthly subscription terms';contents=termsSections(id===11?walletTerms:monthlyTerms);}
 else if(id===6||id===13){title='Review payment';contents=review();}
 else if(id===17){
   title='Review payment';contents=h2('The price has changed')+copy('Review the new total before deciding whether to continue.')+
   dl([['Previous total',format(simulation.monthly)],['New base amount',format(simulation.revised)],['Taxes & charges',format(0)],['New total payable',format(simulation.revised),true]])+
   controls(btn(`Review ${format(simulation.revised)} quote`,'reprice'));
 }else if(id===18){title='Review payment';contents=h2('Payment service unavailable')+copy('No payment can be made right now. You won’t be charged.')+dl([['Total payable','Unavailable']]);}
 else if(id===45){title='Seller contact';contents=h2('Ready to continue')+copy('Your recharge did not submit this action. You can review the seller contact in the app.');}
 else if(id>=30&&id<=34){title='Wallet';contents=wallet(id);}
 else if(id>=36&&id<=38){title='Subscription';contents=membership(id);}
 else if(transactions[id]){title='Transaction details';contents=transaction(id);}
 else {current=before;return;}
 root.className=`sheet ${full.has(id)?'full':''} ${flow.has(id)?'flow-sheet':''} ${klass}`.trim();
 const hasInternalScroll=flow.has(id)&&id!==1;
 root.innerHTML=id===0?`<header class="header"><h1 class="h1" tabindex="-1">Settings</h1></header>${contents}`:
   (full.has(id)?(id===2?handle.replace(' aria-',' hidden aria-'):''):handle)+heading(title)+
   (hasInternalScroll?`<div class="flow-content">${contents}</div>` :contents);
 if(hasInternalScroll){
   const footer=root.querySelector('.flow-content > .controls');
   if(footer){footer.classList.add('flow-footer');root.append(footer);}
 }
 if(id===2){root.querySelector('.comparison').hidden=false;root.querySelector('.compare').hidden=true;}
 if(klass==='recharge'){root.querySelector('input').value=raw;updateRecharge();}
 root.scrollTop=0;
 if(focus)root.querySelector('h1').focus({preventScroll:true});
}
function closeCheckout(){
 stack=[];
 render(0,{push:false});
}
function requestClose(){
 if(current===0||closeDialog.open)return;
 closeTrigger=document.activeElement;
 const pending=attempt?.unresolved;
 const checkout=flow.has(current)||current===2||current===11||current===12;
 closeDialog.querySelector('#leave-title').textContent=pending?'Leave payment status?':checkout?'Close this drawer?':'Close this view?';
 closeDialog.querySelector('#leave-note').textContent=pending
   ?'Leaving won’t cancel the payment. Check its status in Settings before paying again.'
   :'You’ll return to Settings.';
 closeDialog.querySelector('[data-leave]').textContent=pending?'Leave':'Close drawer';
 closeDialog.showModal();
}
function keepOpen(){
 closeDialog.close();
 if(closeTrigger?.isConnected)closeTrigger.focus({preventScroll:true});
 closeTrigger=null;
}
closeDialog.querySelector('[data-stay]').addEventListener('click',keepOpen);
closeDialog.querySelector('[data-leave]').addEventListener('click',()=>{closeDialog.close();closeTrigger=null;closeCheckout();});
closeDialog.addEventListener('cancel',e=>{e.preventDefault();keepOpen();});
function back(){
 if(current===0)return;
 if(status.has(current)||current===1||!stack.length||stack.at(-1)===0){requestClose();return;}
 render(stack.pop(),{push:false});
}
function resetDemo(id){
 clearTimeout(timer);attempt=null;demoCredit=null;demoMembership=false;context=id===10;requoted=false;stack=id===1?[]:id===2?[1]:[0];
 type=[12,13,17,18,27,28,36,37,38,43,44].includes(id)?'monthly':'wallet';
 preset=id===4||id===10?'50':[3,5,6,7,8,9,16,19,20,21,22,23,24,25,26,29,35,39].includes(id)?'custom':'';
 raw=id===8?'25':id===9?'100.125':[1,3,4,10,40].includes(id)?'':id===39?'50':'125.50';touched=[8,9].includes(id);
 if([19,20,21,22,26,27].includes(id))attempt={unresolved:true,amount:quote(),state:id===19?20:id};
 if(id===7||id===39)demoCredit=id===39?50:quote();
 if(id===28)demoMembership=true;
 if([23,24,25].includes(id))stack=[0,type==='monthly'?13:6];
 if(id===23)stack=[0,40];
 render(id,{push:false,focus:params.get('capture')!=='1'});
}
function checkPayment(){
 if(!attempt?.unresolved || current===19)return;
 const original=attempt.state;render(19,{push:false});
 timer=setTimeout(()=>{
   if(!attempt?.unresolved)return;
   if(original===20||original===26||original===27){
     attempt.unresolved=false;
     if(type==='monthly')demoMembership=true;else{demoCredit=attempt.amount;transactions[46][2]=attempt.amount;}
     if(current===19)render(type==='monthly'?28:context?39:7,{push:false});
   }else if(current===19){render(original,{push:false});}
 },1050);
}
root.addEventListener('input',e=>{if(e.target.id==='recharge-amount'){raw=e.target.value;touched=true;updateRecharge();}});
root.addEventListener('focusout',e=>{if(e.target.id==='recharge-amount'&&preset==='custom'&&!closeDialog.open){touched=true;updateRecharge();}});
root.addEventListener('click',e=>{
 const p=e.target.closest('[data-preset]');
 if(p){preset=p.dataset.preset;touched=false;updateRecharge();if(preset==='custom'){const field=root.querySelector('input');field.focus();field.scrollIntoView({block:'nearest'});}return;}
 const b=e.target.closest('[data-action]');if(!b||b.disabled)return;const key=b.dataset.action;
 if(key.startsWith('nav:')){render(Number(key.split(':')[1]));return;}
 switch(key){
 case 'back':back();break;
 case 'plans':render(1);break;
 case 'compare':render(2);break;
 case 'wallet':render(34);break;
 case 'subscription':render(current===28||demoMembership?37:36);break;
 case 'recharge':if(attempt?.unresolved){render(attempt.state);break;}type='wallet';if(current!==40){context=false;preset='';raw='';touched=false;}render(40);break;
 case 'subscribe':if(attempt?.unresolved){render(attempt.state);break;}type='monthly';render(13);break;
 case 'complete':closeCheckout();break;
 case 'review':
   if(attempt?.unresolved){render(attempt.state);break;}
   if([3,4,5,8,9,10,40].includes(current)&&validate())break;
   render(type==='monthly'?13:6);break;
 case 'reprice':requoted=true;type='monthly';render(13,{push:false});break;
 case 'pay':
   if(attempt?.unresolved){render(attempt.state);break;}
   attempt={unresolved:true,amount:quote(),state:20};render(19);
   timer=setTimeout(()=>{if(current===19&&attempt?.unresolved)render(20,{push:false});},1300);break;
 case 'check':checkPayment();break;
 case 'resume':if(attempt?.unresolved)render(attempt.state);break;
 case 'transactionCheck':type='wallet';attempt??={unresolved:true,amount:125.5,state:26};render(attempt.state);break;
 case 'walletRetry':render(31,{push:false});setTimeout(()=>{if(current===31)render(34,{push:false});},750);break;
 case 'original':render(45,{push:false});break;
 }
});
root.addEventListener('pointerdown',e=>{if(e.target.closest('.handle,.header')&&!e.target.closest('button')){pointerY=e.clientY;e.target.setPointerCapture?.(e.pointerId);}});
root.addEventListener('pointerup',e=>{if(pointerY!=null){const dy=e.clientY-pointerY;if(current===1&&dy<-36)render(2);else if(dy>48&&!full.has(current))requestClose();}pointerY=null;});
root.addEventListener('pointercancel',()=>{pointerY=null;});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!dialog.open&&!closeDialog.open){e.preventDefault();requestClose();}});
document.querySelector('.backdrop').addEventListener('click',()=>{if(!full.has(current))requestClose();});
if(location.protocol!=='file:' && params.get('capture')!=='1'){
 const base={swabPreview:'base'},opened={swabPreview:'open'};
 if(!history.state?.swabPreview){history.replaceState(base,'');history.pushState(opened,'');}
 addEventListener('popstate',()=>{if(history.state?.swabPreview==='base'&&current!==0){
   history.pushState(opened,'');if(closeDialog.open)keepOpen();else requestClose();
 }});
}
const dialog=document.querySelector('#scenario-dialog'),chooser=document.querySelector('.preview-chooser');
dialog.querySelector('.scenario-list').innerHTML=groups.map(([group,list])=>`<h2 class="h2">${group}</h2>${list.map(([id,label])=>btn(label,`sample:${id}`,'secondary')).join('')}`).join('');
chooser.hidden=params.get('capture')==='1';
chooser.addEventListener('click',()=>dialog.showModal());
dialog.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;if(b.matches('[data-dialog-back]'))dialog.close();else if(b.dataset.action?.startsWith('sample:')){dialog.close();resetDemo(Number(b.dataset.action.split(':')[1]));}});
resetDemo(named.has(Number(params.get('state')))?Number(params.get('state')):1);
