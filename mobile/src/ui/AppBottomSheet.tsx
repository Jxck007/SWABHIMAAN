import { useEffect, useRef, useState, type ReactNode } from 'react';
import { AccessibilityInfo, Animated, Easing, findNodeHandle, KeyboardAvoidingView, Modal, PanResponder, Platform, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions, type ViewStyle, type PointerEvent } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { languageFonts, type Locale } from '../onboarding/copy';
import { useReducedMotion } from './useReducedMotion';
import { colors, space, type } from './tokens';

export function AppBottomSheet({ locale, title, closeLabel, onClose, onShow, footer, children, lockPassiveDismiss=false, expansion, backHeader=false, pricing, fullScreen=false, hideHeaderAction=false, hideTitle=false, backDisabled=false, stableRatio, onDismissRequest, overlay, scrollKey }: {
  locale: Locale; title: string; closeLabel: string; onClose: () => void;
  onShow?: () => void; footer?: ReactNode; expansion?: { expandLabel: string; collapseLabel: string }; children: ReactNode; lockPassiveDismiss?:boolean; backHeader?:boolean;
  pricing?: { expanded:boolean; expand:()=>void; collapse:()=>void; collapseRatio:number };
  stableRatio?: number; onDismissRequest?:()=>void; overlay?: ReactNode; scrollKey?:string;
  fullScreen?:boolean; hideHeaderAction?:boolean; hideTitle?:boolean; backDisabled?:boolean;
}) {
  const inset = useSafeAreaInsets();
  const reduced = useReducedMotion();
  const [backFocused,setBackFocused]=useState(false);
  const [defaultExpanded, setExpanded] = useState(false);
  const expanded = pricing?.expanded ?? defaultExpanded;
  const {height} = useWindowDimensions();
  const available = height - inset.top;
  const isPricing = Boolean(pricing);
  const target = Math.max(1,Math.round(available * (expanded ? 1 : pricing?.collapseRatio ?? 0.62)));
  const sheetHeight = useRef(new Animated.Value(target)).current;
  useEffect(()=>{
    if(!isPricing) return;
    if(reduced) { sheetHeight.setValue(target); return; }
    const motion=Animated.timing(sheetHeight,{toValue:target,duration:235,easing:Easing.out(Easing.cubic),useNativeDriver:false});
    motion.start();return ()=>motion.stop();
  },[isPricing,reduced,sheetHeight,target]);
  const mode = useRef(pricing);mode.current=pricing;
  const dimensions = useRef({ available,target,reduced });dimensions.current={available,target,reduced};
  const isDragging=useRef(false);
  const dragOrigin=useRef(0);
  const restoreHeight=()=>{
    const {target:next,reduced:skip}=dimensions.current;
    if(skip)sheetHeight.setValue(next);
    else Animated.timing(sheetHeight,{toValue:next,duration:235,easing:Easing.out(Easing.cubic),useNativeDriver:false}).start();
  };
  const heading = useRef<Text>(null);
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
  const closeAction = useRef(onDismissRequest??onClose);
  closeAction.current = onDismissRequest??onClose;
  const allowExpand=useRef(!!expansion);allowExpand.current=!!expansion;
  const passiveLocked=useRef(lockPassiveDismiss);passiveLocked.current=lockPassiveDismiss;
  const drag = useRef(PanResponder.create({
    onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dy) > 10 && Math.abs(g.dy) > Math.abs(g.dx),
    onPanResponderGrant: () => {
      if(!mode.current||dimensions.current.reduced)return;
      isDragging.current=true;
      dragOrigin.current=dimensions.current.target;
      sheetHeight.stopAnimation(v=>{if(isDragging.current)dragOrigin.current=v;});
    },
    onPanResponderMove: (_,g)=>{
      if(!mode.current||!isDragging.current)return;
      const max=dimensions.current.available;
      sheetHeight.setValue(Math.min(max,Math.max(mode.current.expanded?max*.43:dragOrigin.current,dragOrigin.current-g.dy)));
    },
    onPanResponderTerminate:()=>{if(isDragging.current){isDragging.current=false;restoreHeight();}},
    onPanResponderRelease: (_, g) => {
      if(isDragging.current){isDragging.current=false;restoreHeight();}
      if (g.dy < -35) {if(mode.current)mode.current.expand();else if(allowExpand.current)setExpanded(true);}
      if (g.dy > 55 && !passiveLocked.current) {
        if(mode.current?.expanded) mode.current.collapse();else closeAction.current();
      }
    },
  })).current;
  const webStart=useRef<number|null>(null);
  const webDrag={
    onPointerDown:(e:PointerEvent)=>{
      const {button,isPrimary,clientY,pointerId}=e.nativeEvent;
      if(button!==0||!isPrimary)return;
      webStart.current=clientY;dragOrigin.current=dimensions.current.target;
      (e.currentTarget as unknown as HTMLElement).setPointerCapture?.(pointerId);
    },
    onPointerMove:(e:PointerEvent)=>{
      if(webStart.current==null||dimensions.current.reduced||!mode.current)return;
      const max=dimensions.current.available;
      sheetHeight.setValue(Math.min(max,Math.max(mode.current.expanded?max*.43:dragOrigin.current,dragOrigin.current-(e.nativeEvent.clientY-webStart.current))));
    },
    onPointerUp:(e:PointerEvent)=>{
      if(webStart.current==null)return;
      const distance=e.nativeEvent.clientY-webStart.current;webStart.current=null;
      if(mode.current)restoreHeight();
      if(distance<-35)mode.current?.expand();
      if(distance>55&&!passiveLocked.current){
        if(mode.current?.expanded)mode.current.collapse();else closeAction.current();
      }
    },
    onPointerCancel:()=>{if(webStart.current!=null){webStart.current=null;if(mode.current)restoreHeight();}},
  };
  const font = languageFonts(locale);
  return <Modal transparent visible animationType={reduced ? 'none' : 'fade'} onRequestClose={onDismissRequest??onClose}
    onShow={() => {
      if (Platform.OS !== 'web') {
        const node = findNodeHandle(heading.current);
        if (node) AccessibilityInfo.setAccessibilityFocus(node);
      }
      onShow?.();
    }}>
    <KeyboardAvoidingView style={styles.stage} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Pressable testID="sheet-backdrop" style={styles.shade} onPress={()=>{if(!lockPassiveDismiss)(onDismissRequest??onClose)();}} accessible={false} importantForAccessibility="no"
        focusable={false} tabIndex={-1} aria-hidden />
      <Animated.View testID="app-bottom-sheet" accessibilityViewIsModal aria-modal aria-label={title} aria-hidden={!!overlay}
        accessibilityElementsHidden={!!overlay} importantForAccessibility={overlay?"no-hide-descendants":"auto"}
        style={[styles.sheet,expanded&&expansion&&styles.expanded,{maxHeight:pricing?available:fullScreen?height:expanded?'97%':'90%',paddingBottom:Math.max(inset.bottom,space.md)},pricing&&{height:sheetHeight},!!stableRatio&&{height:Math.round(available*stableRatio)},fullScreen&&[pricing?styles.fullPricing:styles.full,{paddingTop:inset.top}]]}>
        {!fullScreen&&<View testID={pricing?"pricing-drag-handle":undefined} style={[styles.grabArea,(pricing||onDismissRequest)&&styles.dragHandle]} {...((pricing||onDismissRequest)&&Platform.OS==='web'?webDrag:drag.panHandlers)} accessible={false} importantForAccessibility="no">
          <View style={styles.grab}/>
        </View>}
        <View style={[styles.header,expansion&&styles.expansionHeader,backHeader&&!hideHeaderAction&&styles.backHeader,fullScreen&&styles.fullHeader]}>
          {backHeader && !hideHeaderAction && <Pressable testID="sheet-back" accessibilityRole="button" accessibilityLabel={closeLabel}
            onPress={onClose} disabled={backDisabled} onBlur={()=>setBackFocused(false)}
            onFocus={e=>setBackFocused(Platform.OS!=='web'||!!(e.target as unknown as HTMLElement)?.matches?.(':focus-visible'))}
            style={({pressed})=>[styles.close,pressed&&styles.backPressed,backFocused&&styles.backFocused]}>
            <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={styles.backIcon}><View style={styles.backTip}/><View style={styles.backStem}/></View>
          </Pressable>}
          {!hideTitle&&<Text ref={heading} accessibilityRole="header" style={[styles.title,{fontFamily:font.strong}]}>{title}</Text>}
          {expansion && !pricing && <Pressable testID="sheet-expand" accessibilityRole="button" accessibilityState={{expanded}} aria-expanded={expanded}
            accessibilityLabel={expanded?expansion.collapseLabel:expansion.expandLabel} onPress={()=>setExpanded(v=>!v)} style={styles.close}>
            <Text aria-hidden style={styles.expandIcon}>{expanded?'↓':'↑'}</Text>
          </Pressable>}
          {!backHeader && !hideHeaderAction && <Pressable testID="sheet-close" accessibilityRole="button" accessibilityLabel={closeLabel}
            onPress={onClose} style={styles.close}>
            <Text aria-hidden style={styles.closeIcon}>×</Text>
          </Pressable>}
        </View>
        <ScrollView key={scrollKey} keyboardShouldPersistTaps="handled" contentContainerStyle={styles.content}
          style={[styles.scroll,(pricing||fullScreen||!!stableRatio)&&styles.pricingScroll]} nestedScrollEnabled>
          {children}
        </ScrollView>
        {!!footer && <View style={styles.footer}>{footer}</View>}
      </Animated.View>
      {overlay}
    </KeyboardAvoidingView>
  </Modal>;
}

const styles = StyleSheet.create({
  stage:{flex:1,justifyContent:'flex-end'},
  shade:{...StyleSheet.absoluteFillObject,backgroundColor:'#17251E66'},
  sheet:{backgroundColor:colors.canvas,borderTopLeftRadius:24,borderTopRightRadius:24,width:'100%',maxWidth:650,
    alignSelf:'center',overflow:'hidden'},
  fullPricing:{borderTopLeftRadius:0,borderTopRightRadius:0},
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
  close:{width:44,height:44,borderRadius:22,alignItems:'center',justifyContent:'center'},
  closeIcon:{fontSize:27,lineHeight:32,color:colors.primary},
  scroll:{flexGrow:0,flexShrink:1,minHeight:0},
  content:{paddingHorizontal:space.xl,paddingTop:space.sm,paddingBottom:space.md,gap:space.md},
  footer:{borderTopWidth:1,borderColor:colors.border,paddingHorizontal:space.xl,paddingTop:space.md,gap:space.sm},
});
