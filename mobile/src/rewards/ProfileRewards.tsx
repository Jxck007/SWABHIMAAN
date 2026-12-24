import { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Image, Platform, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import type { Locale } from '../onboarding/copy';
import { colors, radius, space, type } from '../ui/tokens';
import { useReducedMotion } from '../ui/useReducedMotion';
import { usedVoucherArt, voucherArt } from './reward-art';
import { rewardCopy } from './reward-copy';

/**
 * Opposing, backface-hidden 180° faces based on Animata's MIT Flip Card.
 * The original is hover/Tailwind based; this adaptation is press/keyboard driven.
 * See docs/third-party/animata-flip-card.md for exact source and notice.
 */
export function ProfileRewards({locale,reward}:{locale:Locale;reward:'available'|'used'}) {
  const copy=rewardCopy[locale];
  const reduced=useReducedMotion();
  const {fontScale}=useWindowDimensions();
  const [flipped,setFlipped]=useState(false);
  const [focused,setFocused]=useState(false);
  const [backHeight,setBackHeight]=useState(0);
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
  const status=reward==='used'?copy.used:copy.available;
  const label=`${copy.contact}. ${copy.terms} ${status}. ${flipped?copy.flipToFront:copy.flipToDetails}`;
  return <View testID="profile-voucher" style={styles.wrapper}>
    <Pressable testID="profile-voucher-flip" accessibilityRole="button" accessibilityLanguage={locale}
      accessibilityLabel={label} accessibilityState={{expanded:flipped}} aria-expanded={flipped}
      focusable onPress={toggle} onFocus={event=>{
        const element=event.target as unknown as HTMLElement;
        setFocused(Platform.OS!=='web'||!!element?.matches?.(':focus-visible'));
      }} onBlur={()=>setFocused(false)}
      style={({pressed})=>[styles.ticket,{minHeight:Math.max(185,145*fontScale+44,backHeight+space.base*2)},focused&&styles.focus,pressed&&styles.pressed]}>
      <Animated.View testID="profile-voucher-front" accessible={false} aria-hidden
        importantForAccessibility="no-hide-descendants" pointerEvents="none"
        style={[styles.face,{opacity:frontOpacity,transform:[{perspective:1000},{rotateY:frontAngle}]}]}>
        <View testID="profile-voucher-art" accessibilityRole="image" accessibilityLabel={`${copy.contact}. ${copy.terms} ${status}.`}
          accessible={false} aria-hidden style={styles.art}>
          <Image source={(reward==='used'?usedVoucherArt:voucherArt)[locale]} resizeMode="contain"
            accessible={false} aria-hidden style={styles.art}/>
        </View>
      </Animated.View>
      <Animated.View testID="profile-voucher-back" accessible={false} aria-hidden
        importantForAccessibility="no-hide-descendants" pointerEvents="none"
        style={[styles.face,styles.back,reward==='used'&&styles.usedBack,{opacity:backOpacity,transform:[{perspective:1000},{rotateY:backAngle}]}]}>
        <View style={styles.backContent} onLayout={event=>{const height=Math.ceil(event.nativeEvent.layout.height);setBackHeight(previous=>previous===height?previous:height);}}>
        <Text style={[styles.eyebrow,{fontFamily:copy.titleFont}]}>{copy.voucher}</Text>
        <Text style={[styles.title,{fontFamily:copy.titleFont}]}>{copy.contact}</Text>
        <Text style={[styles.body,{fontFamily:copy.bodyFont}]}>{copy.terms}</Text>
        <View style={styles.statusLine}>
          <Text style={[styles.status,{fontFamily:copy.titleFont}]}>{status}</Text>
        </View>
        </View>
      </Animated.View>
    </Pressable>
    <Text aria-hidden importantForAccessibility="no" style={[styles.hint,{fontFamily:copy.bodyFont}]}>{flipped?copy.flipToFront:copy.flipToDetails}</Text>
  </View>;
}
const styles=StyleSheet.create({
  wrapper:{width:'100%',maxWidth:360,alignSelf:'center',gap:space.xs},
  ticket:{width:'100%',aspectRatio:1.6,position:'relative',borderRadius:radius.panel},
  focus:{outlineColor:colors.focus,outlineStyle:'solid',outlineWidth:2,outlineOffset:2},
  pressed:{opacity:.95},
  face:{...StyleSheet.absoluteFillObject,backfaceVisibility:'hidden',borderRadius:radius.panel},
  art:{width:'100%',height:'100%'},
  back:{padding:space.base,justifyContent:'center',backgroundColor:colors.primary,borderWidth:1,borderColor:'#36765B'},
  backContent:{gap:space.sm,flexShrink:0},
  usedBack:{backgroundColor:'#48594D',borderColor:'#6E7E73'},
  eyebrow:{...type.caption,color:'#EBC36B',letterSpacing:.6},
  title:{...type.headline,fontSize:21,lineHeight:28,color:colors.onPrimary},
  body:{...type.body,color:'#F0F7F2'},
  statusLine:{marginTop:space.xs,paddingTop:space.sm,borderTopWidth:1,borderTopColor:'#90B39E'},
  status:{...type.caption,fontSize:14,lineHeight:20,color:colors.onPrimary},
  hint:{...type.caption,color:colors.secondary,textAlign:'center',minHeight:20},
});
