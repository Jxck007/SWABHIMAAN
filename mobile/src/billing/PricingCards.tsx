import { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Platform, Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { languageFonts, type Locale } from '../onboarding/copy';
import { useReducedMotion } from '../ui/useReducedMotion';
import { colors, radius, space } from '../ui/tokens';
import { WalletCoin } from './WalletCoin';
import { reviewBillingCopy } from './review-copy';
import { billingCopy, billingLocale } from './copy';
import { contactCoinPackPaise, coinsForPaise, formatInr, type BillingConfig, type PaymentKind } from './domain';

type CardsProps={locale:Locale;config:BillingConfig;expanded:boolean;onlyMonthly?:boolean;onExpand:()=>void;onSelect:(kind:PaymentKind)=>void;onTerms:(kind:PaymentKind)=>void};
export function PricingCards({locale,config,expanded,onlyMonthly=false,onExpand,onSelect,onTerms}:CardsProps) {
  const reduced=useReducedMotion();
  const tableMotion=useRef(new Animated.Value(expanded?1:0)).current;
  const [retainTable,setRetainTable]=useState(expanded);
  useEffect(()=>{
    if(expanded)setRetainTable(true);
    if(reduced){tableMotion.setValue(expanded?1:0);if(!expanded)setRetainTable(false);return;}
    const fade=Animated.timing(tableMotion,{toValue:expanded?1:0,duration:expanded?250:220,
      easing:Easing.out(Easing.cubic),useNativeDriver:Platform.OS!=='web'});
    fade.start(({finished})=>{if(finished&&!expanded)setRetainTable(false);});
    return ()=>fade.stop();
  },[expanded,reduced,tableMotion]);
  const rc=reviewBillingCopy[locale];
  const c=billingCopy[locale], {width,fontScale}=useWindowDimensions();
  const [focused,setFocused]=useState<string|null>(null);
  const focus=(id:string)=>({onBlur:()=>setFocused(null),onFocus:(e:{target:unknown})=>{
    const target=e.target as {matches?:(selector:string)=>boolean}|null;
    if(Platform.OS!=='web'||target?.matches?.(':focus-visible'))setFocused(id);
  }});
  // Tamil words are too long for two narrow cards side by side.
  const stacked=width<(locale==='ta'?380:315)||fontScale>1.22;
  const f=languageFonts(locale), regular={fontFamily:f.regular}, strong={fontFamily:f.strong};
  const money=(n:number)=>formatInr(n,billingLocale[locale]);
  const terms=(kind:PaymentKind,monthly:boolean)=><Pressable testID={'pricing-terms-'+kind}
    accessibilityRole="button" accessibilityLabel={(monthly?c.monthly:c.wallet)+' · '+c.terms}
    style={({pressed})=>[s.terms,pressed&&s.press,focused===kind+'-terms'&&s.focus]} {...focus(kind+'-terms')} onPress={()=>onTerms(kind)}>
      <Text style={[s.small,s.underlined,regular,monthly&&s.onDark]}>{c.terms}</Text>
    </Pressable>;
  return <View testID="pricing-content" accessibilityLanguage={locale}>
    <View style={[s.deck,(stacked||onlyMonthly)&&s.stacked]}>
      {(onlyMonthly?(['monthly'] as const):(['monthly','wallet'] as const)).map(kind=>{
        const monthly=kind==='monthly';
        
        return <View key={kind} testID={'pricing-card-'+kind} style={[s.card,monthly?s.monthly:s.wallet,onlyMonthly&&s.singleCard,!onlyMonthly&&s.cardFlex,!monthly&&!stacked&&!onlyMonthly&&s.lower]}>
          <View pointerEvents="none" accessible={false} aria-hidden style={s.art}>
            <View style={[s.arc,monthly?s.arcDark:s.arcLight]}/><View style={[s.arc,s.arcInner,monthly?s.arcDark:s.arcLight]}/>
          </View>
          <View style={s.planRow}><Text accessibilityRole="header" aria-level={3} style={[s.plan,strong,monthly&&s.onDark]}>{monthly?c.monthly:c.wallet}</Text></View>
          <View style={s.priceRow}>{!monthly&&<WalletCoin size={34} testID="wallet-coin-pricing"/>}<Text style={[s.price,!monthly&&s.walletPrice,strong,monthly&&s.onDark]}>{monthly
            ? config.monthlyAmountPaise==null?c.pricingMissing:money(config.monthlyAmountPaise)
            : money(contactCoinPackPaise)}</Text></View>
          {(monthly?config.monthlyAmountPaise!=null:true)&&<Text style={[s.unit,regular,monthly&&s.softDark]}>{monthly?c.perMonth:new Intl.NumberFormat(billingLocale[locale]).format(coinsForPaise(contactCoinPackPaise))+' '+rc.pack}</Text>}
          <Text style={[s.benefit,regular,monthly&&s.softDark]}>{monthly?c.monthlyCopy:rc.unlock}</Text>
          <View style={s.cardActions}>
            <Pressable testID={'pricing-'+kind} accessibilityRole="button" onPress={()=>onSelect(kind)}
              style={({pressed})=>[s.cta,monthly?s.subscribe:s.recharge,pressed&&s.press,focused===kind&&s.focus]} {...focus(kind)}>
              <Text style={[s.ctaText,strong]}>{monthly?c.subscribe:c.recharge}</Text>
            </Pressable>
            {terms(kind,monthly)}
          </View>
        </View>;
      })}
    </View>
    {!onlyMonthly&&<Pressable testID="pricing-compare" accessibilityRole="button" accessibilityState={{expanded}} aria-expanded={expanded}
      onPress={onExpand} style={({pressed})=>[s.compare,expanded&&s.compareExpanded,pressed&&s.press,focused==='compare'&&s.focus]} {...focus('compare')}>
      <View aria-hidden style={[s.chevron,expanded&&s.down]}/><Text style={[s.compareText,regular]}>{expanded?c.collapse:c.compare}</Text>
    </Pressable>}
    {!onlyMonthly&&(expanded||retainTable)&&<Animated.View testID="pricing-comparison" aria-hidden={!expanded}
      importantForAccessibility={expanded?'auto':'no-hide-descendants'} pointerEvents={expanded?'auto':'none'}
      style={[s.table,{opacity:tableMotion,transform:[{translateY:tableMotion.interpolate({inputRange:[0,1],outputRange:[6,0]})}]}]}>
      {[[c.features,c.shortMonthly,c.wallet],[c.contacts,c.covered,rc.contact],
        [c.payment,c.monthlyPurchase,c.rechargeBalance]].map((row,i)=>
        <View key={row[0]} style={[s.row,i>0&&s.rowBorder]}>
          {row.map((value,j)=><Text key={j} accessibilityRole={i===0?'header':undefined}
            accessibilityLabel={i&&j?[row[0],j===1?c.shortMonthly:c.wallet,value].join(', '):undefined}
            style={[s.cell,j===0&&s.featureCell,j===1&&s.tint,i===0||j===0?strong:regular,i===0&&s.tableHeading]}>{value}</Text>)}
        </View>)}
    </Animated.View>}
  </View>;
}

const s=StyleSheet.create({
  deck:{flexDirection:'row',alignItems:'stretch',gap:space.sm},
  stacked:{flexDirection:'column'},
  card:{minWidth:0,overflow:'hidden',borderRadius:radius.panel,borderWidth:1,paddingTop:space.md,paddingHorizontal:space.sm},
  cardFlex:{flex:1.08},
  monthly:{backgroundColor:colors.primary,borderColor:colors.primary},
  singleCard:{width:'100%',padding:space.lg,gap:space.xs},
  wallet:{backgroundColor:colors.primarySoft,borderColor:colors.border},
  lower:{marginTop:9,flex:.86},
  art:{position:'absolute',right:0,top:0,width:55,height:48,overflow:'hidden'},
  arc:{position:'absolute',borderWidth:1,width:76,height:76,right:-31,top:-44,borderRadius:38},
  arcInner:{width:56,height:56,right:-19,top:-30,borderRadius:28},
  arcDark:{borderColor:'#FFFFFF38'},arcLight:{borderColor:'#164A3124'},
  planRow:{flexDirection:'row',alignItems:'center',gap:4},
  plan:{flexShrink:1,fontSize:13,lineHeight:19,color:colors.text},
  priceRow:{flexDirection:'row',alignItems:'center',gap:4,marginTop:space.sm,minHeight:34},
  price:{flexShrink:1,fontSize:25,lineHeight:30,color:colors.primary,fontVariant:['tabular-nums']},
  walletPrice:{fontSize:24,lineHeight:30},
  benefit:{fontSize:13,lineHeight:19,color:colors.secondary,marginTop:space.xs,marginBottom:space.sm},
  unit:{fontSize:12,lineHeight:16,color:colors.secondary},
  onDark:{color:colors.onPrimary},softDark:{color:colors.primarySoft},
  cardActions:{marginTop:'auto'},
  cta:{minHeight:48,borderRadius:radius.control,borderWidth:1,paddingVertical:space.sm,paddingHorizontal:space.xs,alignItems:'center',justifyContent:'center'},
  subscribe:{backgroundColor:colors.surface,borderColor:colors.surface},
  recharge:{backgroundColor:colors.surface,borderColor:colors.primary},
  ctaText:{fontSize:15,lineHeight:21,textAlign:'center',color:colors.primary,flexShrink:1},
  focus:{outlineColor:colors.focus,outlineWidth:2,outlineOffset:2,outlineStyle:'solid' as const},
  press:{opacity:.76},terms:{minHeight:48,justifyContent:'center'},
  small:{fontSize:12,lineHeight:16,color:colors.secondary,textAlign:'center'},
  underlined:{textDecorationLine:'underline'},
  compare:{alignSelf:'center',alignItems:'center',justifyContent:'center',flexDirection:'column',gap:space.xs,minHeight:48,marginTop:space.lg,paddingHorizontal:space.md},
  compareExpanded:{alignSelf:'stretch',flexDirection:'row',justifyContent:'center',minHeight:44,marginTop:space.sm},
  compareText:{fontSize:13,lineHeight:18,color:colors.secondary},
  chevron:{width:8,height:8,borderTopWidth:1.5,borderLeftWidth:1.5,borderColor:colors.secondary,transform:[{rotate:'45deg'}],marginTop:4},
  down:{transform:[{rotate:'225deg'}],marginTop:-3},
  table:{borderWidth:1,borderColor:colors.border,borderRadius:radius.control,overflow:'hidden',backgroundColor:colors.surface,marginTop:space.sm},
  row:{flexDirection:'row',alignItems:'stretch'},rowBorder:{borderTopWidth:1,borderColor:colors.border},
  cell:{flex:1,minWidth:0,paddingVertical:space.md,paddingHorizontal:space.sm,fontSize:13,lineHeight:19,color:colors.text},
  featureCell:{flex:1.09},tint:{backgroundColor:colors.primarySoft},tableHeading:{fontSize:13,color:colors.primary},
});
