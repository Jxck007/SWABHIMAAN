import { useEffect, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { WalletCoin } from '../billing/WalletCoin';
import { MembershipCard } from '../billing/MembershipCard';
import { entitlementCopy } from '../billing/entitlement-copy';
import type { Entitlements, PassState } from '../billing/entitlements';
import { billingCopy, billingLocale } from '../billing/copy';
import { reviewBillingCopy } from '../billing/review-copy';
import { getBillingConfig } from '../billing/domain';
import { spendReviewContact, type BillingScope } from '../billing/review-ledger';
import { languageFonts, type Locale } from '../onboarding/copy';
import { ProfileRewards } from '../rewards/ProfileRewards';
import { AppBottomSheet } from '../ui/AppBottomSheet';
import { PrimaryButton } from '../ui/PrimaryButton';
import { SecondaryButton } from '../ui/SecondaryButton';
import { colors, radius, space, type } from '../ui/tokens';
import { type Benefits, type Transaction } from './benefits';
import { profileCopy } from './copy';
import { nextContactLabel, type WalletSectionTarget } from './PassWalletSection';

export function MembershipWalletSheet({locale,target,scope='buyer',account,decision,pass,passUsedAt,error,sample,onRetry,onClose,onPricing,onRecharge}:{
  locale:Locale;target:WalletSectionTarget;scope?:BillingScope;account:Benefits|null;decision:Entitlements;pass:PassState;passUsedAt?:string;error:boolean;sample?:boolean;
  onRetry:()=>void;onClose:()=>void;onPricing:()=>void;onRecharge:()=>void;
}){
  const c=profileCopy[locale],ec=entitlementCopy[locale],rc=reviewBillingCopy[locale],billing=billingCopy[locale],f=languageFonts(locale);
  const strong={fontFamily:f.strong},regular={fontFamily:f.regular};
  const [selected,setSelected]=useState<Transaction|null>(null);
  const [contactFeedback,setContactFeedback]=useState<string|null>(null);
  const scroll=useRef<ScrollView>(null), [anchor,setAnchor]=useState<number|null>(null);
  useEffect(()=>{
    if(anchor==null||selected)return;
    const id=requestAnimationFrame(()=>scroll.current?.scrollTo({y:anchor,animated:false}));
    return()=>cancelAnimationFrame(id);
  },[anchor,selected]);
  const section=(name:string,id:string,key:WalletSectionTarget,children:React.ReactNode)=><View testID={id} style={s.section}
    onLayout={e=>{if(target===key)setAnchor(e.nativeEvent.layout.y);}}>
    <Text accessibilityRole="header" style={[s.heading,strong]}>{name}</Text>{children}
  </View>;
  const date=(value:string)=>Number.isFinite(Date.parse(value))
    ?new Intl.DateTimeFormat(billingLocale[locale],{dateStyle:'medium',timeZone:'UTC'}).format(new Date(value)):billing.unknownRenewal;
  const money=(n:number)=>Number.isSafeInteger(n)?new Intl.NumberFormat(billingLocale[locale],{style:'currency',currency:'INR'}).format(n/100):billing.balanceMissing;
  const balance=decision.coins==null?(account?.wallet.enabled?ec.balanceUnavailable:c.walletInactive):
    new Intl.NumberFormat(billingLocale[locale]).format(decision.coins)+' '+rc.coins;
  const entries=[...(account?.transactions??[]),...(pass==='used'?[{id:'used-pass-history',at:passUsedAt??''}]:[])].sort((a,b)=>b.at.localeCompare(a.at));
  const transactionName=(t:Transaction)=>t.kind==='recharge'?c.walletTopUp:c[t.kind];
  const state=(t:Transaction)=>t.status==='refunded'?billing.refunded:c[t.status];
  const sampleMode=getBillingConfig().source==='development';
  const primary=<PrimaryButton testID="billing-entry" label={decision.active?ec.addCoins:ec.seePlan} onPress={decision.active?onRecharge:onPricing} accessibilityLanguage={locale} labelFontFamily={f.strong}/>;
  return <AppBottomSheet locale={locale} title={selected?transactionName(selected):c.membershipAndWallet} closeLabel={billing.back}
    scrollRef={scroll} slide onClose={onClose} onBackStep={selected?()=>setSelected(null):undefined} backHeader lockPassiveDismiss={!!selected}
    footer={account&&!error&&!selected?primary:undefined}>
    {selected?<View testID="finance-transaction-detail" style={s.panel}>
      <Text style={[s.amount,strong]}>{money(selected.amountPaise)}</Text>
      <Text style={[s.text,regular]}>{state(selected)} · {date(selected.at)}</Text>
      {!!selected.reference&&<Text style={[s.text,regular]}>{billing.reference}: {selected.reference}</Text>}
      {sample&&<Text style={[s.caption,regular]}>{rc.reviewHistory}</Text>}
    </View>:<View testID="subscription-sheet" style={s.root}>
      {error?<View style={s.panel}><Text accessibilityLiveRegion="polite" style={[s.text,regular]}>{c.failure}</Text><SecondaryButton label={c.retry} onPress={onRetry}/></View>:
        !account?<View accessible accessibilityLabel={c.working} style={s.root}><View style={[s.placeholder,{height:148}]}/><View style={s.placeholder}/></View>:<>
        {section(c.membership,'subscription-summary','membership',<>
          <MembershipCard testID="membership-plan-display" locale={locale} status={decision.status} expires={account.membership.expires}/>
          <Text style={[s.text,regular]}>{c.unlimited}</Text>
          {account.membership.starts&&<Text style={[s.caption,regular]}>{date(account.membership.starts)} – {account.membership.expires?date(account.membership.expires):billing.unknownRenewal}</Text>}
        </>)}
        {section(c.wallet,'wallet-summary','wallet',<View style={s.panel} testID="wallet-sheet">
          <View style={s.balance}><WalletCoin size={40} testID="wallet-coin-balance"/><Text testID="wallet-balance" style={[s.amount,strong]}>{balance}</Text></View>
          <Text style={[s.text,regular]}>{rc.contact}</Text>
          {decision.active&&<Text testID="wallet-membership-note" style={[s.caption,regular]}>{c.covered}</Text>}
          <Text style={[s.caption,regular]}>{rc.oneWay}</Text>
          {sampleMode&&<SecondaryButton testID="wallet-demo-contact" label={rc.sample} onPress={()=>{const result=decision.active?'covered':pass==='available'?'pass':spendReviewContact(scope);setContactFeedback(result==='covered'?rc.covered:result==='spent'?rc.spent:result==='pass'?ec.nextPass:rc.insufficient);}} labelFontFamily={f.strong} accessibilityLanguage={locale}/>}
          {contactFeedback&&<Text accessibilityLiveRegion="polite" style={[s.caption,regular]}>{contactFeedback}</Text>}
          {!decision.active&&<SecondaryButton testID="wallet-add-coins" label={ec.addCoins} onPress={onRecharge} accessibilityLanguage={locale} labelFontFamily={f.strong}/>}
        </View>)}
        {pass==='available'&&section(ec.freePass,'pass-summary','pass',<>
          <ProfileRewards locale={locale} reward="available"/>
          {decision.pass==='saved'&&<Text style={[s.caption,regular]}>{ec.savedWhileActive}</Text>}
        </>)}
        <Text style={[s.text,regular]}>{nextContactLabel(locale,decision)}</Text>
        <View style={s.section}>
          <Text accessibilityRole="header" style={[s.heading,strong]}>{c.history}</Text>
          {entries.length?<View style={s.panel}>
            {entries.map((t,i)=>'kind' in t?<Pressable key={t.id} testID="finance-transaction" accessibilityRole="button" onPress={()=>setSelected(t)}
              accessibilityLabel={transactionName(t)+', '+money(t.amountPaise)+', '+date(t.at)+', '+state(t)} style={({pressed})=>[s.transaction,i>0&&s.separator,pressed&&s.pressed]}>
              <View style={s.transactionText}><Text style={[s.text,strong]}>{transactionName(t)}</Text><Text style={[s.caption,regular]}>{date(t.at)} · {state(t)}</Text></View>
              <Text style={[s.text,strong]}>{t.amountPaise>0&&t.kind==='recharge'?'+':''}{money(t.amountPaise)}</Text>
            </Pressable>:<View key={t.id} testID="used-pass-history" style={[s.transaction,i>0&&s.separator]}><Text style={[s.text,strong]}>{ec.usedPass}</Text>{t.at&&<Text style={[s.caption,regular]}>{date(t.at)}</Text>}</View>)}
          </View>:<View testID="finance-empty-history" style={s.panel}><Text style={[s.caption,regular]}>{c.noTransactions}</Text></View>}
        </View>
        {sampleMode?<Text style={[s.caption,regular]}>{rc.review}</Text>:<Text testID="billing-unavailable" style={[s.caption,regular]}>{c.paymentsOff}</Text>}
      </>}
    </View>}
  </AppBottomSheet>;
}
const s=StyleSheet.create({
  root:{gap:space.lg},section:{gap:space.md},heading:{...type.headline,fontSize:18,lineHeight:26,color:colors.text},
  panel:{backgroundColor:colors.surface,borderWidth:1,borderColor:colors.border,borderRadius:radius.panel,padding:space.base,gap:space.sm},
  balance:{flexDirection:'row',alignItems:'center',gap:space.md},
  amount:{...type.headline,color:colors.primary,fontSize:26,lineHeight:36,flexShrink:1},
  text:{...type.body,fontSize:14,lineHeight:21,color:colors.text,flexShrink:1},caption:{...type.caption,color:colors.secondary,flexShrink:1},
  transaction:{flexDirection:'row',flexWrap:'wrap',justifyContent:'space-between',alignItems:'center',gap:space.sm,minHeight:48,paddingVertical:space.sm},
  transactionText:{flexGrow:1,minWidth:110,flexShrink:1,gap:space.xs},separator:{borderTopWidth:1,borderColor:colors.border},
  pressed:{opacity:.75},placeholder:{minHeight:112,borderRadius:radius.panel,backgroundColor:colors.primarySoft},
});
