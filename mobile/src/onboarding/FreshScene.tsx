import { useEffect, useState } from 'react';
import { useIsFocused } from '@react-navigation/native';
import { AppState, Image, StyleSheet, View, type ImageSourcePropType } from 'react-native';
import Animated, { cancelAnimation, Easing, ReduceMotion, useAnimatedStyle, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated';
import { useReducedMotion } from '../ui/useReducedMotion';
import { fresh } from './fresh-theme';

const landscape:ImageSourcePropType=require('../../assets/onboarding-fresh/harvest-fields.webp');
const poses={
  phone:require('../../assets/onboarding-fresh/mascot-phone.webp'),
  shield:require('../../assets/onboarding-fresh/mascot-shield.webp'),
  confirmed:require('../../assets/onboarding-fresh/mascot-confirmed.webp'),
} as const;
export type FreshPose=keyof typeof poses;

/** Static original vector farmland. Only decoration; never a map or real data. */
export function HarvestLandscape({height,bleed=false}:{height:number;bleed?:boolean}){
 const reduced=useReducedMotion(),focused=useIsFocused();
 const [foreground,setForeground]=useState(AppState.currentState==='active');
 const sway=useSharedValue(0);
 useEffect(()=>{const subscription=AppState.addEventListener('change',state=>setForeground(state==='active'));return ()=>subscription.remove();},[]);
 useEffect(()=>{
   cancelAnimation(sway);sway.value=0;
   if(!reduced&&focused&&foreground)sway.value=withRepeat(withTiming(1,{duration:2200,easing:Easing.inOut(Easing.sin),reduceMotion:ReduceMotion.System}),-1,true);
   return ()=>cancelAnimation(sway);
 },[reduced,focused,foreground,sway]);
 const left=useAnimatedStyle(()=>({transform:[{translateX:2*sway.value},{rotate:`${-23+5*sway.value}deg`}]}));
 const right=useAnimatedStyle(()=>({transform:[{translateY:2*sway.value},{rotate:`${27-6*sway.value}deg`}]}));
 return <View testID="fresh-harvest-landscape" pointerEvents="none" aria-hidden importantForAccessibility="no-hide-descendants"
   style={[styles.landscape,{height},bleed&&styles.bleed]}>
   <Image source={landscape} resizeMode="cover" accessible={false} style={styles.image}/>
   <Animated.View testID="fresh-leaf-left" style={[styles.leaf,styles.leafLeft,left]}/>
   <Animated.View testID="fresh-leaf-right" style={[styles.leaf,styles.leafRight,right]}/>
 </View>;
}

/** State pose uses actual auth state, not an arbitrary timed success. */
export function FreshAuthPose({pose,size,engaged=false,pending=false,anchorBottom=false}:{pose:FreshPose;size:number;engaged?:boolean;pending?:boolean;anchorBottom?:boolean}){
 const reduced=useReducedMotion();
 const amount=useSharedValue(1),response=useSharedValue(0);
 useEffect(()=>{
   if(reduced){amount.value=1;return;}
   amount.value=0;
   amount.value=withTiming(1,{duration:220,easing:Easing.out(Easing.cubic),reduceMotion:ReduceMotion.System});
 },[pose,reduced,amount]);
 useEffect(()=>{
   cancelAnimation(response);
   response.value=reduced?0:withTiming(engaged||pending?1:0,{duration:160,easing:Easing.out(Easing.cubic),reduceMotion:ReduceMotion.System});
   return ()=>cancelAnimation(response);
 },[engaged,pending,reduced,response]);
 const arrive=useAnimatedStyle(()=>({opacity:.72+amount.value*.28,transform:[{translateY:5*(1-amount.value)-3*response.value},{scale:1+.025*response.value}]}));
 return <View testID="auth-mascot" aria-hidden importantForAccessibility="no-hide-descendants"
   style={[styles.poseStage,{height:size},anchorBottom&&styles.anchorBottom]}>
   <HarvestLandscape height={Math.round(size*.53)}/>
   <Animated.View testID={'fresh-pose-'+pose} style={[styles.pose,{width:size,height:size},arrive]}>
     <Image source={poses[pose]} accessibilityIgnoresInvertColors resizeMode="contain" accessible={false}
       style={styles.image} />
   </Animated.View>
 </View>;
}
const styles=StyleSheet.create({
 landscape:{position:'absolute',bottom:0,left:0,right:0,width:'100%',overflow:'hidden',borderBottomLeftRadius:26,borderBottomRightRadius:26},
 bleed:{borderBottomLeftRadius:0,borderBottomRightRadius:0},
 poseStage:{position:'relative',width:'100%',alignItems:'center',justifyContent:'flex-end',overflow:'hidden',borderRadius:24,backgroundColor:fresh.cream},
 leaf:{position:'absolute',width:32,height:68,borderTopLeftRadius:30,borderBottomRightRadius:30,backgroundColor:'#8FB64D'},
 leafLeft:{left:12,bottom:-25},leafRight:{right:11,bottom:-25,backgroundColor:'#6E9D3C'},
 anchorBottom:{marginTop:'auto'},
 pose:{alignItems:'center',justifyContent:'center'},
 image:{width:'100%',height:'100%'},
});
