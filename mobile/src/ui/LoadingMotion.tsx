import { useEffect } from 'react';
import { View, StyleSheet } from 'react-native';
import Animated, { cancelAnimation, Easing, ReduceMotion, type SharedValue, useAnimatedStyle, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated';
import { colors } from './tokens';
import { useReducedMotion } from './useReducedMotion';

/** Lightweight brand adaptation of Jack's Bouncy and Treadmill loader references.
 * The caller owns the actual busy state and accessible localized label. No fake waits.
 * Uses only transform/opacity and halts immediately on unmount/reduced motion. */
export function LoadingMotion({variant='bouncy',size=28,color=colors.primary,testID='loading-motion'}:{variant?:'bouncy'|'treadmill';size?:number;color?:string;testID?:string}) {
  const reduced=useReducedMotion();
  const progress=useSharedValue(0);
  useEffect(()=>{
    cancelAnimation(progress);
    progress.value=0;
    if(!reduced) progress.value=withRepeat(withTiming(1,{duration:variant==='bouncy'?1750:1250,easing:Easing.linear,reduceMotion:ReduceMotion.System}),-1,false);
    return ()=>cancelAnimation(progress);
  },[progress,reduced,variant]);
  return <View testID={testID} accessible={false} aria-hidden importantForAccessibility="no-hide-descendants" pointerEvents="none" style={[s.frame,{width:size,height:variant==='bouncy'?size*.6:size*.3}]}>
    {variant==='bouncy' ? <View style={s.dots}>{[0,1,2].map(index=><BouncyDot key={index} index={index} progress={progress} reduced={reduced} size={size} color={color}/>)}</View> :
      <View style={[s.track,{width:size,height:size*.24}]}>{[0,1,2].map(index=><TreadmillBar key={index} index={index} progress={progress} reduced={reduced} size={size} color={color}/>)}</View>}
  </View>;
}
function BouncyDot({index,progress,reduced,size,color}:{index:number;progress:SharedValue<number>;reduced:boolean;size:number;color:string}) {
  const style=useAnimatedStyle(()=>{
    const p=(progress.value+index*.135)%1;
    const lift=Math.max(0,Math.sin(p*Math.PI*2));
    const compress=Math.max(0,-Math.sin(p*Math.PI*2));
    return reduced?{opacity:.8,transform:[{translateY:0},{scaleX:1},{scaleY:1}]}:{opacity:.58+lift*.42,transform:[{translateY:-size*.17*lift},{scaleX:1+.32*compress},{scaleY:1-.30*compress}]};
  },[index,size,reduced]);
  return <Animated.View testID="loading-motion-dot" style={[{width:size*.2,height:size*.2,borderRadius:size*.09,backgroundColor:color},style]}/>;
}
function TreadmillBar({index,progress,reduced,size,color}:{index:number;progress:SharedValue<number>;reduced:boolean;size:number;color:string}) {
  const style=useAnimatedStyle(()=>{
    const p=(progress.value+index/3)%1;
    const opacity=Math.min(1,p*7,(1-p)*7);
    return reduced?{opacity:index===1?.8:0,transform:[{translateX:size*.34}]}:{opacity,transform:[{translateX:(p*1.48-.26)*size}]};
  },[index,size,reduced]);
  return <Animated.View testID="loading-motion-bar" style={[s.bar,{width:size*.32,height:size*.17,borderRadius:size*.07,backgroundColor:color},style]}/>;
}
const s=StyleSheet.create({frame:{alignItems:'center',justifyContent:'center',flexShrink:0},dots:{width:'100%',flexDirection:'row',alignItems:'flex-end',justifyContent:'space-around'},track:{position:'relative',overflow:'hidden',justifyContent:'center'},bar:{position:'absolute',left:0}});
