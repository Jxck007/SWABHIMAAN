import { useEffect } from 'react';
import { View, StyleSheet } from 'react-native';
import Animated, { cancelAnimation, Easing, ReduceMotion, type SharedValue, useAnimatedStyle, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated';
import { colors } from './tokens';
import { useReducedMotion } from './useReducedMotion';

// LDRS Bouncy native counterpart. Exact upstream phases, delay order and CSS
// ease-in-out/ease-in/ease-out cubic curves; no DOM or CSS dependencies.
function cssEase(x:number,x1:number,x2:number) {
  'worklet';
  if(x<=0||x>=1)return Math.max(0,Math.min(1,x));
  let low=0,high=1,t=.5;
  for(let i=0;i<14;i++){
    t=(low+high)/2;
    const u=1-t;
    const bx=3*u*u*t*x1+3*u*t*t*x2+t*t*t;
    if(bx<x)low=t;else high=t;
  }
  return 3*(1-t)*t*t+t*t*t;
}
const delays=[0,.36,.2];
const morphTimes=[0,.1,.2,.25,.3,.4,.72,.77,.87,1];
const scaleX=[1,1,1.3,1.3,.9,1,1,1.2,1,1];
const scaleY=[1,1,.6,.6,1.15,1,1,.8,1,1];
function morphAt(p:number,values:number[]) {
  'worklet';
  for(let i=1;i<morphTimes.length;i++)if(p<=morphTimes[i]){
    const f=cssEase((p-morphTimes[i-1])/(morphTimes[i]-morphTimes[i-1]),.42,.58);
    return values[i-1]+(values[i]-values[i-1])*f;
  }
  return 1;
}
export function LoadingMotion({size=45,color=colors.primary,testID='loading-motion'}:{variant?:'bouncy'|'treadmill';size?:number;color?:string;testID?:string}) {
  const reduced=useReducedMotion();
  const progress=useSharedValue(0);
  useEffect(()=>{
    cancelAnimation(progress);
    progress.value=0;
    if(!reduced) progress.value=withRepeat(withTiming(1,{duration:1750,easing:Easing.linear,reduceMotion:ReduceMotion.System}),-1,false);
    return ()=>cancelAnimation(progress);
  },[progress,reduced]);
  return <View testID={testID} accessible={false} aria-hidden importantForAccessibility="no-hide-descendants" pointerEvents="none" style={[s.frame,{width:size,height:size*.6}]}>
    <View style={[s.dots,{width:size,height:size*.6}]}>
      {[0,1,2].map(index=><BouncyDot key={index} index={index} progress={progress} reduced={reduced} size={size} color={color}/>)}
    </View>
  </View>;
}
function BouncyDot({index,progress,reduced,size,color}:{index:number;progress:SharedValue<number>;reduced:boolean;size:number;color:string}) {
  const jump=useAnimatedStyle(()=>{
    const p=(progress.value+delays[index])%1;
    const lift=p<.28||p>.74?0:p<.5?cssEase((p-.28)/.22,0,.58):1-cssEase((p-.5)/.24,.42,1);
    return {transform:[{translateY:reduced?0:-size*.4*lift}]};
  },[index,size,reduced]);
  const morph=useAnimatedStyle(()=>{
    const p=(progress.value+delays[index])%1;
    return {transform:[{scaleX:reduced?1:morphAt(p,scaleX)},{scaleY:reduced?1:morphAt(p,scaleY)}]};
  },[index,reduced]);
  return <Animated.View testID="loading-motion-dot" style={[{width:size*.2,height:size*.2},jump]}>
    <Animated.View testID="loading-motion-cube" style={[{width:'100%',height:'100%',borderRadius:size*.05,backgroundColor:color,transformOrigin:'center bottom'},morph]}/>
  </Animated.View>;
}
const s=StyleSheet.create({frame:{alignItems:'center',justifyContent:'center',flexShrink:0},dots:{flexDirection:'row',alignItems:'flex-end',justifyContent:'space-between'}});
