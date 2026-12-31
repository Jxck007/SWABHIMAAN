import { BlurView } from 'expo-blur';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AccessibilityInfo, Animated, BackHandler, Easing, findNodeHandle, Image, Platform, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { WebView } from 'react-native-webview';
import { useMotionPreference } from '../ui/useReducedMotion';
import { nativeRewardHtml } from './native-document';
import { giftArt, voucherArt } from './reward-art';
import { rewardCopy } from './reward-copy';
import { REWARD_OPEN_BUDGET_MS, REWARD_READY_BUDGET_MS, rewardCardFrame, rewardDuration } from './reward-motion';
import type { RewardProps } from './reward-props';
import { SkipAnimation } from './SkipAnimation';
import { CelebrationGlow, CelebrationHeadline, CelebrationStars } from './Celebration';

type Stage='loading'|'sealed'|'opening'|'revealed'|'stowing';
type Frame={left:number;top:number;width:number;height:number};
export function FirstBidReward({visible, ...props}: RewardProps) {
  return visible ? <RewardView {...props} /> : null;
}
function RewardView({locale,onDismiss,profileTarget,presentationOnly=false}:Omit<RewardProps,'visible'>) {
  const [phase,setPhase] = useState<Stage>('loading');
  const [failed,setFailed] = useState(false);
  const [rect,setRect] = useState<Frame|null>(null);
  const [destination, setDestination] = useState({x:0,y:0});
  const phaseRef=useRef<Stage>('loading');
  const alive=useRef(true);
  const dismissed=useRef(false);
  const interacted=useRef(false);
  const dismissRef=useRef(onDismiss);
  dismissRef.current=onDismiss;
  const action = useRef<View>(null);
  const closeAction = useRef<View>(null);
  const root = useRef<View>(null);
  const renderer = useRef<WebView>(null);
  const timeout = useRef<ReturnType<typeof setTimeout>|undefined>(undefined);
  const flight=useRef(new Animated.Value(0)).current;
  const flightRun=useRef<Animated.CompositeAnimation|null>(null);
  const reduced=useMotionPreference();
  const windowSize = useWindowDimensions();
  const [layout,setLayout]=useState<{width:number;height:number}|null>(null);
  const {width,height}=layout??windowSize;
  const copy=rewardCopy[locale];
  const finishLabel=presentationOnly?copy.close:copy.save;
  const cardFrame=rect??rewardCardFrame(width,height);
  useEffect(()=>setRect(null),[width,height]);
  const giftSize=Math.min(340,width*.86,height*.59)*.65;
  const giftFrame={left:(width-giftSize)/2,top:(height-giftSize)/2,width:giftSize,height:giftSize};
  const visualFrame=phase==='revealed'?cardFrame:giftFrame;
  const actionWidth=Math.min(width-32,Math.max(visualFrame.width,220));
  const html=useMemo(()=>({html:nativeRewardHtml(locale)}),[locale]);

  const move=useCallback((next:Stage)=>{phaseRef.current=next;setPhase(next);},[]);
  const fallback=useCallback((next:'sealed'|'revealed')=>{
    if(phaseRef.current==='stowing'||(next==='sealed'&&phaseRef.current!=='loading'))return;
    clearTimeout(timeout.current);setFailed(true);setRect(null);move(next);
  },[move]);
  const arm=useCallback((ms:number,next:'sealed'|'revealed')=>{clearTimeout(timeout.current);timeout.current=setTimeout(()=>fallback(next),ms);},[fallback]);
  useEffect(()=>{
    if(reduced===null)return;
    if(reduced && (phaseRef.current==='loading'||phaseRef.current==='sealed'||phaseRef.current==='opening')) fallback('revealed');
    else if(!reduced && phaseRef.current==='loading') arm(REWARD_READY_BUDGET_MS,'sealed');
    // Preference changes never reset a reveal or grant an entitlement.
    return ()=>clearTimeout(timeout.current);
  },[reduced,arm,fallback]);
  useEffect(()=>{
    alive.current=true;
    return ()=>{
      alive.current=false;clearTimeout(timeout.current);flightRun.current?.stop();
      // Save was already chosen: route interruption can cancel the transfer,
      // but must not cause the reward presentation to replay.
      if(interacted.current&&!dismissed.current){dismissed.current=true;dismissRef.current();}
    };
  },[]);
  useEffect(()=>{
    if(phase==='stowing')return;
    const frame=requestAnimationFrame(()=>{
      const node=findNodeHandle(phase==='sealed'||phase==='revealed'?action.current:closeAction.current);
      if(node)AccessibilityInfo.setAccessibilityFocus(node);
    });
    return ()=>cancelAnimationFrame(frame);
  },[phase]);

  function open() {
    if(phaseRef.current!=='sealed')return;
    interacted.current=true;
    if(failed || reduced!==false) {move('revealed');return;}
    move('opening');
    renderer.current?.injectJavaScript('window.swabhimaanReveal?.();true;');
    arm(REWARD_OPEN_BUDGET_MS,'revealed');
  }
  function skip() {
    if(phaseRef.current==='revealed'||phaseRef.current==='stowing')return;
    interacted.current=true;
    fallback('revealed');
  }
  const finishDismiss=useCallback(()=>{
    if(!alive.current||dismissed.current)return;
    dismissed.current=true;
    clearTimeout(timeout.current);
    dismissRef.current();
  },[]);
  useEffect(()=>{
    if(reduced===true&&phaseRef.current==='stowing'){flightRun.current?.stop();finishDismiss();}
  },[reduced,finishDismiss]);
  function dismiss() {
    const previous=phaseRef.current;
    if(dismissed.current)return;
    interacted.current=true;
    if(previous==='stowing'){flightRun.current?.stop();finishDismiss();return;}
    if(previous!=='revealed'){finishDismiss();return;}
    if(presentationOnly||reduced!==false||!profileTarget.current||!root.current) {finishDismiss();return;}
    const anchor=profileTarget.current;
    move('stowing');
    // Measure the real Profile control in window coordinates, not a guessed corner.
    const deadline=setTimeout(finishDismiss,800);
    root.current.measureInWindow((x,y)=>{
      anchor.measureInWindow((tx,ty,tw,th)=>{
        if(!alive.current||dismissed.current||!tw||!th||ty+th<=y||ty>y+height)return;
        setDestination({x:tx+tw/2-x-cardFrame.left-cardFrame.width/2,y:ty+th/2-y-cardFrame.top-cardFrame.height/2});
        flightRun.current=Animated.timing(flight,{toValue:1,duration:rewardDuration(500),easing:Easing.inOut(Easing.cubic),useNativeDriver:true});
        flightRun.current.start(({finished})=>{clearTimeout(deadline);if(finished)finishDismiss();});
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
  const celebration={mood:phase==='revealed'?'won':phase==='opening'?'opening':'waiting',subject:phase==='revealed'?cardFrame:giftFrame,still:reduced!==false} as const;
  return <View ref={root} collapsable={false} onLayout={e=>{const {width,height}=e.nativeEvent.layout;setLayout({width,height});}} accessibilityViewIsModal testID={presentationOnly?"reward-preview":"first-bid-reward"} style={styles.overlay}>
    <BlurView intensity={38} tint="dark" experimentalBlurMethod={Platform.OS==='android'?'dimezisBlurView':undefined} style={StyleSheet.absoluteFill}/>
    <View style={styles.veil}/>
    {phase!=='loading'&&phase!=='stowing'&&<CelebrationGlow {...celebration}/>}
    {presentationOnly&&phase==='revealed'&&<View pointerEvents="none" style={styles.previewNote} testID="reward-preview-note">
      <Text style={[styles.previewTitle,{fontFamily:copy.titleFont}]}>{copy.previewTitle}</Text>
    </View>}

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
      accessibilityLabel={phase==='revealed'?`${copy.contact}. ${copy.terms} ${finishLabel}`:copy.open}
      testID={phase==='revealed'?'reward-voucher-save':'reward-box-touch'} onPress={phase==='revealed'?dismiss:open}
      style={[styles.action,{top:visualFrame.top,left:visualFrame.left+(visualFrame.width-actionWidth)/2,width:actionWidth,minHeight:visualFrame.height+(phase==='revealed'&&!presentationOnly?60:0)}]}>
      <View pointerEvents="none" style={{height:visualFrame.height,width:visualFrame.width,alignSelf:'center'}}>
        {!virtual&&<Image accessible={false} source={phase==='revealed'?voucherArt[locale]:giftArt} resizeMode="contain" style={styles.art}/>}
      </View>
      {phase==='revealed'&&!presentationOnly&&<View pointerEvents="none" style={styles.prompt} testID="reward-save-prompt">
        <Text accessible={false} style={[styles.promptText,{fontFamily:copy.bodyFont}]}>{finishLabel}</Text>
      </View>}
    </Pressable>}
    {(phase==='loading'||phase==='opening')&&<Text testID="reward-motion-status" accessibilityRole="text" accessibilityLiveRegion="polite"
      style={[styles.motionStatus,{fontFamily:copy.bodyFont}]}>{phase==='loading'?copy.surprise:copy.opening}</Text>}
    {phase!=='loading'&&phase!=='stowing'&&<CelebrationStars {...celebration}/>}
    {(phase==='sealed'||(phase==='revealed'&&!presentationOnly))&&<CelebrationHeadline key={phase} locale={locale} still={celebration.still}
      text={phase==='sealed'?copy.special:copy.yours} above={height/2-visualFrame.top+(phase==='sealed'?44:36)}/>}
    {(phase==='loading'||phase==='sealed'||phase==='opening')&&<SkipAnimation ref={closeAction} testID="reward-skip" locale={locale} onPress={skip}/>}
    {phase==='revealed'&&presentationOnly&&<SkipAnimation testID="reward-close" locale={locale} label={copy.close} onPress={dismiss}/>}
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
  veil:{...StyleSheet.absoluteFillObject,backgroundColor:'rgba(14,32,23,.7)'},
  action:{position:'absolute'},
  art:{width:'100%',height:'100%'},
  prompt:{alignSelf:'center',minWidth:144,maxWidth:'100%',minHeight:48,marginTop:12,paddingHorizontal:16,paddingVertical:10,justifyContent:'center',
    backgroundColor:'#164A31',borderWidth:1,borderColor:'#849A74',borderRadius:12},
  promptText:{textAlign:'center',fontSize:16,lineHeight:24,color:'#FFFFFF'},
  previewNote:{position:'absolute',top:12,left:16,right:16,alignItems:'center',zIndex:2},
  previewTitle:{fontSize:16,lineHeight:22,textAlign:'center',color:'#FFFFFF'},
  motionStatus:{position:'absolute',bottom:84,left:24,right:24,textAlign:'center',fontSize:16,lineHeight:24,color:'#FFFFFF'},
  web:{backgroundColor:'transparent'},
});
