import { type ThemeColors, motion as motionTokens, size, space, type } from './tokens';
import { ThemedText as Text, useThemedStyles, appearanceColor } from './theme';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { AccessibilityInfo, Animated, Easing, findNodeHandle, KeyboardAvoidingView, Modal, PanResponder, Platform, Pressable, ScrollView, StyleSheet, View, type Text as NativeText, useWindowDimensions, type ViewStyle, type PointerEvent } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNarrow } from './useNarrow';
import { languageFonts, type Locale } from '../onboarding/copy';
import { useMotionPreference } from './useReducedMotion';

export function AppBottomSheet({ fixed, locale, title, closeLabel, onClose, onShow, footer, children, lockPassiveDismiss=false, expansion, backHeader=false, pricing, fullScreen=false, hideHeaderAction=false, hideTitle=false, backDisabled=false, stableRatio, onDismissRequest, overlay, scrollKey, scrollRef, billingMotion, slide=false, closeRequested=false, onBackStep }: {
  locale: Locale; title: string; closeLabel: string; onClose: () => void;
  onShow?: () => void; footer?: ReactNode; expansion?: { expandLabel: string; collapseLabel: string }; children: ReactNode; lockPassiveDismiss?:boolean; backHeader?:boolean;
  pricing?: { expanded:boolean; expand:()=>void; collapse:()=>void; collapseRatio:number };
  stableRatio?: number; onDismissRequest?:()=>void; overlay?: ReactNode; scrollKey?:string; scrollRef?: React.Ref<ScrollView>;
  billingMotion?:{closing:boolean;onClosed:()=>void;contentKey:string};
  /** Drawer motion: slides up, follows the finger, and plays its exit before onClose runs. */
  /** A compact confirmation or a money step: one size only. */
  fixed?: boolean;
  slide?:boolean; /** Lets the content ask the sliding sheet to close itself. */ closeRequested?:boolean;
  /** Replaces closing with an in-sheet step back, such as detail to list. */ onBackStep?:()=>void;
  fullScreen?:boolean; hideHeaderAction?:boolean; hideTitle?:boolean; backDisabled?:boolean;
}) {
  const styles = useThemedStyles(createStyles);
  const inset = useSafeAreaInsets();
  const preference=useMotionPreference();
  const reduced=preference??true;
  const animated=!!billingMotion||slide;
  const [leaving,setLeaving]=useState(false);
  const closing=billingMotion?.closing??(slide&&(leaving||closeRequested));
  const afterClose=useRef(billingMotion?.onClosed);afterClose.current=billingMotion?.onClosed??(slide?onClose:undefined);
  const dismiss=onBackStep??(slide?()=>setLeaving(true):onClose);
  // A drawer travels its own height, so a short sheet doesn't spend the opening offscreen.
  const [sheetSize,setSheetSize]=useState(0);
  const ready=!slide||sheetSize>0;
  const dragOffset=useRef(new Animated.Value(0)).current;
  const sheetMotion=useRef(new Animated.Value(0)).current;
  const contentMotion=useRef(new Animated.Value(1)).current;
  const useNativeDriver=Platform.OS!=='web';
  const contentKey=billingMotion?.contentKey;
  const priorKey=useRef(contentKey);
  const [backFocused,setBackFocused]=useState(false);
  const [defaultExpanded, setExpanded] = useState(false);
  const expanded = pricing?.expanded ?? defaultExpanded;
  const {height} = useWindowDimensions(), narrow = useNarrow();
  const available = height - inset.top;
  const isPricing = Boolean(pricing);
  const target = Math.max(1,Math.round(available * (expanded ? 1 : pricing?.collapseRatio ?? 0.62)));
  const lift=Math.max(1,Math.round(available*(stableRatio??pricing?.collapseRatio??1)));
  const openingDistance=useRef(lift);
  if(closing)openingDistance.current=fullScreen?height:lift;
  if(slide)openingDistance.current=sheetSize||height;
  useEffect(()=>{
    if(!animated||preference==null||!ready)return;
    if(preference){sheetMotion.setValue(closing?0:1);if(closing)afterClose.current?.();return;}
    const animation=Animated.timing(sheetMotion,{toValue:closing?0:1,duration:closing?motionTokens.sheetClose:motionTokens.sheetOpen,
      easing:closing?Easing.out(Easing.quad):Easing.out(Easing.cubic),useNativeDriver});
    animation.start(({finished})=>{if(finished&&closing)afterClose.current?.();});
    return ()=>animation.stop();
  },[animated,closing,preference,ready,sheetMotion,useNativeDriver]);
  useEffect(()=>{
    if(!animated||priorKey.current===contentKey)return;
    priorKey.current=contentKey;
    if(reduced){contentMotion.setValue(1);return;}
    contentMotion.setValue(0);
    const animation=Animated.timing(contentMotion,{toValue:1,duration:225,easing:Easing.out(Easing.cubic),useNativeDriver});
    animation.start();return ()=>animation.stop();
  },[animated,contentKey,contentMotion,reduced,useNativeDriver]);
  const sheetHeight = useRef(new Animated.Value(target)).current;
  const edgeRadius=sheetHeight.interpolate({inputRange:[Math.max(0,available-80),Math.max(1,available)],
    outputRange:[24,0],extrapolate:'clamp'});
  useEffect(()=>{
    if(!isPricing) return;
    if(reduced) { sheetHeight.setValue(target); return; }
    const motion=Animated.timing(sheetHeight,{toValue:target,duration:motionTokens.sheetResize,easing:Easing.out(Easing.cubic),useNativeDriver:false});
    motion.start();return ()=>motion.stop();
  },[isPricing,reduced,sheetHeight,target]);
  const mode = useRef(pricing);mode.current=pricing;
  const closingRef=useRef(closing);closingRef.current=closing;
  const polishGestures=useRef(animated);polishGestures.current=animated;
  const dimensions = useRef({ available,target,reduced });dimensions.current={available,target,reduced};
  const isDragging=useRef(false);
  const dragOrigin=useRef(0);
  const restoreHeight=()=>{
    const {target:next,reduced:skip}=dimensions.current;
    if(skip)sheetHeight.setValue(next);
    else Animated.timing(sheetHeight,{toValue:next,duration:motionTokens.sheetResize,easing:Easing.out(Easing.cubic),useNativeDriver:false}).start();
  };
  const heading = useRef<NativeText>(null);
  const hasOverlay=!!overlay;
  useEffect(()=>{
    if(!hasOverlay||Platform.OS!=='web'||typeof document==='undefined')return;
    const sheet=document.querySelector<HTMLElement>('[data-testid="app-bottom-sheet"]');
    const previous=document.activeElement instanceof HTMLElement?document.activeElement:null;
    if(sheet)sheet.inert=true;
    document.querySelector<HTMLElement>('[role="alertdialog"] [role="button"]')?.focus();
    return ()=>{
      if(sheet)sheet.inert=false;
      if(previous?.isConnected)previous.focus({preventScroll:true});
    };
  },[hasOverlay]);
  // Content height first, then a tall and a full-screen stop. Pricing, full-screen, expander and `fixed` sheets keep their own size.
  const resizable=!pricing&&!fullScreen&&!expansion&&!fixed;
  const canResize=useRef(resizable);canResize.current=resizable;
  const natural=useRef(0),level=useRef(0),screen=useRef(height);screen.current=height;
  const [free,setFree]=useState(false),[atFull,setAtFull]=useState(false);
  const springTo=(value:number,done?:()=>void)=>{
    if(dimensions.current.reduced){sheetHeight.setValue(value);done?.();return;}
    Animated.spring(sheetHeight,{toValue:value,tension:90,friction:14,overshootClamping:true,useNativeDriver:false}).start(({finished})=>{if(finished)done?.();});
  };
  const startResize=()=>{
    if(!canResize.current||!natural.current)return;
    const from=level.current||natural.current;
    sheetHeight.stopAnimation();sheetHeight.setValue(from);dragOrigin.current=from;setFree(true);
  };
  const settleSize=(next:number)=>{
    level.current=next<=natural.current?0:next;setAtFull(next>=screen.current);
    springTo(next,()=>{if(!level.current)setFree(false);});
  };
  const closeAction = useRef(onDismissRequest??dismiss);
  closeAction.current = onDismissRequest??dismiss;
  const backStep=useRef(onBackStep);backStep.current=onBackStep;
  const allowExpand=useRef(!!expansion);allowExpand.current=!!expansion;
  const passiveLocked=useRef(lockPassiveDismiss);passiveLocked.current=lockPassiveDismiss;
  const sliding=useRef(slide);sliding.current=slide;
  const followFinger=(distance:number)=>{
    if(!(sliding.current||canResize.current)||closingRef.current||dimensions.current.reduced)return;
    if(canResize.current&&level.current){dragOffset.setValue(0);return;}
    dragOffset.setValue(passiveLocked.current?Math.max(0,distance)*.16:Math.max(0,distance));
  };
  const releaseDrag=()=>{
    if(!sliding.current&&!canResize.current)return;
    if(dimensions.current.reduced){dragOffset.setValue(0);return;}
    Animated.timing(dragOffset,{toValue:0,duration:motionTokens.sheetClose,easing:Easing.out(Easing.cubic),useNativeDriver}).start();
  };
  const resizeFromDrag=(distance:number)=>{
    if(canResize.current){
      if(!natural.current)return;
      // Down from content height moves the whole sheet (followFinger); otherwise the sheet grows or shrinks.
      sheetHeight.setValue(Math.min(screen.current,Math.max(natural.current,dragOrigin.current-distance)));return;
    }
    const max=dimensions.current.available;
    const low=mode.current?.expanded ? max*(mode.current.collapseRatio??.62):dragOrigin.current;
    const proposed=dragOrigin.current-distance;
    const resisted=mode.current?.expanded&&proposed<low ? low-(low-proposed)*.16:Math.max(low,proposed);
    sheetHeight.setValue(Math.min(max,Math.max(max*.43,resisted)));
  };
  const settleGesture=(distance:number,velocity:number)=>{
    if(closingRef.current)return;
    const polished=polishGestures.current;
    const up=polished?(distance<-42||(distance<-14&&velocity<-.45)):distance<-35;
    const down=polished?(distance>60||(distance>18&&velocity>.50)):distance>55;
    if(canResize.current&&natural.current){
      const current=level.current||natural.current,full=screen.current;
      const stops=[natural.current,Math.round(full*.88),full].filter((stop,i,all)=>i===0||stop>all[0]+48);
      if(up){releaseDrag();settleSize(stops.find(stop=>stop>current+8)??current);return;}
      if(down&&level.current){settleSize([...stops].reverse().find(stop=>stop<current-8)??natural.current);return;}
      if(level.current){settleSize(current);return;}
      setFree(false);
    }
    if(up&&mode.current&&!mode.current.expanded){mode.current.expand();return;}
    if(down&&!passiveLocked.current){
      if(mode.current?.expanded){mode.current.collapse();return;}
      closeAction.current();
      if((sliding.current||billingMotionRef.current)&&!backStep.current)return;
    }
    releaseDrag();
    if(mode.current)restoreHeight();
  };
  const billingMotionRef=useRef(!!billingMotion);billingMotionRef.current=!!billingMotion;
  const drag = useRef(PanResponder.create({
    onMoveShouldSetPanResponder: (_, g) => !closingRef.current && Math.abs(g.dy) > 10 && Math.abs(g.dy) > Math.abs(g.dx),
    onPanResponderGrant: () => {
      startResize();
      if(!mode.current||dimensions.current.reduced)return;
      isDragging.current=true;
      dragOrigin.current=dimensions.current.target;
      sheetHeight.stopAnimation(v=>{if(isDragging.current)dragOrigin.current=v;});
    },
    onPanResponderMove: (_,g)=>{
      followFinger(g.dy);
      if(canResize.current&&!dimensions.current.reduced)resizeFromDrag(g.dy);
      if(!mode.current||!isDragging.current)return;
      resizeFromDrag(g.dy);
    },
    onPanResponderTerminate:()=>{releaseDrag();if(canResize.current&&natural.current)settleSize(level.current||natural.current);if(isDragging.current){isDragging.current=false;restoreHeight();}},
    onPanResponderRelease: (_, g) => {
      isDragging.current=false;
      if(!mode.current&&allowExpand.current&&g.dy<-35){setExpanded(true);return;}
      settleGesture(g.dy,g.vy);
    },
  })).current;
  const webStart=useRef<{y:number;t:number;lastY:number;lastT:number;velocity:number}|null>(null);
  const webDrag={
    onPointerDown:(e:PointerEvent)=>{
      const {button,isPrimary,clientY,pointerId}=e.nativeEvent;
      if(button!==0||!isPrimary||closingRef.current)return;
      const t=Date.now();webStart.current={y:clientY,t,lastY:clientY,lastT:t,velocity:0};
      dragOrigin.current=dimensions.current.target;
      startResize();
      if(mode.current&&!dimensions.current.reduced)sheetHeight.stopAnimation(v=>{if(webStart.current)dragOrigin.current=v;});
      (e.currentTarget as unknown as HTMLElement).setPointerCapture?.(pointerId);
    },
    onPointerMove:(e:PointerEvent)=>{
      const start=webStart.current;if(!start)return;
      const y=e.nativeEvent.clientY,t=Date.now();
      if(t>start.lastT)start.velocity=(y-start.lastY)/(t-start.lastT);
      start.lastY=y;start.lastT=t;
      followFinger(y-start.y);
      if(!dimensions.current.reduced&&(mode.current||canResize.current))resizeFromDrag(y-start.y);
    },
    onPointerUp:(e:PointerEvent)=>{
      const start=webStart.current;if(!start)return;
      const distance=e.nativeEvent.clientY-start.y,elapsed=Date.now()-start.lastT;webStart.current=null;
      settleGesture(distance,elapsed<90?start.velocity:0);
    },
    onPointerCancel:()=>{if(webStart.current!=null){webStart.current=null;releaseDrag();if(canResize.current&&natural.current)settleSize(level.current||natural.current);if(mode.current)restoreHeight();}},
  };
  const font = languageFonts(locale,Platform.OS==='web');
  // RN Web's ModalContent already supplies role=dialog and aria-modal; name
  // that native web dialog instead of creating a second modal on the panel.
  return <Modal {...(Platform.OS==='web'?{accessibilityLabel:title}:{})} transparent visible={!animated||preference!=null} animationType={animated||reduced ? 'none' : 'fade'} onRequestClose={()=>{if(!lockPassiveDismiss&&!closing)(onDismissRequest??dismiss)();}}
    onShow={() => {
      if (Platform.OS !== 'web') {
        const node = findNodeHandle(heading.current);
        if (node) AccessibilityInfo.setAccessibilityFocus(node);
      }
      onShow?.();
    }}>
    <KeyboardAvoidingView style={styles.stage} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Animated.View style={[StyleSheet.absoluteFillObject,animated&&{opacity:sheetMotion}]}>
        <Pressable testID="sheet-backdrop" style={styles.shade} onPress={()=>{if(!lockPassiveDismiss&&!closing)(onDismissRequest??dismiss)();}} accessible={false} importantForAccessibility="no"
          focusable={false} tabIndex={-1} aria-hidden />
      </Animated.View>
      <Animated.View testID="app-bottom-sheet" onLayout={event=>{const laid=event.nativeEvent.layout.height;if(resizable&&!free)natural.current=Math.round(laid);if(slide)setSheetSize(Math.ceil(laid));}} accessibilityViewIsModal={Platform.OS!=='web'}
        {...(Platform.OS==='web'?{role:'group' as const}:{'aria-modal':true})} aria-label={title} aria-hidden={!!overlay||closing} pointerEvents={closing?'none':'auto'}
        accessibilityElementsHidden={!!overlay||closing} importantForAccessibility={overlay||closing?"no-hide-descendants":"auto"}
        style={[styles.sheet,expanded&&expansion&&styles.expanded,{maxHeight:pricing?available:fullScreen?height:expanded?'97%':'90%',paddingBottom:Math.max(inset.bottom,space.md)},pricing&&{height:sheetHeight,borderTopLeftRadius:edgeRadius,borderTopRightRadius:edgeRadius},!!stableRatio&&{height:Math.round(available*stableRatio)},fullScreen&&!pricing&&[styles.full,{paddingTop:inset.top}],resizable&&free&&{height:sheetHeight,maxHeight:height},resizable&&atFull&&{maxWidth:undefined,borderTopLeftRadius:0,borderTopRightRadius:0,paddingTop:inset.top},{transform:[...(animated?[{translateY:sheetMotion.interpolate({inputRange:[0,1],outputRange:[openingDistance.current,0]})}]:[]),...(slide||resizable?[{translateY:dragOffset}]:[])]}]}>
        {(!fullScreen||pricing)&&<View testID={pricing?"pricing-drag-handle":undefined} style={[styles.grabArea,(pricing||onDismissRequest||slide||resizable)&&styles.dragHandle]} {...((pricing||onDismissRequest||slide||resizable)&&Platform.OS==='web'?webDrag:drag.panHandlers)} accessible={false} importantForAccessibility="no">
          <View style={styles.grab}/>
        </View>}
        <View {...(resizable&&Platform.OS!=='web'?drag.panHandlers:{})} style={[styles.header,expansion&&styles.expansionHeader,backHeader&&!hideHeaderAction&&styles.backHeader,fullScreen&&!pricing&&styles.fullHeader,narrow&&styles.narrowHeader]}>
          {backHeader && !hideHeaderAction && <Pressable testID="sheet-back" accessibilityRole="button" accessibilityLabel={closeLabel}
            onPress={dismiss} disabled={backDisabled} onBlur={()=>setBackFocused(false)}
            onFocus={e=>setBackFocused(Platform.OS!=='web'||!!(e.target as unknown as HTMLElement)?.matches?.(':focus-visible'))}
            style={({pressed})=>[styles.close,pressed&&styles.backPressed,backFocused&&styles.backFocused]}>
            <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={styles.backIcon}><View style={styles.backTip}/><View style={styles.backStem}/></View>
          </Pressable>}
          {!hideTitle&&<Text ref={heading} accessibilityRole="header" aria-level={2} style={[styles.title,narrow&&styles.narrowTitle,{fontFamily:font.strong}]}>{title}</Text>}
          {expansion && !pricing && <Pressable testID="sheet-expand" accessibilityRole="button" accessibilityState={{expanded}} aria-expanded={expanded}
            accessibilityLabel={expanded?expansion.collapseLabel:expansion.expandLabel} onPress={()=>setExpanded(v=>!v)} style={styles.close}>
            <Text aria-hidden style={styles.expandIcon}>{expanded?'↓':'↑'}</Text>
          </Pressable>}
          {!backHeader && !hideHeaderAction && <Pressable testID="sheet-close" accessibilityRole="button" accessibilityLabel={closeLabel}
            onPress={dismiss} style={styles.close}>
            <Text aria-hidden style={styles.closeIcon}>×</Text>
          </Pressable>}
        </View>
        <ScrollView ref={scrollRef} key={scrollKey} keyboardShouldPersistTaps="handled" contentContainerStyle={[styles.content,narrow&&styles.narrowSide]}
          style={[styles.scroll,(pricing||fullScreen||!!stableRatio||free)&&styles.pricingScroll]} nestedScrollEnabled>
          {billingMotion&&!pricing&&!fullScreen?<Animated.View style={{
            opacity:contentMotion.interpolate({inputRange:[0,1],outputRange:[.91,1]}),
            transform:[{translateY:contentMotion.interpolate({inputRange:[0,1],outputRange:[5,0]})}],
          }}>{children}</Animated.View>:children}
        </ScrollView>
        {!!footer && <View style={[styles.footer,narrow&&styles.narrowSide]}>{footer}</View>}
      </Animated.View>
      {overlay}
    </KeyboardAvoidingView>
  </Modal>;
}

const createStyles = (colors: ThemeColors) => StyleSheet.create({
  stage:{flex:1,justifyContent:'flex-end'},
  shade:{...StyleSheet.absoluteFillObject,backgroundColor:appearanceColor(colors, '#14362466', 'scrim')},
  sheet:{backgroundColor:colors.canvas,borderTopLeftRadius:24,borderTopRightRadius:24,width:'100%',maxWidth:650,
    alignSelf:'center',overflow:'hidden'},
  full:{flex:1,maxWidth:undefined,borderTopLeftRadius:0,borderTopRightRadius:0},
  fullHeader:{paddingTop:space.sm,paddingBottom:space.sm,borderBottomWidth:1,borderColor:colors.border},
  pricingScroll:{flexGrow:1},
  dragHandle:{height:24,...(Platform.OS==='web'?{touchAction:'none'}:{})} as ViewStyle,
  backHeader:{paddingHorizontal:space.md,gap:space.xs},
  backFocused:{outlineWidth:2,outlineOffset:2,outlineStyle:'solid',outlineColor:colors.focus},
  backPressed:{backgroundColor:colors.primarySoft},
  backIcon:{width:20,height:20,justifyContent:'center',alignItems:'center'},
  backTip:{position:'absolute',left:3,width:9,height:9,borderLeftWidth:2,borderBottomWidth:2,borderColor:colors.primary,transform:[{rotate:'45deg'}]},
  backStem:{width:14,height:2,backgroundColor:colors.primary},
  expanded:{height:'97%'},
  expandIcon:{fontSize:20,lineHeight:28,color:colors.primary},
  grabArea:{height:21,alignItems:'center',justifyContent:'center'},
  grab:{width:36,height:4,borderRadius:4,backgroundColor:colors.controlBorder},
  header:{paddingHorizontal:space.xl, flexDirection:'row', alignItems:'center',gap:space.base},
  expansionHeader:{gap:space.xs},
  title:{...type.headline,color:colors.text,fontSize:23,lineHeight:30,flex:1},
  narrowHeader:{paddingHorizontal:space.base,gap:space.xs},narrowSide:{paddingHorizontal:space.base},narrowTitle:{fontSize:20,lineHeight:28},
  close:{width:size.touch,height:size.touch,borderRadius:size.touch/2,alignItems:'center',justifyContent:'center'},
  closeIcon:{fontSize:27,lineHeight:32,color:colors.primary},
  scroll:{flexGrow:0,flexShrink:1,minHeight:0},
  content:{paddingHorizontal:space.xl,paddingTop:space.sm,paddingBottom:space.md,gap:space.md},
  footer:{borderTopWidth:1,borderColor:colors.border,paddingHorizontal:space.xl,paddingTop:space.md,gap:space.sm},
});
