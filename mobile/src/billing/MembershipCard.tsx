import { Image, StyleSheet, Text, View } from 'react-native';
import { languageFonts, type Locale } from '../onboarding/copy';
import { profileCopy } from '../profile/copy';
import { colors, radius, space, type } from '../ui/tokens';
import { billingCopy, billingLocale } from './copy';
import { formatInr, getBillingConfig } from './domain';
import { entitlementCopy } from './entitlement-copy';
import type { Membership } from '../profile/benefits';

export function MembershipCard({locale,status,expires,showAction=false,compact=false,testID="membership-face"}:{
  locale:Locale;status:Membership['status'];expires?:string;showAction?:boolean;compact?:boolean;testID?:string;
}) {
  const c=profileCopy[locale],f=languageFonts(locale), ec=entitlementCopy[locale];
  const muted=status==='paused'||status==='expired';
  const validDate=expires&&Number.isFinite(Date.parse(expires));
  const date=validDate?new Intl.DateTimeFormat(billingLocale[locale],{dateStyle:'medium',timeZone:'UTC'}).format(new Date(expires)):null;
  const price=formatInr(getBillingConfig().monthlyAmountPaise!,billingLocale[locale]);
  const secondary=status==='none'?price+' '+billingCopy[locale].perMonth:date?c[status==='expired'?'ended':'end']+' '+date:c[status];
  return <View testID={testID} style={[s.card,muted&&s.muted,compact&&s.compact]}>
    <Image source={muted?require('../../assets/profile/subscription-muted-foil.jpg'):require('../../assets/profile/subscription-foil.jpg')}
      resizeMode="cover" accessible={false} aria-hidden style={s.foil}/>
    <View style={s.header}>
      <Text maxFontSizeMultiplier={compact?1.2:undefined} style={s.brand}>SWABHIMAAN</Text>
      {status!=='none'&&<Text maxFontSizeMultiplier={compact?1.2:undefined} testID="membership-card-status" style={[s.state,{fontFamily:f.strong},muted&&s.mutedState]}>{c[status]}</Text>}
    </View>
    <View style={s.body}>
      <Text maxFontSizeMultiplier={compact?1.2:undefined} style={[s.title,compact&&s.compactTitle,{fontFamily:f.strong}]}>{c.membership}</Text>
      <Text maxFontSizeMultiplier={compact?1.2:undefined} testID="membership-card-dates" style={[s.detail,{fontFamily:f.regular}]}>{secondary}</Text>
    </View>
    {showAction&&<Text style={[s.action,{fontFamily:f.strong}]}>{status==='active'?c.subscriptionDetails:ec.seePlan}  ›</Text>}
  </View>;
}
const s=StyleSheet.create({
  card:{minHeight:148,backgroundColor:colors.membershipBase,borderWidth:1.5,borderColor:colors.membershipRim,borderRadius:radius.panel,padding:space.base,gap:space.md,justifyContent:'space-between',overflow:'hidden'},
  compact:{minHeight:0,flex:1,padding:space.md,gap:space.sm},
  muted:{backgroundColor:colors.expiredBase,borderColor:colors.expiredRim},
  header:{flexDirection:'row',flexWrap:'wrap',justifyContent:'space-between',alignItems:'center',gap:space.sm},
  brand:{...type.caption,fontFamily:'Manrope700',fontSize:11,letterSpacing:1.5,color:colors.mango},
  state:{...type.caption,color:colors.primarySoft},mutedState:{color:colors.onPrimary},
  body:{gap:space.xs},title:{...type.headline,fontSize:21,lineHeight:28,color:colors.onPrimary},
  compactTitle:{fontSize:17,lineHeight:24},
  detail:{...type.caption,color:colors.primarySoft},
  action:{...type.button,fontSize:13,lineHeight:20,color:colors.mango},
  foil:{...StyleSheet.absoluteFillObject,width:'100%',height:'100%',opacity:.55},
});
