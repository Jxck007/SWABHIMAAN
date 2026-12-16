import { useRef, useState } from 'react';
import { Image, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { Easing, runOnJS, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { languageFonts, type Locale } from '../onboarding/copy';
import { colors, radius, space, type } from '../ui/tokens';
import { useReducedMotion } from '../ui/useReducedMotion';
import { type Benefits } from './benefits';
import { profileCopy } from './copy';

const surfaces = {
  membership:require('../../assets/profile/subscription-foil.jpg'),
  muted:require('../../assets/profile/subscription-muted-foil.jpg'),
  wallet:require('../../assets/profile/wallet-foil.jpg'),
};
const localeTags = {en:'en-IN',ta:'ta-IN',hi:'hi-IN'};

export function BenefitCard({account,locale}:{
  account:Benefits; locale:Locale;
}) {
  const c = profileCopy[locale], fonts = languageFonts(locale);
  const strong = {fontFamily:fonts.strong}, regular = {fontFamily:fonts.regular};
  const plan=account.membership;
  const canFlip=plan.status!=='none';
  const active=plan.status==='active';
  const expired=plan.status==='expired';
  const state=c[plan.status];
  const walletState=account.wallet.enabled?c.walletActive:c.walletInactive;
  const balance=new Intl.NumberFormat(localeTags[locale],{style:'currency',currency:'INR'}).format(account.wallet.availablePaise/100);
  const dates=new Intl.DateTimeFormat(localeTags[locale],{dateStyle:'medium',timeZone:'UTC'});
  const formatDate=(date?:string)=>date ? dates.format(new Date(date)) : '';
  const end=formatDate(plan.expires);
  const dateLine=end ? `${expired?c.ended:c.end} · ${end}` : '';
  const [back,setBack]=useState(false);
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
  const lock=useRef(false);
  const turn=useSharedValue(0);
  const reduced=useReducedMotion();
  const showWallet=!canFlip||back;
  function finish(){lock.current=false;setBusy(false);}
  function flip(){
    if(lock.current)return;
    const value=!back;
    setBack(value);
    if(reduced!==false){turn.value=Number(value);return;}
    lock.current=true;setBusy(true);
    turn.value=withTiming(Number(value),{duration:360,easing:Easing.inOut(Easing.cubic)},()=>runOnJS(finish)());
  }
  const frontStyle=useAnimatedStyle(()=>({opacity:turn.value<.5?1:0,transform:[{perspective:1100},{rotateY:`${turn.value*180}deg`}]}));
  const rearStyle=useAnimatedStyle(()=>({opacity:turn.value>=.5?1:0,transform:[{perspective:1100},{rotateY:`${(turn.value-1)*180}deg`}]}));
  const current=showWallet?(account.wallet.enabled?`${c.balance}: ${balance}.`:walletState):`${c.membership}. ${state}.${dateLine?' '+dateLine+'.':''}`;
  // Reserve the taller face's body and footer, keeping the flip cue anchored during the turn.
  const footerHeight=Math.max(sizes[2],sizes[3]);
  const stackHeight=Math.max(canFlip?166:134,(canFlip?Math.max(sizes[0],sizes[1]):sizes[1])+footerHeight)+2;
  const faces=(canFlip?[false,true]:[true]).map(rear=>{
    const idx=Number(rear);
    const scheme=rear?'wallet':'membership';
    const main=rear?(account.wallet.enabled?balance:c.walletInactive):c.membership;
    const sub=rear?(account.wallet.enabled?c.balance:undefined):(active?c.unlimited:undefined);
    const status=rear?(account.wallet.enabled?c.walletActive:undefined):state;
    const activeFace=rear===showWallet;
    const muted=!rear&&!active;
    const tone=rear?styles.cool:muted?styles.neutral:undefined;
    return <Animated.View key={scheme} testID={rear?'wallet-face':'membership-face'} accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants" aria-hidden pointerEvents="none"
      style={[styles.surface,rear?styles.wallet:muted?styles.inactive:styles.membership,canFlip?(rear?rearStyle:frontStyle):undefined]}>
      <Image source={surfaces[muted?'muted':scheme]} resizeMode="cover" accessible={false} style={styles.art}/>
      <View style={[styles.innerLine,rear&&styles.innerCool,muted&&styles.innerMuted]} />
      <View style={styles.content} onLayout={event=>measure(idx,event.nativeEvent.layout.height)}>
        <View style={styles.eyebrowRow}>
          <Text testID={activeFace?'benefit-visible-side':undefined} style={[styles.eyebrow,strong,tone]}>{rear?c.wallet:c.subscription}</Text>
          {!!status&&<Text testID={rear?'wallet-card-status':'membership-card-status'} style={[styles.status,strong,tone,muted&&styles.statusMuted]}>{status}</Text>}
        </View>
        <View style={styles.titleBlock}>
          <Text style={[styles.title,strong,muted&&styles.titleMuted]}>{main}</Text>
          {!!sub&&<Text style={[styles.secondary,regular]}>{sub}</Text>}
        </View>
        {!rear&&!!dateLine&&<Text testID="membership-card-dates" style={[styles.secondary,regular,muted&&styles.neutral]}>{dateLine}</Text>}
      </View>
      {canFlip&&<View style={styles.footer} onLayout={event=>measure(idx+2,event.nativeEvent.layout.height)}>
        {canFlip&&<Text testID={rear?'wallet-card-turn':'membership-card-turn'} style={[styles.turnLabel,strong,tone]}>{c.tapToTurn}  ⇄</Text>}
      </View>}
    </Animated.View>;
  });
  return <View testID="benefit-card">
    {canFlip?
    <Pressable testID="benefit-flip" accessibilityRole="button" accessibilityLanguage={locale}
      accessibilityLabel={`${current} ${back?c.flipMembership:c.flipWallet}`} accessibilityState={{busy}} onPress={flip}
      onFocus={event=>setFocused(Platform.OS!=='web'||!!(event.target as unknown as HTMLElement)?.matches?.(':focus-visible'))}
      onBlur={()=>setFocused(false)}
      style={({pressed})=>[styles.stack,{minHeight:stackHeight},focused&&styles.focus,pressed&&!busy&&styles.pressed]}>
      {faces}
    </Pressable>:
    <View testID="wallet-static-card" accessible accessibilityLabel={`${c.wallet}. ${current}`} accessibilityLanguage={locale}
      style={[styles.stack,{minHeight:stackHeight}]}>{faces}</View>}
  </View>;
}

const styles=StyleSheet.create({
  stack:{width:'100%',borderRadius:radius.panel},
  surface:{...StyleSheet.absoluteFillObject,backfaceVisibility:'hidden',borderRadius:radius.panel,borderWidth:1,overflow:'hidden'},
  membership:{backgroundColor:'#0D3124',borderColor:'#8B7545'},
  inactive:{backgroundColor:'#333333',borderColor:'#777777'},
  wallet:{backgroundColor:'#0E2930',borderColor:'#5B8C86'},
  art:{...StyleSheet.absoluteFillObject,width:'100%',height:'100%'},
  innerLine:{position:'absolute',inset:4,borderRadius:radius.panel-4,borderWidth:1,borderColor:'#ECCC8033'},
  innerCool:{borderColor:'#A7E4D233'},
  innerMuted:{borderColor:'#DEDEDE2E'},
  neutral:{color:'#E5E5E5'},
  titleMuted:{color:'#F4F4F4'},
  statusMuted:{backgroundColor:'#202020',borderColor:'#AAAAAA59'},
  content:{paddingHorizontal:space.lg,paddingTop:space.base,paddingBottom:space.md,gap:space.sm,flexShrink:0},
  eyebrowRow:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',flexWrap:'wrap',gap:space.xs},
  eyebrow:{...type.caption,color:'#FFEDC7',flexShrink:1},
  cool:{color:'#D2FFF5'},
  status:{...type.caption,color:'#FFEDC7',backgroundColor:'#091B1666',borderColor:'#FFFFFF2B',borderWidth:1,borderRadius:radius.pill,paddingHorizontal:space.sm,paddingVertical:1,flexShrink:1},
  titleBlock:{gap:2},
  title:{...type.headline,fontSize:22,lineHeight:29,color:'#FFFCF0',flexShrink:1},
  secondary:{...type.caption,fontSize:14,lineHeight:21,color:'#F0F5E8'},
  footer:{position:'absolute',bottom:0,left:space.lg,right:space.lg,paddingTop:space.sm,paddingBottom:space.md,borderTopWidth:1,borderColor:'#FFFFFF35',flexDirection:'row',justifyContent:'flex-end',alignItems:'flex-end'},
  turnLabel:{...type.caption,color:'#FFEDC7',flexShrink:1,marginLeft:'auto',textAlign:'right'},
  focus:{outlineColor:colors.focus,outlineStyle:'solid',outlineWidth:2,outlineOffset:2},
  pressed:{opacity:.94},
});
