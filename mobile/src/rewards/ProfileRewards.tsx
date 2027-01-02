import { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import type { Locale } from '../onboarding/copy';
import { colors, radius, space, type } from '../ui/tokens';
import { useReducedMotion } from '../ui/useReducedMotion';
import { entitlementCopy } from '../billing/entitlement-copy';
import { VoucherCard, type VoucherState } from '../cards/VoucherCard';
import { rewardCopy } from './reward-copy';

/**
 * Opposing, backface-hidden 180° faces based on Animata's MIT Flip Card.
 * The original is hover/Tailwind based; this adaptation is press/keyboard driven.
 * See docs/third-party/animata-flip-card.md for exact source and notice.
 */
export function ProfileRewards({locale,state}:{locale:Locale;state:VoucherState}) {
  const copy=rewardCopy[locale];
  const reduced=useReducedMotion();
  const [flipped,setFlipped]=useState(false);
  const [focused,setFocused]=useState(false);
  // Both sides share one height, so a longer language never gives them different shapes.
  const [faces,setFaces]=useState<{key:string;height:number}>({key:'',height:0});
  const faceKey=locale+state,shared=faces.key===faceKey?faces.height:0;
  const grow=(height:number)=>setFaces(previous=>previous.key===faceKey&&previous.height>=height?previous:{key:faceKey,height});
  const target=useRef(false);
  const rotation=useRef(new Animated.Value(0)).current;
  useEffect(()=>{
    if(reduced){rotation.stopAnimation();rotation.setValue(target.current?1:0);}
  },[reduced,rotation]);
  useEffect(()=>()=>rotation.stopAnimation(),[rotation]);
  const toggle=()=>{
    const next=!target.current;
    target.current=next;
    setFlipped(next);
    rotation.stopAnimation();
    if(reduced){rotation.setValue(next?1:0);return;}
    Animated.timing(rotation,{toValue:next?1:0,duration:450,easing:Easing.out(Easing.cubic),
      useNativeDriver:Platform.OS!=='web'}).start();
  };
  const frontAngle=rotation.interpolate({inputRange:[0,1],outputRange:['0deg','180deg']});
  const backAngle=rotation.interpolate({inputRange:[0,1],outputRange:['180deg','360deg']});
  // At the edge-on midpoint the faces are physically hidden. Explicit opacity
  // also prevents backface artifacts on renderers with inconsistent 3D support.
  const frontOpacity=rotation.interpolate({inputRange:[0,.499,.5,1],outputRange:[1,1,0,0]});
  const backOpacity=rotation.interpolate({inputRange:[0,.499,.5,1],outputRange:[0,0,1,1]});
  const ec=entitlementCopy[locale],status={ready:ec.readyToUse,saved:ec.savedForLater,used:ec.used}[state];
  const label=`${copy.contact}. ${copy.terms} ${status}. ${flipped?copy.flipToFront:copy.flipToDetails}`;
  return <View testID="profile-voucher" style={styles.wrapper}>
    <Pressable testID="profile-voucher-flip" accessibilityRole="button" accessibilityLanguage={locale}
      accessibilityLabel={label} accessibilityState={{expanded:flipped}} aria-expanded={flipped}
      focusable onPress={toggle} onFocus={event=>{
        const element=event.target as unknown as HTMLElement;
        setFocused(Platform.OS!=='web'||!!element?.matches?.(':focus-visible'));
      }} onBlur={()=>setFocused(false)}
      style={({pressed})=>[styles.ticket,focused&&styles.focus,pressed&&styles.pressed]}>
      <Animated.View testID="profile-voucher-front" accessible={false} aria-hidden
        importantForAccessibility="no-hide-descendants" pointerEvents="none"
        style={[styles.front,{opacity:frontOpacity,transform:[{perspective:1000},{rotateY:frontAngle}]}]}>
        <VoucherCard locale={locale} state={state} testID="profile-voucher-art" minHeight={shared} onHeight={grow}/>
      </Animated.View>
      <Animated.View testID="profile-voucher-back" accessible={false} aria-hidden
        importantForAccessibility="no-hide-descendants" pointerEvents="none"
        style={[styles.face,{opacity:backOpacity,transform:[{perspective:1000},{rotateY:backAngle}]}]}>
        <VoucherCard locale={locale} state={state} testID="profile-voucher-back-art" back={{title:copy.contact,terms:copy.terms}} minHeight={shared} onHeight={grow}/>
      </Animated.View>
    </Pressable>
    <Text aria-hidden importantForAccessibility="no" style={[styles.hint,{fontFamily:copy.bodyFont}]}>{flipped?copy.flipToFront:copy.flipToDetails}</Text>
  </View>;
}
const styles=StyleSheet.create({
  wrapper:{width:'100%',maxWidth:420,alignSelf:'center',gap:space.xs},
  ticket:{width:'100%',position:'relative',justifyContent:'center',borderRadius:radius.panel},
  front:{backfaceVisibility:'hidden'},
  focus:{outlineColor:colors.focus,outlineStyle:'solid',outlineWidth:2,outlineOffset:2},
  pressed:{opacity:.95},
  face:{...StyleSheet.absoluteFillObject,backfaceVisibility:'hidden'},
  hint:{...type.caption,color:colors.secondary,textAlign:'center',minHeight:20},
});
