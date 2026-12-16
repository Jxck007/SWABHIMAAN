import { useRef, useState, type ReactNode } from 'react';
import { AccessibilityInfo, findNodeHandle, KeyboardAvoidingView, Modal, PanResponder, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { languageFonts, type Locale } from '../onboarding/copy';
import { useReducedMotion } from './useReducedMotion';
import { colors, space, type } from './tokens';

export function AppBottomSheet({ locale, title, closeLabel, onClose, onShow, footer, children, lockPassiveDismiss=false, expansion }: {
  locale: Locale; title: string; closeLabel: string; onClose: () => void;
  onShow?: () => void; footer?: ReactNode; expansion?: { expandLabel: string; collapseLabel: string }; children: ReactNode; lockPassiveDismiss?:boolean;
}) {
  const inset = useSafeAreaInsets();
  const reduced = useReducedMotion();
  const [expanded, setExpanded] = useState(false);
  const heading = useRef<Text>(null);
  const closeAction = useRef(onClose);
  closeAction.current = onClose;
  const passiveLocked=useRef(lockPassiveDismiss);passiveLocked.current=lockPassiveDismiss;
  const drag = useRef(PanResponder.create({
    onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dy) > 10 && Math.abs(g.dy) > Math.abs(g.dx),
    onPanResponderRelease: (_, g) => {
      if (g.dy < -35) setExpanded(true);
      if (g.dy > 55 && !passiveLocked.current) closeAction.current();
    },
  })).current;
  const font = languageFonts(locale);
  return <Modal transparent visible animationType={reduced ? 'none' : 'fade'} onRequestClose={onClose}
    onShow={() => {
      if (Platform.OS !== 'web') {
        const node = findNodeHandle(heading.current);
        if (node) AccessibilityInfo.setAccessibilityFocus(node);
      }
      onShow?.();
    }}>
    <KeyboardAvoidingView style={styles.stage} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Pressable testID="sheet-backdrop" style={styles.shade} onPress={()=>{if(!lockPassiveDismiss)onClose();}} accessible={false} importantForAccessibility="no"
        focusable={false} tabIndex={-1} aria-hidden />
      <View testID="app-bottom-sheet" accessibilityViewIsModal aria-modal aria-label={title}
        style={[styles.sheet,expanded&&expansion&&styles.expanded,{maxHeight:expanded?'97%':'90%',paddingBottom:Math.max(inset.bottom,space.md)}]}>
        <View style={styles.grabArea} {...drag.panHandlers} accessible={false} importantForAccessibility="no">
          <View style={styles.grab}/>
        </View>
        <View style={[styles.header,expansion&&styles.expansionHeader]}>
          <Text ref={heading} accessibilityRole="header" style={[styles.title,{fontFamily:font.strong}]}>{title}</Text>
          {expansion && <Pressable testID="sheet-expand" accessibilityRole="button" accessibilityState={{expanded}} aria-expanded={expanded}
            accessibilityLabel={expanded?expansion.collapseLabel:expansion.expandLabel} onPress={()=>setExpanded(v=>!v)} style={styles.close}>
            <Text aria-hidden style={styles.expandIcon}>{expanded?'↓':'↑'}</Text>
          </Pressable>}
          <Pressable testID="sheet-close" accessibilityRole="button" accessibilityLabel={closeLabel}
            onPress={onClose} style={styles.close}>
            <Text aria-hidden style={styles.closeIcon}>×</Text>
          </Pressable>
        </View>
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.content}
          style={styles.scroll} nestedScrollEnabled>
          {children}
        </ScrollView>
        {!!footer && <View style={styles.footer}>{footer}</View>}
      </View>
    </KeyboardAvoidingView>
  </Modal>;
}

const styles = StyleSheet.create({
  stage:{flex:1,justifyContent:'flex-end'},
  shade:{...StyleSheet.absoluteFillObject,backgroundColor:'#17251E66'},
  sheet:{backgroundColor:colors.canvas,borderTopLeftRadius:24,borderTopRightRadius:24,width:'100%',maxWidth:650,
    alignSelf:'center',overflow:'hidden'},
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
