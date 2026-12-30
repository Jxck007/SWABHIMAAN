import { Image, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { useState } from 'react';
import { WalletCoin } from '../billing/WalletCoin';
import { billingCopy } from '../billing/copy';
import { coinsForPaise, formatInr, getBillingConfig } from '../billing/domain';
import { languageFonts, type Locale } from '../onboarding/copy';
import { AppBottomSheet } from '../ui/AppBottomSheet';
import { SecondaryButton } from '../ui/SecondaryButton';
import { colors, radius, space, type } from '../ui/tokens';
import { type Benefits, type Transaction } from './benefits';
import { profileCopy } from './copy';
import { manageSheet as ui } from './manage-sheet-styles';
import { reviewBillingCopy } from '../billing/review-copy';
import { spendReviewContact, type BillingScope } from '../billing/review-ledger';
import { SproutIcon } from '../market/BuyerIcons';

type SheetProps = {
  locale: Locale;
  scope?: BillingScope;
  account: Benefits | null;
  error: boolean;
  sample?: boolean;
  onRetry: () => void;
  onClose: () => void;
  onPricing: () => void;
  onWallet?: () => void;
};
const localeTags = {en:'en-IN',ta:'ta-IN',hi:'hi-IN'};

export function SubscriptionManagementSheet(props:SheetProps) {
  return <FinancialSheet {...props} kind="membership"/>;
}

export function WalletManagementSheet(props:SheetProps) {
  return <FinancialSheet {...props} kind="wallet"/>;
}

function FinancialSheet({locale,scope='buyer',account,error,onRetry,onClose,onPricing,onWallet,kind,sample=false}:SheetProps & {kind:'membership'|'wallet'}) {
  const [selected,setSelected]=useState<Transaction|null>(null);
  const [focused,setFocused]=useState<string|null>(null);
  const c=profileCopy[locale], fonts=languageFonts(locale);
  const regular={fontFamily:fonts.regular}, strong={fontFamily:fonts.strong};
  const isWallet=kind==='wallet';
  const title=isWallet?c.wallet:c.membershipAndWallet;
  const billing=billingCopy[locale],rc=reviewBillingCopy[locale];
  const [contactFeedback,setContactFeedback]=useState<string|null>(null);
  const billingConfig=getBillingConfig();
  const billingAvailable=billingConfig.source==='development';
  // Viewing an owner-approved display price is not a payment operation.
  const showPlans=!isWallet&&billingConfig.monthlyAmountPaise!=null;
  // Viewing recharge options is read-only unless the gated development adapter is enabled.
  const showRecharge=isWallet;
  const walletSubtitle={en:'Add credits to unlock contacts',ta:'தொடர்பு திறக்க நாணயங்கள் சேர்க்கவும்',hi:'संपर्क खोलने के लिए क्रेडिट जोड़ें'}[locale];
  const dateFormat=new Intl.DateTimeFormat(localeTags[locale],{dateStyle:'medium',timeZone:'UTC'});
  const moneyFormat=new Intl.NumberFormat(localeTags[locale],{style:'currency',currency:'INR'});
  const date=(value:string)=>Number.isFinite(Date.parse(value))?dateFormat.format(new Date(value)):billing.unknownRenewal;
  const money=(paise:number)=>Number.isSafeInteger(paise)?moneyFormat.format(paise/100):billing.balanceMissing;
  const coinBalance=(paise:number)=>new Intl.NumberFormat(localeTags[locale]).format(coinsForPaise(paise))+' '+rc.coins;
  const label=(text:string)=> <Text style={[ui.label,regular]}>{text}</Text>;
  const badge=(text:string,tone:'positive'|'pending'|'failed'|'neutral')=>
    <Text style={[ui.badge,strong,tone!=='neutral'&&ui[tone]]}>{text}</Text>;
  const compactButton=(text:string,id:string,onPress:()=>void,foil=false,coin=false)=><Pressable testID={id} accessibilityRole="button" accessibilityLanguage={locale} accessibilityLabel={text} onPress={onPress}
    onFocus={event=>{if(Platform.OS!=='web'||!!(event.target as unknown as HTMLElement)?.matches?.(':focus-visible'))setFocused(id);}} onBlur={()=>setFocused(null)}
    style={({pressed})=>[foil?styles.foilButton:styles.compactButton,coin&&styles.coinButton,pressed&&styles.pressed,focused===id&&styles.focus]}>
      {coin&&<WalletCoin size={28} testID="wallet-coin-contact-unlock"/>}<Text style={[foil?styles.foilAction:styles.compactLabel,strong]}>{text}</Text>{foil&&<Text aria-hidden style={styles.foilGlyph}>›</Text>}
  </Pressable>;
  const section=(text:string)=><Text accessibilityRole="header" aria-level={3} style={[styles.section,strong]}>{text}</Text>;
  const plan=account?.membership;
  const wallet=account?.wallet;
  const entries=(account?.transactions??[]).filter(t=>isWallet?t.kind!=='subscription':t.kind==='subscription')
    .sort((a,b)=>b.at.localeCompare(a.at));

  const description=(entry:Transaction)=>entry.kind==='recharge'?c.walletTopUp:c[entry.kind];
  const transactionBadge=(entry:Transaction)=>badge(entry.status==='refunded'?billing.refunded:c[entry.status],
    entry.status==='successful'||entry.status==='refunded'?'positive':entry.status);
  return <AppBottomSheet locale={locale} title={selected?description(selected):title} closeLabel={billing.back}
    onClose={onClose} slide onBackStep={selected?()=>setSelected(null):undefined} backHeader lockPassiveDismiss={!!selected}>
    {selected?<View testID="finance-transaction-detail" style={[ui.panel,styles.summary]}>
      {(sample||selected.id.startsWith('review-'))&&label(rc.reviewHistory)}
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
      <View style={[ui.panel,styles.skeletonPanel,!isWallet&&styles.skeletonHero]}><View style={styles.skeletonLine}/><View style={[styles.skeletonLine,styles.skeletonAmount]}/><View style={[styles.skeletonLine,{width:'82%'}]}/><View style={[styles.skeletonLine,styles.skeletonAction]}/></View>
      {!isWallet&&<View style={[ui.panel,styles.skeletonPanel]}><View style={styles.skeletonLine}/><View style={styles.skeletonLine}/></View>}
      <View style={[ui.panel,styles.skeletonPanel]}><View style={styles.skeletonLine}/></View>
    </View>:<>
        {!isWallet&&plan&&showPlans&&<>
          {section(c.membership)}
          <View style={styles.planCard} testID="membership-plan-display">
            <Image source={require('../../assets/profile/subscription-foil.jpg')} accessible={false} aria-hidden resizeMode="cover" style={styles.planArt}/>
            <View style={styles.foilBrand}><Text style={styles.foilBrandText}>SWABHIMAAN</Text><SproutIcon color={colors.accent} size={19}/></View>
            <Text style={[styles.foilLabel,strong]}>{c.monthlyPlan}</Text>
            <View style={styles.planPriceRow}><Text style={[styles.planPrice,strong]}>{formatInr(billingConfig.monthlyAmountPaise!,localeTags[locale])}</Text><Text style={[styles.foilLabel,strong]}>{billing.perMonth}</Text></View>
            <Text style={[styles.foilBody,regular]}>{c.unlimited}</Text>
            {compactButton(c.viewPlan,'billing-entry',onPricing,true)}
          </View>
        </>}
        {isWallet&&wallet ? <View testID="wallet-summary" style={[ui.panel,styles.summary,wallet.enabled&&styles.walletSummary]}>
          {sample&&label(c.sampleBenefit)}
          {label(c.walletStatus)}
          {wallet.enabled||billingAvailable?<View style={styles.balance}>
            {Number.isSafeInteger(wallet.availablePaise)&&wallet.availablePaise>=0
              ?<View style={styles.coinBalance}><WalletCoin size={52} testID="wallet-coin-balance"/><View style={styles.coinMeta}><Text testID="wallet-balance" accessibilityLabel={billing.available+': '+coinBalance(wallet.availablePaise)} style={[styles.amount,strong,styles.coinAmount]}>{coinBalance(wallet.availablePaise)}</Text>{wallet.availablePaise===0&&label(walletSubtitle)}</View></View>
              :<Text style={[ui.value,regular]}>{billing.balanceMissing}</Text>}
          </View>:<><Text style={[ui.heading,strong]}>{c.walletInactive}</Text>{label(c.walletConfirm)}</>}
          {plan?.status==='active'&&<View style={ui.divider}>
            <Text testID="wallet-membership-note" style={[ui.label,regular]}>{c.covered}</Text>
          </View>}
          {label(rc.contact)}{label(rc.oneWay)}
          {billingAvailable&&<>{label(rc.review)}{compactButton(rc.sample,'wallet-demo-contact',()=>{const r=plan?.status==='active'?'covered':spendReviewContact(scope);setContactFeedback(r==='covered'?rc.covered:r==='spent'?rc.spent:rc.insufficient);},false,true)}{contactFeedback&&<Text accessibilityLiveRegion="polite" style={[ui.label,regular]}>{contactFeedback}</Text>}</>}
          {showRecharge&&compactButton(c.viewRecharge,'billing-entry',onPricing)}
          {!billingAvailable&&<Text testID="billing-unavailable" style={[ui.label,regular]}>{c.paymentsOff}</Text>}
        </View>:plan&&<View testID="subscription-summary" style={[ui.panel,styles.summary,plan.status==='active'&&styles.activeSummary]}>
          {sample&&label(c.sampleBenefit)}
          <View style={ui.header}>{label(c.membershipStatus)}
            {plan.status==='none'?<Text style={[ui.value,strong]}>{c.notActive}</Text>:badge(c[plan.status],plan.status==='active'?'positive':plan.status==='paused'?'pending':'neutral')}
          </View>
          {plan.status==='none'?<>
            <Text style={[ui.sectionTitle,strong]}>{c.none}</Text>
            {label(c.reviewTerms)}
          </>:<>
            <Text style={[ui.heading,strong]}>{c.membership}</Text>
            {plan.expires&&<View style={[ui.divider,styles.dateRow]}>
              {label(plan.status==='expired'?c.ended:c.end)}
              <Text style={[ui.value,strong]}>{date(plan.expires)}</Text>
            </View>}
            {plan.status==='active'&&label(c.unlimited)}
            {label(billing.renewal+': '+(plan.renewal??billing.unknownRenewal))}
          </>}
          {!billingAvailable&&<Text testID="billing-unavailable" style={[ui.label,regular]}>{c.paymentsOff}</Text>}
        </View>}
        {!isWallet&&wallet&&onWallet&&<>
          {section(c.wallet)}
          <View style={[ui.panel,styles.summary]} testID="membership-wallet-summary">
            {label(c.walletStatus)}
            <View style={styles.coinBalance}>
              <WalletCoin size={40} testID="wallet-coin-membership-balance"/>
              <View style={styles.coinMeta}>
                <Text style={[ui.heading,strong,styles.coinAmount]}>
                  {(wallet.enabled||billingAvailable)
                    ?(Number.isSafeInteger(wallet.availablePaise)&&wallet.availablePaise>=0?coinBalance(wallet.availablePaise):billing.balanceMissing)
                    :c.walletInactive}
                </Text>
                {(wallet.enabled||billingAvailable)&&wallet.availablePaise===0&&label(walletSubtitle)}
              </View>
            </View>
            {compactButton(c.viewWallet,'membership-view-wallet',onWallet)}
          </View>
        </>}
        <View style={styles.history}>
          {section(sample?c.sampleHistory:c.history)}
          {entries.length ? <View style={[ui.panel,styles.ledger]}>
            {entries.map((entry,index)=><Pressable accessibilityRole="button" testID="finance-transaction" key={entry.id} onPress={()=>setSelected(entry)} style={({pressed})=>[styles.transaction,index>0&&styles.separator,pressed&&styles.pressed]}>
              <View style={styles.transactionLabel}>
                <Text style={[ui.value,strong]}>{entry.kind==='recharge'?c.walletTopUp:c[entry.kind]}</Text>
                {label(date(entry.at))}{entry.id.startsWith('review-')&&label(rc.reviewHistory)}
              </View>
              <View style={styles.transactionValue}>
                <Text style={[ui.value,strong,styles.transactionAmount]}>{entry.kind==='recharge'&&entry.amountPaise>0?'+':''}{money(entry.amountPaise)}</Text>
                <View style={styles.transactionStatus}>
                  {transactionBadge(entry)}
                </View>
              </View>
            </Pressable>)}
          </View>:<View style={[ui.panel,styles.empty]} testID="finance-empty-history">{label(c.noTransactions)}</View>}
        </View>
      </>}
    </View>}
  </AppBottomSheet>;
}

const styles=StyleSheet.create({
  summary:{gap:space.sm},section:{...type.headline,fontSize:17,lineHeight:24,color:colors.text},
  planCard:{overflow:'hidden',borderRadius:radius.panel,backgroundColor:colors.membershipBase,padding:space.base,gap:space.sm},
  planArt:{...StyleSheet.absoluteFillObject,width:'100%',height:'100%'},
  foilBrand:{flexDirection:'row',justifyContent:'space-between',alignItems:'center',gap:space.sm,marginBottom:space.sm},
  foilBrandText:{...type.caption,fontFamily:'NotoSans600',fontSize:11,lineHeight:16,letterSpacing:1.15,color:'#EDF5CC'},
  foilLabel:{...type.caption,color:'#EDF5CC'},foilBody:{...type.caption,fontSize:13,lineHeight:19,color:'#F0F5E8'},
  planPriceRow:{flexDirection:'row',alignItems:'baseline',flexWrap:'wrap',gap:space.sm},planPrice:{...type.display,fontSize:29,lineHeight:36,color:colors.onPrimary,fontVariant:['tabular-nums']},
  foilButton:{minHeight:48,borderTopWidth:1,borderColor:'#FFFFFF40',flexDirection:'row',justifyContent:'space-between',alignItems:'center',gap:space.sm,paddingTop:space.xs},
  foilAction:{...type.button,fontSize:14,lineHeight:20,flex:1,color:'#F4D88F'},foilGlyph:{fontSize:22,lineHeight:24,color:'#F4D88F'},
  compactButton:{minHeight:48,alignSelf:'flex-start',maxWidth:'100%',paddingVertical:space.sm,paddingHorizontal:space.md,borderWidth:1,borderColor:colors.controlBorder,borderRadius:radius.control,backgroundColor:colors.surface,justifyContent:'center'},
  coinButton:{flexDirection:'row',alignItems:'center',gap:space.sm},
  coinBalance:{flexDirection:'row',alignItems:'center',gap:space.md,minWidth:0},coinMeta:{flex:1,minWidth:0,gap:2},coinAmount:{flexShrink:1},
  compactLabel:{...type.button,fontSize:14,lineHeight:20,color:colors.primary,flexShrink:1},focus:{outlineColor:colors.focus,outlineWidth:2,outlineOffset:2,outlineStyle:'solid'},
  pressed:{opacity:.75},
  detailStatus:{alignSelf:'flex-start'},
  skeletonPanel:{gap:space.sm,minHeight:56},
  skeletonHero:{minHeight:168,backgroundColor:colors.primarySoft},skeletonAction:{width:'62%',height:38,marginTop:space.xs},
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
  empty:{minHeight:56,justifyContent:'center'},
});
