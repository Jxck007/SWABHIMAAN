import { type ThemeColors, radius, space, type } from '../ui/tokens';
import { appearanceColor, ThemedText as Text, useTheme, useThemedStyles, useTextScale } from '../ui/theme';
import type { ReactNode } from 'react';
import { Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import { ink } from '../cards/card-ink';
import { CoinAmount, CoinWalletCard, coinBalance } from '../cards/CoinWalletCard';
import { MembershipCard, membershipDetail, membershipName } from '../cards/MembershipCard';
import { VoucherCard } from '../cards/VoucherCard';
import { billingLocale } from '../billing/copy';
import { contactCoins } from '../billing/domain';
import { entitlementCopy } from '../billing/entitlement-copy';
import type { Entitlements } from '../billing/entitlements';
import { languageFonts, type Locale } from '../onboarding/copy';
import { useNarrow } from '../ui/useNarrow';
import { profileCopy } from './copy';
import type { WalletSectionTarget } from './pass-layout';

type Held={locale:Locale;decision:Entitlements;expires?:string;walletOn:boolean};

/** The words beside a small card, shared by its spoken label. */
export function benefitWords(kind:WalletSectionTarget,{locale,decision,expires,walletOn}:Held){
  const c=profileCopy[locale],ec=entitlementCopy[locale];
  const membershipWords=()=>{
    const status=decision.status==='none'?null:c[decision.status],detail=membershipDetail(locale,decision.status,expires);
    // “Expired on 12 Dec” already says that it ended.
    return decision.status==='expired'&&detail?detail:[status,detail].filter(Boolean).join(' · ');
  };
  if(kind==='membership')return {title:membershipName(locale,decision.period),detail:membershipWords()};
  if(kind==='pass')return {title:ec.voucher,detail:decision.pass==='saved'?ec.savedForLater:decision.pass==='used'?ec.used:ec.readyToUse};
  const more=new Intl.NumberFormat(billingLocale[locale]).format(decision.missingCoins??0);
  return {title:walletOn&&decision.coins!=null?coinBalance(locale,decision.coins):c.wallet,
    detail:{unknown:coinBalance(locale,null,walletOn),saved:ec.saved,afterPass:ec.afterVoucher,ready:ec.ready,shortfall:ec.shortfall(more),empty:ec.perContact(new Intl.NumberFormat(billingLocale[locale]).format(contactCoins))}[decision.coinState]};
}
export function miniCard(kind:WalletSectionTarget,{locale,decision,expires}:Held,width?:number):ReactNode{
  if(kind==='membership')return <MembershipCard compact testID="mini-membership" locale={locale} status={decision.status} expires={expires} period={decision.period} width={width}/>;
  if(kind==='pass')return <VoucherCard compact testID="mini-voucher" locale={locale} state={decision.pass==='saved'?'saved':decision.pass==='used'?'used':'ready'} width={width}/>;
  return <CoinWalletCard compact testID="mini-wallet" locale={locale} coins={decision.coins} width={width}/>;
}

/** A small card and its state: one control that opens its own part of Passes & wallet. */
export function EntitlementTile({kind,row,onPress,testID,...held}:Held&{kind:WalletSectionTarget;row:boolean;onPress:()=>void;testID:string}){
  const s = useThemedStyles(createS), { colors } = useTheme();
  const f=languageFonts(held.locale),words=benefitWords(kind,held),fontScale=useTextScale(),narrow=useNarrow();
  // Long words stay whole: the picture gives way first.
  const card=fontScale>1.22?64:narrow?80:held.locale==='en'?112:88;
  return <Pressable testID={testID} accessibilityRole="button" accessibilityLanguage={held.locale} accessibilityLabel={words.title+', '+words.detail}
    onPress={onPress} style={({pressed})=>[s.tile,row?s.row:s.column,pressed&&s.pressed]}>
    <View aria-hidden accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={[s.card,row&&{width:card}]}>{miniCard(kind,held,row?card:undefined)}</View>
    <View style={row?s.rowText:s.text}>
      {kind==='wallet'&&held.walletOn&&held.decision.coins!=null?<CoinAmount locale={held.locale} coins={held.decision.coins} fontSize={26} wordSize={15} color={appearanceColor(colors, ink.green, 'text')}/>:<Text style={[s.title,{fontFamily:f.strong}]}>{words.title}</Text>}
      <Text style={[s.detail,{fontFamily:f.regular}]}>{words.detail}</Text>
    </View>
    {row&&fontScale<=1.22&&<View aria-hidden style={s.chevron}/>}
  </Pressable>;
}
const createS=(colors: ThemeColors) => StyleSheet.create({
  tile:{borderRadius:radius.panel,borderWidth:1,borderColor:colors.border,backgroundColor:colors.surface,padding:space.sm,minHeight:88},
  column:{flex:1,minWidth:0,gap:space.sm},row:{flexDirection:'row',alignItems:'center',gap:space.md,paddingRight:space.base},
  card:{justifyContent:'center'},
  text:{gap:2,paddingHorizontal:space.xs,paddingBottom:space.xs},rowText:{flex:1,minWidth:0,gap:2},
  title:{...type.body,fontSize:15,lineHeight:22,color:colors.text},detail:{...type.caption,lineHeight:19,color:colors.secondary},
  chevron:{width:8,height:8,borderTopWidth:1.5,borderRightWidth:1.5,borderColor:colors.primary,transform:[{rotate:'45deg'}]},
  pressed:{backgroundColor:colors.primarySoft},
});
