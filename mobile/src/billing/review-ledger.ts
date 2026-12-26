import { contactCoinPackPaise, contactCoins, coinsForPaise, isDevelopmentBillingAvailable, type PaymentSnapshot } from './domain.ts';
import type { Benefits, Transaction } from '../profile/benefits';

type ReviewLedger={walletPaise:number;membership?:Benefits['membership'];transactions:Transaction[]};
const empty:ReviewLedger={walletPaise:0,transactions:[]};
let current=empty;
const listeners=new Set<()=>void>();
const orders=new Set<string>();
let sequence=0;
function change(next:ReviewLedger){current=next;listeners.forEach(f=>f());}
export function subscribeReviewLedger(listener:()=>void){listeners.add(listener);return ()=>{listeners.delete(listener);};}
export function getReviewLedger(){return isDevelopmentBillingAvailable()?current:empty;}
export function clearReviewLedger(){orders.clear();sequence=0;change(empty);}
export function mergeReviewLedger(base:Benefits, ledger=getReviewLedger()):Benefits{
  if(!isDevelopmentBillingAvailable()||ledger.transactions.length===0)return base;
  return {...base,membership:ledger.membership??base.membership,
    wallet:{availablePaise:base.wallet.availablePaise+ledger.walletPaise,enabled:base.wallet.enabled||ledger.transactions.some(t=>t.kind==='recharge')},
    transactions:[...ledger.transactions,...base.transactions]};
}
/** Idempotent isolated demonstration; never accepts a server order or changes real benefits. */
export function applyReviewPayment(snapshot:PaymentSnapshot,now=new Date()):boolean{
  const attempt=snapshot.attempt,outcome=snapshot.outcome;
  if(!isDevelopmentBillingAvailable()||snapshot.status!=='successful'||!attempt||!outcome||
    attempt.quote.source!=='development'||outcome.status!=='successful'||!outcome.orderId.startsWith('DEV-')||
    outcome.orderId!==attempt.orderId||outcome.confirmedAmountPaise!==attempt.quote.totalPaise||orders.has(outcome.orderId))return false;
  const q=attempt.quote;
  if(q.kind==='wallet'&&(outcome.walletCreditedPaise!==q.basePaise||!Number.isSafeInteger(coinsForPaise(q.basePaise))||!Number.isSafeInteger(current.walletPaise+q.basePaise)))return false;
  if(q.kind==='monthly'&&current.membership?.status==='active')return false;
  orders.add(outcome.orderId);
  const at=now.toISOString();
  const entry:Transaction={id:'review-'+outcome.orderId,kind:q.kind==='wallet'?'recharge':'subscription',amountPaise:q.basePaise,status:'successful',at};
  if(q.kind==='wallet'){change({...current,walletPaise:current.walletPaise+q.basePaise,transactions:[entry,...current.transactions]});}
  else{
    const end=new Date(now);const day=end.getUTCDate();end.setUTCDate(1);end.setUTCMonth(end.getUTCMonth()+1);const last=new Date(Date.UTC(end.getUTCFullYear(),end.getUTCMonth()+1,0)).getUTCDate();end.setUTCDate(Math.min(day,last));
    change({...current,membership:{status:'active',starts:at,purchased:at,expires:end.toISOString()},transactions:[entry,...current.transactions]});
  }
  return true;
}
/** Demonstrate contact charge without opening a real seller contact. */
export function spendReviewContact(): 'covered'|'spent'|'insufficient'|'unavailable'{
  if(!isDevelopmentBillingAvailable())return 'unavailable';
  if(current.membership?.status==='active')return 'covered';
  if(current.walletPaise<contactCoinPackPaise)return 'insufficient';
  const entry:Transaction={id:'review-contact-'+(++sequence),kind:'contact',amountPaise:-contactCoins*100,status:'successful',at:new Date().toISOString()};
  change({...current,walletPaise:current.walletPaise-contactCoinPackPaise,transactions:[entry,...current.transactions]});
  return 'spent';
}
