import { useEffect, useState } from 'react';
import { useIsFocused } from '@react-navigation/native';
import { AppState, Image, StyleSheet, View, type ImageSourcePropType } from 'react-native';
import Animated, { cancelAnimation, Easing, ReduceMotion, useAnimatedStyle, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated';
import { useReducedMotion } from '../ui/useReducedMotion';
import { fresh } from './fresh-theme';

const layers={
 base:require('../../assets/onboarding-fresh/layers/harvest-base.webp'),
 clouds:require('../../assets/onboarding-fresh/layers/clouds.webp'),
 glow:require('../../assets/onboarding-fresh/layers/sun-glow.webp'),
 crop:require('../../assets/onboarding-fresh/layers/crop-light.webp'),
 foliage:require('../../assets/onboarding-fresh/layers/field-foliage.webp'),
} as const satisfies Record<string,ImageSourcePropType>;
const poses={
 phone:require('../../assets/onboarding-fresh/mascot-phone.webp'),
 shield:require('../../assets/onboarding-fresh/mascot-shield.webp'),
 confirmed:require('../../assets/onboarding-fresh/mascot-confirmed.webp'),
} as const;
export type FreshPose=keyof typeof poses;
const TAU=2*Math.PI;

// A complete revolution of a periodic phase ends at the same visual value.
// When typing, backgrounding or leaving a route, cancel at the current phase,
// not an arbitrary zero. On resume, continue a full cycle from that phase.
function useFieldPhase(active:boolean,reduced:boolean,duration:number,start=0){
 const phase=useSharedValue(start);
 useEffect(()=>{
  cancelAnimation(phase);
  if(reduced){phase.value=start;return;}
  if(active){
   const from=phase.value;
   phase.value=withRepeat(withTiming(from+1,{duration,easing:Easing.linear,reduceMotion:ReduceMotion.System}),-1,false);
  }
  return()=>cancelAnimation(phase);
 },[active,reduced,duration,start,phase]);
 return phase;
}

/** Original layered agricultural illustration; all moving layers are decorative.
 * Fixed character, fixed hills/field geometry. Only sky, light and wind move. */
export function HarvestLandscape({height,bleed=false,quiet=false}:{height:number;bleed?:boolean;quiet?:boolean}){
 const reduced=useReducedMotion(),focused=useIsFocused();
 const [foreground,setForeground]=useState(AppState.currentState==='active');
 useEffect(()=>{const subscription=AppState.addEventListener('change',state=>setForeground(state==='active'));return()=>subscription.remove();},[]);
 const active=focused&&foreground&&!quiet&&!reduced;
 const cloudPhase=useFieldPhase(active,reduced,17600,.15);
 const windPhase=useFieldPhase(active,reduced,6200,.15);
 const cloud=useAnimatedStyle(()=>({transform:[{translateX:9*Math.sin(TAU*cloudPhase.value)}]}));
 // Rooted geometry: a soft breeze travels across rows at staggered phases.
 const cropLeft=useAnimatedStyle(()=>({opacity:.50+.09*Math.sin(TAU*(windPhase.value+.12)),transform:[{translateX:1.4*Math.sin(TAU*windPhase.value)}]}));
 const cropMiddle=useAnimatedStyle(()=>({opacity:.50+.09*Math.sin(TAU*(windPhase.value-.08)),transform:[{translateX:1.4*Math.sin(TAU*(windPhase.value-.20))}]}));
 const cropRight=useAnimatedStyle(()=>({opacity:.50+.09*Math.sin(TAU*(windPhase.value-.28)),transform:[{translateX:1.4*Math.sin(TAU*(windPhase.value-.40))}]}));
 // Rotate around the planted roots (translate to the bottom pivot, rotate,
 // translate back). No vertical bobbing; mirrored foreground wind phases.
 const pivot=height*.24;
 const left=useAnimatedStyle(()=>({transform:[{translateY:pivot},{rotate:`${-3.4*Math.sin(TAU*windPhase.value)}deg`},{translateY:-pivot}]}));
 const right=useAnimatedStyle(()=>({transform:[{translateY:pivot},{rotate:`${3.3*Math.sin(TAU*(windPhase.value-.40))}deg`},{translateY:-pivot},{scaleX:-1}]}));
 return <View testID="fresh-harvest-landscape" pointerEvents="none" aria-hidden importantForAccessibility="no-hide-descendants"
   style={[styles.landscape,{height},bleed&&styles.bleed]}>
   <Image testID="fresh-farm-base" source={layers.base} resizeMode="stretch" accessible={false} style={styles.image}/>
   <View testID="fresh-sun-glow" style={[styles.fill,{opacity:.74}]}><Image source={layers.glow} resizeMode="stretch" accessible={false} style={styles.image}/></View>
   <Animated.View testID="fresh-cloud-drift" style={[styles.overscan,cloud]}><Image source={layers.clouds} resizeMode="stretch" accessible={false} style={styles.image}/></Animated.View>
   <View style={[styles.cropSlice,{left:0}]}><Animated.View testID="fresh-crop-light" style={[styles.cropPanel,{left:0},cropLeft]}><Image source={layers.crop} resizeMode="stretch" accessible={false} style={styles.image}/></Animated.View></View>
   <View style={[styles.cropSlice,{left:'33.333333%'}]}><Animated.View testID="fresh-crop-mid" style={[styles.cropPanel,{left:'-100%'},cropMiddle]}><Image source={layers.crop} resizeMode="stretch" accessible={false} style={styles.image}/></Animated.View></View>
   <View style={[styles.cropSlice,{right:0}]}><Animated.View testID="fresh-crop-right" style={[styles.cropPanel,{left:'-200%'},cropRight]}><Image source={layers.crop} resizeMode="stretch" accessible={false} style={styles.image}/></Animated.View></View>
   <Animated.View testID="fresh-leaf-left" style={[styles.plants,styles.plantsLeft,left]}><Image source={layers.foliage} resizeMode="stretch" accessible={false} style={styles.image}/></Animated.View>
   <Animated.View testID="fresh-leaf-right" style={[styles.plants,styles.plantsRight,right]}><Image source={layers.foliage} resizeMode="stretch" accessible={false} style={styles.image}/></Animated.View>
 </View>;
}

/** Approved composite pose artwork has no separate limbs. Use a tiny rooted
 * sway, not bouncing, resizing, or an imagined facial rig. */
export function FreshAuthPose({pose,size,engaged=false,pending=false,anchorBottom=false}:{pose:FreshPose;size:number;engaged?:boolean;pending?:boolean;anchorBottom?:boolean}){
 const reduced=useReducedMotion(), focused=useIsFocused();
 const [foreground,setForeground]=useState(AppState.currentState==='active');
 useEffect(()=>{const sub=AppState.addEventListener('change',state=>setForeground(state==='active'));return()=>sub.remove();},[]);
 const phase=useFieldPhase(focused&&foreground&&!engaged&&!pending&&!reduced,reduced,5600,0);
 const pivot=size*.43;
 const amplitude=pose==='confirmed'?.70:pose==='shield'?.42:.55;
 const rooted=useAnimatedStyle(()=>({transform:[{translateY:pivot},{rotate:`${amplitude*Math.sin(TAU*phase.value)}deg`},{translateY:-pivot}]}));
 return <View testID="auth-mascot" aria-hidden importantForAccessibility="no-hide-descendants"
   style={[styles.poseStage,{height:size},anchorBottom&&styles.anchorBottom]}>
   <HarvestLandscape height={Math.round(size*.78)} quiet={engaged||pending}/>
   <View testID={'fresh-pose-'+pose} style={[styles.pose,{width:size,height:size}]}>
     <Animated.View testID="fresh-pose-rooted-art" style={[styles.image,rooted]}><Image source={poses[pose]} accessibilityIgnoresInvertColors resizeMode="contain" accessible={false} style={styles.image}/></Animated.View>
   </View>
 </View>;
}
const styles=StyleSheet.create({
 landscape:{position:'absolute',bottom:0,left:0,right:0,width:'100%',overflow:'hidden',borderBottomLeftRadius:26,borderBottomRightRadius:26},
 bleed:{borderBottomLeftRadius:0,borderBottomRightRadius:0},
 poseStage:{position:'relative',width:'100%',alignItems:'center',justifyContent:'flex-end',overflow:'hidden',borderRadius:24,backgroundColor:fresh.cream},
 cropSlice:{position:'absolute',top:0,bottom:0,width:'33.333333%',overflow:'hidden'},cropPanel:{position:'absolute',top:0,bottom:0,width:'300%'},
 fill:{...StyleSheet.absoluteFillObject},overscan:{position:'absolute',left:'-4%',top:0,bottom:0,width:'108%'},
 plants:{position:'absolute',bottom:-3,width:'23%',height:'57%'},plantsLeft:{left:-5},plantsRight:{right:-3,width:'21%',height:'51%'},
 anchorBottom:{marginTop:'auto'},
 pose:{alignItems:'center',justifyContent:'center'},image:{width:'100%',height:'100%'},
});
