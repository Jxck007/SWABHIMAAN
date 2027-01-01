import { type ThemeColors, lightColors, radius, space, type } from '../ui/tokens';
import { useEffect, useRef, useState } from 'react';
import { Animated, Platform, Pressable, StyleSheet, View } from 'react-native';
import { checkoutCopy } from '../billing/checkout-copy';
import { entitlementCopy } from '../billing/entitlement-copy';
import type { Entitlements } from '../billing/entitlements';
import { reviewBillingCopy } from '../billing/review-copy';
import { CoinWalletCard } from '../cards/CoinWalletCard';
import { MembershipCard } from '../cards/MembershipCard';
import { VoucherCard } from '../cards/VoucherCard';
import { Emblem } from '../cards/CardPlate';
import { languageFonts, type Locale } from '../onboarding/copy';
import { StatusPill } from '../ui/SettingsItem';
import { Bone } from '../ui/Skeleton';
import { SecondaryButton } from '../ui/SecondaryButton';
import { ThemedText as Text, useTheme, useThemedStyles, useTextScale } from '../ui/theme';
import { useNarrow } from '../ui/useNarrow';
import { useReducedMotion } from '../ui/useReducedMotion';
import type { Benefits } from './benefits';
import { profileCopy } from './copy';
import { benefitWords, EntitlementTile, miniCard } from './EntitlementTile';
import { arrangeBenefits, walletTilesStack, type WalletSectionTarget } from './pass-layout';

const controlId={membership:'profile-membership',wallet:'profile-wallet',pass:'profile-pass'} as const;

export function nextContactLabel(locale:Locale,value:Entitlements){
  const ec=entitlementCopy[locale];
  return {membership:ec.nextMembership,ticket:ec.nextVoucher,coins:ec.nextCoins,plans:ec.nextPlans,verify:ec.nextVerify}[value.way];
}

/** The card that pays for the next contact, full size, or nothing when none can. */
export function PrimaryCard({kind,locale,decision,expires,onAdd}:{kind:WalletSectionTarget;locale:Locale;decision:Entitlements;expires?:string;onAdd?:()=>void}){
  if(kind==='membership')return <MembershipCard locale={locale} status={decision.status} expires={expires} period={decision.period}/>;
  if(kind==='pass')return <VoucherCard locale={locale} state={decision.pass==='saved'?'saved':decision.pass==='used'?'used':'ready'}/>;
  return <CoinWalletCard locale={locale} coins={decision.coins} onAdd={onAdd}/>;
}

export function PassWalletSection({locale,account,decision,error,onRetry,onOpen,onPlans,sample}:{
  locale:Locale;account:Benefits|null;decision:Entitlements;error:boolean;sample:boolean;
  onRetry:()=>void;onOpen:(target:WalletSectionTarget|'overview')=>void;onPlans:()=>void;
}){
  const c=profileCopy[locale],k=checkoutCopy[locale],ec=entitlementCopy[locale],rc=reviewBillingCopy[locale],f=languageFonts(locale);
  const fontScale=useTextScale(),narrow=useNarrow(),[contentWidth,setContentWidth]=useState(0);
  const reduced=useReducedMotion(),anim=useRef(new Animated.Value(1)).current,ready=!!account;
  const s=useThemedStyles(createSheet, locale),{scheme}=useTheme();
  useEffect(()=>{
    // Once, when the account first arrives; balance changes do not replay it.
    if(reduced||!ready){anim.setValue(1);return;}
    anim.setValue(0);const a=Animated.timing(anim,{toValue:1,duration:180,useNativeDriver:Platform.OS!=='web'});a.start();return()=>a.stop();
  },[ready,reduced,anim]);
  const walletOn=!!account?.wallet.enabled||decision.walletPaise!=null,expires=account?.membership.expires;
  const {primary,tiles}=arrangeBenefits(decision,walletOn?'on':'off');
  const row=walletTilesStack(contentWidth,fontScale,locale,tiles.length),held={locale,decision,expires,walletOn};
  const lockedPill=<StatusPill locale={locale} label={k.locked}/>;
  const text=(value:string,strong=false,style?:object)=><Text style={[s.text,{fontFamily:strong?f.strong:f.regular},style]}>{value}</Text>;
  const spoken=(kind:WalletSectionTarget)=>{const words=benefitWords(kind,held);return [words.title,kind==='pass'?ec.oneContact:'',words.detail].filter(Boolean).join(', ');};
  return <View testID="profile-primary-card" onLayout={e=>setContentWidth(e.nativeEvent.layout.width)} style={s.root}>
    <View style={s.head}>
      <Text accessibilityRole="header" aria-level={2} style={[s.heading,narrow&&s.headingNarrow,{fontFamily:f.strong}]}>{c.membershipAndWallet}</Text>
      {ready&&!error&&<Pressable testID="profile-passes" accessibilityRole="button" accessibilityLanguage={locale} accessibilityLabel={ec.manage+', '+c.membershipAndWallet}
        onPress={()=>onOpen('overview')} style={({pressed})=>[s.manage,pressed&&s.pressed]}><Text style={[s.manageText,{fontFamily:f.strong}]}>{ec.manage}</Text></Pressable>}
    </View>
    {error?<View accessibilityLiveRegion="polite" style={s.panel}>{text(c.failure)}<SecondaryButton label={c.retry} onPress={onRetry} labelFontFamily={f.strong} accessibilityLanguage={locale}/></View>:!account?
      <View testID="profile-benefit-skeleton" accessible accessibilityLabel={c.working} style={s.root}>
        <Bone width="100%" height={Math.max(160,contentWidth/1.6)} round={radius.panel}/><Bone width="100%" height={88} round={radius.panel} order={1}/>
      </View>:
      <Animated.View style={[s.root,{opacity:anim}]}>
        {primary?<Pressable testID={controlId[primary]} accessibilityRole="button" accessibilityLanguage={locale} accessibilityLabel={spoken(primary)}
          onPress={()=>onOpen(primary)} style={({pressed})=>pressed&&s.pressed}><PrimaryCard kind={primary} {...held}/></Pressable>
        :decision.way==='verify'?<View testID="next-contact" accessible accessibilityLanguage={locale} style={[s.panel,s.action]}>
          {/* A state, not a second Verify: the checks start only from the account card. */}
          <View style={scheme==='dark'&&s.emblemPlate}><Emblem height={narrow?36:44}/></View><View style={s.fill}>{text(ec.voucher,true)}{text(k.lockedVoucher,false,s.caption)}{narrow&&locale!=='en'&&<View style={s.pillBelow}>{lockedPill}</View>}</View>{!(narrow&&locale!=='en')&&lockedPill}
        </View>
        :<View testID="profile-plan-action" style={s.panel}>
          <View style={s.action}>
            <View aria-hidden accessibilityElementsHidden importantForAccessibility="no-hide-descendants">{miniCard('membership',held,locale==='en'&&fontScale<=1.22?112:88)}</View>
            <View style={s.fill}>{text(c.membership,true)}{text(benefitWords('membership',held).detail,false,s.caption)}</View>
          </View>
          <SecondaryButton testID="profile-see-plan" label={ec.seePlan} onPress={onPlans} labelFontFamily={f.strong} accessibilityLanguage={locale}/>
        </View>}
        {tiles.length>0&&<View style={[s.tiles,row&&s.stack]}>{tiles.map(kind=><EntitlementTile key={kind} testID={controlId[kind]} kind={kind} row={row} {...held} onPress={()=>onOpen(kind)}/>)}</View>}
        {decision.way!=='verify'&&<Text testID="next-contact" style={[s.text,{fontFamily:f.regular}]}>{nextContactLabel(locale,decision)}</Text>}
        {sample&&text(rc.review,false,s.caption)}
      </Animated.View>}
  </View>;
}
const createSheet=(colors: ThemeColors) => StyleSheet.create({
  root:{gap:space.md},head:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',columnGap:space.md},
  heading:{...type.headline,fontSize:20,lineHeight:30,color:colors.text,flex:1,minWidth:0},
  pillBelow:{alignSelf:'flex-start',marginTop:space.xs},headingNarrow:{fontSize:18,lineHeight:26},
  manage:{minHeight:48,minWidth:48,maxWidth:'45%',justifyContent:'center'},manageText:{...type.button,fontSize:15,color:colors.primary,textDecorationLine:'underline'},
  panel:{borderRadius:radius.panel,borderWidth:1,borderColor:colors.border,backgroundColor:colors.surface,padding:space.md,gap:space.md},
  action:{flexDirection:'row',alignItems:'center',gap:space.md,minHeight:72},fill:{flex:1,minWidth:0,gap:2},
  tiles:{flexDirection:'row',alignItems:'stretch',gap:space.md},stack:{flexDirection:'column'},
  text:{...type.body,fontSize:15,lineHeight:22,color:colors.text,flexShrink:1},
  // Size only: the family comes from the language (a Latin family here showed Tamil as empty boxes).
  caption:{fontSize:type.caption.fontSize,lineHeight:type.caption.lineHeight,color:colors.secondary},
  // The emblem's green trunk needs its own light ground in the dark theme.
  emblemPlate:{backgroundColor:lightColors.canvas,borderRadius:radius.control,padding:space.xs},
  pressed:{opacity:.85},
});
