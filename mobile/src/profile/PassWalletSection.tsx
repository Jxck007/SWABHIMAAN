import { useEffect, useRef, useState } from 'react';
import { Animated, Image, Platform, Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { WalletCoin } from '../billing/WalletCoin';
import { MembershipCard } from '../billing/MembershipCard';
import { entitlementCopy } from '../billing/entitlement-copy';
import type { Entitlements } from '../billing/entitlements';
import { billingLocale } from '../billing/copy';
import { reviewBillingCopy } from '../billing/review-copy';
import { languageFonts, type Locale } from '../onboarding/copy';
import { SecondaryButton } from '../ui/SecondaryButton';
import { colors, radius, space, type } from '../ui/tokens';
import { useReducedMotion } from '../ui/useReducedMotion';
import type { Benefits } from './benefits';
import { profileCopy } from './copy';
import { voucherArt } from '../rewards/reward-art';
import { walletTilesStack } from './pass-layout';

export type WalletSectionTarget='membership'|'wallet'|'pass';

export function nextContactLabel(locale:Locale,value:Entitlements){
  const ec=entitlementCopy[locale];
  return {membership:ec.nextMembership,ticket:ec.nextPass,coins:ec.nextCoins,plans:ec.nextPlans,verify:ec.nextVerify}[value.way];
}
export function PassWalletSection({locale,account,decision,error,onRetry,onOpen,onVerify,sample}:{
  locale:Locale;account:Benefits|null;decision:Entitlements;error:boolean;sample:boolean;
  onRetry:()=>void;onOpen:(target:WalletSectionTarget)=>void;onVerify:()=>void;
}){
  const c=profileCopy[locale],ec=entitlementCopy[locale],rc=reviewBillingCopy[locale],f=languageFonts(locale);
  const {fontScale}=useWindowDimensions(),[contentWidth,setContentWidth]=useState(0);
  const reduced=useReducedMotion(),anim=useRef(new Animated.Value(1)).current;
  useEffect(()=>{
    if(reduced||!account){anim.setValue(1);return;}
    anim.setValue(0);const a=Animated.timing(anim,{toValue:1,duration:180,useNativeDriver:Platform.OS!=='web'});a.start();return()=>a.stop();
  // Run once when the initial account arrives, not on balance updates.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  },[!!account,reduced,anim]);
  const showPass=decision.pass==='ready'||decision.pass==='saved';
  const stack=walletTilesStack(contentWidth,fontScale,locale);
  const number=(n:number)=>new Intl.NumberFormat(billingLocale[locale]).format(n);
  const balance=decision.coins==null?(account?.wallet.enabled?ec.balanceUnavailable:c.walletInactive):number(decision.coins)+' '+rc.coins;
  const coinState={unknown:account?.wallet.enabled?ec.balanceUnavailable:c.walletConfirm,saved:ec.saved,afterPass:ec.afterPass,ready:ec.ready,shortfall:ec.shortfall(number(decision.missingCoins??0)),empty:ec.addCoins}[decision.coinState];
  const button=(id:string,label:string,target:WalletSectionTarget,body:React.ReactNode,tile=false)=><Pressable testID={id} accessibilityRole="button" accessibilityLanguage={locale} accessibilityLabel={label} onPress={()=>onOpen(target)} style={({pressed})=>[tile&&s.tile,pressed&&s.pressed]}>{body}</Pressable>;
  return <View testID="profile-primary-card" onLayout={e=>setContentWidth(e.nativeEvent.layout.width)} style={s.root}>
    <Text accessibilityRole="header" style={[s.heading,{fontFamily:f.strong}]}>{c.membershipAndWallet}</Text>
    {error?<View style={s.tile}><Text style={[s.text,{fontFamily:f.regular}]}>{c.failure}</Text><SecondaryButton label={c.retry} onPress={onRetry}/></View>:!account?
      <View testID="profile-benefit-skeleton" accessible accessibilityLabel={c.working} style={s.root}>
        <View style={[s.skeleton,{height:148}]}/><View style={[s.row,stack&&s.stack]}><View style={s.skeleton}/><View style={s.skeleton}/></View>
      </View>:
      <Animated.View style={[s.root,{opacity:anim}]}>
        {button('profile-membership',[c.membership,decision.status==='none'?ec.seePlan:c[decision.status],account.membership.expires].filter(Boolean).join(', '),'membership',
          <MembershipCard locale={locale} status={decision.status} expires={account.membership.expires} showAction/>)}
        <View style={[s.row,stack&&s.stack]}>
          {button('profile-wallet',balance+', '+coinState,'wallet',<>
            <WalletCoin size={40} testID="benefit-card-wallet-coin"/>
            <Text testID="benefit-card-wallet-coins" style={[s.value,{fontFamily:f.strong}]}>{balance}</Text>
            <Text style={[s.caption,{fontFamily:f.regular}]}>{coinState}</Text>
          </>,true)}
          {showPass&&button('profile-pass',ec.freePass+', '+ec.oneContact+', '+(decision.pass==='saved'?ec.saved:ec.ready),'pass',<>
            <Image testID="profile-voucher" accessible={false} aria-hidden source={voucherArt[locale]} resizeMode="contain" style={s.ticket}/>
            <Text style={[s.value,{fontFamily:f.strong}]}>{ec.oneContact}</Text>
            <Text style={[s.caption,{fontFamily:f.regular}]}>{decision.pass==='saved'?ec.saved:ec.ready}</Text>
          </>,true)}
        </View>
        {decision.way==='verify'?<Pressable testID="next-contact" accessibilityRole="button" onPress={onVerify} style={s.verify}><Text style={[s.text,{fontFamily:f.strong}]}>{nextContactLabel(locale,decision)}  ›</Text></Pressable>:
          <Text testID="next-contact" style={[s.text,{fontFamily:f.regular}]}>{nextContactLabel(locale,decision)}</Text>}
        {sample&&<Text style={[s.caption,{fontFamily:f.regular}]}>{rc.review}</Text>}
      </Animated.View>}
  </View>;
}
const s=StyleSheet.create({
  root:{gap:space.md},heading:{...type.headline,fontSize:20,lineHeight:28,color:colors.text},
  row:{flexDirection:'row',gap:space.md},stack:{flexDirection:'column'},
  tile:{minHeight:112,minWidth:0,flex:1,borderRadius:radius.panel,borderWidth:1,borderColor:colors.border,backgroundColor:colors.surface,padding:space.md,gap:space.xs,justifyContent:'center'},
  skeleton:{minHeight:112,flex:1,borderRadius:radius.panel,backgroundColor:colors.primarySoft},
  value:{...type.headline,fontSize:20,lineHeight:28,color:colors.primary,flexShrink:1},
  caption:{...type.caption,color:colors.secondary,flexShrink:1},text:{...type.body,fontSize:14,lineHeight:22,color:colors.text},
  pressed:{opacity:.82},verify:{minHeight:48,justifyContent:'center'},
  ticket:{width:64,height:40},
});
