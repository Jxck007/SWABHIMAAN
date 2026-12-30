import { BlurView } from 'expo-blur';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Animated, Platform, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { WalletCoin } from './WalletCoin';
import { JarPlayer } from './JarPlayer';

type Props = {amount:number; locale:string; label:string; reduced:boolean; onEnd:()=>void};

export function WalletCelebration({amount,locale,label,reduced,onEnd}:Props) {
  const {width,height}=useWindowDimensions();
  const size=Math.min(width, height*.68, 440);
  const [count,setCount]=useState(0);
  const opacity=useRef(new Animated.Value(0)).current;
  const finishTimer=useRef<ReturnType<typeof setTimeout>|null>(null);
  const done=useCallback(()=>{
    if(finishTimer.current!==null)return;
    // Always reveal the confirmed total before fading, even if playback ends early.
    setCount(amount);
    finishTimer.current=setTimeout(()=>{
      Animated.timing(opacity,{toValue:0,duration:420,useNativeDriver:true})
        .start(({finished})=>{if(finished)onEnd();});
    },450);
  },[amount,opacity,onEnd]);

  useEffect(()=>{
    if(reduced){
      opacity.setValue(1);
      const timer=setTimeout(onEnd,2500);
      return ()=>clearTimeout(timer);
    }
    Animated.timing(opacity,{toValue:1,duration:215,useNativeDriver:true}).start();
    const start=Date.now();
    const timer=setInterval(()=>{
      if(finishTimer.current!==null){clearInterval(timer);return;}
      const fraction=Math.min(1,Math.max(0,(Date.now()-start-920)/1430));
      setCount(fraction===1?amount:Math.floor(amount*fraction));
      if(fraction===1)clearInterval(timer);
    },40);
    // Always release the sheet if the platform player fails to signal completion.
    const fallback=setTimeout(onEnd,4500);
    return ()=>{clearInterval(timer);clearTimeout(fallback);if(finishTimer.current!==null)clearTimeout(finishTimer.current);finishTimer.current=null;opacity.stopAnimation();};
  },[amount,opacity,onEnd,reduced]);

  return <Animated.View testID="wallet-celebration" accessibilityViewIsModal
    style={[StyleSheet.absoluteFill,{opacity,zIndex:30,alignItems:'center',justifyContent:'center'}]}>
    <BlurView intensity={38} tint="dark" experimentalBlurMethod={Platform.OS==='android'?'dimezisBlurView':undefined}
      style={StyleSheet.absoluteFill}/>
    <View style={[StyleSheet.absoluteFill,{backgroundColor:'rgba(14,32,23,.57)'}]}/>
    {reduced?<WalletCoin size={110}/>:<View style={{width:size,height:size}}><JarPlayer done={done}/></View>}
    <Text style={{color:'#FFDA66',fontWeight:'800',fontSize:36}}>+{new Intl.NumberFormat(locale).format(reduced?amount:count)}</Text>
    <Text style={{color:'white',fontSize:18,fontWeight:'600',textAlign:'center'}}>{label}</Text>
  </Animated.View>;
}
