import { type ThemeColors, radius, space, type } from '../ui/tokens';
import { ThemedText as Text, useTheme, useThemedStyles, useTextScale } from '../ui/theme';
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { AppState, Keyboard, Linking, Platform, Pressable, StyleSheet, TextInput, View, useWindowDimensions } from 'react-native';
import { languageFonts, type Locale } from '../onboarding/copy';
import { AppBottomSheet } from '../ui/AppBottomSheet';
import { PrimaryButton } from '../ui/PrimaryButton';
import { SecondaryButton } from '../ui/SecondaryButton';
import { narrowWidth } from '../ui/useNarrow';
import { billingCopy, billingLocale } from './copy';
import { PaymentStatus } from './PaymentStatus';
import { confirmationHold, paymentView } from './payment-view';
import { WalletCoin } from './WalletCoin';
import { MembershipCard, membershipName,membershipDate} from '../cards/MembershipCard';
import { AnimatedSwitch } from '../ui/AnimatedSwitch';
import { MarketLineIcon } from '../market/MarketLineIcon';
import { checkoutCopy } from './checkout-copy';
import { ChoiceRow } from './ChoiceRow';
import { MembershipPlans } from './MembershipPlans';
import { PayStep } from './PayStep';
import { PricingCards } from './PricingCards';
import { SheetDialog } from './SheetDialog';
import { applyReviewPayment, getReviewLedger, subscribeReviewLedger, type BillingScope } from './review-ledger';
import { reviewBillingCopy } from './review-copy';
import { MembershipReveal } from './MembershipReveal';
import { hubCopy } from '../wallet/hub-copy';
import { WalletCelebration } from './WalletCelebration';
import { entitlements, type PassState } from './entitlements';
import { entitlementCopy } from './entitlement-copy';
import { useEntitlementNow } from './useEntitlementNow';
import { SlideCommit } from './SlideCommit';
import {
  createDevelopmentPaymentAdapter, createPaymentController, developmentMembershipQuote, developmentWalletQuote, formatInr, getBillingConfig,
  requiresReconciliation, suggestRecharge, validateRecharge, coinsForPaise, membershipPricePaise, payablePaise,
  type DevelopmentScenario, type MembershipPeriod, type PaymentAdapter, type PaymentMethod, type PaymentKind, type WalletBalance, type WalletShortfall,
} from './domain';

type Stage='pricing'|'plan'|'recharge'|'review'|'terms'|'outcome';
const scenario=process.env.EXPO_PUBLIC_SWABHIMAAN_BILLING_SCENARIO as DevelopmentScenario|undefined;
const devScenarios:readonly DevelopmentScenario[]=['successful','failed','cancelled','pending','expired','unknown','refunded','closedThenSuccessful','priceChanged','offline','activationPending','creditPending','interrupted'];
/** The demo answers at once; a real status check does not. This lets the processing state be seen in the demo only. */
function withDemoWait(adapter:PaymentAdapter|null):PaymentAdapter|null{
  if(!adapter)return null;
  let answered=false;
  return {...adapter,
    createOrder:(...order)=>{answered=false;return adapter.createOrder(...order);},
    open:async order=>{const result=await adapter.open(order);answered=result==='closed';return result;},
    reconcile:async attempt=>{
      if(!answered)await new Promise(resolve=>setTimeout(resolve,900));
      const outcome=await adapter.reconcile(attempt);
      answered=outcome?.status==='successful';
      return outcome;
    }};
}
function buildBillingController() {
  let selected:DevelopmentScenario=scenario&&devScenarios.includes(scenario)?scenario:'successful';
  const controller=createPaymentController(withDemoWait(createDevelopmentPaymentAdapter(()=>selected)));
  return {...controller,/** Orders whose coins or membership were already revealed, so nothing plays twice. */celebrated:new Set<string>(),chooseReviewOutcome:(value:DevelopmentScenario)=>{selected=value;}};
}
export type BillingController=ReturnType<typeof buildBillingController>;
const reviewControllers=new Map<BillingScope,BillingController>();
export function makeBillingController(scope:BillingScope='buyer'){
  if(getBillingConfig().source!=='development')return buildBillingController();
  let c=reviewControllers.get(scope);
  if(!c){c=buildBillingController();reviewControllers.set(scope,c);}
  return c;
}
export function clearBillingReviewController(){reviewControllers.clear();}
type Props={/** The plan already picked before the flow opened. */initialPeriod?:MembershipPeriod;locale:Locale;entry:'pricing'|'recharge';/** Offer coins beside the membership, for example from a locked contact. */withCoins?:boolean;scope?:BillingScope;wallet:WalletBalance;activeMonthly:boolean;/** Both checks are done, so a purchase can be used at once. */verified:boolean;pass?:PassState;onClose:()=>void;controller:BillingController;shortfall?:WalletShortfall;onBackRequest?:(back:()=>void)=>void;onEntitlementSaved?:(kind:PaymentKind)=>void};

export function BillingFlow({locale,entry,withCoins=false,scope='buyer',wallet,activeMonthly,verified,pass='none',onClose,controller,shortfall,onBackRequest,onEntitlementSaved,initialPeriod}:Props) {
  const { colors } = useTheme();
  const s = useThemedStyles(createS);
  const c=billingCopy[locale], k=checkoutCopy[locale], {width,height}=useWindowDimensions(), fontScale=useTextScale();
  const f=languageFonts(locale,Platform.OS==='web'), strong={fontFamily:f.strong}, regular={fontFamily:f.regular};
  const narrow=width<narrowWidth;
  const [confirmLeave,setConfirmLeave]=useState(false);
  const [closing,setClosing]=useState(false);
  const [sheetGone,setSheetGone]=useState(false);
  const [confirmationSeen,setConfirmationSeen]=useState(false);
  const [dialogClosing,setDialogClosing]=useState(false);
  const dialogTarget=useRef(false);
  const [stage,setStage]=useState<Stage>(entry==='pricing'&&!withCoins?'plan':entry);
  const [termsFrom,setTermsFrom]=useState<Stage>(stage);
  const [reviewFrom,setReviewFrom]=useState<'plan'|'recharge'>(entry==='recharge'?'recharge':'plan');
  const [period,setPeriod]=useState<MembershipPeriod>(initialPeriod??'monthly');
  const [verifyNote,setVerifyNote]=useState<'open'|'proceeding'|'leaving'|null>(null);
  const noteSeen=useRef(false);
  const [kind,setKind]=useState<PaymentKind>(entry==='pricing'?'monthly':'wallet');
  const [expanded,setExpanded]=useState(false);
  const [raw,setRaw]=useState('');
  const amountRef=useRef<TextInput>(null);
  const shouldFocusCustom=useRef(false);
  const rawEdited=useRef(false);
  const [preset,setPreset]=useState<number|'custom'|null>(null);
  const [touched,setTouched]=useState(false);
  const [fieldFocused,setFieldFocused]=useState(false);
  const [checking,setChecking]=useState(false);
  useEffect(()=>{
    if(stage==='recharge'&&preset==='custom'&&shouldFocusCustom.current){
      shouldFocusCustom.current=false;
      const timer=setTimeout(()=>amountRef.current?.focus(),40);
      return ()=>clearTimeout(timer);
    }
  },[stage,preset]);
  const payment=useSyncExternalStore(controller.subscribe,controller.getSnapshot,controller.getSnapshot);
  const config=getBillingConfig();
  const [payStep,setPayStep]=useState<PaymentMethod|'open'|'leaving'|null>(null);
  const rc=reviewBillingCopy[locale];
  const getScopedLedger=useCallback(()=>getReviewLedger(scope),[scope]);
  const ledger=useSyncExternalStore(subscribeReviewLedger,getScopedLedger,getScopedLedger);
  const [reviewOutcome,setReviewOutcome]=useState<DevelopmentScenario>('successful');
  const [useWallet,setUseWallet]=useState(false);
  const openMembership=useRef(false);
  const number=(paise:number)=>new Intl.NumberFormat(billingLocale[locale]).format(coinsForPaise(paise));
  const coins=(paise:number)=>new Intl.NumberFormat(billingLocale[locale]).format(coinsForPaise(paise))+' '+rc.coins;
  const input=validateRecharge(raw,config);
  const wholeCoins=input.ok&&Number.isSafeInteger(coinsForPaise(input.paise));
  const money=(n:number)=>formatInr(n,billingLocale[locale]);
  const dev=config.source==='development';
  const fmt=(value:string)=>new Intl.DateTimeFormat(billingLocale[locale],{dateStyle:'medium',timeZone:'UTC'}).format(new Date(value));
  const unresolved=requiresReconciliation(payment);
  const attemptStarted=useRef(false);
  const inProgress=(payment.status==='ready'&&attemptStarted.current&&!payment.issue)||payment.status==='creatingOrder'||payment.status==='paymentOpened'||(payment.status==='processing'&&!payment.outcome);
  const hasTrackedPayment=payment.status!=='ready';
  const entitlementNow=useEntitlementNow(ledger.membership?.expires);
  const shared=entitlements({now:entitlementNow,verified:true,membership:ledger.membership,pass,wallet});
  // A running Monthly plan can still buy Yearly, which starts when it ends.
  const upgrading=shared.canUpgrade&&period==='yearly';
  const membershipActive=(activeMonthly||shared.active)&&!upgrading;
  const availableWalletPaise=dev?Math.max(0,ledger.walletPaise):wallet.state==='confirmed'?Math.max(0,wallet.balancePaise):0;
  const planPrice=membershipPricePaise(config,period);
  const walletApplicable=config.coinsTowardMembership&&kind==='monthly'&&!membershipActive&&planPrice!=null&&availableWalletPaise>0;
  const walletAppliedPaise=walletApplicable&&useWallet?Math.min(availableWalletPaise,planPrice):0;
  const quote=kind==='monthly'?membershipActive?null:developmentMembershipQuote(period,walletAppliedPaise):input.ok&&wholeCoins?developmentWalletQuote(input.paise):null;
  const toPay=quote?payablePaise(quote):0;
  // A new demo wallet is known to be empty; any other missing balance stays unknown.
  const balancePaise=wallet.state==='confirmed'?wallet.balancePaise:dev&&wallet.state==='notEnabled'?ledger.walletPaise:null;
  const ec=entitlementCopy[locale];
  const coinsSaved=Math.max(0,(shared.walletPaise??availableWalletPaise)-walletAppliedPaise);
  const savedCount=new Intl.NumberFormat(billingLocale[locale]).format(coinsForPaise(coinsSaved));
  const savedPass=shared.pass==='ready'||shared.pass==='saved';
  const savedLine=savedPass&&coinsSaved>0?ec.savedBoth(savedCount):savedPass?ec.savedVoucherLine:coinsSaved>0?ec.savedCoins(savedCount):null;
  useEffect(()=>{if(dev&&payment.status==='successful')applyReviewPayment(payment,new Date(),scope);},[payment,dev,scope]);
  const suggest=suggestRecharge(shortfall??null,config);
  const suggestedPaise=suggest?.rechargePaise;

  useEffect(()=>{
    const listener=AppState.addEventListener('change',v=>{if(v==='active')void controller.resume();});
    // A deep link is only a prompt to check the tracked payment, never proof of success.
    // The provider-specific return route remains unconnected.
    const link=Linking.addEventListener('url',e=>{if(/:\/\/payment-return(?:[/?#]|$)/.test(e.url))void controller.resume();});
    return ()=>{link.remove();listener.remove();};
  },[controller]);
  useEffect(()=>{
    if(suggestedPaise!=null&&!rawEdited.current)setRaw((suggestedPaise/100).toString());
  },[suggestedPaise]);

  const checkStatus=async()=>{setChecking(true);try{await controller.resume();}finally{setChecking(false);}};
  const requestDismiss=()=>{
    if(closing||dialogTarget.current)return;
    dialogTarget.current=true;
    setConfirmLeave(true);
  };
  const keepOpen=()=>{if(!closing)setDialogClosing(true);};
  const passiveDismiss=()=>{if(closing)return;if(confirmLeave)keepOpen();else requestDismiss();};
  const finish=()=>{setClosing(true);Keyboard.dismiss();};
  const closeAfterMotion=()=>{
    if(payment.status==='successful'||payment.status==='refunded')void controller.acknowledge();
    if(openMembership.current)onEntitlementSaved?.('monthly');
    onClose();
  };
  const collectReward=()=>{openMembership.current=membershipGift;closeAfterMotion();};
  const back=()=>{
    if(verifyNote){setVerifyNote('leaving');return;}
    if(payStep){if(payStep==='open')setPayStep('leaving');return;}
    if(celebrates&&sheetGone){collectReward();return;}
    if(closing||celebrates)return;
    if(confirmLeave){keepOpen();return;}
    if(stage==='terms'||stage==='review'||stage==='recharge')Keyboard.dismiss();
    if(stage==='terms')setStage(termsFrom);
    else if(stage==='review')setStage(reviewFrom);
    else if(stage==='outcome'&&(unresolved||inProgress||payment.status==='successful'||payment.status==='refunded'))requestDismiss();
    else if(stage==='outcome')setStage(reviewFrom);
    else if((stage==='recharge'||stage==='plan')&&withCoins)setStage('pricing');
    else if(stage==='pricing'&&expanded)setExpanded(false);
    else requestDismiss();
  };
  useEffect(()=>{onBackRequest?.(back);});
  const terms=(v:PaymentKind,from:Stage)=>{Keyboard.dismiss();setKind(v);setTermsFrom(from);setStage('terms');};
  const openReview=()=>{
    if(hasTrackedPayment&&!payment.retrySafe)setStage('outcome');
    else setStage('review');
  };
  const review=(v:PaymentKind,from:'plan'|'recharge')=>{
    Keyboard.dismiss();
    setKind(v);setReviewFrom(from);setUseWallet(false);
    // Said once, before the first payment screen: paying does not unlock anything yet.
    if(!verified&&!noteSeen.current&&!(hasTrackedPayment&&!payment.retrySafe))setVerifyNote('open');
    else openReview();
  };
  // A plan picked before the flow opened goes straight to its review; Back still shows the plans.
  useEffect(()=>{if(initialPeriod&&entry==='pricing'&&dev&&planPrice!=null&&!membershipActive)review('monthly','plan');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  },[]);
  const run=async(method?:PaymentMethod)=>{
    if(attemptStarted.current||!quote||!controller.enabled||unresolved)return;
    attemptStarted.current=true;
    setStage('outcome');
    try{
      if(payment.retrySafe&&hasTrackedPayment)await controller.reset();
      controller.chooseReviewOutcome(reviewOutcome);
      await controller.start(quote,Date.now().toString(36)+'-'+Math.random().toString(36).slice(2,10),method);
    }finally{attemptStarted.current=false;}
  };
  // The store asks for the UPI app or card itself; the demo shows that step as a labelled sample.
  const pay=()=>{
    if(attemptStarted.current||!quote||!controller.enabled||unresolved)return;
    if(toPay>0&&config.methods.length)setPayStep('open');else return run();
  };
  const line=(label:string,value:string,total=false,coin=false)=><View style={[s.line,total&&s.total,coin&&s.lineCoin]}>
    <Text style={[s.lineLabel,coin&&narrow&&s.labelNarrow,total?strong:regular]}>{label}</Text>{coin?<View style={s.coinValue}><WalletCoin size={28} testID="wallet-coin-value"/><Text style={[s.lineValue,strong,total&&s.totalValue]}>{value}</Text></View>:<Text style={[s.lineValue,strong,total&&s.totalValue]}>{value}</Text>}
  </View>;
  const actionProps={labelFontFamily:f.strong,accessibilityLanguage:locale};
  const payError=!input.ok&&touched?({
    empty:c.enterAmount,negative:c.positive,invalid:c.invalid,precision:c.precision,tooLarge:c.tooLarge,
    belowMinimum:c.below+' '+(config.minimumRechargePaise==null?'':money(config.minimumRechargePaise)),
    aboveMaximum:c.above+' '+(config.maximumRechargePaise==null?'':money(config.maximumRechargePaise)),
    unavailable:c.paymentOff,
  }[input.error]):null;
  const outcome=payment.outcome;
  const outcomeKind=payment.attempt?.quote.kind??kind;
  const status=payment.status;
  const outcomeTitle=({
    ready:inProgress?c.checking:payment.issue==='quoteChanged'?c.quoteChanged:payment.issue==='offline'?c.offline:c.paymentOff,
    creatingOrder:c.creatingOrder,paymentOpened:c.paymentOpened,processing:outcome?.confirmedAmountPaise!=null?(outcomeKind==='monthly'?c.activationPending:c.creditPending):c.checking,
    successful:c.paymentSuccessful,
    failed:unresolved?c.pending:c.failed,cancelled:unresolved?c.pending:c.cancelled,pending:c.pending,expired:unresolved?c.pending:c.expired,unknown:c.unknown,refunded:c.refunded,
  })[status];
  const title=stage==='pricing'?c.plans:stage==='plan'?k.membership:stage==='recharge'?k.addCoins:stage==='terms'
    ?(kind==='monthly'?k.membership:c.wallet)+' · '+c.terms:stage==='outcome'?c.statusTitle:c.review;
  const canRetry=stage==='outcome'&&status==='failed'&&payment.retrySafe;
  const view=paymentView(payment,inProgress);
  const backToReview=()=>setStage('review');
  const amountConfirmed=outcome?.confirmedAmountPaise;
  const note=status==='successful'?(outcomeKind==='wallet'?c.successfulWallet:c.successfulMonthly):status==='refunded'?c.refundedBody:status==='cancelled'&&outcome?.noPayment?c.cancelledBody:
    unresolved&&!inProgress?(view==='unknown'?c.unknownBody:c.pendingBody):status==='expired'?c.expiredBody:status==='failed'?c.failureBody:null;
  const membershipGift=stage==='outcome'&&dev&&status==='successful'&&outcomeKind==='monthly'&&payment.attempt?.quote.source==='development';
  const walletCredit=stage==='outcome'&&status==='successful'&&outcomeKind==='wallet'?outcome?.walletCreditedPaise??null:null;
  const orderId=outcome?.orderId;
  const celebrates=(membershipGift||walletCredit!=null)&&!!orderId&&(sheetGone||!controller.celebrated.has(orderId));
  // Only a confirmed outcome reaches this point: "Payment successful" first, then the coins or the membership.
  useEffect(()=>{
    if(!celebrates||confirmationSeen)return;
    const timer=setTimeout(()=>setConfirmationSeen(true),confirmationHold);
    return ()=>clearTimeout(timer);
  },[celebrates,confirmationSeen]);
  const outcomeActions=stage!=='outcome'||inProgress||celebrates?null:unresolved?<PrimaryButton testID="billing-check-status" label={c.check} onPress={()=>void checkStatus()} disabled={checking} loading={checking} {...actionProps}/>:canRetry?<PrimaryButton testID="billing-retry" label={c.retry} onPress={()=>{void controller.reset().then(backToReview);}} {...actionProps}/>
    :status==='cancelled'?<PrimaryButton testID="billing-cancelled-retry" label={c.goToReview} onPress={()=>{void controller.reset().then(backToReview);}} {...actionProps}/>:<PrimaryButton testID={status==='successful'||status==='refunded'?'billing-done':undefined} label={status==='successful'||status==='refunded'?c.done:c.goToReview}
      onPress={status==='successful'||status==='refunded'?finish:status==='expired'||status==='ready'?backToReview:back} {...actionProps}/>;
  const checkPrevious=(from:'plan'|'recharge')=><SecondaryButton label={c.check} onPress={()=>{setReviewFrom(from);setStage('outcome');void checkStatus();}} {...actionProps}/>;
  // A typed amount below the minimum is still shown, so the button does not jump on the way to a valid one.
  const typed=validateRecharge(raw,{...config,minimumRechargePaise:1,maximumRechargePaise:null});
  const typedAmount=typed.ok&&Number.isSafeInteger(coinsForPaise(typed.paise))?money(typed.paise):undefined;
  const planAmount=dev&&planPrice!=null&&!membershipActive?money(planPrice):undefined;
  const waiting=hasTrackedPayment&&!payment.retrySafe;
  const rechargeAction=waiting?checkPrevious('recharge')
    :<PrimaryButton label={dev&&typedAmount?k.continueWith(typedAmount):raw||!dev?c.next:k.chooseAmount} amount={dev?typedAmount:undefined} testID="billing-continue" disabled={!dev||!input.ok||!wholeCoins} onPress={()=>{setTouched(true);if(input.ok)review('wallet','recharge');}} {...actionProps}/>;
  const planAction=waiting?checkPrevious('plan')
    :<PrimaryButton label={planAmount?k.continueWith(planAmount):c.next} amount={planAmount} testID="billing-plan-continue" disabled={!dev||planPrice==null||membershipActive} onPress={()=>review('monthly','plan')} {...actionProps}/>;
  const confirmation=confirmLeave?<SheetDialog locale={locale} testID="billing-confirm-leave" title={c.leaveTitle} lines={[unresolved||inProgress?c.leavePending:c.leaveBody]}
    closing={dialogClosing||closing} onClosed={()=>{if(!closing){setConfirmLeave(false);setDialogClosing(false);dialogTarget.current=false;}}}>
      <PrimaryButton label={c.keepOpen} testID="billing-keep-open" disabled={dialogClosing||closing} onPress={keepOpen} {...actionProps}/>
      <SecondaryButton label={c.leave} testID="billing-leave" disabled={dialogClosing||closing} onPress={finish} {...actionProps}/>
    </SheetDialog>
    :verifyNote?<SheetDialog locale={locale} testID="billing-verify-note" title={k.verifyTitle} lines={[k.verifyBody,kind==='monthly'?k.verifyPlan:k.verifyCoins,k.verifyWhere]}
      closing={verifyNote!=='open'} onClosed={()=>{const go=verifyNote==='proceeding';setVerifyNote(null);if(go)openReview();}}>
      <PrimaryButton label={k.payAnyway} testID="billing-verify-note-continue" disabled={verifyNote!=='open'} onPress={()=>{noteSeen.current=true;setVerifyNote('proceeding');}} {...actionProps}/>
      <SecondaryButton label={k.notNow} testID="billing-verify-note-cancel" disabled={verifyNote!=='open'} onPress={()=>setVerifyNote('leaving')} {...actionProps}/>
    </SheetDialog>
    :payStep?<PayStep locale={locale} total={money(toPay)} methods={config.methods} closing={payStep!=='open'} onPick={setPayStep} onCancel={()=>setPayStep('leaving')}
      onClosed={()=>{const chosen=payStep;setPayStep(null);if(chosen==='upi'||chosen==='card')void run(chosen);}}/>:undefined;
  const large=fontScale>1.22,twoPacks=!large&&width>=(locale==='en'?300:350);
  const customLabel=config.minimumRechargePaise==null?c.custom:k.customAmount(money(config.minimumRechargePaise));
  const ratio=fontScale>1.22?0.74:locale==='en'&&width>=390?0.58:0.65;
  // The store owns the choice of app or card. Without our sample step, the note says what its screen does.
  const payNote=config.methods.length?k.payWithNote:k.payWithStore;
  const slideLabel=toPay===0?k.slideCoins:k.slide(money(toPay));
  // Paid memberships and coins are revealed on their own blurred screen, not in the drawer:
  // the sheet slides away first, then the envelope or the piggy bank takes over.
  if(celebrates&&membershipGift&&sheetGone)return <MembershipReveal locale={locale} onContinue={collectReward}
    expires={ledger.membership?.queued?.expires??ledger.membership?.expires} period={ledger.membership?.queued?.period??ledger.membership?.period}/>;
  if(celebrates&&walletCredit!=null&&sheetGone)return <WalletCelebration locale={locale} amount={coinsForPaise(walletCredit)} onContinue={collectReward}
    balance={dev?coins(ledger.walletPaise):outcome?.walletBalancePaise!=null?coins(outcome.walletBalancePaise):undefined}
    reference={payment.attempt?.quote.source==='server'&&outcome?.reference?`${c.reference}: ${outcome.reference}`:undefined}/>;
  return <AppBottomSheet locale={locale} title={title} closeLabel={c.back} backHeader onClose={back}
    fixed fullScreen={stage==='terms'||(stage==='pricing'&&expanded)} hideTitle={stage==='outcome'} onDismissRequest={passiveDismiss} overlay={confirmation}
    billingMotion={{closing:closing||(celebrates&&confirmationSeen),onClosed:()=>{if(closing){closeAfterMotion();return;}if(orderId)controller.celebrated.add(orderId);setSheetGone(true);},contentKey:stage==='outcome'?stage+':'+outcomeTitle:stage}}
    stableRatio={stage==='recharge'||stage==='review'?.9:stage==='outcome'?(height<700?.82:ratio):undefined} scrollKey={stage}
    footer={stage==='review'&&quote&&controller.enabled?<>
      <SlideCommit testID="billing-pay" label={slideLabel} disabled={unresolved} fontFamily={f.strong} locale={locale} onConfirm={pay}/>
      {dev&&<Text testID="billing-review-disclosure" style={[s.secondary,s.centered,regular]}>{rc.review}</Text>}
    </>:stage==='plan'?planAction:stage==='recharge'?rechargeAction:outcomeActions}
    pricing={stage==='pricing'?{
      expanded,expand:()=>setExpanded(true),collapse:()=>setExpanded(false),collapseRatio:ratio,
    }:undefined}>
    {stage==='pricing'&&<PricingCards locale={locale} config={config} expanded={expanded} onExpand={()=>setExpanded(v=>!v)}
      onSelect={v=>{setKind(v);setStage(v==='monthly'?'plan':'recharge');}} onTerms={v=>terms(v,'pricing')}/>}
    {stage==='plan'&&<View style={s.stack}>
      {!dev&&<Text testID="billing-payments-off" style={[s.body,regular]}>{c.paymentOff}</Text>}
      {membershipActive&&<Text style={[s.body,regular]}>{c.alreadyActive}</Text>}
      <MembershipPlans locale={locale} config={config} period={period} onPeriod={setPeriod} onTerms={()=>terms('monthly','plan')}/>
    </View>}
    {stage==='terms'&&<View testID="billing-terms" style={s.stack}>
      <Text style={[s.body,regular]}>{kind==='monthly'?c.planTerms:rc.oneWay}</Text>
      {kind==='wallet'&&<Text style={[s.secondary,regular]}>{rc.conversion}</Text>}
      {kind==='wallet'&&config.minimumRechargePaise!=null&&<View style={s.policy}>
        {line(rc.customMin,money(config.minimumRechargePaise))}
      </View>}
    </View>}
    {stage==='recharge'&&<View testID="wallet-recharge" style={s.rechargeStack}>
      <View style={s.balance}><WalletCoin size={40} testID="wallet-coin-recharge-hero"/><View style={s.grow}>
        <Text style={[s.heading,strong]}>{c.available}</Text><Text style={[s.secondary,regular]}>{k.coinRate}</Text></View>
        {balancePaise!=null&&<Text testID="billing-balance" style={[s.balanceValue,strong]}>{number(balancePaise)}</Text>}</View>
      {balancePaise==null&&(wallet.state==='loading'?<View accessible accessibilityLabel={c.balanceLoading} accessibilityLiveRegion="polite" style={s.balanceSkeleton}><View style={s.balanceSkeletonLabel}/><View style={s.balanceSkeletonValue}/></View>
        :<Text accessibilityLiveRegion="polite" style={[s.secondary,regular]}>{wallet.state==='notEnabled'?c.disabledWallet:c.balanceMissing}</Text>)}
      {suggest&&<View style={s.shortfall}>
        <Text style={[s.heading,strong]}>{c.shortfall}</Text>
        {line(c.currentBalance,money(suggest.balancePaise))}{line(c.required,money(suggest.requiredPaise))}
        {line(c.amount,money(suggest.rechargePaise))}{line(c.resultBalance,money(suggest.resultingBalancePaise))}
        <SecondaryButton label={c.useSuggestion} onPress={()=>{
          const match=config.suggestedRechargePaise.find(n=>n===suggest.rechargePaise);
          setRaw((suggest.rechargePaise/100).toString());
          setPreset(match??'custom');
        }} {...actionProps}/>
      </View>}
      {dev?<>
        <Text accessibilityRole="header" aria-level={3} style={[s.heading,strong]}>{c.amount}</Text>
        <View accessibilityRole="radiogroup" accessibilityLabel={c.suggestions} style={s.packs}>
          {config.suggestedRechargePaise.map(n=><ChoiceRow key={n} testID={'billing-preset-'+n} locale={locale} selected={preset===n} spoken={money(n)+', '+coins(n)}
            label={money(n)} note={coins(n)} style={[s.pack,twoPacks&&s.packHalf]} trailing={twoPacks&&(narrow||locale!=='en')?undefined:<WalletCoin size={28} testID={'wallet-coin-pack-'+n}/>}
            onPress={()=>{Keyboard.dismiss();rawEdited.current=true;setPreset(n);setRaw((n/100).toString());setTouched(true);}}/>)}
          <ChoiceRow testID="billing-preset-custom" locale={locale} selected={preset==='custom'} style={s.pack} label={customLabel} spoken={customLabel}
            onPress={()=>{rawEdited.current=true;shouldFocusCustom.current=true;setPreset('custom');}}/>
        </View>
        {preset==='custom'&&<View style={s.fieldGroup}>
          <View style={[s.field,fieldFocused&&s.fieldFocus,!!payError&&s.fieldError]}>
            <Text aria-hidden style={[s.prefix,strong]}>₹</Text>
            <TextInput ref={amountRef} testID="billing-amount" accessibilityLabel={c.amount}
              inputMode="decimal" keyboardType="decimal-pad" value={raw} autoCorrect={false} style={[s.input,regular]}
              onChangeText={v=>{rawEdited.current=true;setRaw(v.replace(/^\s*(?:₹|INR)\s*/i,''));setPreset('custom');setTouched(true);}} onFocus={()=>setFieldFocused(true)} onBlur={()=>{setFieldFocused(false);if(raw.length)setTouched(true);}}/>
          </View>
          {input.ok&&!wholeCoins&&<Text accessibilityLiveRegion="polite" style={[s.error,regular]}>{rc.whole}</Text>}
          {!!payError&&<Text testID="billing-amount-error" accessibilityLiveRegion="polite" style={[s.error,regular]}>{payError}</Text>}
        </View>}
        {input.ok&&wholeCoins&&balancePaise!=null&&<View testID="billing-balance-after" accessibilityLiveRegion="polite" style={s.panel}>{line(k.balanceAfter,coins(balancePaise+input.paise),false,true)}</View>}
      </>:<Text testID="billing-payments-off" style={[s.body,regular]}>{c.paymentOff}</Text>}
      <Pressable accessibilityRole="button" onPress={()=>terms('wallet','recharge')} style={s.terms}>
        <Text style={[s.secondary,regular]}><Text style={s.link}>{c.terms}</Text></Text>
      </Pressable>

    </View>}
    {stage==='review'&&<View testID="billing-review" style={s.stack}>
      {quote&&<>
        <View style={[s.panel,s.product]}>
          {kind==='wallet'?<WalletCoin size={44} testID="wallet-coin-review"/>:<View aria-hidden accessibilityElementsHidden importantForAccessibility="no-hide-descendants"><MembershipCard compact locale={locale} status="none" period={period} width={large||narrow?52:76}/></View>}
          <View style={s.grow}><Text style={[s.heading,strong]}>{kind==='wallet'?k.addCoins:membershipName(locale,period)}</Text>
            <Text style={[s.secondary,regular]}>{kind==='wallet'?k.willAdd(coins(quote.basePaise)):period==='yearly'?k.oneYear:k.oneMonth}</Text>
            </View>
          <Text style={[s.price,narrow&&s.priceNarrow,strong]}>{money(quote.totalPaise)}</Text>
        </View>
        {!verified&&<View testID="billing-verify-line" style={s.note}><MarketLineIcon name="info" size={20} color={colors.primary}/><Text style={[s.secondary,s.grow,regular]}>{k.verifyShort}</Text></View>}
        {walletApplicable&&<View style={[s.panel,s.product,s.switchRow]}>
          <WalletCoin size={32} testID="billing-use-wallet-coin"/>
          <View style={s.grow}><Text style={[s.heading,strong]}>{k.useCoins}</Text><Text style={[s.secondary,regular]}>{k.coinsReady(coins(availableWalletPaise))}</Text></View>
          <AnimatedSwitch testID="billing-use-wallet" locale={locale} checked={useWallet} label={k.useCoins+', '+k.coinsReady(coins(availableWalletPaise))} onToggle={setUseWallet}/>
        </View>}
        {toPay===0?<Text testID="billing-covered" accessibilityLiveRegion="polite" style={[s.body,regular]}>{k.coveredByCoins}</Text>
        :<View testID="billing-pay-with" accessible accessibilityLanguage={locale} accessibilityLabel={k.payWith+', '+payNote} style={[s.panel,s.product]}>
          <MarketLineIcon name="phone" size={22} color={colors.primary}/>
          <View style={s.grow}><Text style={[s.heading,strong]}>{k.payWith}</Text><Text style={[s.secondary,regular]}>{payNote}</Text></View>
        </View>}
        <View style={s.panel}>
          {line(k.price,money(quote.basePaise))}
          {line(c.charges,money(quote.chargesPaise))}
          {walletAppliedPaise>0&&<View style={s.line}>
            <Text style={[s.lineLabel,regular]}>{k.coinsUsed}</Text>
            <Text testID="billing-wallet-deduction" style={[s.lineValue,strong]}>−{money(walletAppliedPaise)}</Text>
          </View>}
          {line(k.toPay,money(toPay),true)}
        </View>
        {kind==='wallet'&&balancePaise!=null&&<View style={s.panel}>{line(k.balanceAfter,coins(balancePaise+quote.basePaise),false,true)}</View>}
        {kind==='monthly'&&<Text style={[s.secondary,regular]}>{upgrading?hubCopy[locale].yearlyFrom(membershipDate(locale,shared.expires)??'')+'.':k.activates}{quote.renewal==='automatic'?' '+c.automatic+'.':quote.renewal==='oneTime'?' '+k.noRenewal:''}</Text>}
        {kind==='monthly'&&savedLine&&<Text testID="membership-saved-benefits" style={[s.secondary,regular]}>{savedLine}</Text>}
        {quote.validity&&line(c.validityLabel,quote.validity)}
      </>}
      <Pressable accessibilityRole="button" style={s.terms} onPress={()=>terms(kind,'review')}>
        <Text style={[s.link,regular]}>{c.terms}</Text>
      </Pressable>
      {dev&&quote&&<View style={s.demo}><Text style={[s.secondary,strong]}>{k.demo}</Text><Text style={[s.secondary,regular]}>{rc.scenario}</Text>
        <View accessibilityRole="radiogroup" accessibilityLabel={rc.scenario} style={s.presets}>{(['successful','cancelled','failed','pending','interrupted','refunded'] as const).map((v,i)=><Pressable key={v} testID={'billing-demo-'+v} accessibilityRole="radio" accessibilityState={{checked:reviewOutcome===v}} aria-checked={reviewOutcome===v} style={[s.preset,narrow&&s.presetNarrow,reviewOutcome===v&&s.presetSelected]} onPress={()=>setReviewOutcome(v)}><Text style={[s.secondary,strong,reviewOutcome===v&&s.selected]}>{[rc.success,rc.cancel,rc.failed,rc.pending,rc.interrupted,rc.refunded][i]}</Text></Pressable>)}</View></View>}
      {!quote&&<Text style={[s.body,regular]}>{membershipActive&&kind==='monthly'?c.alreadyActive:c.paymentOff}</Text>}
    </View>}
    {stage==='outcome'&&<View testID="billing-outcome" style={s.outcome} accessibilityLiveRegion="polite">
      {dev&&<Text testID="billing-outcome-disclosure" style={[s.secondary,s.centered,regular]}>{rc.review}</Text>}
      <PaymentStatus view={view} title={outcomeTitle} note={note} locale={locale}>
        {(!!outcome||!!payment.attempt)&&<>
        {status==='successful'||status==='refunded'?outcome&&<>
          {amountConfirmed!=null&&line(status==='refunded'?c.refundedAmount:k.paid,money(amountConfirmed))}
          {!celebrates&&outcome.walletCreditedPaise!=null&&line(rc.credit,coins(outcome.walletCreditedPaise),false,true)}
          {!celebrates&&dev&&outcomeKind==='wallet'&&status==='successful'&&line(rc.balance,coins(ledger.walletPaise),false,true)}
          {!celebrates&&outcome.walletBalancePaise!=null&&line(c.available,coins(outcome.walletBalancePaise),false,true)}
          {payment.attempt?.quote.source==='server'&&outcome.membershipExpiresAt&&line(c.expiry,fmt(outcome.membershipExpiresAt))}
        </>:amountConfirmed!=null?line(k.paid,money(amountConfirmed))
          :payment.attempt?line(view==='processing'?k.toPay:c.attempted,money(payablePaise(payment.attempt.quote))):null}
        {payment.attempt?.quote.source==='server'&&outcome?.reference?line(c.reference,outcome.reference):null}
        </>}
      </PaymentStatus>
    </View>}
  </AppBottomSheet>;
}

const createS=(colors: ThemeColors) => StyleSheet.create({
  policy:{gap:space.sm,borderTopWidth:1,borderColor:colors.border,paddingTop:space.md},
  stack:{gap:space.md},rechargeStack:{gap:space.md},balance:{flexDirection:'row',gap:space.md,alignItems:'center',padding:space.md,backgroundColor:colors.primarySoft,borderRadius:radius.panel},grow:{flex:1,minWidth:0,gap:2},
  balanceValue:{fontSize:28,lineHeight:36,color:colors.primary,fontVariant:['tabular-nums']},centered:{textAlign:'center'},
  panel:{backgroundColor:colors.surface,borderWidth:1,borderColor:colors.border,borderRadius:radius.panel,paddingHorizontal:space.md,paddingVertical:space.sm},
  product:{flexDirection:'row',alignItems:'center',gap:space.md,paddingVertical:space.md},switchRow:{paddingVertical:space.sm},
  price:{fontSize:22,lineHeight:30,color:colors.primary,fontVariant:['tabular-nums'],flexShrink:0},
  labelNarrow:{...type.caption},presetNarrow:{flexBasis:'44%'},
  priceNarrow:{fontSize:18,lineHeight:26},
  note:{flexDirection:'row',alignItems:'center',gap:space.md,padding:space.md,borderRadius:radius.control,backgroundColor:colors.primarySoft},
  packs:{flexDirection:'row',flexWrap:'wrap',gap:space.md},pack:{flexBasis:'100%',minWidth:0},packHalf:{flexBasis:'44%',flexGrow:1},
  demo:{gap:space.xs,borderWidth:1,borderStyle:'dashed',borderColor:colors.controlBorder,borderRadius:radius.panel,padding:space.md},fieldGroup:{gap:space.xs},shortfall:{backgroundColor:colors.primarySoft,borderRadius:radius.panel,padding:space.md,gap:space.sm},
  heading:{fontSize:16,lineHeight:22,color:colors.text},body:{...type.body,color:colors.text},
  secondary:{...type.caption,color:colors.secondary},
  selected:{color:colors.onPrimary},
  line:{flexDirection:'row',justifyContent:'space-between',gap:space.md,alignItems:'baseline',paddingVertical:space.xs},
  lineCoin:{alignItems:'center'},coinValue:{flexDirection:'row',alignItems:'center',gap:space.xs,flexShrink:1},
  lineLabel:{...type.body,color:colors.secondary,flex:1},lineValue:{...type.body,color:colors.text,flexShrink:1,textAlign:'right',fontVariant:['tabular-nums']},
  total:{borderTopWidth:1,borderColor:colors.border,paddingTop:space.md},totalValue:{fontSize:20,lineHeight:26,color:colors.primary},
  field:{borderColor:colors.controlBorder,borderBottomWidth:1,flexDirection:'row',alignItems:'center',paddingHorizontal:space.sm,backgroundColor:colors.surface,borderTopLeftRadius:radius.control,borderTopRightRadius:radius.control},
  fieldFocus:{borderColor:colors.primary,borderBottomWidth:2},
  fieldError:{borderColor:colors.danger},error:{...type.caption,color:colors.danger},
  input:{minHeight:50,flex:1,minWidth:0,outlineWidth:0,outlineColor:'transparent',outlineStyle:'solid',color:colors.text,fontSize:22,paddingVertical:space.xs,paddingLeft:space.sm,fontVariant:['tabular-nums']},
  prefix:{fontSize:22,color:colors.primary},presets:{flexDirection:'row',flexWrap:'wrap',gap:space.xs},
  preset:{minHeight:48,minWidth:50,flexGrow:1,flexBasis:'30%',alignItems:'center',justifyContent:'center',borderRadius:radius.control,borderWidth:1,
    borderColor:colors.controlBorder,backgroundColor:colors.surface,paddingHorizontal:space.sm,paddingVertical:4},
  presetSelected:{backgroundColor:colors.primary,borderColor:colors.primary},press:{opacity:.78},
  terms:{minHeight:48,alignSelf:'flex-start',justifyContent:'center',paddingRight:space.md},
  link:{fontSize:13,lineHeight:20,color:colors.primary,textDecorationLine:'underline'},
  outcome:{gap:space.md},
  balanceSkeleton:{minHeight:32,flexDirection:'row',alignItems:'center',justifyContent:'space-between',paddingVertical:space.xs,gap:space.sm},balanceSkeletonLabel:{height:16,width:'42%',borderRadius:8,backgroundColor:colors.border},balanceSkeletonValue:{height:20,width:'29%',borderRadius:8,backgroundColor:colors.border},
});
