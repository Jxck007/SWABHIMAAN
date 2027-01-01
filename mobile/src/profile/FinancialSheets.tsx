import { type ThemeColors, radius, space, type } from '../ui/tokens';
import { ThemedText as Text, useThemedStyles } from '../ui/theme';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { checkoutCopy } from '../billing/checkout-copy';
import { entitlementCopy } from '../billing/entitlement-copy';
import type { Entitlements, PassState } from '../billing/entitlements';
import { billingCopy, billingLocale } from '../billing/copy';
import { reviewBillingCopy } from '../billing/review-copy';
import { coinsForPaise, getBillingConfig } from '../billing/domain';
import { spendReviewContact, type BillingScope } from '../billing/review-ledger';
import { coinBalance, CoinWalletCard } from '../cards/CoinWalletCard';
import { MembershipCard, membershipName } from '../cards/MembershipCard';
import { languageFonts, type Locale } from '../onboarding/copy';
import { ProfileRewards } from '../rewards/ProfileRewards';
import { rewardCopy } from '../rewards/reward-copy';
import { AppBottomSheet } from '../ui/AppBottomSheet';
import { Bone } from '../ui/Skeleton';
import { PrimaryButton } from '../ui/PrimaryButton';
import { SecondaryButton } from '../ui/SecondaryButton';
import { SettingsItem, SettingsItemGroup } from '../ui/SettingsItem';
import { type Benefits, type Transaction } from './benefits';
import { profileCopy } from './copy';
import { benefitWords } from './EntitlementTile';
import { nextContactLabel, PrimaryCard } from './PassWalletSection';
import { type WalletSectionTarget } from './pass-layout';

type Screen=WalletSectionTarget|'overview'|'history'|{transaction:Transaction};
export type PassesTarget=WalletSectionTarget|'overview';

/** Passes & wallet: one sheet that steps between the overview, each card and its history. */
export function MembershipWalletSheet({locale,target,scope='buyer',account,decision,pass,passUsedAt,error,sample,onRetry,onClose,onPricing,onRecharge}:{
  locale:Locale;target:PassesTarget;scope?:BillingScope;account:Benefits|null;decision:Entitlements;pass:PassState;passUsedAt?:string;error:boolean;sample?:boolean;
  onRetry:()=>void;onClose:()=>void;onPricing:()=>void;onRecharge:()=>void;
}){
  const s = useThemedStyles(createS);
  const c=profileCopy[locale],k=checkoutCopy[locale],ec=entitlementCopy[locale],rc=reviewBillingCopy[locale],billing=billingCopy[locale],f=languageFonts(locale);
  const strong={fontFamily:f.strong},regular={fontFamily:f.regular};
  const [stack,setStack]=useState<Screen[]>([target]);
  const [contactFeedback,setContactFeedback]=useState<string|null>(null);
  const screen=stack[stack.length-1],go=(next:Screen)=>{setContactFeedback(null);setStack(now=>[...now,next]);};
  const selected=typeof screen==='object'?screen.transaction:null;
  const date=(value:string)=>Number.isFinite(Date.parse(value))
    ?new Intl.DateTimeFormat(billingLocale[locale],{dateStyle:'medium',timeZone:'UTC'}).format(new Date(value)):billing.unknownRenewal;
  const money=(n:number)=>Number.isSafeInteger(n)?new Intl.NumberFormat(billingLocale[locale],{style:'currency',currency:'INR'}).format(n/100):billing.balanceMissing;
  const transactionName=(t:Transaction)=>t.kind==='recharge'?c.walletTopUp:c[t.kind];
  const state=(t:Transaction)=>t.status==='refunded'?billing.refunded:c[t.status];
  const sampleMode=getBillingConfig().source==='development';
  const expires=account?.membership.expires,walletOn=!!account?.wallet.enabled||decision.walletPaise!=null;
  const text=(value:string,testID?:string)=><Text testID={testID} style={[s.text,regular]}>{value}</Text>;
  const caption=(value:string,testID?:string)=><Text testID={testID} style={[s.caption,regular]}>{value}</Text>;

  const history=(kinds?:Transaction['kind'][])=>{
    const entries=[...(account?.transactions??[]).filter(t=>!kinds||kinds.includes(t.kind)),...(!kinds&&pass==='used'?[{id:'used-voucher',at:passUsedAt??''}]:[])]
      .sort((a,b)=>b.at.localeCompare(a.at));
    if(!entries.length)return <View testID="finance-empty-history" style={s.panel}>{caption(c.noTransactions)}</View>;
    return <View style={[s.panel,s.ledger]}>{entries.map((t,i)=>{
      const row=({pressed}:{pressed:boolean})=>[s.transaction,i>0&&s.separator,pressed&&s.pressed];
      if(!('kind' in t))return <Pressable key={t.id} testID="used-pass-history" accessibilityRole="button" accessibilityLanguage={locale} onPress={()=>go('pass')} style={row}>
        <View style={s.transactionText}><Text style={[s.text,strong]}>{ec.usedVoucher}</Text>{!!t.at&&caption(date(t.at))}</View></Pressable>;
      return <Pressable key={t.id} testID="finance-transaction" accessibilityRole="button" accessibilityLanguage={locale} onPress={()=>go({transaction:t})}
        accessibilityLabel={[transactionName(t),money(t.amountPaise),date(t.at),state(t)].join(', ')} style={row}>
        <View style={s.transactionText}><Text style={[s.text,strong]}>{transactionName(t)}</Text>{caption([date(t.at),state(t),t.coinsUsedPaise?coinBalance(locale,coinsForPaise(t.coinsUsedPaise)):''].filter(Boolean).join(' · '))}</View>
        <Text style={[s.text,strong]}>{t.amountPaise>0&&t.kind==='recharge'?'+':''}{money(t.amountPaise)}</Text>
      </Pressable>;
    })}</View>;
  };
  const section=(title:string,body:React.ReactNode)=><View style={s.section}><Text accessibilityRole="header" aria-level={3} style={[s.heading,strong]}>{title}</Text>{body}</View>;
  const demo=sampleMode?caption(rc.review):caption(c.paymentsOff,'billing-unavailable');

  /** The benefit in use is the one large card; the rest are rows, so each part has a single way in. */
  const overview=()=>{
    const main=decision.active?'membership':decision.pass==='ready'?'pass':'wallet',held={locale,decision,expires,walletOn};
    const words=(kind:WalletSectionTarget)=>benefitWords(kind,held);
    const membershipRow=<SettingsItem testID="passes-manage-membership" locale={locale} icon="credit-card" title={k.membership}
      description={decision.status==='none'?billing.monthlyCopy:words('membership').detail} onPress={decision.status==='none'?onPricing:()=>go('membership')}/>;
    const voucherRow=decision.pass==='none'
      ?decision.way==='verify'?<SettingsItem testID="passes-voucher-locked" locale={locale} icon="ticket" title={ec.voucher} description={k.lockedVoucher} status={k.locked}/>:null
      :<SettingsItem testID="passes-pass" locale={locale} icon="ticket" title={ec.voucher} description={ec.oneContact}
        status={decision.pass==='used'?k.used:decision.pass==='saved'?k.saved:k.ready} onPress={()=>go('pass')}/>;
    const walletRow=<SettingsItem testID="passes-wallet" locale={locale} icon="plus-circle" title={words('wallet').title} description={words('wallet').detail} onPress={()=>go('wallet')}/>;
    const both=decision.active&&(decision.pass==='saved'||decision.coinState==='saved');
    return <View testID="passes-overview" style={s.root}>
      {main==='wallet'?<CoinWalletCard testID="passes-wallet-card" locale={locale} coins={decision.coins} enabled={walletOn} onAdd={onRecharge}/>
        :<Pressable testID={main==='membership'?'passes-membership':'passes-pass-card'} accessibilityRole="button" accessibilityLanguage={locale}
          accessibilityLabel={words(main).title+', '+words(main).detail} onPress={()=>go(main)} style={({pressed})=>pressed&&s.pressed}>
          <PrimaryCard kind={main} locale={locale} decision={decision} expires={expires}/></Pressable>}
      {text(decision.way==='membership'?k.nextIncluded:decision.way==='verify'?k.verifyShort:nextContactLabel(locale,decision),'passes-next')}
      {section(both?k.savedGroup:k.passesGroup,<SettingsItemGroup>
        {main!=='membership'&&membershipRow}{main!=='pass'&&voucherRow}{main!=='wallet'&&walletRow}
        <SettingsItem testID="passes-history" locale={locale} icon="clock" title={c.history} description={k.historyNote} onPress={()=>go('history')}/>
      </SettingsItemGroup>)}
      {both&&caption(ec.bothSaved)}{demo}
    </View>;
  };
  const membership=()=><View testID="subscription-summary" style={s.root}>
    <MembershipCard testID="membership-plan-display" locale={locale} status={decision.status} expires={expires} period={decision.period}/>
    {text(c.unlimited)}
    {!!account?.membership.starts&&caption(date(account.membership.starts)+' – '+(expires?date(expires):billing.unknownRenewal))}
    {section(c.history,history(['subscription']))}{demo}
  </View>;
  const wallet=()=><View testID="wallet-summary" style={s.root}>
    <CoinWalletCard testID="wallet-sheet" locale={locale} coins={decision.coins} enabled={walletOn} onAdd={onRecharge}/>
    {decision.active?caption(c.covered,'wallet-membership-note'):text(nextContactLabel(locale,decision))}
    {!walletOn&&caption(c.walletConfirm)}
    {caption(rc.oneWay)}
    {sampleMode&&<SecondaryButton testID="wallet-demo-contact" label={rc.sample} onPress={()=>{const result=decision.active?'covered':pass==='available'?'voucher':spendReviewContact(scope);setContactFeedback(result==='covered'?rc.covered:result==='spent'?rc.spent:result==='voucher'?ec.nextVoucher:rc.insufficient);}} labelFontFamily={f.strong} accessibilityLanguage={locale}/>}
    {contactFeedback&&<Text accessibilityLiveRegion="polite" style={[s.caption,regular]}>{contactFeedback}</Text>}
    {section(c.history,history(['recharge','contact']))}{demo}
  </View>;
  const voucher=()=><View testID="pass-summary" style={s.root}>
    <ProfileRewards locale={locale} state={pass==='used'?'used':decision.pass==='saved'?'saved':'ready'}/>
    {pass==='used'?!!passUsedAt&&caption(ec.usedVoucher+' · '+date(passUsedAt)):text(rewardCopy[locale].terms)}
    {decision.pass==='saved'&&caption(ec.savedWhileActive)}
  </View>;
  const detail=(t:Transaction)=><View testID="finance-transaction-detail" style={s.panel}>
    <Text style={[s.amount,strong]}>{money(t.amountPaise)}</Text>
    {text(state(t)+' · '+date(t.at))}
    {t.kind==='subscription'&&!!t.period&&text(membershipName(locale,t.period))}
    {!!t.coinsUsedPaise&&text(k.coinsUsed+': '+coinBalance(locale,coinsForPaise(t.coinsUsedPaise)),'transaction-coins')}
    {!!t.reference&&text(billing.reference+': '+t.reference)}
    {sample&&caption(rc.reviewHistory)}
  </View>;
  const title=selected?transactionName(selected):{overview:c.membershipAndWallet,membership:k.membership,wallet:c.wallet,pass:ec.voucher,history:c.history}[screen as Exclude<Screen,object>];
  const plan=screen==='membership'&&account&&!error&&!decision.active;
  return <AppBottomSheet locale={locale} title={title} closeLabel={billing.back} slide onClose={onClose} backHeader lockPassiveDismiss={!!selected}
    scrollKey={selected?'transaction':String(screen)} onBackStep={stack.length>1?()=>{setContactFeedback(null);setStack(now=>now.slice(0,-1));}:undefined}
    footer={plan?<PrimaryButton testID="billing-entry" label={ec.seePlan} onPress={onPricing} accessibilityLanguage={locale} labelFontFamily={f.strong}/>:undefined}>
    <View testID="subscription-sheet" accessibilityLanguage={locale}>
      {error?<View accessibilityLiveRegion="polite" style={s.panel}>{text(c.failure)}<SecondaryButton label={c.retry} onPress={onRetry} labelFontFamily={f.strong} accessibilityLanguage={locale}/></View>
      :!account?<View accessible accessibilityLabel={c.working} style={s.root}><Bone width="100%" height={190} round={radius.panel}/><Bone width="100%" height={88} round={radius.panel} order={1}/></View>
      :selected?detail(selected):screen==='overview'?overview():screen==='membership'?membership():screen==='wallet'?wallet():screen==='pass'?voucher():history()}
    </View>
  </AppBottomSheet>;
}
const createS=(colors: ThemeColors) => StyleSheet.create({
  root:{gap:space.base},section:{gap:space.md},heading:{...type.headline,fontSize:17,lineHeight:26,color:colors.text},
  panel:{backgroundColor:colors.surface,borderWidth:1,borderColor:colors.border,borderRadius:radius.panel,padding:space.base,gap:space.sm},ledger:{paddingVertical:0,gap:0},
  amount:{...type.headline,color:colors.primary,fontSize:26,lineHeight:36,flexShrink:1},
  text:{...type.body,fontSize:15,lineHeight:23,color:colors.text,flexShrink:1},caption:{...type.caption,color:colors.secondary,flexShrink:1},
  transaction:{flexDirection:'row',flexWrap:'wrap',justifyContent:'space-between',alignItems:'center',gap:space.sm,minHeight:56,paddingVertical:space.md},
  transactionText:{flexGrow:1,minWidth:110,flexShrink:1,gap:2},separator:{borderTopWidth:1,borderColor:colors.border},
  pressed:{opacity:.8},
});
