import { useCallback, useEffect, useRef, useState } from 'react';
import { Animated, Easing, Text, View } from 'react-native';
import { JarPlayer } from './JarPlayer';

export function WalletCelebration({amount,locale}:{amount:number;locale:string}) {
  const [width,setWidth]=useState(0);
  const [count,setCount]=useState(0);
  const flight=useRef(new Animated.Value(0)).current;
  const done=useCallback(()=>{
    Animated.timing(flight,{toValue:1,duration:800,easing:Easing.linear,useNativeDriver:true}).start();
  },[flight]);
  const ready=width>0;
  useEffect(()=>{
    if(!ready)return;
    const start=Date.now();
    const timer=setInterval(()=>{
      const fraction=Math.min(1,Math.max(0,(Date.now()-start-820)/1430));
      setCount(fraction===1?amount:Math.floor(amount*fraction));
      if(fraction===1)clearInterval(timer);
    },40);
    return ()=>{clearInterval(timer);flight.stopAnimation();};
  },[amount,ready,flight]);
  const tween=(inputRange:number[],outputRange:number[])=>flight.interpolate({inputRange,outputRange});
  const dx=width/2-20;
  return <View testID="wallet-celebration" aria-hidden pointerEvents="none"
    onLayout={e=>setWidth(e.nativeEvent.layout.width)}
    style={{width:'100%',maxWidth:360,height:242,alignItems:'center'}}>
    <Animated.View style={{position:'absolute',right:0,top:0,width:40,height:40,borderRadius:20,
      backgroundColor:'#164A31',alignItems:'center',justifyContent:'center',
      transform:[{translateX:tween([0,.65,.84,1],[0,0,-dx*.58,-dx])},
        {translateY:tween([0,.65,.84,1],[0,0,54,92])},
        {scale:tween([0,.57,.68,.93,1],[1,1,1.3,2.42,2.25])}]}}>
      <View style={{width:11,height:11,borderRadius:6,backgroundColor:'#FFF5D5'}}/>
      <View style={{marginTop:2,width:21,height:10,borderTopLeftRadius:12,borderTopRightRadius:12,backgroundColor:'#FFF5D5'}}/>
    </Animated.View>
    <Animated.View style={{width:224,height:224,opacity:tween([0,.42,.65,1],[1,1,0,0]),
      transform:[{translateX:tween([0,.2,.44,.65,1],[0,dx*.09,dx*.51,dx,dx])},
        {translateY:tween([0,.2,.44,.65,1],[0,-48,-88,-92,-92])},
        {scale:tween([0,.65,1],[1,.08,.08])}]}}>
      {ready&&<JarPlayer done={done}/>}
    </Animated.View>
    <Text style={{position:'absolute',bottom:0,fontSize:26,fontWeight:'800',color:'#164A31'}}>
      +{new Intl.NumberFormat(locale).format(count)}
    </Text>
  </View>;
}
