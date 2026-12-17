import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { AppState, Keyboard, Linking, Pressable, StyleSheet, Text, TextInput, View, useWindowDimensions } from 'react-native';
import { languageFonts, type Locale } from '../onboarding/copy';
import { ActionButton } from '../ui/ActionButton';
import { AppBottomSheet } from '../ui/AppBottomSheet';
import { PrimaryButton } from '../ui/PrimaryButton';
import { SecondaryButton } from '../ui/SecondaryButton';
import { colors, radius, space, type } from '../ui/tokens';
import { billingCopy, billingLocale } from './copy';
import { PricingCards } from './PricingCards';
import {
  createDevelopmentPaymentAdapter, createPaymentController, developmentMonthlyQuote, developmentWalletQuote, formatInr, getBillingConfig,
  requiresReconciliation, suggestRecharge, validateRecharge, type DevelopmentScenario, type PaymentKind, type WalletBalance, type WalletShortfall,
} from './domain';

type Stage='pricing'|'recharge'|'review'|'terms'|'outcome';
const scenario=process.env.EXPO_PUBLIC_SWABHIMAAN_BILLING_SCENARIO as DevelopmentScenario|undefined;
const devScenarios:readonly DevelopmentScenario[]=['successful','failed','cancelled','pending','expired','unknown','refunded','closedThenSuccessful','priceChanged'];
export function makeBillingController() {
  return createPaymentController(createDevelopmentPaymentAdapter(scenario&&devScenarios.includes(scenario)?scenario:'successful'));
}
export type BillingController=ReturnType<typeof makeBillingController>;
type Props={locale:Locale;entry:'pricing'|'recharge';wallet:WalletBalance;activeMonthly:boolean;onClose:()=>void;controller:BillingController;shortfall?:WalletShortfall};

export function BillingFlow({locale,entry,wallet,activeMonthly,onClose,controller,shortfall}:Props) {
  const c=billingCopy[locale], {width,fontScale}=useWindowDimensions();
  const f=languageFonts(locale), strong={fontFamily:f.strong}, regular={fontFamily:f.regular};
  const [stage,setStage]=useState<Stage>(entry);
  const [termsFrom,setTermsFrom]=useState<Stage>(entry);
  const [reviewFrom,setReviewFrom]=useState<'pricing'|'recharge'>(entry);
  const [kind,setKind]=useState<PaymentKind>(entry==='pricing'?'monthly':'wallet');
  const [expanded,setExpanded]=useState(false);
  const [raw,setRaw]=useState('');
  const amountRef=useRef<TextInput>(null);
  const rawEdited=useRef(false);
  const [preset,setPreset]=useState<number|'custom'|null>(null);
  const [touched,setTouched]=useState(false);
  const [fieldFocused,setFieldFocused]=useState(false);
  const [checking,setChecking]=useState(false);
  const payment=useSyncExternalStore(controller.subscribe,controller.getSnapshot,controller.getSnapshot);
  const config=getBillingConfig();
  const input=validateRecharge(raw,config);
  const money=(n:number)=>formatInr(n,billingLocale[locale]);
  const dev=config.source==='development';
  const fmt=(value:string)=>new Intl.DateTimeFormat(billingLocale[locale],{dateStyle:'medium',timeZone:'UTC'}).format(new Date(value));
  const unresolved=requiresReconciliation(payment);
  const inProgress=payment.status==='creatingOrder'||payment.status==='paymentOpened'||(payment.status==='processing'&&!payment.outcome);
  const hasTrackedPayment=payment.status!=='ready';
  const quote=kind==='monthly'?activeMonthly?null:developmentMonthlyQuote():input.ok?developmentWalletQuote(input.paise):null;
  const suggest=suggestRecharge(shortfall??null,config);
  const suggestedPaise=suggest?.rechargePaise;
  const attemptStarted=useRef(false);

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
  const back=()=>{
    Keyboard.dismiss();
    if(stage==='terms')setStage(termsFrom);
    else if(stage==='review')setStage(reviewFrom);
    else if(stage==='outcome'){
      if(inProgress)return;
      if(payment.status==='successful'||payment.status==='refunded'){void controller.acknowledge();onClose();}
      else setStage(reviewFrom);
    }else if(stage==='recharge'&&entry==='pricing')setStage('pricing');
    else onClose();
  };
  const terms=(v:PaymentKind,from:Stage)=>{Keyboard.dismiss();setKind(v);setTermsFrom(from);setStage('terms');};
  const review=(v:PaymentKind,from:'pricing'|'recharge')=>{
    Keyboard.dismiss();
    setKind(v);setReviewFrom(from);
    if(hasTrackedPayment&&!payment.retrySafe)setStage('outcome');
    else setStage('review');
  };
  const run=async()=>{
    if(attemptStarted.current||!quote||!controller.enabled||unresolved)return;
    attemptStarted.current=true;
    setStage('outcome');
    try{
      if(payment.retrySafe&&hasTrackedPayment)await controller.reset();
      await controller.start(quote,Date.now().toString(36)+'-'+Math.random().toString(36).slice(2,10));
    }finally{attemptStarted.current=false;}
  };
  const line=(label:string,value:string,total=false)=><View style={[s.line,total&&s.total]}>
    <Text style={[s.lineLabel,total?strong:regular]}>{label}</Text><Text style={[s.lineValue,strong,total&&s.totalValue]}>{value}</Text>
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
    ready:payment.issue==='quoteChanged'?c.quoteChanged:c.paymentOff,
    creatingOrder:c.creatingOrder,paymentOpened:c.paymentOpened,processing:c.pending,
    successful:outcomeKind==='wallet'?c.successfulWallet:c.successfulMonthly,
    failed:c.failed,cancelled:c.cancelled,pending:c.pending,expired:c.expired,unknown:c.unknown,refunded:c.refunded,
  })[status];
  const title=stage==='pricing'?c.plans:stage==='recharge'?c.recharge:stage==='terms'?c.terms:c.review;
  const ratio=fontScale>1.22?0.74:locale==='en'&&width>=390?0.56:0.65;
  return <AppBottomSheet locale={locale} title={title} closeLabel={c.back} backHeader onClose={back}
    lockPassiveDismiss={stage!=='pricing'} pricing={stage==='pricing'?{
      expanded,expand:()=>setExpanded(true),collapse:()=>setExpanded(false),collapseRatio:ratio,
    }:undefined}>
    {stage==='pricing'&&<PricingCards locale={locale} config={config} expanded={expanded} onExpand={()=>setExpanded(v=>!v)}
      onSelect={v=>{if(v==='monthly')review(v,'pricing');else{setKind(v);setStage('recharge');}}} onTerms={v=>terms(v,'pricing')}/>}
    {stage==='terms'&&<Text testID="billing-terms" style={[s.body,regular]}>{kind==='monthly'?c.planTerms:c.rechargeTerms}</Text>}
    {stage==='recharge'&&<View testID="wallet-recharge" style={s.stack}>
      {wallet.state==='confirmed'?line(c.available,money(wallet.balancePaise))
        :<Text accessibilityLiveRegion="polite" style={[s.secondary,regular]}>{wallet.state==='notEnabled'?c.disabledWallet:wallet.state==='loading'?c.balanceLoading:c.balanceMissing}</Text>}
      {dev&&<Text style={[s.preview,regular]}>{c.development}</Text>}
      {suggest&&<View style={s.shortfall}>
        <Text style={[s.heading,strong]}>{c.shortfall}</Text>
        {line(c.currentBalance,money(suggest.balancePaise))}{line(c.required,money(suggest.requiredPaise))}
        {line(c.amount,money(suggest.rechargePaise))}{line(c.resultBalance,money(suggest.resultingBalancePaise))}
        <SecondaryButton label={c.useSuggestion} onPress={()=>{setRaw((suggest.rechargePaise/100).toString());setPreset('custom');}} {...actionProps}/>
      </View>}
      {dev?<><View style={s.fieldGroup}>
        <Text nativeID="billing-amount-label" style={[s.heading,strong]}>{c.amount}</Text>
        <View style={[s.field,fieldFocused&&s.fieldFocus,!!payError&&s.fieldError]}>
          <Text aria-hidden style={[s.prefix,strong]}>₹</Text>
          <TextInput ref={amountRef} testID="billing-amount" accessibilityLabel={c.amount} accessibilityLabelledBy="billing-amount-label"
            inputMode="decimal" keyboardType="decimal-pad" value={raw} autoCorrect={false} style={[s.input,regular]}
            onChangeText={v=>{rawEdited.current=true;setRaw(v.replace(/^\s*(?:₹|INR)\s*/i,''));setPreset('custom');}} onFocus={()=>setFieldFocused(true)} onBlur={()=>{setFieldFocused(false);if(raw.length)setTouched(true);}}/>
        </View>
        {!!payError&&<Text testID="billing-amount-error" accessibilityLiveRegion="polite" style={[s.error,regular]}>{payError}</Text>}
      </View>
      <View accessibilityRole="radiogroup" accessibilityLabel={c.suggestions} style={s.presets}>
        {config.suggestedRechargePaise.map(n=><Pressable key={n} testID={'billing-preset-'+n}
          onPress={()=>{rawEdited.current=true;setPreset(n);setRaw((n/100).toString());setTouched(true);}}
          accessibilityRole="radio" accessibilityState={{checked:preset===n}} aria-checked={preset===n}
          style={({pressed})=>[s.preset,preset===n&&s.presetSelected,pressed&&s.press]}>
          <Text style={[s.label,strong,preset===n&&s.selected]}>{money(n)}</Text>
        </Pressable>)}
        <Pressable testID="billing-preset-custom" accessibilityRole="radio" accessibilityState={{checked:preset==='custom'}}
          aria-checked={preset==='custom'} onPress={()=>{rawEdited.current=true;setPreset('custom');amountRef.current?.focus();}}
          style={({pressed})=>[s.preset,preset==='custom'&&s.presetSelected,pressed&&s.press]}>
          <Text style={[s.label,strong,preset==='custom'&&s.selected]}>{c.custom}</Text>
        </Pressable>
      </View></>:<Text style={[s.body,regular]}>{c.paymentOff}</Text>}
      <Pressable accessibilityRole="button" onPress={()=>terms('wallet','recharge')} style={s.terms}>
        <Text style={[s.secondary,regular]}>{config.minimumRechargePaise!=null?c.minimum+' '+money(config.minimumRechargePaise)+' · ':''}<Text style={s.link}>{c.terms}</Text></Text>
      </Pressable>
      {hasTrackedPayment&&!payment.retrySafe?<SecondaryButton label={c.check} onPress={()=>{setReviewFrom('recharge');setStage('outcome');void checkStatus();}} {...actionProps}/>
       :<PrimaryButton label={c.next} testID="billing-continue" disabled={!dev} onPress={()=>{setTouched(true);if(input.ok)review('wallet','recharge');}} {...actionProps}/>}
    </View>}
    {stage==='review'&&<View testID="billing-review" style={s.stack}>
      <Text style={[s.heading,strong]}>{kind==='wallet'?c.recharge:c.monthly}</Text>
      {dev&&<Text style={[s.preview,regular]}>{c.development}</Text>}
      {line(c.base,quote?money(quote.basePaise):c.pricingMissing)}
      {line(c.charges,quote?money(quote.chargesPaise):c.unknownRenewal)}
      {line(c.total,quote?money(quote.totalPaise):c.pricingMissing,true)}
      {kind==='monthly'&&<>{line(c.validityLabel,c.validity)}{line(c.renewal,quote?.renewal==='oneTime'?c.oneTime:quote?.renewal==='automatic'?c.automatic:c.unknownRenewal)}</>}
      <Pressable accessibilityRole="button" style={s.terms} onPress={()=>terms(kind,'review')}>
        <Text style={[s.link,strong]}>{c.terms}</Text>
      </Pressable>
      {!quote&&<Text style={[s.body,regular]}>{activeMonthly&&kind==='monthly'?c.alreadyActive:c.paymentOff}</Text>}
      <PrimaryButton testID="billing-pay" label={quote&&dev?c.previewPay:c.pay} disabled={!quote||!controller.enabled||unresolved}
        onPress={()=>void run()} {...actionProps}/>
    </View>}
    {stage==='outcome'&&<View testID="billing-outcome" style={s.stack} accessibilityLiveRegion="polite">
      {dev&&<Text style={[s.preview,regular]}>{c.development}</Text>}
      <View style={s.resultRow}>
        {(status==='cancelled'||status==='failed')&&<View aria-hidden style={s.stopBadge}>
          <Text aria-hidden style={[s.stopMark,strong]}>{status==='cancelled'?'−':'!'}</Text>
        </View>}
        <Text accessibilityRole="header" style={[s.result,strong,status==='failed'&&s.resultError]}>{outcomeTitle}</Text>
      </View>
      {status==='successful'&&outcome&&<>
        {outcome.confirmedAmountPaise!=null&&line(c.total,money(outcome.confirmedAmountPaise))}
        {outcome.walletCreditedPaise!=null&&line(c.credited,money(outcome.walletCreditedPaise))}
        {outcome.walletBalancePaise!=null&&line(c.available,money(outcome.walletBalancePaise))}
        {outcome.membershipExpiresAt&&line(c.expiry,fmt(outcome.membershipExpiresAt))}
      </>}
      {outcome?.reference&&line(c.reference,outcome.reference)}
      {(status==='cancelled'||status==='failed'||status==='expired'||status==='unknown'||status==='pending'||status==='processing'||status==='refunded')&&
        <Text style={[s.body,regular]}>{status==='refunded'?c.refundedBody:status==='cancelled'&&outcome?.noPayment?c.cancelledBody:
          unresolved?c.pendingBody:status==='expired'?c.expiredBody:c.failureBody}</Text>}
      {unresolved&&!inProgress&&<PrimaryButton label={c.check} onPress={()=>void checkStatus()} disabled={checking} {...actionProps}/>}
      {!inProgress&&<SecondaryButton label={status==='successful'||status==='refunded'?c.done:unresolved?c.later:c.back}
        onPress={back} {...actionProps}/>}
      {payment.retrySafe&&hasTrackedPayment&&status!=='ready'&&<ActionButton variant={status==='failed'?'danger':'secondary'} label={c.retry}
        onPress={()=>{void controller.reset().then(()=>setStage('review'));}} {...actionProps}/>}
    </View>}
  </AppBottomSheet>;
}

const s=StyleSheet.create({
  stack:{gap:space.md},fieldGroup:{gap:space.sm},shortfall:{backgroundColor:colors.primarySoft,borderRadius:radius.panel,padding:space.md,gap:space.sm},
  heading:{fontSize:16,lineHeight:22,color:colors.text},body:{...type.body,color:colors.text},
  secondary:{...type.caption,color:colors.secondary},preview:{...type.caption,color:colors.secondary},
  label:{fontSize:15,lineHeight:22,color:colors.primary},selected:{color:colors.onPrimary},
  line:{flexDirection:'row',justifyContent:'space-between',gap:space.md,alignItems:'baseline',paddingVertical:space.xs},
  lineLabel:{...type.body,color:colors.secondary,flex:1},lineValue:{...type.body,color:colors.text,flexShrink:1,textAlign:'right',fontVariant:['tabular-nums']},
  total:{borderTopWidth:1,borderColor:colors.border,paddingTop:space.md},totalValue:{fontSize:20,lineHeight:26,color:colors.primary},
  field:{borderColor:colors.controlBorder,borderWidth:1,borderRadius:radius.control,flexDirection:'row',alignItems:'center',paddingHorizontal:space.md,backgroundColor:colors.surface},
  fieldFocus:{borderColor:colors.primary,backgroundColor:colors.primarySoft},
  fieldError:{borderColor:colors.danger},error:{...type.caption,color:colors.danger},
  input:{minHeight:56,flex:1,minWidth:0,outlineWidth:0,outlineColor:'transparent',outlineStyle:'solid',color:colors.text,fontSize:23,paddingVertical:space.sm,paddingLeft:space.sm,fontVariant:['tabular-nums']},
  prefix:{fontSize:22,color:colors.primary},presets:{flexDirection:'row',flexWrap:'wrap',gap:space.sm},
  preset:{minHeight:48,minWidth:50,flexGrow:1,alignItems:'center',justifyContent:'center',borderRadius:radius.control,borderWidth:1,
    borderColor:colors.controlBorder,backgroundColor:colors.surface,paddingHorizontal:space.sm,paddingVertical:space.xs},
  presetSelected:{backgroundColor:colors.primary,borderColor:colors.primary},press:{opacity:.78},
  terms:{minHeight:44,alignSelf:'flex-start',justifyContent:'center',paddingRight:space.md},
  link:{fontSize:13,lineHeight:20,color:colors.primary,textDecorationLine:'underline'},
  resultRow:{flexDirection:'row',alignItems:'center',gap:space.sm},
  result:{fontSize:22,lineHeight:30,color:colors.primary,flexShrink:1},
  resultError:{color:colors.danger},
  stopBadge:{backgroundColor:colors.dangerSoft,borderRadius:radius.control,width:28,height:28,alignItems:'center',justifyContent:'center'},
  stopMark:{fontSize:18,lineHeight:21,color:colors.danger},
});
