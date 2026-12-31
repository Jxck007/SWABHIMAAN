import { useRef, useState } from 'react';
import { BlurView } from 'expo-blur';
import { Animated, Platform, Pressable, StyleSheet, View } from 'react-native';
import { VoucherCard } from '../cards/VoucherCard';
import type { Locale } from '../onboarding/copy';
import { showToast } from '../ui/AppToast';
import { colors } from '../ui/tokens';
import { useReducedMotion } from '../ui/useReducedMotion';
import { profileCopy } from './copy';
import { helpCopy } from './help-copy';

const steel = { ring: '#6F7771', edge: '#4E5551', shine: '#C9CEC8' } as const;
const lockGold = { body: '#B98A2C', shade: '#8E6A1F', light: '#D9AE4C', hole: '#3B2C0C' } as const;
const SHACKLE_H = 24, BODY_H = 34;
/** Half the lock's height: it swings from the top of its shackle. */
const PIVOT = (SHACKLE_H - 2 + BODY_H) / 2;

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
 * The one-time voucher before both checks are done: blurred and chained shut, with a
 * padlock hanging where the chains cross. Tapping the lock shows a toast at the bottom of
 * the screen whose Verify action starts the combined check.
 */
export function LockedVoucher({ locale, width, onVerify }: { locale: Locale; width: number; onVerify: () => void }) {
  const h = helpCopy[locale], c = profileCopy[locale];
  const reduced = useReducedMotion();
  const [cardHeight, setCardHeight] = useState(0);
  const swing = useRef(new Animated.Value(0)).current;
  const native = Platform.OS !== 'web';
  const tap = () => {
    if (!reduced) {
      swing.setValue(0);
      Animated.sequence([-1, 1, -0.6, 0.6, -0.25, 0].map(toValue => Animated.timing(swing, { toValue, duration: 70, useNativeDriver: native }))).start();
    }
    showToast({ message: h.lockToast, actionLabel: c.verifyShort, onAction: onVerify, dismissLabel: h.dismissToast, testID: 'profile-voucher-toast' });
  };
  const w = Math.max(width, 1), mid = cardHeight / 2;
  const diag = Math.sqrt(w * w + cardHeight * cardHeight), angle = Math.atan2(cardHeight, w);
  const rotate = swing.interpolate({ inputRange: [-1, 1], outputRange: ['-12deg', '12deg'] });
  return <View testID="profile-locked-voucher" style={s.root}>
    <View onLayout={e => setCardHeight(e.nativeEvent.layout.height)} aria-hidden accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <VoucherCard locale={locale} state="locked" testID="locked-voucher-card"/>
    </View>
    {cardHeight > 0 && <>
      <View pointerEvents="none" aria-hidden accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={s.chains}>
        <BlurView intensity={28} tint="light" experimentalBlurMethod={Platform.OS === 'android' ? 'dimezisBlurView' : undefined} style={StyleSheet.absoluteFill}/>
        <Strand length={diag + 40} angle={angle} top={mid - 9} left={(w - diag - 40) / 2}/>
        <Strand length={diag + 40} angle={-angle} top={mid - 9} left={(w - diag - 40) / 2}/>
      </View>
      <Pressable testID="profile-voucher-lock" accessibilityRole="button" accessibilityLanguage={locale} accessibilityLabel={h.lockLabel}
        onPress={tap} style={[s.lockHit, { left: w / 2 - 32, top: mid - 7 }]}>
        <Animated.View style={[s.lock, { transform: [{ translateY: -PIVOT }, { rotate }, { translateY: PIVOT }] }]}>
          <View style={s.shackle}/>
          <View style={s.body}>
            <View style={s.bodyShine}/>
            <View style={s.keyhole}/><View style={s.keyStem}/>
          </View>
        </Animated.View>
      </Pressable>
      <View pointerEvents="none" aria-hidden style={[s.crossLink, { left: w / 2 - 9, top: mid - 9 }]}/>
    </>}
  </View>;
}

const shadow = Platform.select({
  web: { boxShadow: '0 4px 10px rgba(20,30,24,0.35)' },
  default: { shadowColor: '#1A1F1B', shadowOpacity: 0.35, shadowRadius: 6, shadowOffset: { width: 0, height: 3 }, elevation: 5 },
}) as object;

const s = StyleSheet.create({
  root: { position: 'relative' },
  chains: { ...StyleSheet.absoluteFillObject, overflow: 'hidden', borderRadius: 16 },
  strand: { position: 'absolute', height: 18, flexDirection: 'row', alignItems: 'center', justifyContent: 'center' },
  ring: { width: 30, height: 18, borderRadius: 9, borderWidth: 4, borderColor: steel.ring, marginHorizontal: -5, backgroundColor: 'transparent' },
  ringShine: { position: 'absolute', top: 0, left: 5, right: 5, height: 2, borderRadius: 1, backgroundColor: steel.shine, opacity: 0.8 },
  edge: { width: 20, height: 6, borderRadius: 3, backgroundColor: steel.edge, zIndex: 1 },
  // 64 x 72 tap area; the lock hangs inside it with its shackle over the crossing.
  lockHit: { position: 'absolute', width: 64, height: 72, alignItems: 'center' },
  lock: { alignItems: 'center' },
  shackle: { width: 26, height: SHACKLE_H, borderWidth: 5, borderBottomWidth: 0, borderColor: steel.edge, borderTopLeftRadius: 13, borderTopRightRadius: 13, marginBottom: -2 },
  body: { width: 42, height: BODY_H, borderRadius: 8, backgroundColor: lockGold.body, borderBottomWidth: 4, borderBottomColor: lockGold.shade, alignItems: 'center', paddingTop: 8, ...shadow },
  bodyShine: { position: 'absolute', top: 3, left: 5, right: 5, height: 3, borderRadius: 1.5, backgroundColor: lockGold.light },
  keyhole: { width: 9, height: 9, borderRadius: 4.5, backgroundColor: lockGold.hole },
  keyStem: { width: 4, height: 8, marginTop: -2, borderRadius: 1.5, backgroundColor: lockGold.hole },
  // A link drawn over the top of the shackle, so the lock reads as threaded on the chain.
  crossLink: { position: 'absolute', width: 18, height: 6, borderRadius: 3, backgroundColor: steel.edge, borderWidth: 1, borderColor: colors.text },
});
