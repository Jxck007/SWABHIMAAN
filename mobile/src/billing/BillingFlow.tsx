import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { AccessibilityInfo, Animated, AppState, Easing, findNodeHandle, Keyboard, Linking, Platform, Pressable, StyleSheet, Text, TextInput, View, useWindowDimensions } from 'react-native';
import { languageFonts, type Locale } from '../onboarding/copy';
import { ActionButton } from '../ui/ActionButton';
import { AppBottomSheet } from '../ui/AppBottomSheet';
import { PrimaryButton } from '../ui/PrimaryButton';
import { LoadingMotion } from '../ui/LoadingMotion';
import { SecondaryButton } from '../ui/SecondaryButton';
import { useReducedMotion } from '../ui/useReducedMotion';
import { colors, radius, space, type } from '../ui/tokens';
import { billingCopy, billingLocale } from './copy';
import { PaymentIllustration } from './PaymentIllustration';
import { PricingCards } from './PricingCards';
import {
  createDevelopmentPaymentAdapter, createPaymentController, developmentMonthlyQuote, developmentWalletQuote, formatInr, getBillingConfig,
  requiresReconciliation, suggestRecharge, validateRecharge, type DevelopmentScenario, type PaymentKind, type WalletBalance, type WalletShortfall,
} from './domain';

type Stage='pricing'|'recharge'|'review'|'terms'|'outcome';
const scenario=process.env.EXPO_PUBLIC_SWABHIMAAN_BILLING_SCENARIO as DevelopmentScenario|undefined;
const devScenarios:readonly DevelopmentScenario[]=['successful','failed','cancelled','pending','expired','unknown','refunded','closedThenSuccessful','priceChanged','offline','activationPending','creditPending'];
export function makeBillingController() {
  return createPaymentController(createDevelopmentPaymentAdapter(scenario&&devScenarios.includes(scenario)?scenario:'successful'));
}
export type BillingController=ReturnType<typeof makeBillingController>;
type Props={locale:Locale;entry:'pricing'|'recharge';wallet:WalletBalance;activeMonthly:boolean;onClose:()=>void;controller:BillingController;shortfall?:WalletShortfall;onBackRequest?:(back:()=>void)=>void};

export function BillingFlow({locale,entry,wallet,activeMonthly,onClose,controller,shortfall,onBackRequest}:Props) {
  const c=billingCopy[locale], {width,fontScale}=useWindowDimensions();
  const f=languageFonts(locale), strong={fontFamily:f.strong}, regular={fontFamily:f.regular};
  const reducedMotion=useReducedMotion();
  const [confirmLeave,setConfirmLeave]=useState(false);
  const [closing,setClosing]=useState(false);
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
  const attemptStarted=useRef(false);
  const inProgress=(payment.status==='ready'&&attemptStarted.current&&!payment.issue)||payment.status==='creatingOrder'||payment.status==='paymentOpened'||(payment.status==='processing'&&!payment.outcome);
  const hasTrackedPayment=payment.status!=='ready';
  const quote=kind==='monthly'?activeMonthly?null:developmentMonthlyQuote():input.ok?developmentWalletQuote(input.paise):null;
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
    onClose();
  };
  const back=()=>{
    if(closing)return;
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
    ready:inProgress?c.checking:payment.issue==='quoteChanged'?c.quoteChanged:payment.issue==='offline'?c.offline:c.paymentOff,
    creatingOrder:c.creatingOrder,paymentOpened:c.paymentOpened,processing:outcome?.confirmedAmountPaise!=null?(outcomeKind==='monthly'?c.activationPending:c.creditPending):c.checking,
    successful:outcomeKind==='wallet'?c.successfulWallet:c.successfulMonthly,
    failed:c.failed,cancelled:unresolved?c.pending:c.cancelled,pending:c.pending,expired:c.expired,unknown:c.unknown,refunded:c.refunded,
  })[status];
  const title=stage==='pricing'?c.plans:stage==='recharge'?c.recharge:stage==='terms'
    ?(kind==='monthly'?c.monthly:c.wallet)+' · '+c.terms:stage==='outcome'?c.statusTitle:c.review;
  const canRetry=stage==='outcome'&&status==='failed'&&payment.retrySafe;
  const illustration=inProgress||status==='ready'?'processing':status==='successful'?'successful':status==='refunded'?'refunded'
    :unresolved?'pending':status==='cancelled'?'cancelled':'failed';
  const backToReview=()=>setStage('review');
  const amountConfirmed=outcome?.confirmedAmountPaise;
  const note=status==='refunded'?c.refundedBody:status==='cancelled'&&outcome?.noPayment?c.cancelledBody:
    unresolved&&!inProgress?c.pendingBody:status==='expired'?c.expiredBody:status==='failed'?c.failureBody:null;
  const outcomeActions=stage!=='outcome'||inProgress?null:unresolved?<PrimaryButton label={c.check} onPress={()=>void checkStatus()} disabled={checking} {...actionProps}/>:canRetry?<ActionButton variant="danger" label={c.retry} onPress={()=>{void controller.reset().then(backToReview);}} {...actionProps}/>
    :status==='cancelled'?null:<PrimaryButton testID={status==='successful'||status==='refunded'?'billing-done':undefined} label={status==='successful'||status==='refunded'?c.done:c.goToReview}
      onPress={status==='successful'||status==='refunded'?finish:status==='expired'||status==='ready'?backToReview:back} {...actionProps}/>;
  const rechargeAction=hasTrackedPayment&&!payment.retrySafe?<SecondaryButton label={c.check} onPress={()=>{setReviewFrom('recharge');setStage('outcome');void checkStatus();}} {...actionProps}/>
       :<PrimaryButton label={c.next} testID="billing-continue" disabled={!dev||!input.ok} onPress={()=>{setTouched(true);if(input.ok)review('wallet','recharge');}} {...actionProps}/>;
  const confirmation=confirmLeave?<Animated.View style={[s.confirmShade,{opacity:dialogMotion}]} accessibilityViewIsModal role="alertdialog" aria-modal aria-label={c.leaveTitle}>
    <Animated.View style={[s.confirmCard,{transform:[{translateY:dialogMotion.interpolate({inputRange:[0,1],outputRange:[8,0]})},
      {scale:dialogMotion.interpolate({inputRange:[0,1],outputRange:[.98,1]})}]}]} testID="billing-confirm-leave">
      <Text accessibilityRole="header" ref={confirmHeading} style={[s.heading,strong]}>{c.leaveTitle}</Text>
      <Text style={[s.secondary,regular]}>{unresolved||inProgress?c.leavePending:c.leaveBody}</Text>
      <PrimaryButton label={c.keepOpen} testID="billing-keep-open" disabled={dialogClosing||closing} onPress={keepOpen} {...actionProps}/>
      <SecondaryButton label={c.leave} testID="billing-leave" disabled={dialogClosing||closing} onPress={finish} {...actionProps}/>
    </Animated.View>
  </Animated.View>:undefined;
  const ratio=fontScale>1.22?0.74:locale==='en'&&width>=390?0.56:0.65;
  return <AppBottomSheet locale={locale} title={title} closeLabel={c.back} backHeader onClose={back}
    fullScreen={stage==='terms'||(stage==='pricing'&&expanded)} hideTitle={stage==='outcome'} onDismissRequest={passiveDismiss} overlay={confirmation}
    billingMotion={{closing,onClosed:closeAfterMotion,contentKey:stage==='outcome'?stage+':'+outcomeTitle:stage}}
    stableRatio={stage==='recharge'||stage==='review'||stage==='outcome' ? ratio : undefined} scrollKey={stage}
    footer={stage==='review'&&quote&&controller.enabled?<PrimaryButton testID="billing-pay"
      label={c.pay} disabled={unresolved} onPress={()=>void run()} {...actionProps}/>:stage==='recharge'?rechargeAction:outcomeActions}
    pricing={stage==='pricing'?{
      expanded,expand:()=>setExpanded(true),collapse:()=>setExpanded(false),collapseRatio:ratio,
    }:undefined}>
    {stage==='pricing'&&<PricingCards locale={locale} config={config} expanded={expanded} onExpand={()=>setExpanded(v=>!v)}
      onSelect={v=>{if(v==='monthly')review(v,'pricing');else{setKind(v);setStage('recharge');}}} onTerms={v=>terms(v,'pricing')}/>}
    {stage==='terms'&&<View testID="billing-terms" style={s.stack}>
      <Text style={[s.body,regular]}>{kind==='monthly'?c.planTerms:c.rechargeTerms}</Text>
      {kind==='wallet'&&config.minimumRechargePaise!=null&&<View style={s.policy}>
        {line(c.minimum,money(config.minimumRechargePaise))}
      </View>}
    </View>}
    {stage==='recharge'&&<View testID="wallet-recharge" style={s.stack}>
      {wallet.state==='confirmed'?line(c.available,money(wallet.balancePaise))
        :wallet.state==='loading'?<View style={s.balanceSkeleton}><LoadingMotion/><Text accessibilityLiveRegion="polite" style={[s.secondary,regular]}>{c.balanceLoading}</Text></View>:<Text accessibilityLiveRegion="polite" style={[s.secondary,regular]}>{wallet.state==='notEnabled'?c.disabledWallet:c.balanceMissing}</Text>}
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
            onChangeText={v=>{rawEdited.current=true;setRaw(v.replace(/^\s*(?:₹|INR)\s*/i,''));setPreset('custom');setTouched(true);}} onFocus={()=>setFieldFocused(true)} onBlur={()=>{setFieldFocused(false);if(raw.length)setTouched(true);}}/>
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

    </View>}
    {stage==='review'&&<View testID="billing-review" style={s.stack}>
      <Text style={[s.heading,strong]}>{kind==='wallet'?c.recharge:c.monthly}</Text>
      {quote&&<>
        {line(c.base,money(quote.basePaise))}
        {line(c.charges,money(quote.chargesPaise))}
        {line(c.total,money(quote.totalPaise),true)}
        {quote.source==='server'&&kind==='monthly'&&quote.validity&&line(c.validityLabel,quote.validity)}
        {quote.source==='server'&&kind==='monthly'&&quote.renewal&&line(c.renewal,quote.renewal==='oneTime'?c.oneTime:c.automatic)}
      </>}
      <Pressable accessibilityRole="button" style={s.terms} onPress={()=>terms(kind,'review')}>
        <Text style={[s.link,strong]}>{c.terms}</Text>
      </Pressable>
      {!quote&&<Text style={[s.body,regular]}>{activeMonthly&&kind==='monthly'?c.alreadyActive:c.paymentOff}</Text>}
    </View>}
    {stage==='outcome'&&<View testID="billing-outcome" style={s.outcome} accessibilityLiveRegion="polite">
      <View style={s.resultIntro}>
        <PaymentIllustration state={illustration} reducedMotion={reducedMotion||status==='ready'}/>
        <Text accessibilityRole="header" style={[s.result,strong,status==='failed'&&s.resultError]}>{outcomeTitle}</Text>
        {!!note&&status!=='refunded'&&<Text style={[s.resultNote,regular]}>{note}</Text>}
        </View>
      {(status==='successful'||status==='refunded')&&outcome&&<View>
        {outcome.walletCreditedPaise!=null
          ?line(c.credited,money(outcome.walletCreditedPaise),true)
          :amountConfirmed!=null&&line(c.total,money(amountConfirmed),true)}
        {outcome.walletBalancePaise!=null&&line(c.available,money(outcome.walletBalancePaise))}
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
  confirmShade:{...StyleSheet.absoluteFillObject,backgroundColor:'#17251E66',alignItems:'center',justifyContent:'center',padding:space.xl,zIndex:2},
  confirmCard:{width:'100%',maxWidth:332,backgroundColor:colors.canvas,borderRadius:radius.panel,padding:space.lg,gap:space.md},
  policy:{gap:space.sm,borderTopWidth:1,borderColor:colors.border,paddingTop:space.md},
  stack:{gap:space.md},fieldGroup:{gap:space.sm},shortfall:{backgroundColor:colors.primarySoft,borderRadius:radius.panel,padding:space.md,gap:space.sm},
  heading:{fontSize:16,lineHeight:22,color:colors.text},body:{...type.body,color:colors.text},
  secondary:{...type.caption,color:colors.secondary},
  label:{fontSize:15,lineHeight:22,color:colors.primary},selected:{color:colors.onPrimary},
  line:{flexDirection:'row',justifyContent:'space-between',gap:space.md,alignItems:'baseline',paddingVertical:space.xs},
  lineLabel:{...type.body,color:colors.secondary,flex:1},lineValue:{...type.body,color:colors.text,flexShrink:1,textAlign:'right',fontVariant:['tabular-nums']},
  total:{borderTopWidth:1,borderColor:colors.border,paddingTop:space.md},totalValue:{fontSize:20,lineHeight:26,color:colors.primary},
  field:{borderColor:colors.controlBorder,borderBottomWidth:2,flexDirection:'row',alignItems:'center',paddingHorizontal:space.sm},
  fieldFocus:{borderColor:colors.primary},
  fieldError:{borderColor:colors.danger},error:{...type.caption,color:colors.danger},
  input:{minHeight:56,flex:1,minWidth:0,outlineWidth:0,outlineColor:'transparent',outlineStyle:'solid',color:colors.text,fontSize:23,paddingVertical:space.sm,paddingLeft:space.sm,fontVariant:['tabular-nums']},
  prefix:{fontSize:22,color:colors.primary},presets:{flexDirection:'row',flexWrap:'wrap',gap:space.sm},
  preset:{minHeight:48,minWidth:50,flexGrow:1,alignItems:'center',justifyContent:'center',borderRadius:radius.control,borderWidth:1,
    borderColor:colors.controlBorder,backgroundColor:colors.surface,paddingHorizontal:space.sm,paddingVertical:space.xs},
  presetSelected:{backgroundColor:colors.primary,borderColor:colors.primary},press:{opacity:.78},
  terms:{minHeight:44,alignSelf:'flex-start',justifyContent:'center',paddingRight:space.md},
  link:{fontSize:13,lineHeight:20,color:colors.primary,textDecorationLine:'underline'},
  outcome:{gap:space.md},
  resultIntro:{gap:space.sm,alignItems:'center'},
  resultNote:{...type.caption,textAlign:'center',color:colors.secondary},
  balanceSkeleton:{minHeight:32,flexDirection:'row',alignItems:'center',gap:space.sm},
  result:{...type.headline,fontSize:24,lineHeight:30,color:colors.primary,textAlign:'center'},
  resultError:{color:colors.danger},
});
