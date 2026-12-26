import { useEffect, useRef, useState } from 'react';
import { Image, Platform, Pressable, StyleSheet, Text, View, type ViewStyle } from 'react-native';
import Animated, { cancelAnimation, Easing, runOnJS, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { languageFonts, type Locale } from '../onboarding/copy';
import { colors, motion, radius, space, type } from '../ui/tokens';
import { useReducedMotion } from '../ui/useReducedMotion';
import { primaryBenefitFace, type Benefits } from './benefits';
import { reviewBillingCopy } from '../billing/review-copy';
import { coinsForPaise } from '../billing/domain';
import { billingCopy } from '../billing/copy';
import { profileCopy } from './copy';
import { SproutIcon } from '../market/BuyerIcons';

const surfaces = {
  membership:require('../../assets/profile/subscription-foil.jpg'),
  muted:require('../../assets/profile/subscription-muted-foil.jpg'),
  wallet:require('../../assets/profile/wallet-foil.jpg'),
};
const localeTags = {en:'en-IN',ta:'ta-IN',hi:'hi-IN'};

export function BenefitCard({account,locale,sample=false}:{
  account:Benefits; locale:Locale; sample?:boolean;
}) {
  const c = profileCopy[locale], fonts = languageFonts(locale);
  const strong = {fontFamily:fonts.strong}, regular = {fontFamily:fonts.regular};
  const plan=account.membership;
  // Keep both honest account faces accessible, including the empty account.
  const hasPlan=plan.status!=='none';
  const canFlip=(hasPlan&&account.wallet.enabled)||(!hasPlan&&!account.wallet.enabled);
  const active=plan.status==='active';
  const expired=plan.status==='expired';
  const state=c[plan.status];
  const walletState=account.wallet.enabled?c.walletActive:c.walletInactive;
  const balance=Number.isSafeInteger(account.wallet.availablePaise)&&account.wallet.availablePaise>=0?new Intl.NumberFormat(localeTags[locale]).format(coinsForPaise(account.wallet.availablePaise))+' '+reviewBillingCopy[locale].coins:billingCopy[locale].balanceMissing;
  const dates=new Intl.DateTimeFormat(localeTags[locale],{dateStyle:'medium',timeZone:'UTC'});
  const formatDate=(date?:string)=>date && Number.isFinite(Date.parse(date)) ? dates.format(new Date(date)) : '';
  const end=formatDate(plan.expires);
  const dateLine=end ? `${expired?c.ended:c.end} · ${end}` : '';
  const primaryWallet=primaryBenefitFace(account)==='wallet';
  const [back,setBack]=useState(primaryWallet);
  const [busy,setBusy]=useState(false);
  const [focused,setFocused]=useState(false);
  const [sizes,setSizes]=useState<[number,number,number,number]>([0,0,0,0]);
  const measure=(index:number,height:number)=>{
    const h=Math.ceil(height);
    setSizes(previous=>{
      if(previous[index]===h)return previous;
      const next=[...previous] as typeof previous;next[index]=h;return next;
    });
  };
  const target=useRef(primaryWallet);
  const revision=useRef(0);
  const turn=useSharedValue(Number(primaryWallet));
  const reduced=useReducedMotion();
  const showWallet=canFlip?back:!hasPlan;
  useEffect(()=>{
    revision.current++;cancelAnimation(turn);target.current=primaryWallet;
    setBusy(false);setBack(primaryWallet);turn.value=Number(primaryWallet);
  },[primaryWallet,canFlip,turn]);
  useEffect(()=>{
    if(reduced){revision.current++;cancelAnimation(turn);turn.value=Number(target.current);setBusy(false);}
  },[reduced,turn]);
  useEffect(()=>()=>{revision.current++;cancelAnimation(turn);},[turn]);
  function finish(expected:number){if(revision.current===expected)setBusy(false);}
  function flip(){
    const value=!target.current;
    target.current=value;const expected=++revision.current;
    setBack(value);
    if(reduced){cancelAnimation(turn);turn.value=Number(value);setBusy(false);return;}
    setBusy(true);
    turn.value=withTiming(Number(value),{duration:motion.cardFlip,easing:Easing.inOut(Easing.cubic)},finished=>{if(finished)runOnJS(finish)(expected);});
  }
  const frontStyle=useAnimatedStyle(()=>({opacity:turn.value<.5?1:0,transform:[{perspective:1100},{rotateY:`${turn.value*180}deg`}]}));
  const rearStyle=useAnimatedStyle(()=>({opacity:turn.value>=.5?1:0,transform:[{perspective:1100},{rotateY:`${(turn.value-1)*180}deg`}]}));
  const faceCopy=(rear:boolean)=>({
    eyebrow:rear?c.wallet:c.subscription,
    main:rear?(account.wallet.enabled?balance:walletState):hasPlan?c.membership:c.none,
    sub:rear?(account.wallet.enabled?c.balance:undefined):active||!hasPlan?c.unlimited:undefined,
    status:rear?(account.wallet.enabled?walletState:undefined):hasPlan?state:undefined,
    date:rear?undefined:dateLine,
    turn:canFlip?(rear?c.flipMembership:c.flipWallet):undefined,
  });
  const visibleCopy=faceCopy(showWallet);
  // Voice control can find this card by its visible title and flip action.
  // Keep the accessible name in the same reading order as the active face.
  const current=[!showWallet&&!hasPlan?c.benefits:visibleCopy.eyebrow,visibleCopy.status,sample?c.sampleBenefit:undefined,
    visibleCopy.main,visibleCopy.sub,visibleCopy.date,visibleCopy.turn?(Platform.OS==='web'?visibleCopy.turn+' ⇄':visibleCopy.turn):undefined].filter(Boolean).join(' ');
  // Reserve the taller face's body and footer, keeping the flip cue anchored during the turn.
  const footerHeight=Math.max(sizes[2],sizes[3]);
  const stackHeight=Math.max(canFlip?166:134,(canFlip?Math.max(sizes[0],sizes[1]):sizes[Number(showWallet)])+footerHeight)+2;
  const faces=(canFlip?[false,true]:[showWallet]).map(rear=>{
    const idx=Number(rear);
    const scheme=rear?'wallet':'membership';
    const {eyebrow,main,sub,status}=faceCopy(rear);
    const activeFace=rear===showWallet;
    const muted=!rear&&hasPlan&&!active;
    const tone=rear?styles.cool:muted?styles.neutral:undefined;
    return <Animated.View key={scheme} testID={rear?'wallet-face':'membership-face'} accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants" aria-hidden pointerEvents="none"
      style={[styles.surface,rear?styles.wallet:muted?styles.inactive:styles.membership,canFlip?(rear?rearStyle:frontStyle):undefined,Platform.OS==='web'&&!busy&&!activeFace&&({visibility:'hidden'} as unknown as ViewStyle)]}>
      <Image source={surfaces[muted?'muted':scheme]} resizeMode="cover" accessible={false} style={styles.art}/>
      <View style={styles.content} onLayout={event=>measure(idx,event.nativeEvent.layout.height)}>
        <View style={styles.brandRow} aria-hidden><Text style={styles.brand}>SWABHIMAAN</Text><SproutIcon color={muted?'#D7D7D7':colors.accent} size={19}/></View>
        <View style={styles.eyebrowRow}>
          <Text testID={activeFace?'benefit-visible-side':undefined} style={[styles.eyebrow,strong,tone]}>{!rear&&!hasPlan?c.benefits:eyebrow}</Text>
          {!!status&&<Text testID={rear?'wallet-card-status':'membership-card-status'} style={[styles.status,strong,tone,muted&&styles.statusMuted]}>{status}</Text>}
        </View>
        {sample&&<Text style={[styles.sample,regular]}>{c.sampleBenefit}</Text>}
        <View style={styles.titleBlock}>
          <Text style={[styles.title,strong,muted&&styles.titleMuted]}>{main}</Text>
          {!!sub&&<Text style={[styles.secondary,regular]}>{sub}</Text>}
        </View>
        {!rear&&!!dateLine&&<Text testID="membership-card-dates" style={[styles.secondary,regular,muted&&styles.neutral]}>{dateLine}</Text>}
      </View>
      {canFlip&&<View style={styles.footer} onLayout={event=>measure(idx+2,event.nativeEvent.layout.height)}>
        {canFlip&&<View style={styles.turnAction}><Text testID={rear?'wallet-card-turn':'membership-card-turn'} style={[styles.turnLabel,strong,tone]}>{rear?c.flipMembership:c.flipWallet}</Text><Text aria-hidden style={[styles.turnGlyph,tone]}>⇄</Text></View>}
      </View>}
    </Animated.View>;
  });
  return <View testID="benefit-card">
    {canFlip?
    <Pressable testID="benefit-flip" accessibilityRole="button" accessibilityLanguage={locale}
      accessibilityLabel={current} accessibilityState={{busy,expanded:back}} onPress={flip}
      onFocus={event=>setFocused(Platform.OS!=='web'||!!(event.target as unknown as HTMLElement)?.matches?.(':focus-visible'))}
      onBlur={()=>setFocused(false)}
      style={({pressed})=>[styles.stack,{minHeight:stackHeight},focused&&styles.focus,pressed&&!busy&&styles.pressed]}>
      {faces}
    </Pressable>:
    <View testID={showWallet?"wallet-static-card":"membership-static-card"} accessible accessibilityLabel={current} accessibilityLanguage={locale}
      style={[styles.stack,{minHeight:stackHeight}]}>{faces}</View>}
  </View>;
}

const styles=StyleSheet.create({
  stack:{width:'100%',borderRadius:radius.panel},
  surface:{...StyleSheet.absoluteFillObject,backfaceVisibility:'hidden',borderRadius:radius.panel,overflow:'hidden'},
  membership:{backgroundColor:'#0D3124',borderColor:'#8B7545'},
  inactive:{backgroundColor:'#333333',borderColor:'#777777'},
  wallet:{backgroundColor:'#0E2930',borderColor:'#5B8C86'},
  art:{...StyleSheet.absoluteFillObject,width:'100%',height:'100%'},
  neutral:{color:'#E5E5E5'},
  titleMuted:{color:'#F4F4F4'},
  statusMuted:{backgroundColor:'#202020',borderColor:'#AAAAAA59'},
  content:{paddingHorizontal:space.md,paddingTop:space.base,paddingBottom:space.md,gap:space.sm,flexShrink:0},
  brandRow:{flexDirection:'row',alignItems:'center',justifyContent:'space-between'},brand:{...type.caption,fontFamily:'NotoSans600',letterSpacing:1.15,color:'#E5F0E8',fontSize:11,lineHeight:16,flexShrink:1},
  eyebrowRow:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',flexWrap:'wrap',gap:space.xs},
  eyebrow:{...type.caption,color:'#E5F0E8',flexShrink:1},
  cool:{color:'#D2FFF5'},
  status:{...type.caption,color:'#FFEDC7',backgroundColor:'#091B1666',borderColor:'#FFFFFF2B',borderWidth:1,borderRadius:radius.pill,paddingHorizontal:space.sm,paddingVertical:1,flexShrink:1},
  sample:{...type.caption,color:'#F0F5E8'},
  titleBlock:{gap:2},
  title:{...type.headline,fontSize:22,lineHeight:30,color:'#FFFCF0',flexShrink:1},
  secondary:{...type.caption,fontSize:14,lineHeight:21,color:'#F0F5E8'},
  footer:{position:'absolute',bottom:0,left:space.md,right:space.md,minHeight:48,paddingVertical:space.sm,borderTopWidth:1,borderColor:'#FFFFFF35',justifyContent:'center'},
  turnAction:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:space.sm},turnLabel:{...type.caption,fontSize:14,lineHeight:20,color:'#F4D88F',flex:1,flexShrink:1},turnGlyph:{fontSize:18,lineHeight:22,color:'#F4D88F'},
  focus:{outlineColor:colors.focus,outlineStyle:'solid',outlineWidth:2,outlineOffset:2},
  pressed:{opacity:.94},
});
