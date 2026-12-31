import { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Animated, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { VoucherCard } from '../cards/VoucherCard';
import { languageFonts, type Locale } from '../onboarding/copy';
import { colors, radius, space, type } from '../ui/tokens';
import { useReducedMotion } from '../ui/useReducedMotion';
import { profileCopy } from './copy';
import { helpCopy } from './help-copy';

const steel = { ring: '#7E8680', edge: '#5B625D', shine: '#C9CEC8' } as const;
const lockGold = { body: '#B98A2C', shade: '#8E6A1F', hole: '#3B2C0C' } as const;
const TOAST_MS = 5000;

/** One strand of chain links laid across the card at an angle. Purely decorative. */
function Strand({ length, angle, top, left }: { length: number; angle: number; top: number; left: number }) {
  const links = Math.ceil(length / 20) + 2;
  return <View style={[s.strand, { width: length, top, left, transform: [{ rotate: angle + 'rad' }] }]}>
    {Array.from({ length: links }, (_, i) => i % 2 === 0
      ? <View key={i} style={s.ring}><View style={s.ringShine}/></View>
      : <View key={i} style={s.edge}/>)}
  </View>;
}

/**
 * The one-time voucher before both checks are done: chained shut, with a lock that explains
 * itself. Tapping the lock shows a short toast whose Verify action starts the combined check.
 */
export function LockedVoucher({ locale, width, onVerify }: { locale: Locale; width: number; onVerify: () => void }) {
  const h = helpCopy[locale], c = profileCopy[locale], f = languageFonts(locale, Platform.OS === 'web');
  const reduced = useReducedMotion();
  const [cardHeight, setCardHeight] = useState(0);
  const [toast, setToast] = useState(false);
  const shake = useRef(new Animated.Value(0)).current, fade = useRef(new Animated.Value(0)).current;
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  const native = Platform.OS !== 'web';
  const hide = () => {
    clearTimeout(timer.current);
    if (reduced) { setToast(false); return; }
    Animated.timing(fade, { toValue: 0, duration: 160, useNativeDriver: native }).start(() => setToast(false));
  };
  const show = () => {
    clearTimeout(timer.current);
    setToast(true);
    if (reduced) fade.setValue(1);
    else {
      Animated.timing(fade, { toValue: 1, duration: 180, useNativeDriver: native }).start();
      shake.setValue(0);
      Animated.sequence([-1, 1, -0.6, 0.6, 0].map(toValue => Animated.timing(shake, { toValue, duration: 60, useNativeDriver: native }))).start();
    }
    AccessibilityInfo.announceForAccessibility?.(h.lockToast);
    timer.current = setTimeout(hide, TOAST_MS);
  };
  const verify = () => { clearTimeout(timer.current); setToast(false); onVerify(); };
  const w = Math.max(width, 1), diag = Math.sqrt(w * w + cardHeight * cardHeight), angle = Math.atan2(cardHeight, w);
  const stackToast = width < 340 || (locale !== 'en' && width < 400);
  const rotate = shake.interpolate({ inputRange: [-1, 1], outputRange: ['-10deg', '10deg'] });
  return <View testID="profile-locked-voucher" style={s.root}>
    <View onLayout={e => setCardHeight(e.nativeEvent.layout.height)} aria-hidden accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <VoucherCard locale={locale} state="locked" testID="locked-voucher-card"/>
    </View>
    {cardHeight > 0 && <View pointerEvents="none" aria-hidden accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={[s.chains, { borderRadius: radius.panel }]}>
      <View style={s.veil}/>
      <Strand length={diag + 40} angle={angle} top={cardHeight / 2 - 9} left={(w - diag - 40) / 2}/>
      <Strand length={diag + 40} angle={-angle} top={cardHeight / 2 - 9} left={(w - diag - 40) / 2}/>
    </View>}
    {cardHeight > 0 && <View pointerEvents="box-none" style={[StyleSheet.absoluteFill, s.center]}>
      <Pressable testID="profile-voucher-lock" accessibilityRole="button" accessibilityLanguage={locale} accessibilityLabel={h.lockLabel}
        onPress={show} hitSlop={4} style={({ pressed }) => [s.lockHit, pressed && s.lockPressed]}>
        <Animated.View style={[s.lockBadge, { transform: [{ rotate }] }]}>
          <View style={s.shackle}/>
          <View style={s.lockBody}><View style={s.keyhole}/><View style={s.keyStem}/></View>
        </Animated.View>
      </Pressable>
    </View>}
    {toast && <Animated.View testID="profile-voucher-toast" accessibilityRole="alert" accessibilityLiveRegion="polite" accessibilityLanguage={locale}
      style={[s.toast, stackToast && s.toastStack, { opacity: fade, transform: [{ translateY: fade.interpolate({ inputRange: [0, 1], outputRange: [8, 0] }) }] }]}>
      <Text style={[s.toastText, { fontFamily: f.regular }, !stackToast && s.toastTextRow]}>{h.lockToast}</Text>
      <View style={[s.toastActions, stackToast && s.toastActionsStack]}>
        <Pressable testID="profile-voucher-toast-dismiss" accessibilityRole="button" accessibilityLanguage={locale} accessibilityLabel={h.dismissToast}
          onPress={hide} style={({ pressed }) => [s.dismiss, pressed && s.dismissPressed]}>
          <View aria-hidden style={[s.cross, { transform: [{ rotate: '45deg' }] }]}/>
          <View aria-hidden style={[s.cross, { transform: [{ rotate: '-45deg' }] }]}/>
        </Pressable>
        <Pressable testID="profile-voucher-toast-verify" accessibilityRole="link" accessibilityLanguage={locale} accessibilityLabel={c.verifyShort}
          onPress={verify} style={({ pressed }) => [s.toastAction, pressed && s.toastActionPressed]}>
          <Text style={[s.toastActionText, { fontFamily: f.strong }]}>{c.verifyShort}</Text>
          <Text aria-hidden style={[s.toastActionText, { fontFamily: f.strong }]}>›</Text>
        </Pressable>
      </View>
    </Animated.View>}
  </View>;
}

const shadow = Platform.select({
  web: { boxShadow: '0 6px 16px rgba(20,54,36,0.28)' },
  default: { shadowColor: colors.text, shadowOpacity: 0.28, shadowRadius: 10, shadowOffset: { width: 0, height: 4 }, elevation: 6 },
}) as object;

const s = StyleSheet.create({
  root: { position: 'relative' },
  chains: { ...StyleSheet.absoluteFillObject, overflow: 'hidden' },
  veil: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(255,254,247,0.32)' },
  strand: { position: 'absolute', height: 18, flexDirection: 'row', alignItems: 'center', justifyContent: 'center' },
  ring: { width: 30, height: 18, borderRadius: 9, borderWidth: 4, borderColor: steel.ring, marginHorizontal: -5, backgroundColor: 'transparent' },
  ringShine: { position: 'absolute', top: 0, left: 5, right: 5, height: 2, borderRadius: 1, backgroundColor: steel.shine, opacity: 0.8 },
  edge: { width: 20, height: 6, borderRadius: 3, backgroundColor: steel.edge, zIndex: 1 },
  center: { alignItems: 'center', justifyContent: 'center' },
  lockHit: { width: 64, height: 64, borderRadius: 32, alignItems: 'center', justifyContent: 'center' },
  lockPressed: { opacity: 0.85 },
  lockBadge: { width: 58, height: 58, borderRadius: 29, backgroundColor: colors.surface, borderWidth: 2, borderColor: steel.ring, alignItems: 'center', justifyContent: 'center', paddingTop: 2, ...shadow },
  shackle: { width: 20, height: 15, borderWidth: 4, borderBottomWidth: 0, borderColor: steel.edge, borderTopLeftRadius: 10, borderTopRightRadius: 10, marginBottom: -1 },
  lockBody: { width: 30, height: 22, borderRadius: 6, backgroundColor: lockGold.body, borderBottomWidth: 3, borderBottomColor: lockGold.shade, alignItems: 'center', paddingTop: 5 },
  keyhole: { width: 7, height: 7, borderRadius: 3.5, backgroundColor: lockGold.hole },
  keyStem: { width: 3, height: 6, marginTop: -1, borderRadius: 1, backgroundColor: lockGold.hole },
  toast: {
    position: 'absolute', left: space.sm, right: space.sm, bottom: space.sm, zIndex: 3,
    flexDirection: 'row', alignItems: 'center', gap: space.sm,
    backgroundColor: colors.text, borderRadius: 14, paddingLeft: space.md, paddingRight: space.xs, paddingVertical: space.xs, ...shadow,
  },
  toastStack: { flexDirection: 'column', alignItems: 'stretch', paddingRight: space.md, paddingTop: space.md, paddingBottom: space.sm },
  toastText: { ...type.body, fontSize: 14, lineHeight: 20, color: colors.surface },
  toastTextRow: { flex: 1, minWidth: 0 },
  toastActions: { flexDirection: 'row', alignItems: 'center', gap: space.xs, flexShrink: 0 },
  toastActionsStack: { justifyContent: 'flex-end' },
  toastAction: { minHeight: 44, minWidth: 64, flexDirection: 'row', gap: 6, alignItems: 'center', justifyContent: 'center', paddingHorizontal: space.md, borderRadius: radius.pill, backgroundColor: colors.action },
  toastActionPressed: { backgroundColor: colors.actionPressed },
  toastActionText: { fontSize: 15, lineHeight: 20, color: colors.onAction },
  dismiss: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  dismissPressed: { backgroundColor: 'rgba(255,254,247,0.14)' },
  cross: { position: 'absolute', width: 16, height: 2, borderRadius: 1, backgroundColor: colors.surface },
});
