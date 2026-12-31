import { useRef, useState } from 'react';
import { BlurView } from 'expo-blur';
import { Animated, Platform, Pressable, StyleSheet, View } from 'react-native';
import { VoucherCard } from '../cards/VoucherCard';
import type { Locale } from '../onboarding/copy';
import { showToast } from '../ui/AppToast';
import { useReducedMotion } from '../ui/useReducedMotion';
import { profileCopy } from './copy';
import { helpCopy } from './help-copy';

const silver = { ring: '#A3A8AB', rim: '#7B8085', edge: '#868B8F', shine: '#E4E7E8' } as const;
const gold = { body: '#C9972E', rim: '#9A7020', light: '#EBC765', shackle: '#B4862A', shackleDark: '#8C6618', hole: '#3B2C0C' } as const;
const RING_W = 26, RING_H = 15, EDGE_W = 18, EDGE_H = 5, STEP = 15;
const SHACKLE_H = 22, BODY_H = 36;
/** Half the lock's height: it swings from the top of its shackle. */
const PIVOT = (SHACKLE_H - 3 + BODY_H) / 2;

type Point = { x: number; y: number };
/** Links placed at even spacing along a quadratic curve from a to b that passes through c. */
function linksAlong(a: Point, c: Point, b: Point) {
  const ctrl = { x: 2 * c.x - (a.x + b.x) / 2, y: 2 * c.y - (a.y + b.y) / 2 };
  const at = (t: number) => ({
    x: (1 - t) * (1 - t) * a.x + 2 * (1 - t) * t * ctrl.x + t * t * b.x,
    y: (1 - t) * (1 - t) * a.y + 2 * (1 - t) * t * ctrl.y + t * t * b.y,
  });
  const samples = 240, out: { x: number; y: number; angle: number }[] = [];
  let prev = at(0), travelled = 0, next = 0;
  for (let i = 1; i <= samples; i++) {
    const p = at(i / samples), d = Math.hypot(p.x - prev.x, p.y - prev.y);
    travelled += d;
    while (travelled >= next) {
      out.push({ x: p.x, y: p.y, angle: Math.atan2(p.y - prev.y, p.x - prev.x) });
      next += STEP;
    }
    prev = p;
  }
  return out;
}

/** One sagging strand of chain. Purely decorative. */
function Strand({ a, c, b }: { a: Point; c: Point; b: Point }) {
  const links = linksAlong(a, c, b);
  return <>{links.map((link, i) => {
    const ring = i % 2 === 0, w = ring ? RING_W : EDGE_W, h = ring ? RING_H : EDGE_H;
    return <View key={i} style={[ring ? s.ring : s.edge, { left: link.x - w / 2, top: link.y - h / 2, transform: [{ rotate: link.angle + 'rad' }] }]}>
      {ring && <View style={s.ringShine}/>}
    </View>;
  })}</>;
}

/**
 * The one-time voucher before both checks are done: blurred and chained shut, with a gold
 * padlock hanging where two sagging chains cross. Tapping the lock shows a toast at the
 * bottom of the screen whose Verify action starts the combined check.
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
  const w = Math.max(width, 1), ch = cardHeight;
  // Where the two chains meet: a little below the middle, as if pulled down by the lock.
  const cross = { x: w / 2, y: ch * 0.44 };
  const rotate = swing.interpolate({ inputRange: [-1, 1], outputRange: ['-12deg', '12deg'] });
  return <View testID="profile-locked-voucher" style={s.root}>
    <View onLayout={e => setCardHeight(e.nativeEvent.layout.height)} aria-hidden accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <VoucherCard locale={locale} state="locked" testID="locked-voucher-card"/>
    </View>
    {ch > 0 && <>
      <View pointerEvents="none" aria-hidden accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={s.chains}>
        <BlurView intensity={28} tint="light" experimentalBlurMethod={Platform.OS === 'android' ? 'dimezisBlurView' : undefined} style={StyleSheet.absoluteFill}/>
        {/* One chain falls from the top left and rises to the right; the other rises from the bottom left and falls away. */}
        <Strand a={{ x: -14, y: ch * 0.06 }} c={cross} b={{ x: w + 14, y: ch * 0.2 }}/>
        <Strand a={{ x: -14, y: ch * 0.9 }} c={cross} b={{ x: w + 14, y: ch * 0.82 }}/>
      </View>
      <Pressable testID="profile-voucher-lock" accessibilityRole="button" accessibilityLanguage={locale} accessibilityLabel={h.lockLabel}
        onPress={tap} style={[s.lockHit, { left: cross.x - 32, top: cross.y - 6 }]}>
        <Animated.View style={[s.lock, { transform: [{ translateY: -PIVOT }, { rotate }, { translateY: PIVOT }] }]}>
          <View style={s.shackle}><View style={s.shackleInner}/></View>
          <View style={s.body}>
            <View style={s.bodyShine}/>
            <View style={s.keyhole}/><View style={s.keyStem}/>
          </View>
        </Animated.View>
      </Pressable>
      {/* The links at the crossing sit over the shackle, so the lock reads as hung on the chain. */}
      <View pointerEvents="none" aria-hidden style={[s.ring, s.crossLink, { left: cross.x - RING_W / 2, top: cross.y - RING_H / 2 - 2 }]}><View style={s.ringShine}/></View>
    </>}
  </View>;
}

const shadow = Platform.select({
  web: { boxShadow: '0 4px 10px rgba(20,30,24,0.32)' },
  default: { shadowColor: '#1A1F1B', shadowOpacity: 0.32, shadowRadius: 6, shadowOffset: { width: 0, height: 3 }, elevation: 5 },
}) as object;
const linkShadow = Platform.select({
  web: { boxShadow: '0 1px 2px rgba(20,30,24,0.35)' },
  default: { shadowColor: '#1A1F1B', shadowOpacity: 0.3, shadowRadius: 1.5, shadowOffset: { width: 0, height: 1 }, elevation: 1 },
}) as object;

const s = StyleSheet.create({
  root: { position: 'relative' },
  chains: { ...StyleSheet.absoluteFillObject, overflow: 'hidden', borderRadius: 16 },
  ring: { position: 'absolute', width: RING_W, height: RING_H, borderRadius: RING_H / 2, borderWidth: 3.5, borderColor: silver.ring, ...linkShadow },
  ringShine: { position: 'absolute', top: -1, left: 6, right: 6, height: 1.5, borderRadius: 1, backgroundColor: silver.shine },
  edge: { position: 'absolute', width: EDGE_W, height: EDGE_H, borderRadius: EDGE_H / 2, backgroundColor: silver.edge, borderTopWidth: 1, borderTopColor: silver.shine, zIndex: 1, ...linkShadow },
  crossLink: { zIndex: 2 },
  // 64 x 72 tap area; the lock hangs inside it with its shackle over the crossing.
  lockHit: { position: 'absolute', width: 64, height: 72, alignItems: 'center' },
  lock: { alignItems: 'center' },
  shackle: { width: 26, height: SHACKLE_H, borderWidth: 5, borderBottomWidth: 0, borderColor: gold.shackle, borderTopLeftRadius: 13, borderTopRightRadius: 13, marginBottom: -3 },
  shackleInner: { position: 'absolute', top: -5, left: 2, width: 6, height: 2, borderRadius: 1, backgroundColor: gold.light },
  body: { width: 42, height: BODY_H, borderRadius: 10, borderTopLeftRadius: 8, borderTopRightRadius: 8, backgroundColor: gold.body, borderWidth: 1, borderColor: gold.rim, borderBottomWidth: 4, alignItems: 'center', paddingTop: 9, ...shadow },
  bodyShine: { position: 'absolute', top: 3, left: 5, right: 12, height: 3, borderRadius: 1.5, backgroundColor: gold.light },
  keyhole: { width: 9, height: 9, borderRadius: 4.5, backgroundColor: gold.hole },
  keyStem: { width: 4, height: 9, marginTop: -2, borderRadius: 1.5, backgroundColor: gold.hole },
});
