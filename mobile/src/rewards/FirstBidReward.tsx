import { BlurView } from 'expo-blur';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AccessibilityInfo, Animated, BackHandler, Easing, findNodeHandle, Image, Platform, Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import { WebView } from 'react-native-webview';
import { useMotionPreference } from '../ui/useReducedMotion';
import { nativeRewardHtml } from './native-document';
import { giftArt, voucherArt } from './reward-art';
import { rewardCopy } from './reward-copy';
import { rewardDuration } from './reward-motion';
import type { RewardProps } from './reward-props';

type Stage='loading'|'sealed'|'opening'|'revealed'|'stowing';
type Frame={left:number;top:number;width:number;height:number};
export function FirstBidReward({visible, ...props}: RewardProps) {
  return visible ? <RewardView {...props} /> : null;
}
function RewardView({locale,onDismiss,profileTarget}:Omit<RewardProps,'visible'>) {
  const [phase,setPhase] = useState<Stage>('loading');
  const [failed,setFailed] = useState(false);
  const [rect,setRect] = useState<Frame|null>(null);
  const [destination, setDestination] = useState({x:0,y:0});
  const phaseRef=useRef<Stage>('loading');
  const alive=useRef(true);
  const action = useRef<View>(null);
  const root = useRef<View>(null);
  const renderer = useRef<WebView>(null);
  const timeout = useRef<ReturnType<typeof setTimeout>|undefined>(undefined);
  const flight=useRef(new Animated.Value(0)).current;
  const flightRun=useRef<Animated.CompositeAnimation|null>(null);
  const reduced=useMotionPreference();
  const windowSize = useWindowDimensions();
  const [layout,setLayout]=useState<{width:number;height:number}|null>(null);
  const {width,height}=layout??windowSize;
  const size = Math.min(276,width-52,height*.55);
  const copy=rewardCopy[locale];
  const cardFrame=rect??{left:(width-size)/2,top:(height-size/1.6)/2,width:size,height:size/1.6};
  const giftSize=Math.min(340,width*.86,height*.59)*.65;
  const giftFrame={left:(width-giftSize)/2,top:(height-giftSize)/2,width:giftSize,height:giftSize};
  const html=useMemo(()=>({html:nativeRewardHtml(locale)}),[locale]);

  const move=useCallback((next:Stage)=>{phaseRef.current=next;setPhase(next);},[]);
  const fallback=useCallback((next:'sealed'|'revealed')=>{clearTimeout(timeout.current);setFailed(true);setRect(null);move(next);},[move]);
  const arm=useCallback((ms:number,next:'sealed'|'revealed')=>{clearTimeout(timeout.current);timeout.current=setTimeout(()=>fallback(next),ms);},[fallback]);
  useEffect(()=>{
    if(reduced===null)return;
    if(reduced && (phaseRef.current==='loading'||phaseRef.current==='sealed')) fallback('sealed');
    else if(!reduced && phaseRef.current==='loading') arm(10500,'sealed');
    // Preference changes never reset a reveal or grant an entitlement.
    if(reduced && phaseRef.current==='opening') fallback('revealed');
    return ()=>clearTimeout(timeout.current);
  },[reduced,arm,fallback]);
  useEffect(()=>{
    alive.current=true;
    return ()=>{alive.current=false;clearTimeout(timeout.current);flightRun.current?.stop();};
  },[]);
  useEffect(()=>{
    if(phase!=='sealed'&&phase!=='revealed')return;
    const frame=requestAnimationFrame(()=>{
      const node=findNodeHandle(action.current);
      if(node)AccessibilityInfo.setAccessibilityFocus(node);
    });
    return ()=>cancelAnimationFrame(frame);
  },[phase]);

  function open() {
    if(phaseRef.current!=='sealed')return;
    if(failed || reduced!==false) {move('revealed');return;}
    move('opening');
    renderer.current?.injectJavaScript('window.swabhimaanReveal?.();true;');
    arm(10500,'revealed');
  }
  function dismiss() {
    const previous=phaseRef.current;
    if(previous==='opening'||previous==='stowing')return;
    if(previous!=='revealed'||reduced!==false||!profileTarget.current||!root.current) {onDismiss();return;}
    const anchor=profileTarget.current;
    move('stowing');
    // Measure the real Profile control in window coordinates, not a guessed corner.
    const deadline=setTimeout(()=>{if(alive.current)onDismiss();},800);
    root.current.measureInWindow((x,y)=>{
      anchor.measureInWindow((tx,ty,tw,th)=>{
        if(!alive.current||!tw||!th||ty+th<=y||ty>y+height)return;
        setDestination({x:tx+tw/2-x-cardFrame.left-cardFrame.width/2,y:ty+th/2-y-cardFrame.top-cardFrame.height/2});
        flightRun.current=Animated.timing(flight,{toValue:1,duration:rewardDuration(500),easing:Easing.inOut(Easing.cubic),useNativeDriver:true});
        flightRun.current.start(({finished})=>{clearTimeout(deadline);if(finished&&alive.current)onDismiss();});
      });
    });
    clearTimeout(timeout.current);
    timeout.current=deadline;
  }
  useEffect(()=>{
    const subscription=BackHandler.addEventListener('hardwareBackPress',()=>{dismiss();return true;});
    return ()=>subscription.remove();
  });
  const onRendererError=()=>{if(phaseRef.current!=='stowing')fallback(phaseRef.current==='opening'||phaseRef.current==='revealed'?'revealed':'sealed');};
  const virtual= !failed&&reduced===false&&phase!=='stowing';
  return <View ref={root} collapsable={false} onLayout={e=>{const {width,height}=e.nativeEvent.layout;setLayout({width,height});}} accessibilityViewIsModal testID="first-bid-reward" style={styles.overlay}>
    <BlurView intensity={38} tint="dark" experimentalBlurMethod={Platform.OS==='android'?'dimezisBlurView':undefined} style={StyleSheet.absoluteFill}/>
    <View style={styles.veil}/>
    <Pressable accessible={false} style={StyleSheet.absoluteFill} onPress={()=>{if(phase==='revealed')dismiss();}}/>
    {virtual&&<View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={StyleSheet.absoluteFill}>
      <WebView ref={renderer} source={html} originWhitelist={['about:blank']}
        onShouldStartLoadWithRequest={req=>req.url==='about:blank'} scrollEnabled={false}
        setSupportMultipleWindows={false} javaScriptCanOpenWindowsAutomatically={false} domStorageEnabled={false}
        allowFileAccess={false} allowFileAccessFromFileURLs={false} allowUniversalAccessFromFileURLs={false}
        style={styles.web} onError={onRendererError} onContentProcessDidTerminate={onRendererError} onRenderProcessGone={onRendererError}
        onMessage={event=>{
          let value: {state?:string;rect?:number[]};
          try {value=JSON.parse(event.nativeEvent.data);} catch {return;}
          if(value?.state==='sealed'&&phaseRef.current==='loading'){clearTimeout(timeout.current);move('sealed');}
          if(value?.state==='revealed'&&phaseRef.current==='opening'){
            clearTimeout(timeout.current);
            const r=value.rect;
            if(r?.length===4&&r.every(Number.isFinite)&&r[0]>=0&&r[1]>=0&&r[2]>0&&r[3]>0&&r[0]+r[2]<=width+1&&r[1]+r[3]<=height+1)
              setRect({left:r[0],top:r[1],width:r[2],height:r[3]});
            move('revealed');
          }
        }}/>
    </View>}
    {(phase==='sealed'||phase==='revealed')&&<Pressable ref={action} accessibilityRole="button" accessibilityLanguage={locale}
      accessibilityLabel={phase==='revealed'?`${copy.contact}. ${copy.terms} ${copy.save}`:copy.open}
      testID={phase==='revealed'?'reward-voucher-save':'reward-box-touch'} onPress={phase==='revealed'?dismiss:open}
      style={[styles.action,phase==='revealed'?cardFrame:giftFrame]}>
      {!virtual&&<Image accessible={false} source={phase==='revealed'?voucherArt[locale]:giftArt} resizeMode="contain" style={styles.art}/>}
    </Pressable>}
    {phase==='stowing'&&<Animated.View pointerEvents="none" style={[styles.action,cardFrame,{
      opacity:flight.interpolate({inputRange:[0,.75,1],outputRange:[1,1,0]}),
      transform:[
        {translateX:flight.interpolate({inputRange:[0,.55,1],outputRange:[0,destination.x*.33,destination.x]})},
        {translateY:flight.interpolate({inputRange:[0,.55,1],outputRange:[0,destination.y*.48-26,destination.y]})},
        {rotate:flight.interpolate({inputRange:[0,1],outputRange:['0deg','-11deg']})},
        {scale:flight.interpolate({inputRange:[0,.55,1],outputRange:[1,.62,.09]})},
      ],
    }]}><Image accessible={false} source={voucherArt[locale]} resizeMode="contain" style={styles.art}/></Animated.View>}
  </View>;
}
const styles=StyleSheet.create({
  overlay:{...StyleSheet.absoluteFillObject,zIndex:30},
  veil:{...StyleSheet.absoluteFillObject,backgroundColor:'rgba(14,32,23,.57)'},
  action:{position:'absolute'},
  art:{width:'100%',height:'100%'},
  web:{backgroundColor:'transparent'},
});
