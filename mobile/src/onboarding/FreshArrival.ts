import { useCallback } from 'react';
import { useFocusEffect } from '@react-navigation/native';
import { cancelAnimation, Easing, ReduceMotion, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { useMotionPreference } from '../ui/useReducedMotion';

// Visual-only progression memory. Never changes navigation or auth state.
// A forward step arrives from the right, Back from the left. Same-step
// changes (typing, locale choice, validation) never replay a route transition.
let lastStep:number|undefined;
export function useFreshArrival(step:number){
 const reduced=useMotionPreference();
 const x=useSharedValue(0),opacity=useSharedValue(1);
 useFocusEffect(useCallback(()=>{
  if(reduced===null)return;
  const direction=lastStep===undefined?0:Math.sign(step-lastStep);
  lastStep=step;
  cancelAnimation(x);cancelAnimation(opacity);
  if(reduced||!direction){x.value=0;opacity.value=1;}
  else{
   x.value=direction*12;opacity.value=.84;
   const timing={duration:200,easing:Easing.out(Easing.cubic),reduceMotion:ReduceMotion.System};
   x.value=withTiming(0,timing);opacity.value=withTiming(1,timing);
  }
  return()=>{cancelAnimation(x);cancelAnimation(opacity);x.value=0;opacity.value=1;};
 },[step,reduced,x,opacity]));
 return useAnimatedStyle(()=>({opacity:opacity.value,transform:[{translateX:x.value}]}));
}
