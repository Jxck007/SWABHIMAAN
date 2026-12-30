import { BlurView } from 'expo-blur';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Animated, Platform, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { JarPlayer } from './JarPlayer';

type Props = {amount:number; locale:string; label:string; onEnd:()=>void};

export function WalletCelebration({amount,locale,label,onEnd}:Props) {
  const {width,height}=useWindowDimensions();
  const size=Math.min(width, height*.68, 440);
  const [count,setCount]=useState(0);
  const opacity=useRef(new Animated.Value(0)).current;
  const done=useCallback(()=>{
    Animated.timing(opacity,{toValue:0,duration:420,useNativeDriver:true})
      .start(({finished})=>{if(finished)onEnd();});
  },[opacity,onEnd]);

  useEffect(()=>{
    Animated.timing(opacity,{toValue:1,duration:180,useNativeDriver:true}).start();
    const start=Date.now();
    const timer=setInterval(()=>{
      const fraction=Math.min(1,Math.max(0,(Date.now()-start-820)/1430));
      setCount(fraction===1?amount:Math.floor(amount*fraction));
      if(fraction===1)clearInterval(timer);
    },40);
    // Always release the sheet if the platform player fails to signal completion.
    const fallback=setTimeout(onEnd,4500);
    return ()=>{clearInterval(timer);clearTimeout(fallback);opacity.stopAnimation();};
  },[amount,opacity,onEnd]);

  return <Animated.View testID="wallet-celebration" accessibilityViewIsModal
    style={[StyleSheet.absoluteFill,{opacity,zIndex:30,alignItems:'center',justifyContent:'center'}]}>
    <BlurView intensity={38} tint="dark" experimentalBlurMethod={Platform.OS==='android'?'dimezisBlurView':undefined}
      style={StyleSheet.absoluteFill}/>
    <View style={[StyleSheet.absoluteFill,{backgroundColor:'rgba(14,32,23,.57)'}]}/>
    <View style={{width:size,height:size}}><JarPlayer done={done}/></View>
    <Text style={{color:'#FFDA66',fontWeight:'800',fontSize:36}}>+{new Intl.NumberFormat(locale).format(count)}</Text>
    <Text style={{color:'white',fontSize:18,fontWeight:'600',textAlign:'center'}}>{label}</Text>
  </Animated.View>;
}
