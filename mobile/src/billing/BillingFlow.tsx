import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { AccessibilityInfo, Animated, AppState, Easing, findNodeHandle, Keyboard, Linking, Platform, Pressable, StyleSheet, Text, TextInput, View, useWindowDimensions } from 'react-native';
import { languageFonts, type Locale } from '../onboarding/copy';
import { ActionButton } from '../ui/ActionButton';
import { AppBottomSheet } from '../ui/AppBottomSheet';
import { PrimaryButton } from '../ui/PrimaryButton';
import { SecondaryButton } from '../ui/SecondaryButton';
import { useReducedMotion } from '../ui/useReducedMotion';
import { colors, radius, space, type } from '../ui/tokens';
import { billingCopy, billingLocale } from './copy';
import { PaymentIllustration } from './PaymentIllustration';
import { WalletCoin } from './WalletCoin';
import { MembershipCard } from '../cards/MembershipCard';
import { PricingCards } from './PricingCards';
import { applyReviewPayment, getReviewLedger, subscribeReviewLedger, type BillingScope } from './review-ledger';
import { reviewBillingCopy } from './review-copy';
import { MembershipReveal } from './MembershipReveal';
import { WalletCelebration } from './WalletCelebration';
import { entitlements, type PassState } from './entitlements';
import { entitlementCopy } from './entitlement-copy';
import { useEntitlementNow } from './useEntitlementNow';
import { SlideCommit } from './SlideCommit';
import {
  createDevelopmentPaymentAdapter, createPaymentController, developmentMonthlyQuote, developmentWalletQuote, formatInr, getBillingConfig,
  requiresReconciliation, suggestRecharge, validateRecharge, coinsForPaise, type DevelopmentScenario, type PaymentKind, type WalletBalance, type WalletShortfall,
} from './domain';

type Stage='pricing'|'recharge'|'review'|'terms'|'outcome';
const scenario=process.env.EXPO_PUBLIC_SWABHIMAAN_BILLING_SCENARIO as DevelopmentScenario|undefined;
const devScenarios:readonly DevelopmentScenario[]=['successful','failed','cancelled','pending','expired','unknown','refunded','closedThenSuccessful','priceChanged','offline','activationPending','creditPending'];
function buildBillingController() {
  let selected:DevelopmentScenario=scenario&&devScenarios.includes(scenario)?scenario:'successful';
  const controller=createPaymentController(createDevelopmentPaymentAdapter(()=>selected));
  return {...controller,chooseReviewOutcome:(value:DevelopmentScenario)=>{selected=value;}};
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
type Props={locale:Locale;entry:'pricing'|'recharge';/** Offer coins beside the membership, for example from a locked contact. */withCoins?:boolean;scope?:BillingScope;wallet:WalletBalance;activeMonthly:boolean;pass?:PassState;onClose:()=>void;controller:BillingController;shortfall?:WalletShortfall;onBackRequest?:(back:()=>void)=>void;onEntitlementSaved?:(kind:PaymentKind)=>void};

export function BillingFlow({locale,entry,withCoins=false,scope='buyer',wallet,activeMonthly,pass='none',onClose,controller,shortfall,onBackRequest,onEntitlementSaved}:Props) {
  const c=billingCopy[locale], {width,fontScale}=useWindowDimensions();
  const f=languageFonts(locale), strong={fontFamily:f.strong}, regular={fontFamily:f.regular};
  const reducedMotion=useReducedMotion();
  const [confirmLeave,setConfirmLeave]=useState(false);
  const [closing,setClosing]=useState(false);
  const [sheetGone,setSheetGone]=useState(false);
  const [dialogClosing,setDialogClosing]=useState(false);
  const dialogMotion=useRef(new Animated.Value(0)).current;
  const dialogTarget=useRef(false);
  const confirmHeading=useRef<Text>(null);
  useEffect(()=>{
    if(!confirmLeave){dialogMotion.setValue(0);return;}
    const toValue=dialogClosing||closing?0:1;
    const finish=()=>{
      if(toValue===0&&!closing){setConfirmLeave(false);setDialogClosing(false);dialogTarget.current=false;}
    };
    if(reducedMotion){dialogMotion.setValue(toValue);finish();return;}
    const animation=Animated.timing(dialogMotion,{toValue,duration:toValue===0?220:245,
      easing:toValue===0?Easing.out(Easing.quad):Easing.out(Easing.cubic),useNativeDriver:Platform.OS!=='web'});
    animation.start(({finished})=>{if(finished)finish();});
    return ()=>animation.stop();
  },[closing,confirmLeave,dialogClosing,dialogMotion,reducedMotion]);
  useEffect(()=>{
    if(!confirmLeave||Platform.OS==='web')return;
    const node=findNodeHandle(confirmHeading.current);
    if(node)AccessibilityInfo.setAccessibilityFocus(node);
  },[confirmLeave]);
  const [stage,setStage]=useState<Stage>(entry);
  const [termsFrom,setTermsFrom]=useState<Stage>(entry);
  const [reviewFrom,setReviewFrom]=useState<'pricing'|'recharge'>(entry);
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
  const rc=reviewBillingCopy[locale];
  const getScopedLedger=useCallback(()=>getReviewLedger(scope),[scope]);
  const ledger=useSyncExternalStore(subscribeReviewLedger,getScopedLedger,getScopedLedger);
  const [reviewOutcome,setReviewOutcome]=useState<DevelopmentScenario>('successful');
  const [useWallet,setUseWallet]=useState(false);
  const walletAppliedRef=useRef(0);
  const openMembership=useRef(false);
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
  const membershipActive=activeMonthly||shared.active;
  const quote=kind==='monthly'?membershipActive?null:developmentMonthlyQuote():input.ok&&wholeCoins?developmentWalletQuote(input.paise):null;
  const availableWalletPaise=dev?Math.max(0,ledger.walletPaise):wallet.state==='confirmed'?Math.max(0,wallet.balancePaise):0;
  const walletApplicable=kind==='monthly'&&!!quote&&availableWalletPaise>0;
  const walletAppliedPaise=walletApplicable&&useWallet?Math.min(availableWalletPaise,quote.totalPaise):0;
  const payablePaise=quote?Math.max(0,quote.totalPaise-walletAppliedPaise):0;
  const ec=entitlementCopy[locale];
  const coinsSaved=Math.max(0,(shared.walletPaise??availableWalletPaise)-walletAppliedPaise);
  const savedCount=new Intl.NumberFormat(billingLocale[locale]).format(coinsForPaise(coinsSaved));
  const savedPass=shared.pass==='ready'||shared.pass==='saved';
  const savedLine=savedPass&&coinsSaved>0?ec.savedBoth(savedCount):savedPass?ec.savedVoucherLine:coinsSaved>0?ec.savedCoins(savedCount):null;
  useEffect(()=>{if(dev&&payment.status==='successful'){applyReviewPayment(payment,new Date(),walletAppliedRef.current,scope);walletAppliedRef.current=0;}},[payment,dev,scope]);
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
    if(celebrates&&sheetGone){collectReward();return;}
    if(closing||celebrates)return;
    if(confirmLeave){keepOpen();return;}
    if(stage==='terms'||stage==='review'||(stage==='recharge'&&entry==='pricing'))Keyboard.dismiss();
    if(stage==='terms')setStage(termsFrom);
    else if(stage==='review')setStage(reviewFrom);
    else if(stage==='outcome'&&(unresolved||inProgress||payment.status==='successful'||payment.status==='refunded'))requestDismiss();
    else if(stage==='outcome')setStage(reviewFrom);
    else if(stage==='recharge'&&entry==='pricing')setStage('pricing');
    else if(stage==='pricing'&&expanded)setExpanded(false);
    else requestDismiss();
  };
  useEffect(()=>{onBackRequest?.(back);});
  const terms=(v:PaymentKind,from:Stage)=>{Keyboard.dismiss();setKind(v);setTermsFrom(from);setStage('terms');};
  const review=(v:PaymentKind,from:'pricing'|'recharge')=>{
    Keyboard.dismiss();
    setKind(v);setReviewFrom(from);setUseWallet(false);
    if(hasTrackedPayment&&!payment.retrySafe)setStage('outcome');
    else setStage('review');
  };
  const run=async()=>{
    if(attemptStarted.current||!quote||!controller.enabled||unresolved)return;
    attemptStarted.current=true;
    walletAppliedRef.current=kind==='monthly'?walletAppliedPaise:0;
    setStage('outcome');
    try{
      if(payment.retrySafe&&hasTrackedPayment)await controller.reset();
      controller.chooseReviewOutcome(reviewOutcome);
      await controller.start(quote,Date.now().toString(36)+'-'+Math.random().toString(36).slice(2,10));
    }finally{attemptStarted.current=false;}
  };
  const line=(label:string,value:string,total=false,coin=false)=><View style={[s.line,total&&s.total,coin&&s.lineCoin]}>
    <Text style={[s.lineLabel,total?strong:regular]}>{label}</Text>{coin?<View style={s.coinValue}><WalletCoin size={28} testID="wallet-coin-value"/><Text style={[s.lineValue,strong,total&&s.totalValue]}>{value}</Text></View>:<Text style={[s.lineValue,strong,total&&s.totalValue]}>{value}</Text>}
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
    successful:outcomeKind==='wallet'?c.successfulWallet:c.successfulMonthly,
    failed:c.failed,cancelled:unresolved?c.pending:c.cancelled,pending:c.pending,expired:c.expired,unknown:c.unknown,refunded:c.refunded,
  })[status];
  const onlyMonthly=entry==='pricing'&&!withCoins;
  const title=stage==='pricing'?(onlyMonthly?c.monthly:c.plans):stage==='recharge'?c.recharge:stage==='terms'
    ?(kind==='monthly'?c.monthly:c.wallet)+' · '+c.terms:stage==='outcome'?c.statusTitle:c.review;
  const canRetry=stage==='outcome'&&status==='failed'&&payment.retrySafe;
  const illustration=inProgress||status==='ready'?'processing':status==='successful'?'successful':status==='refunded'?'refunded'
    :unresolved?'pending':status==='cancelled'?'cancelled':'failed';
  const backToReview=()=>setStage('review');
  const amountConfirmed=outcome?.confirmedAmountPaise;
  const note=status==='refunded'?c.refundedBody:status==='cancelled'&&outcome?.noPayment?c.cancelledBody:
    unresolved&&!inProgress?c.pendingBody:status==='expired'?c.expiredBody:status==='failed'?c.failureBody:null;
  const membershipGift=stage==='outcome'&&dev&&status==='successful'&&outcomeKind==='monthly'&&payment.attempt?.quote.source==='development';
  const walletCredit=stage==='outcome'&&status==='successful'&&outcomeKind==='wallet'?outcome?.walletCreditedPaise??null:null;
  const celebrates=membershipGift||walletCredit!=null;
  const outcomeActions=stage!=='outcome'||inProgress||celebrates?null:unresolved?<PrimaryButton testID="billing-check-status" label={c.check} onPress={()=>void checkStatus()} disabled={checking} {...actionProps}/>:canRetry?<ActionButton variant="danger" label={c.retry} onPress={()=>{void controller.reset().then(backToReview);}} {...actionProps}/>
    :status==='cancelled'?<SecondaryButton testID="billing-cancelled-retry" label={c.goToReview} onPress={()=>{void controller.reset().then(backToReview);}} {...actionProps}/>:<PrimaryButton testID={status==='successful'||status==='refunded'?'billing-done':undefined} label={status==='successful'||status==='refunded'?c.done:c.goToReview}
      onPress={status==='successful'||status==='refunded'?finish:status==='expired'||status==='ready'?backToReview:back} {...actionProps}/>;
  const rechargeAction=hasTrackedPayment&&!payment.retrySafe?<SecondaryButton label={c.check} onPress={()=>{setReviewFrom('recharge');setStage('outcome');void checkStatus();}} {...actionProps}/>
       :<PrimaryButton label={c.next} testID="billing-continue" disabled={!dev||!input.ok||!wholeCoins} onPress={()=>{setTouched(true);if(input.ok)review('wallet','recharge');}} {...actionProps}/>;
  const confirmation=confirmLeave?<Animated.View style={[s.confirmShade,{opacity:dialogMotion}]} accessibilityViewIsModal role="alertdialog" aria-modal aria-label={c.leaveTitle}>
    <Animated.View style={[s.confirmCard,{transform:[{translateY:dialogMotion.interpolate({inputRange:[0,1],outputRange:[8,0]})},
      {scale:dialogMotion.interpolate({inputRange:[0,1],outputRange:[.98,1]})}]}]} testID="billing-confirm-leave">
      <Text accessibilityRole="header" aria-level={3} ref={confirmHeading} style={[s.heading,strong]}>{c.leaveTitle}</Text>
      <Text style={[s.secondary,regular]}>{unresolved||inProgress?c.leavePending:c.leaveBody}</Text>
      <PrimaryButton label={c.keepOpen} testID="billing-keep-open" disabled={dialogClosing||closing} onPress={keepOpen} {...actionProps}/>
      <SecondaryButton label={c.leave} testID="billing-leave" disabled={dialogClosing||closing} onPress={finish} {...actionProps}/>
    </Animated.View>
  </Animated.View>:undefined;
  const ratio=fontScale>1.22?0.74:locale==='en'&&width>=390?0.58:0.65;
  const slideCopy={
    slide:{en:'Slide to pay',ta:'செலுத்த இழுக்கவும்',hi:'भुगतान के लिए स्लाइड करें'}[locale],
    activate:{en:'Slide to activate',ta:'செயல்படுத்த இழுக்கவும்',hi:'सक्रिय करने के लिए स्लाइड करें'}[locale],
    paid:{en:'Paid',ta:'செலுத்தப்பட்டது',hi:'भुगतान हुआ'}[locale],
    activated:{en:'Activated',ta:'செயல்படுத்தப்பட்டது',hi:'सक्रिय हुआ'}[locale],
    failed:{en:'Payment failed',ta:'கட்டணம் தோல்வி',hi:'भुगतान विफल'}[locale],
  };
  const slideLabel=walletAppliedPaise>0
    ?(payablePaise===0?slideCopy.activate:`${slideCopy.slide} ${money(payablePaise)}`)
    :(quote?`${slideCopy.slide} ${money(quote.totalPaise)}`:slideCopy.slide);
  const slideDoneLabel=walletAppliedPaise>0&&payablePaise===0?slideCopy.activated:slideCopy.paid;
  const walletUseCopy={
    title:{en:'Use wallet balance',ta:'பணப்பை இருப்பைப் பயன்படுத்து',hi:'वॉलेट बैलेंस उपयोग करें'}[locale],
    available:{en:'Available',ta:'இருப்பு',hi:'उपलब्ध'}[locale],
    applied:{en:'Wallet balance used',ta:'பயன்படுத்திய பணப்பை இருப்பு',hi:'वॉलेट से काटा गया'}[locale],
    toPay:{en:'To pay',ta:'செலுத்த வேண்டியது',hi:'देय राशि'}[locale],
  };
  const handleSlideConfirm = async () => {
    if (dev && reviewOutcome === 'failed') {
      throw new Error('Payment failed');
    }
    if (dev && (reviewOutcome === 'cancelled' || reviewOutcome === 'pending')) {
      void run();
      return;
    }
    await Promise.resolve();
  };
  // Paid memberships and coins are revealed on their own blurred screen, not in the drawer:
  // the sheet slides away first, then the envelope or the piggy bank takes over.
  if(membershipGift&&sheetGone)return <MembershipReveal locale={locale} onContinue={collectReward}
    expires={ledger.membership?.expires}/>;
  if(walletCredit!=null&&sheetGone)return <WalletCelebration locale={locale} amount={coinsForPaise(walletCredit)} onContinue={collectReward}
    balance={dev?coins(ledger.walletPaise):outcome?.walletBalancePaise!=null?coins(outcome.walletBalancePaise):undefined}
    reference={payment.attempt?.quote.source==='server'&&outcome?.reference?`${c.reference}: ${outcome.reference}`:undefined}/>;
  return <AppBottomSheet locale={locale} title={title} closeLabel={c.back} backHeader onClose={back}
    fullScreen={stage==='terms'||(stage==='pricing'&&expanded&&!onlyMonthly)} hideTitle={stage==='outcome'} onDismissRequest={passiveDismiss} overlay={confirmation}
    billingMotion={{closing:closing||celebrates,onClosed:()=>{if(closing)closeAfterMotion();else setSheetGone(true);},contentKey:stage==='outcome'?stage+':'+outcomeTitle:stage}}
    stableRatio={stage==='recharge'||stage==='review'||stage==='outcome' ? ratio : undefined} scrollKey={stage}
    footer={stage==='review'&&quote&&controller.enabled?<SlideCommit
      key={`${kind}:${payablePaise}:${reviewOutcome}`}
      testID="billing-pay"
      label={slideLabel}
      accessibilityLabel={slideLabel}
      doneLabel={slideDoneLabel}
      errorLabel={slideCopy.failed}
      disabled={unresolved}
      onConfirm={handleSlideConfirm}
      onDone={()=>{ if (!dev || reviewOutcome === 'successful') void run(); }}
      onError={()=>{ if (dev && reviewOutcome === 'failed') void run(); }}
      trackColor="#164A31"
      handleColor="#FFFEF7"
      handleIconColor="#164A31"
      successColor="#22c55e"
      dangerColor="#9D2F26"
      height={56}
      radius={28}
      speed={50}
      returnBounce={0.38}
      landingDip={0.026}
      holdMs={950}
    />:stage==='recharge'?rechargeAction:outcomeActions}
    pricing={stage==='pricing'&&!onlyMonthly?{
      expanded,expand:()=>setExpanded(true),collapse:()=>setExpanded(false),collapseRatio:ratio,
    }:undefined}>
    {stage==='pricing'&&<PricingCards locale={locale} config={config} expanded={expanded} onlyMonthly={onlyMonthly} onExpand={()=>setExpanded(v=>!v)}
      onSelect={v=>{if(v==='monthly')review(v,'pricing');else{setKind(v);setStage('recharge');}}} onTerms={v=>terms(v,'pricing')}/>}
    {stage==='terms'&&<View testID="billing-terms" style={s.stack}>
      <Text style={[s.body,regular]}>{kind==='monthly'?c.planTerms:rc.oneWay}</Text>
      {kind==='wallet'&&<Text style={[s.secondary,regular]}>{rc.conversion}</Text>}
      {kind==='wallet'&&config.minimumRechargePaise!=null&&<View style={s.policy}>
        {line(rc.customMin,money(config.minimumRechargePaise))}
      </View>}
    </View>}
    {stage==='recharge'&&<View testID="wallet-recharge" style={s.rechargeStack}>
      <View style={s.creditHero}><WalletCoin size={44} testID="wallet-coin-recharge-hero"/><View style={s.creditCopy}>
        <Text style={[s.heading,strong]}>{rc.creditTitle}</Text><Text style={[s.secondary,regular]}>{rc.contact}</Text></View></View>
      {wallet.state==='confirmed'?line(c.available,coins(wallet.balancePaise),false,true)
        :wallet.state==='loading'?<View accessible accessibilityLabel={c.balanceLoading} accessibilityLiveRegion="polite" style={s.balanceSkeleton}><View style={s.balanceSkeletonLabel}/><View style={s.balanceSkeletonValue}/></View>:<Text accessibilityLiveRegion="polite" style={[s.secondary,regular]}>{wallet.state==='notEnabled'?c.disabledWallet:c.balanceMissing}</Text>}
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
      {dev?<><View style={s.fieldGroup}>
        <Text nativeID="billing-amount-label" style={[s.heading,strong]}>{c.amount}</Text>
        {preset==='custom'?<View style={[s.field,fieldFocused&&s.fieldFocus,!!payError&&s.fieldError]}>
          <Text aria-hidden style={[s.prefix,strong]}>₹</Text>
          <TextInput ref={amountRef} testID="billing-amount" accessibilityLabel={c.amount} accessibilityLabelledBy="billing-amount-label"
            inputMode="decimal" keyboardType="decimal-pad" value={raw} autoCorrect={false} style={[s.input,regular]}
            onChangeText={v=>{rawEdited.current=true;setRaw(v.replace(/^\s*(?:₹|INR)\s*/i,''));setPreset('custom');setTouched(true);}} onFocus={()=>setFieldFocused(true)} onBlur={()=>{setFieldFocused(false);if(raw.length)setTouched(true);}}/>
        </View>:<Pressable testID="billing-amount-display" accessibilityRole="button"
          accessibilityLabel={c.amount+(raw?': ₹'+raw:'')+'. '+c.custom}
          onPress={()=>{rawEdited.current=true;shouldFocusCustom.current=true;setPreset('custom');}}
          style={({pressed})=>[s.field,s.amountDisplay,pressed&&s.press]}>
          <Text aria-hidden style={[s.prefix,strong]}>₹</Text>
          <Text style={[s.displayValue,regular,!raw&&s.displayPlaceholder]}>{raw||'0'}</Text>
        </Pressable>}
        {input.ok&&!wholeCoins&&<Text style={[s.error,regular]}>{rc.whole}</Text>}
        {!!payError&&<Text testID="billing-amount-error" accessibilityLiveRegion="polite" style={[s.error,regular]}>{payError}</Text>}
      </View>
      <View accessibilityRole="radiogroup" accessibilityLabel={c.suggestions} style={s.presets}>
        {config.suggestedRechargePaise.map(n=><Pressable key={n} testID={'billing-preset-'+n}
          onPress={()=>{Keyboard.dismiss();rawEdited.current=true;setPreset(n);setRaw((n/100).toString());setTouched(true);}}
          accessibilityRole="radio" accessibilityLabel={money(n)+", "+coins(n)} accessibilityState={{checked:preset===n}} aria-checked={preset===n}
          style={({pressed})=>[s.preset,preset===n&&s.presetSelected,pressed&&s.press]}>
          <View style={s.packLabel}><WalletCoin size={24} testID={'wallet-coin-pack-'+n}/><Text style={[s.label,strong,preset===n&&s.selected]}>{money(n)}</Text></View>
        </Pressable>)}
        <Pressable testID="billing-preset-custom" accessibilityRole="radio" accessibilityState={{checked:preset==='custom'}}
          aria-checked={preset==='custom'} onPress={()=>{rawEdited.current=true;shouldFocusCustom.current=true;setPreset('custom');}}
          style={({pressed})=>[s.preset,preset==='custom'&&s.presetSelected,pressed&&s.press]}>
          <Text style={[s.label,strong,preset==='custom'&&s.selected]}>{c.custom}</Text>
        </Pressable>
      </View></>:<Text style={[s.body,regular]}>{c.paymentOff}</Text>}
      <Pressable accessibilityRole="button" onPress={()=>terms('wallet','recharge')} style={s.terms}>
        <Text style={[s.secondary,regular]}>{rc.conversion}{' · '}{config.minimumRechargePaise!=null?rc.customMin+' '+money(config.minimumRechargePaise)+' · ':''}<Text style={s.link}>{c.terms}</Text></Text>
      </Pressable>

    </View>}
    {stage==='review'&&<View testID="billing-review" style={s.stack}>
      {kind==='wallet'?<Text style={[s.heading,strong]}>{c.recharge}</Text>:<View style={s.planHead}>
        <View aria-hidden accessibilityElementsHidden importantForAccessibility="no-hide-descendants"><MembershipCard compact locale={locale} status="none" width={96}/></View>
        <Text style={[s.heading,strong,s.planName]}>{c.monthly}</Text>
      </View>}
      {dev&&<Text testID="billing-review-disclosure" style={[s.secondary,regular]}>{rc.review}</Text>}
      {quote&&<>
        {line(c.base,money(quote.basePaise))}
        {line(c.charges,money(quote.chargesPaise))}
        {walletApplicable&&<Pressable testID="billing-use-wallet" accessibilityRole="checkbox"
          accessibilityState={{checked:useWallet}} aria-checked={useWallet}
          onPress={()=>setUseWallet(v=>!v)}
          style={({pressed})=>[s.walletOption,useWallet&&s.walletOptionActive,pressed&&s.press]}>
          <WalletCoin size={28} testID="billing-use-wallet-coin"/>
          <View style={s.walletOptionCopy}>
            <Text style={[s.walletOptionTitle,strong]}>{walletUseCopy.title}</Text>
            <Text style={[s.secondary,regular]}>{walletUseCopy.available}: {coins(availableWalletPaise)}</Text>
          </View>
          <View style={[s.walletCheck,useWallet&&s.walletCheckActive]}>
            {useWallet&&<Text aria-hidden style={s.walletCheckMark}>✓</Text>}
          </View>
        </Pressable>}
        {walletAppliedPaise>0&&<View style={s.line}>
          <Text style={[s.lineLabel,regular]}>{walletUseCopy.applied}</Text>
          <Text testID="billing-wallet-deduction" style={[s.walletDeduct,strong]}>−{money(walletAppliedPaise)}</Text>
        </View>}
        {line(walletAppliedPaise>0?walletUseCopy.toPay:c.total,money(payablePaise),true)}
        {dev&&kind==='wallet'&&line(rc.credit,coins(quote.basePaise),false,true)}
        {dev&&kind==='monthly'&&line(c.validity,rc.renewal)}
        {kind==='monthly'&&savedLine&&<Text testID="membership-saved-benefits" style={[s.secondary,regular]}>{savedLine}</Text>}
        {quote.source==='server'&&kind==='monthly'&&quote.validity&&line(c.validityLabel,quote.validity)}
        {quote.source==='server'&&kind==='monthly'&&quote.renewal&&line(c.renewal,quote.renewal==='oneTime'?c.oneTime:c.automatic)}
      </>}
      {dev&&<View style={s.stack}><Text style={[s.secondary,regular]}>{rc.scenario}</Text><View style={s.presets}>{(['successful','cancelled','failed','pending'] as const).map((v,i)=><Pressable key={v} testID={'billing-demo-'+v} accessibilityRole="radio" accessibilityState={{checked:reviewOutcome===v}} style={[s.preset,reviewOutcome===v&&s.presetSelected]} onPress={()=>setReviewOutcome(v)}><Text style={[s.label,strong,reviewOutcome===v&&s.selected]}>{[rc.success,rc.cancel,rc.failed,rc.pending][i]}</Text></Pressable>)}</View></View>}
      <Pressable accessibilityRole="button" style={s.terms} onPress={()=>terms(kind,'review')}>
        <Text style={[s.link,strong]}>{c.terms}</Text>
      </Pressable>
      {!quote&&<Text style={[s.body,regular]}>{membershipActive&&kind==='monthly'?c.alreadyActive:c.paymentOff}</Text>}
    </View>}
    {stage==='outcome'&&<View testID="billing-outcome" style={s.outcome} accessibilityLiveRegion="polite">
      {dev&&<Text testID="billing-outcome-disclosure" style={[s.secondary,regular]}>{rc.review}</Text>}
      <View style={s.resultIntro}>
        <PaymentIllustration state={illustration} reducedMotion={reducedMotion||status==='ready'}/>
        <Text accessibilityRole="header" aria-level={3} style={[s.result,strong,status==='failed'&&s.resultError]}>{outcomeTitle}</Text>
        {!!note&&status!=='refunded'&&<Text style={[s.resultNote,regular]}>{note}</Text>}
        </View>
      {!membershipGift&&(status==='successful'||status==='refunded')&&outcome&&<View>
        {outcome.walletCreditedPaise!=null
          ?line(rc.credit,coins(outcome.walletCreditedPaise),true,true)
          :amountConfirmed!=null&&line(c.total,money(amountConfirmed),true)}
        {dev&&outcomeKind==='wallet'&&status==='successful'&&line(rc.balance,coins(ledger.walletPaise),false,true)}
        {outcome.walletBalancePaise!=null&&line(c.available,coins(outcome.walletBalancePaise),false,true)}
        {payment.attempt?.quote.source==='server'&&outcome.membershipExpiresAt&&line(c.expiry,fmt(outcome.membershipExpiresAt))}
      </View>}
      {status!=='successful'&&status!=='refunded'&&(amountConfirmed!=null
        ?line(c.total,money(amountConfirmed),true)
        :payment.attempt&&line(c.attempted,money(payment.attempt.quote.totalPaise),true))}
      {payment.attempt?.quote.source==='server'&&outcome?.reference&&<Text style={[s.secondary,regular]}>{c.reference}: {outcome.reference}</Text>}
    </View>}
  </AppBottomSheet>;
}

const s=StyleSheet.create({
  confirmShade:{...StyleSheet.absoluteFillObject,backgroundColor:'#14362466',alignItems:'center',justifyContent:'center',padding:space.xl,zIndex:2},
  confirmCard:{width:'100%',maxWidth:332,backgroundColor:colors.canvas,borderRadius:radius.panel,padding:space.lg,gap:space.md},
  planHead:{flexDirection:'row',alignItems:'center',gap:space.md},planName:{flex:1,minWidth:0},
  policy:{gap:space.sm,borderTopWidth:1,borderColor:colors.border,paddingTop:space.md},
  stack:{gap:space.md},rechargeStack:{gap:space.sm},creditHero:{flexDirection:'row',gap:space.sm,alignItems:'center',padding:space.sm,backgroundColor:colors.primarySoft,borderRadius:radius.panel},creditCopy:{flex:1,gap:2},fieldGroup:{gap:space.xs},shortfall:{backgroundColor:colors.primarySoft,borderRadius:radius.panel,padding:space.md,gap:space.sm},
  heading:{fontSize:16,lineHeight:22,color:colors.text},body:{...type.body,color:colors.text},
  secondary:{...type.caption,color:colors.secondary},
  label:{fontSize:15,lineHeight:22,color:colors.primary},selected:{color:colors.onPrimary},
  line:{flexDirection:'row',justifyContent:'space-between',gap:space.md,alignItems:'baseline',paddingVertical:space.xs},
  lineCoin:{alignItems:'center'},coinValue:{flexDirection:'row',alignItems:'center',gap:space.xs,flexShrink:1},packLabel:{flexDirection:'row',alignItems:'center',gap:4},
  lineLabel:{...type.body,color:colors.secondary,flex:1},lineValue:{...type.body,color:colors.text,flexShrink:1,textAlign:'right',fontVariant:['tabular-nums']},
  total:{borderTopWidth:1,borderColor:colors.border,paddingTop:space.md},totalValue:{fontSize:20,lineHeight:26,color:colors.primary},
  field:{borderColor:colors.controlBorder,borderBottomWidth:1,flexDirection:'row',alignItems:'center',paddingHorizontal:space.sm,backgroundColor:colors.surface,borderTopLeftRadius:radius.control,borderTopRightRadius:radius.control},
  fieldFocus:{borderColor:colors.primary,borderBottomWidth:2},
  fieldError:{borderColor:colors.danger},error:{...type.caption,color:colors.danger},
  input:{minHeight:50,flex:1,minWidth:0,outlineWidth:0,outlineColor:'transparent',outlineStyle:'solid',color:colors.text,fontSize:22,paddingVertical:space.xs,paddingLeft:space.sm,fontVariant:['tabular-nums']},
  amountDisplay:{minHeight:50,paddingVertical:space.xs},
  displayValue:{flex:1,minWidth:0,color:colors.text,fontSize:22,paddingLeft:space.sm,fontVariant:['tabular-nums']},
  displayPlaceholder:{color:colors.secondary,opacity:.55},
  prefix:{fontSize:22,color:colors.primary},presets:{flexDirection:'row',flexWrap:'wrap',gap:space.xs},
  preset:{minHeight:44,minWidth:50,flexGrow:1,alignItems:'center',justifyContent:'center',borderRadius:radius.control,borderWidth:1,
    borderColor:colors.controlBorder,backgroundColor:colors.surface,paddingHorizontal:space.sm,paddingVertical:4},
  presetSelected:{backgroundColor:colors.primary,borderColor:colors.primary},press:{opacity:.78},
  terms:{minHeight:44,alignSelf:'flex-start',justifyContent:'center',paddingRight:space.md},
  link:{fontSize:13,lineHeight:20,color:colors.primary,textDecorationLine:'underline'},
  outcome:{gap:space.md},
  resultIntro:{gap:space.sm,alignItems:'center'},
  resultNote:{...type.caption,textAlign:'center',color:colors.secondary},
  balanceSkeleton:{minHeight:32,flexDirection:'row',alignItems:'center',justifyContent:'space-between',paddingVertical:space.xs,gap:space.sm},balanceSkeletonLabel:{height:16,width:'42%',borderRadius:8,backgroundColor:colors.border},balanceSkeletonValue:{height:20,width:'29%',borderRadius:8,backgroundColor:colors.border},
  result:{...type.headline,fontSize:24,lineHeight:30,color:colors.primary,textAlign:'center'},
  resultError:{color:colors.danger},
  walletOption:{flexDirection:'row',alignItems:'center',gap:space.sm,padding:space.md,borderRadius:radius.control,borderWidth:1,borderColor:colors.border,backgroundColor:colors.surface,marginVertical:space.xs},
  walletOptionActive:{borderColor:colors.primary,backgroundColor:colors.primarySoft},
  walletOptionCopy:{flex:1,minWidth:0,gap:2},
  walletOptionTitle:{fontSize:14,lineHeight:20,color:colors.text},
  walletCheck:{width:22,height:22,borderRadius:6,borderWidth:1.5,borderColor:colors.controlBorder,backgroundColor:colors.surface,alignItems:'center',justifyContent:'center'},
  walletCheckActive:{borderColor:colors.primary,backgroundColor:colors.primary},
  walletCheckMark:{color:colors.onPrimary,fontSize:13,lineHeight:16,fontWeight:'700'},
  walletDeduct:{...type.body,color:colors.primary,fontVariant:['tabular-nums']},
});
