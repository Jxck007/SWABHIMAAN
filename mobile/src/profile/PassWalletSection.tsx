import { type ThemeColors, radius, space, type } from '../ui/tokens';
import { useEffect, useRef, useState } from 'react';
import { Animated, Platform, Pressable, StyleSheet, View } from 'react-native';
import { entitlementCopy } from '../billing/entitlement-copy';
import type { Entitlements } from '../billing/entitlements';
import { CoinWalletCard } from '../cards/CoinWalletCard';
import { MembershipCard } from '../cards/MembershipCard';
import { VoucherCard } from '../cards/VoucherCard';
import { Emblem } from '../cards/CardPlate';
import { billingCopy } from '../billing/copy';
import { languageFonts, type Locale } from '../onboarding/copy';
import { Bone } from '../ui/Skeleton';
import { SecondaryButton } from '../ui/SecondaryButton';
import { ThemedText as Text, useThemedStyles } from '../ui/theme';
import { useNarrow } from '../ui/useNarrow';
import { useReducedMotion } from '../ui/useReducedMotion';
import type { Benefits } from './benefits';
import { profileCopy } from './copy';
import { benefitWords } from './EntitlementTile';
import { LockedVoucher } from './LockedVoucher';
import { MembershipBanner } from './MembershipBanner';
import { type WalletSectionTarget } from './pass-layout';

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

export function PassWalletSection({locale,account,decision,error,onRetry,onOpen,onPlans,onVerify,onRecharge,unchain=false,onUnchained}:{
  locale:Locale;account:Benefits|null;decision:Entitlements;error:boolean;sample?:boolean;
  onRetry:()=>void;onOpen:(target:WalletSectionTarget|'overview')=>void;onPlans:()=>void;onVerify:()=>void;onRecharge:()=>void;
  /** Play the chain break on the voucher once; onUnchained runs when it ends or is skipped. */ unchain?:boolean;onUnchained?:()=>void;
}){
  const c=profileCopy[locale],ec=entitlementCopy[locale],f=languageFonts(locale,Platform.OS==='web');
  const narrow=useNarrow(),[contentWidth,setContentWidth]=useState(0);
  const reduced=useReducedMotion(),anim=useRef(new Animated.Value(1)).current,ready=!!account;
  const s=useThemedStyles(createSheet, locale);
  useEffect(()=>{
    // Once, when the account first arrives; balance changes do not replay it.
    if(reduced||!ready){anim.setValue(1);return;}
    anim.setValue(0);const a=Animated.timing(anim,{toValue:1,duration:180,useNativeDriver:Platform.OS!=='web'});a.start();return()=>a.stop();
  },[ready,reduced,anim]);
  const walletOn=!!account?.wallet.enabled||decision.walletPaise!=null,expires=account?.membership.expires;
  const stackCoins=narrow&&locale!=='en';
  const held={locale,decision,expires,walletOn};
  // The voucher shows as one card until it is spent: ready, or saved while a membership pays.
  const voucherHeld=decision.pass==='ready'||decision.pass==='saved';
  // The language font goes last so a caption style can't swap it for a Latin-only face.
  const text=(value:string,strong=false,style?:object)=><Text style={[s.text,style,{fontFamily:strong?f.strong:f.regular}]}>{value}</Text>;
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
        {decision.pass==='none'&&decision.way==='verify'
          // Greyed, blurred and chained, until the account has earned its one pass. A second role never locks it again. The lock's toast links to the same combined Verify as the account card.
          ?<LockedVoucher locale={locale} width={contentWidth} onVerify={onVerify}/>
          :voucherHeld&&unchain
          // The first time the voucher is free, its chains break here once.
          ?<LockedVoucher locale={locale} width={contentWidth} breaking onBroken={onUnchained}/>
          :voucherHeld&&<Pressable testID={controlId.pass} accessibilityRole="button" accessibilityLanguage={locale} accessibilityLabel={spoken('pass')}
            onPress={()=>onOpen('pass')} style={({pressed})=>pressed&&s.pressed}><PrimaryCard kind="pass" {...held}/></Pressable>}
        <MembershipBanner locale={locale} decision={decision} expires={expires} onPress={()=>decision.active?onOpen('membership'):onPlans()}/>
        {walletOn&&<Pressable testID={controlId.wallet} accessibilityRole="button" accessibilityLanguage={locale}
          accessibilityLabel={benefitWords('wallet',held).title+', '+benefitWords('wallet',held).detail} onPress={()=>onOpen('wallet')}
          style={({pressed})=>[s.coinRow,stackCoins&&s.stackRow,pressed&&s.rowPressed]}>
          <Emblem gold height={30}/>
          <View style={s.fill}>{text(benefitWords('wallet',held).title,true)}{text(benefitWords('wallet',held).detail,false,s.caption)}</View>
          <Pressable testID="profile-add-coins" accessibilityRole="button" accessibilityLanguage={locale} accessibilityLabel={billingCopy[locale].recharge}
            onPress={onRecharge} style={({pressed})=>[s.addCoins,stackCoins&&s.addCoinsBelow,pressed&&s.addPressed]}>
            <Text style={[s.addText,{fontFamily:f.strong}]}>{billingCopy[locale].recharge}</Text>
          </Pressable>
        </Pressable>}
      </Animated.View>}
  </View>;
}
const createSheet=(colors: ThemeColors) => StyleSheet.create({
  root:{gap:space.md},head:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',columnGap:space.md},
  heading:{...type.headline,fontSize:20,lineHeight:30,color:colors.text,flex:1,minWidth:0},
  headingNarrow:{fontSize:18,lineHeight:26},
  manage:{minHeight:48,minWidth:48,maxWidth:'45%',justifyContent:'center'},manageText:{...type.button,fontSize:15,color:colors.primary,textDecorationLine:'underline'},
  panel:{borderRadius:radius.panel,borderWidth:1,borderColor:colors.border,backgroundColor:colors.surface,padding:space.md,gap:space.md},
  action:{flexDirection:'row',alignItems:'center',gap:space.md,minHeight:72},fill:{flex:1,minWidth:0,gap:2},
  tiles:{flexDirection:'row',alignItems:'stretch',gap:space.md},stack:{flexDirection:'column'},
  text:{...type.body,fontSize:15,lineHeight:22,color:colors.text,flexShrink:1},
  // Size only: the family comes from the language (a Latin family here showed Tamil as empty boxes).
  caption:{fontSize:type.caption.fontSize,lineHeight:type.caption.lineHeight,color:colors.secondary},
  pressed:{opacity:.85},
  coinRow:{minHeight:64,flexDirection:'row',alignItems:'center',gap:space.md,paddingVertical:space.sm,paddingLeft:space.md,paddingRight:space.sm,
    borderRadius:radius.panel,borderWidth:1,borderColor:colors.border,backgroundColor:colors.surface},
  // Tamil and Hindi words are too long to share a 320 px row with the button.
  stackRow:{flexWrap:'wrap',paddingRight:space.md},addCoinsBelow:{flexBasis:'100%',maxWidth:'100%'},
  rowPressed:{backgroundColor:colors.primarySoft},
  addCoins:{minHeight:48,minWidth:64,paddingHorizontal:space.md,paddingVertical:space.xs,borderRadius:radius.pill,backgroundColor:colors.action,alignItems:'center',justifyContent:'center',flexShrink:0,maxWidth:'45%'},
  addPressed:{backgroundColor:colors.actionPressed},addText:{fontSize:14,lineHeight:20,textAlign:'center',color:colors.onAction},
});
