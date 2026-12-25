import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useState } from 'react';
import { billingCopy } from '../billing/copy';
import { getBillingConfig } from '../billing/domain';
import { languageFonts, type Locale } from '../onboarding/copy';
import { AppBottomSheet } from '../ui/AppBottomSheet';
import { SecondaryButton } from '../ui/SecondaryButton';
import { colors, space, type } from '../ui/tokens';
import { type Benefits, type Transaction } from './benefits';
import { profileCopy } from './copy';
import { manageSheet as ui } from './manage-sheet-styles';

type SheetProps = {
  locale: Locale;
  account: Benefits | null;
  error: boolean;
  sample?: boolean;
  onRetry: () => void;
  onClose: () => void;
  onPricing: () => void;
};
const localeTags = {en:'en-IN',ta:'ta-IN',hi:'hi-IN'};

export function SubscriptionManagementSheet(props:SheetProps) {
  return <FinancialSheet {...props} kind="membership"/>;
}

export function WalletManagementSheet(props:SheetProps) {
  return <FinancialSheet {...props} kind="wallet"/>;
}

function FinancialSheet({locale,account,error,onRetry,onClose,onPricing,kind,sample=false}:SheetProps & {kind:'membership'|'wallet'}) {
  const [selected,setSelected]=useState<Transaction|null>(null);
  const c=profileCopy[locale], fonts=languageFonts(locale);
  const regular={fontFamily:fonts.regular}, strong={fontFamily:fonts.strong};
  const isWallet=kind==='wallet';
  const title=isWallet?c.wallet:c.subscription;
  const billing=billingCopy[locale];
  const billingConfig=getBillingConfig();
  const billingAvailable=billingConfig.source==='development';
  // Viewing an owner-approved display price is not a payment operation.
  const showPlans=!isWallet&&billingConfig.monthlyAmountPaise!=null;
  const showRecharge=isWallet&&billingAvailable;
  const dateFormat=new Intl.DateTimeFormat(localeTags[locale],{dateStyle:'medium',timeZone:'UTC'});
  const moneyFormat=new Intl.NumberFormat(localeTags[locale],{style:'currency',currency:'INR'});
  const date=(value:string)=>Number.isFinite(Date.parse(value))?dateFormat.format(new Date(value)):billing.unknownRenewal;
  const money=(paise:number)=>Number.isSafeInteger(paise)?moneyFormat.format(paise/100):billing.balanceMissing;
  const label=(text:string)=> <Text style={[ui.label,regular]}>{text}</Text>;
  const badge=(text:string,tone:'positive'|'pending'|'failed'|'neutral')=>
    <Text style={[ui.badge,strong,tone!=='neutral'&&ui[tone]]}>{text}</Text>;
  const plan=account?.membership;
  const wallet=account?.wallet;
  const entries=(account?.transactions??[]).filter(t=>isWallet?t.kind!=='subscription':t.kind==='subscription')
    .sort((a,b)=>b.at.localeCompare(a.at));

  const description=(entry:Transaction)=>entry.kind==='recharge'?c.walletTopUp:c[entry.kind];
  const transactionBadge=(entry:Transaction)=>badge(entry.status==='refunded'?billing.refunded:c[entry.status],
    entry.status==='successful'||entry.status==='refunded'?'positive':entry.status);
  return <AppBottomSheet locale={locale} title={selected?description(selected):title} closeLabel={billing.back}
    onClose={()=>selected?setSelected(null):onClose()} backHeader lockPassiveDismiss={!!selected}>
    {selected?<View testID="finance-transaction-detail" style={[ui.panel,styles.summary]}>
      {sample&&label(c.sampleHistory)}
      <Text style={[styles.amount,strong]}>{money(selected.amountPaise)}</Text>
      <View style={styles.detailStatus}>{transactionBadge(selected)}</View>
      {label(date(selected.at))}
      {selected.reference&&label(billing.reference+': '+selected.reference)}
    </View>:
    <View testID={isWallet?'wallet-sheet':'subscription-sheet'} accessibilityLanguage={locale} style={ui.content}>
      {error?<View accessibilityLiveRegion="polite" style={[ui.panel,styles.summary]}>
        <Text style={[ui.sectionTitle,strong]}>{c.failure}</Text>
        <SecondaryButton label={c.retry} onPress={onRetry} labelFontFamily={fonts.strong} accessibilityLanguage={locale}/>
      </View>:!account?<View accessibilityLabel={c.working} accessible style={ui.content}>
      <View style={[ui.panel,styles.skeletonPanel]}><View style={styles.skeletonLine}/><View style={[styles.skeletonLine,styles.skeletonAmount]}/></View>
      <View style={[ui.panel,styles.skeletonPanel]}><View style={styles.skeletonLine}/><View style={styles.skeletonLine}/></View>
    </View>:<>
        {isWallet&&wallet ? <View testID="wallet-summary" style={[ui.panel,styles.summary,wallet.enabled&&styles.walletSummary]}>
          {sample&&label(c.sampleBenefit)}
          {wallet.enabled?<View style={styles.balance}>

            {Number.isSafeInteger(wallet.availablePaise)&&wallet.availablePaise>=0
              ?<Text testID="wallet-balance" accessibilityLabel={billing.available+': '+money(wallet.availablePaise)} style={[styles.amount,strong]}>{money(wallet.availablePaise)}</Text>
              :<Text style={[ui.value,regular]}>{billing.balanceMissing}</Text>}
          </View>:<Text style={[ui.heading,strong]}>{c.walletInactive}</Text>}
          {plan?.status==='active'&&<View style={ui.divider}>
            <Text testID="wallet-membership-note" style={[ui.label,regular]}>{c.covered}</Text>
          </View>}
        </View>:plan&&<View testID="subscription-summary" style={[ui.panel,styles.summary,plan.status==='active'&&styles.activeSummary]}>
          {sample&&label(c.sampleBenefit)}
          {plan.status==='none'?<>
            <Text style={[ui.heading,strong]}>{c.none}</Text>
            {billingAvailable&&label(c.noPrice)}
          </>:<>
            <View style={ui.header}>
              <Text style={[ui.heading,styles.summaryTitle,strong]}>{c.membership}</Text>
              {badge(c[plan.status],plan.status==='active'?'positive':plan.status==='paused'?'pending':'neutral')}
            </View>
            {plan.expires&&<View style={[ui.divider,styles.dateRow]}>
              {label(plan.status==='expired'?c.ended:c.end)}
              <Text style={[ui.value,strong]}>{date(plan.expires)}</Text>
            </View>}
            {plan.status==='active'&&label(c.unlimited)}
            {label(billing.renewal+': '+(plan.renewal??billing.unknownRenewal))}
          </>}
        </View>}
        {(showPlans||showRecharge)&&<SecondaryButton testID="billing-entry"
          label={isWallet?billing.recharge:billing.plans} onPress={onPricing}
          labelFontFamily={fonts.strong} accessibilityLanguage={locale}/>}
        {!billingAvailable&&<Text testID="billing-unavailable" style={[ui.label,regular]}>{c.paymentsOff}</Text>}
        <View style={styles.history}>
          <Text accessibilityRole="header" style={[ui.sectionTitle,strong]}>{sample?c.sampleHistory:c.history}</Text>
          {entries.length ? <View style={[ui.panel,styles.ledger]}>
            {entries.map((entry,index)=><Pressable accessibilityRole="button" testID="finance-transaction" key={entry.id} onPress={()=>setSelected(entry)} style={({pressed})=>[styles.transaction,index>0&&styles.separator,pressed&&styles.pressed]}>
              <View style={styles.transactionLabel}>
                <Text style={[ui.value,strong]}>{entry.kind==='recharge'?c.walletTopUp:c[entry.kind]}</Text>
                {label(date(entry.at))}
              </View>
              <View style={styles.transactionValue}>
                <Text style={[ui.value,strong,styles.transactionAmount]}>{entry.kind==='recharge'&&entry.amountPaise>0?'+':''}{money(entry.amountPaise)}</Text>
                <View style={styles.transactionStatus}>
                  {transactionBadge(entry)}
                </View>
              </View>
            </Pressable>)}
          </View>:<View style={[ui.panel,styles.empty]} testID="finance-empty-history">
            <View aria-hidden style={styles.emptyIcon}>
              <View style={styles.iconLine}/><View style={styles.iconLine}/><View style={[styles.iconLine,{width:8}]}/>
            </View>
            <View style={styles.emptyText}>
              <Text style={[ui.sectionTitle,strong]}>{c.noTransactions}</Text>
              {label(isWallet?c.walletEmpty:c.subscriptionEmpty)}
            </View>
          </View>}
        </View>
      </>}
    </View>}
  </AppBottomSheet>;
}

const styles=StyleSheet.create({
  summary:{gap:space.sm},
  pressed:{opacity:.75},
  detailStatus:{alignSelf:'flex-start'},
  skeletonPanel:{gap:space.sm,minHeight:80},
  skeletonLine:{width:'48%',height:13,borderRadius:8,backgroundColor:colors.border},
  skeletonAmount:{height:34,width:'55%'},
  summaryTitle:{flex:1,minWidth:112},
  walletSummary:{backgroundColor:'#ECF5F0',borderColor:'#CBDFD2'},
  activeSummary:{backgroundColor:'#F2F7F2',borderColor:'#CBDFD2'},
  balance:{gap:space.xs},
  amount:{...type.headline,fontSize:34,lineHeight:43,color:colors.primary,fontVariant:['tabular-nums']},
  dateRow:{flexDirection:'row',flexWrap:'wrap',justifyContent:'space-between',alignItems:'center',gap:space.xs},
  history:{gap:space.sm},
  ledger:{paddingVertical:0},
  separator:{borderTopWidth:1,borderColor:colors.border},
  transaction:{flexDirection:'row',flexWrap:'wrap',justifyContent:'space-between',columnGap:space.md,rowGap:space.xs,paddingVertical:space.md},
  transactionLabel:{flex:1,minWidth:112,gap:space.xs},
  transactionValue:{marginLeft:'auto',maxWidth:'100%',alignItems:'flex-end',gap:space.xs},
  transactionAmount:{textAlign:'right',fontVariant:['tabular-nums']},
  transactionStatus:{alignItems:'flex-end'},
  empty:{flexDirection:'row',alignItems:'flex-start',gap:space.md},
  emptyText:{flex:1,minWidth:0,gap:space.xs},
  emptyIcon:{width:36,height:36,borderRadius:12,backgroundColor:colors.primarySoft,alignItems:'center',justifyContent:'center',gap:3},
  iconLine:{height:1.5,width:14,borderRadius:1,backgroundColor:colors.primary},
});
