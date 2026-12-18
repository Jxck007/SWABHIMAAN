import { useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { languageFonts, type Locale } from '../onboarding/copy';
import { colors, radius, space } from '../ui/tokens';
import { billingCopy, billingLocale } from './copy';
import { formatInr, type BillingConfig, type PaymentKind } from './domain';

type CardsProps={locale:Locale;config:BillingConfig;expanded:boolean;onExpand:()=>void;onSelect:(kind:PaymentKind)=>void;onTerms:(kind:PaymentKind)=>void};
export function PricingCards({locale,config,expanded,onExpand,onSelect,onTerms}:CardsProps) {
  const c=billingCopy[locale], {width,fontScale}=useWindowDimensions();
  const [focused,setFocused]=useState<string|null>(null);
  const focus=(id:string)=>({onBlur:()=>setFocused(null),onFocus:(e:{target:unknown})=>{
    const target=e.target as {matches?:(selector:string)=>boolean}|null;
    if(Platform.OS!=='web'||target?.matches?.(':focus-visible'))setFocused(id);
  }});
  const stacked=width<315||fontScale>1.22;
  const f=languageFonts(locale), regular={fontFamily:f.regular}, strong={fontFamily:f.strong};
  const money=(n:number)=>formatInr(n,billingLocale[locale]);
  const terms=(
    label:string,kind:PaymentKind,monthly:boolean
  )=><Pressable testID={'pricing-terms-'+kind} accessibilityRole="button" accessibilityLabel={label+' · '+c.terms}
    style={({pressed})=>[s.terms,pressed&&s.press,focused===kind+'-terms'&&s.focus]} {...focus(kind+'-terms')} onPress={()=>onTerms(kind)}>
      <Text style={[s.small,regular,monthly&&s.onDark]}>{label} · <Text style={s.underlined}>{c.terms}</Text></Text>
    </Pressable>;
  return <View testID="pricing-content" accessibilityLanguage={locale}>
    <View style={[s.deck,stacked&&s.stacked]}>
      {(['monthly','wallet'] as const).map(kind=>{
        const monthly=kind==='monthly';
        const min=config.minimumRechargePaise;
        return <View key={kind} testID={'pricing-card-'+kind} style={[s.card,monthly?s.monthly:s.wallet,!monthly&&!stacked&&s.lower]}>
          <View pointerEvents="none" accessible={false} aria-hidden style={s.art}>
            <View style={[s.arc,monthly?s.arcDark:s.arcLight]}/><View style={[s.arc,s.arcInner,monthly?s.arcDark:s.arcLight]}/>
          </View>
          <Text accessibilityRole="header" style={[s.plan,strong,monthly&&s.onDark]}>{monthly?c.monthly:c.wallet}</Text>
          <Text style={[s.price,strong,monthly&&s.onDark]}>{monthly
            ? config.monthlyAmountPaise==null?c.pricingMissing:money(config.monthlyAmountPaise)
            : min==null?c.walletPay:money(min)}</Text>
          {config.source==='development'&&<Text style={[s.unit,regular,monthly&&s.softDark]}>{monthly?c.testMonthly:c.testMinimum}</Text>}
          <Text style={[s.benefit,regular,monthly&&s.softDark]}>{monthly?c.monthlyCopy:c.walletCopy}</Text>
          <View style={s.cardActions}>
            <Pressable testID={'pricing-'+kind} accessibilityRole="button" onPress={()=>onSelect(kind)}
              style={({pressed})=>[s.cta,monthly?s.subscribe:s.recharge,pressed&&s.press,focused===kind&&s.focus]} {...focus(kind)}>
              <Text style={[s.ctaText,strong]}>{monthly?c.subscribe:c.recharge}</Text>
            </Pressable>
            {terms(monthly?c.validity:min==null?c.wallet:c.minShort+' '+money(min),kind,monthly)}
          </View>
        </View>;
      })}
    </View>
    <Pressable testID="pricing-compare" accessibilityRole="button" accessibilityState={{expanded}} aria-expanded={expanded}
      onPress={onExpand} style={({pressed})=>[s.compare,pressed&&s.press,focused==='compare'&&s.focus]} {...focus('compare')}>
      <View aria-hidden style={[s.chevron,expanded&&s.down]}/><Text style={[s.compareText,regular]}>{expanded?c.collapse:c.compare}</Text>
    </Pressable>
    {expanded&&<View testID="pricing-comparison" style={s.table}>
      {[[c.features,c.shortMonthly,c.wallet],[c.contacts,c.covered,c.fromBalance],
        [c.payment,c.monthlyPurchase,c.rechargeBalance],[c.validityLabel,c.validity,c.walletValidity]].map((row,i)=>
        <View key={row[0]} style={[s.row,i>0&&s.rowBorder]}>
          {row.map((value,j)=><Text key={j} accessibilityRole={i===0?'header':undefined}
            accessibilityLabel={i&&j?[row[0],j===1?c.shortMonthly:c.wallet,value].join(', '):undefined}
            style={[s.cell,j===0&&s.featureCell,j===1&&s.tint,i===0||j===0?strong:regular,i===0&&s.tableHeading]}>{value}</Text>)}
        </View>)}
    </View>}
  </View>;
}

const s=StyleSheet.create({
  deck:{flexDirection:'row',alignItems:'stretch',gap:space.sm},
  stacked:{flexDirection:'column'},
  card:{flex:1,minWidth:0,overflow:'hidden',borderRadius:radius.panel,borderWidth:1,paddingTop:space.md,paddingHorizontal:space.md},
  monthly:{backgroundColor:colors.primary,borderColor:colors.primary},
  wallet:{backgroundColor:colors.primarySoft,borderColor:colors.border},
  lower:{marginTop:9,flex:.92},
  art:{position:'absolute',right:0,top:0,width:55,height:48,overflow:'hidden'},
  arc:{position:'absolute',borderWidth:1,width:76,height:76,right:-31,top:-44,borderRadius:38},
  arcInner:{width:56,height:56,right:-19,top:-30,borderRadius:28},
  arcDark:{borderColor:'#FFFFFF38'},arcLight:{borderColor:'#18543C24'},
  plan:{fontSize:13,lineHeight:19,color:colors.text},
  price:{fontSize:25,lineHeight:30,color:colors.primary,marginTop:space.sm,fontVariant:['tabular-nums']},
  benefit:{fontSize:13,lineHeight:18,color:colors.secondary,marginTop:space.xs,marginBottom:space.sm},
  unit:{fontSize:12,lineHeight:16,color:colors.secondary},
  onDark:{color:colors.onPrimary},softDark:{color:colors.primarySoft},
  cardActions:{marginTop:'auto'},
  cta:{minHeight:48,borderRadius:radius.control,borderWidth:1,paddingVertical:space.sm,paddingHorizontal:space.xs,alignItems:'center',justifyContent:'center'},
  subscribe:{backgroundColor:colors.surface,borderColor:colors.surface},
  recharge:{backgroundColor:colors.primarySoft,borderColor:colors.primary},
  ctaText:{fontSize:15,lineHeight:21,textAlign:'center',color:colors.primary,flexShrink:1},
  focus:{outlineColor:colors.focus,outlineWidth:2,outlineOffset:2,outlineStyle:'solid' as const},
  press:{opacity:.76},terms:{minHeight:48,justifyContent:'center'},
  small:{fontSize:12,lineHeight:16,color:colors.secondary,textAlign:'center'},
  underlined:{textDecorationLine:'underline'},
  compare:{alignSelf:'center',alignItems:'center',justifyContent:'center',flexDirection:'column',gap:space.xs,minHeight:48,marginTop:space.lg,paddingHorizontal:space.md},
  compareText:{fontSize:13,lineHeight:18,color:colors.secondary},
  chevron:{width:8,height:8,borderTopWidth:1.5,borderLeftWidth:1.5,borderColor:colors.secondary,transform:[{rotate:'45deg'}],marginTop:4},
  down:{transform:[{rotate:'225deg'}],marginTop:-3},
  table:{borderWidth:1,borderColor:colors.border,borderRadius:radius.control,overflow:'hidden',backgroundColor:colors.surface,marginTop:space.sm},
  row:{flexDirection:'row',alignItems:'stretch'},rowBorder:{borderTopWidth:1,borderColor:colors.border},
  cell:{flex:1,minWidth:0,paddingVertical:space.md,paddingHorizontal:space.sm,fontSize:13,lineHeight:19,color:colors.text},
  featureCell:{flex:1.09},tint:{backgroundColor:colors.primarySoft},tableHeading:{fontSize:13,color:colors.primary},
});
