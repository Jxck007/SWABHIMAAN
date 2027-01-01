import { useEffect, useRef, useState } from 'react';
import { BlurView } from 'expo-blur';
import { Platform, Pressable, StyleSheet, View } from 'react-native';
import Animated, {
  cancelAnimation, Easing, interpolate, runOnJS, useAnimatedStyle, useSharedValue, withDelay, withSequence, withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import { VoucherCard } from '../cards/VoucherCard';
import type { Locale } from '../onboarding/copy';
import { showToast } from '../ui/AppToast';
import { useMotionPreference } from '../ui/useReducedMotion';
import { profileCopy } from './copy';
import { helpCopy } from './help-copy';

const silver = { ring: '#A3A8AB', edge: '#868B8F', shine: '#E4E7E8' } as const;
const gold = { body: '#C9972E', rim: '#9A7020', light: '#EBC765', shackle: '#B4862A', hole: '#3B2C0C', spark: '#F3C75A' } as const;
const RING_W = 26, RING_H = 15, EDGE_W = 18, EDGE_H = 5, STEP = 15;
const SHACKLE_H = 22, BODY_H = 36;
/** Half the lock's height: it swings from the top of its shackle. */
const PIVOT = (SHACKLE_H - 3 + BODY_H) / 2;
/** The whole unlock, start to finish. Each moment below is a fraction of it. */
const UNLOCK_MS = 1700;
const SNAP = 0.42;
// The ready card is revealed slowly: the grey and blur lift over REVEAL_MS once the links start falling.
const REVEAL_DELAY_MS = 850, REVEAL_MS = 1600;
const SPARKS = 8;

type Point = { x: number; y: number };
type Link = { x: number; y: number; angle: number };
/** Links placed at even spacing along a quadratic curve from a to b that passes through c. */
function linksAlong(a: Point, c: Point, b: Point) {
  const ctrl = { x: 2 * c.x - (a.x + b.x) / 2, y: 2 * c.y - (a.y + b.y) / 2 };
  const at = (t: number) => ({
    x: (1 - t) * (1 - t) * a.x + 2 * (1 - t) * t * ctrl.x + t * t * b.x,
    y: (1 - t) * (1 - t) * a.y + 2 * (1 - t) * t * ctrl.y + t * t * b.y,
  });
  const samples = 240, out: Link[] = [];
  let prev = at(0), travelled = 0, next = 0;
  for (let i = 1; i <= samples; i++) {
    const p = at(i / samples);
    travelled += Math.hypot(p.x - prev.x, p.y - prev.y);
    while (travelled >= next) { out.push({ x: p.x, y: p.y, angle: Math.atan2(p.y - prev.y, p.x - prev.x) }); next += STEP; }
    prev = p;
  }
  return out;
}
/** A repeatable pseudo-random number in [0, 1) for link i, so every break looks the same. */
const rand = (i: number, salt: number) => { const x = Math.sin(i * 12.9898 + salt * 78.233) * 43758.5453; return x - Math.floor(x); };

/** One link. While breaking it comes loose on its own: nearest the crossing first, a small hop, a spin and a fall. */
function LinkView({ link, n, cross, far, height, t, reduced }: {
  link: Link; n: number; cross: Point; far: number; height: number; t?: SharedValue<number>; reduced: boolean;
}) {
  const ring = n % 2 === 0, w = ring ? RING_W : EDGE_W, h = ring ? RING_H : EDGE_H;
  const away = link.x < cross.x ? -1 : 1, near = 1 - Math.hypot(link.x - cross.x, link.y - cross.y) / far;
  const start = SNAP + (1 - near) * 0.18 + rand(n, 1) * 0.03, end = Math.min(1, start + 0.42);
  const vx = away * (8 + near * 22 + rand(n, 2) * 14), hop = 6 + near * 10, drop = height * (0.8 + rand(n, 4) * 0.5);
  const spin = ((rand(n, 5) - 0.5) * 300 + away * 60) * Math.PI / 180;
  const moving = useAnimatedStyle(() => {
    if (!t) return {};
    if (reduced) return { opacity: interpolate(t.value, [0, 1], [1, 0], 'clamp') };
    const p = interpolate(t.value, [start, end], [0, 1], 'clamp');
    return {
      opacity: interpolate(p, [0, 0.65, 1], [1, 1, 0]),
      transform: [{ translateX: vx * p }, { translateY: -hop * 4 * p * (1 - p) + drop * p * p }, { rotate: link.angle + spin * p + 'rad' }],
    };
  });
  return <Animated.View style={[ring ? s.ring : s.edge, { left: link.x - w / 2, top: link.y - h / 2, transform: [{ rotate: link.angle + 'rad' }] }, moving]}>
    {ring && <View style={s.ringShine}/>}
  </Animated.View>;
}

/** A tiny spark where the lock snaps: a soft flash and a few short gold flecks. */
function Spark({ t, cross }: { t: SharedValue<number>; cross: Point }) {
  const flash = useAnimatedStyle(() => ({
    opacity: interpolate(t.value, [SNAP, SNAP + 0.02, SNAP + 0.12], [0, 0.55, 0], 'clamp'),
    transform: [{ scale: interpolate(t.value, [SNAP, SNAP + 0.12], [0.6, 1.8], 'clamp') }],
  }));
  return <View pointerEvents="none" aria-hidden style={StyleSheet.absoluteFill}>
    <Animated.View style={[s.flash, { left: cross.x - 11, top: cross.y - 11 }, flash]}/>
    {Array.from({ length: SPARKS }, (_, i) => <Fleck key={i} i={i} t={t} cross={cross}/>)}
  </View>;
}
function Fleck({ i, t, cross }: { i: number; t: SharedValue<number>; cross: Point }) {
  const angle = (i / SPARKS) * Math.PI * 2 + rand(i, 7) * 0.6, dist = 16 + rand(i, 8) * 16;
  const style = useAnimatedStyle(() => {
    const p = interpolate(t.value, [SNAP, SNAP + 0.14], [0, 1], 'clamp');
    return {
      opacity: t.value < SNAP ? 0 : interpolate(p, [0, 0.2, 1], [0, 1, 0]),
      transform: [{ translateX: Math.cos(angle) * dist * p }, { translateY: Math.sin(angle) * dist * p }, { rotate: angle + 'rad' }, { scaleX: 1 - p * 0.6 }],
    };
  });
  return <Animated.View style={[s.fleck, { left: cross.x - 3.5, top: cross.y - 1 }, style]}/>;
}

/**
 * The one-time voucher before both checks are done: greyed out, blurred and chained shut,
 * with a gold padlock hanging where two sagging chains cross. Tapping the lock shows a toast
 * whose Verify action starts the combined check.
 *
 * With `breaking`, the unlock plays once on Reanimated: the lock gives a small shake, opens
 * with a tiny spark and drops; the links come loose one by one from the crossing and fall;
 * the grey slowly lifts and a shine crosses the ready card. A tap skips to the end. With reduced
 * motion the chains, lock and grey just fade.
 */
export function LockedVoucher({ locale, width, onVerify, breaking = false, onBroken }: {
  locale: Locale; width: number; onVerify?: () => void; breaking?: boolean; onBroken?: () => void;
}) {
  const h = helpCopy[locale], c = profileCopy[locale];
  // Wait until the system's motion setting is known, so the full unlock never starts as a fade by mistake.
  const motionPref = useMotionPreference(), reduced = motionPref !== false;
  const [cardHeight, setCardHeight] = useState(0);
  const t = useSharedValue(0), swing = useSharedValue(0), reveal = useSharedValue(0);
  const done = useRef(false);
  const finish = () => {
    if (done.current) return;
    done.current = true;
    cancelAnimation(t); cancelAnimation(swing); cancelAnimation(reveal); t.value = 1; reveal.value = 1; swing.value = 0;
    onBroken?.();
  };
  useEffect(() => {
    if (!breaking || cardHeight === 0 || done.current || motionPref === null) return;
    if (!reduced) swing.value = withSequence(...[0, -1, 1, -0.7, 0.7, 0].map((v, i) => withTiming(v, { duration: i === 0 ? 340 : 60 })));
    t.value = withTiming(1, { duration: reduced ? 320 : UNLOCK_MS, easing: Easing.linear });
    const lift = withTiming(1, { duration: reduced ? 320 : REVEAL_MS, easing: Easing.inOut(Easing.quad) }, finished => { if (finished) runOnJS(finish)(); });
    reveal.value = reduced ? lift : withDelay(REVEAL_DELAY_MS, lift);
    return () => { cancelAnimation(t); cancelAnimation(swing); cancelAnimation(reveal); };
  }, [breaking, cardHeight, reduced, motionPref]); // eslint-disable-line react-hooks/exhaustive-deps
  const tapLock = () => {
    if (breaking) { finish(); return; }
    if (!reduced) swing.value = withSequence(...[-1, 1, -0.6, 0.6, -0.25, 0].map(v => withTiming(v, { duration: 70 })));
    if (onVerify) showToast({ message: h.lockToast, actionLabel: c.verifyShort, onAction: onVerify, dismissLabel: h.dismissToast, testID: 'profile-voucher-toast' });
  };
  const w = Math.max(width, 1), ch = cardHeight, cross = { x: w / 2, y: ch * 0.44 };
  const strandA = ch ? linksAlong({ x: -14, y: ch * 0.06 }, cross, { x: w + 14, y: ch * 0.2 }) : [];
  const strandB = ch ? linksAlong({ x: -14, y: ch * 0.9 }, cross, { x: w + 14, y: ch * 0.82 }) : [];
  const far = Math.max(1, ...[...strandA, ...strandB].map(l => Math.hypot(l.x - cross.x, l.y - cross.y)));

  const veil = useAnimatedStyle(() => ({ opacity: breaking ? 1 - reveal.value : 1 }));
  const lock = useAnimatedStyle(() => {
    const d = breaking ? interpolate(t.value, reduced ? [0, 1] : [0.44, 0.72], [0, 1], 'clamp') : 0;
    return {
      opacity: reduced ? 1 - d : interpolate(d, [0, 0.7, 1], [1, 1, 0]),
      transform: [
        { translateY: reduced ? 0 : d * ch }, { translateY: -PIVOT },
        { rotate: swing.value * 12 + d * (reduced ? 0 : 28) + 'deg' }, { translateY: PIVOT },
      ],
    };
  });
  const shackle = useAnimatedStyle(() => {
    const p = breaking && !reduced ? interpolate(t.value, [0.38, SNAP], [0, 1], 'clamp') : 0;
    return { transform: [{ translateY: -7 * p }, { translateX: 4 * p }] };
  });
  const crossLink = useAnimatedStyle(() => ({ opacity: breaking ? interpolate(t.value, reduced ? [0, 1] : [SNAP, SNAP + 0.04], [1, 0], 'clamp') : 1 }));
  const shine = useAnimatedStyle(() => {
    const p = interpolate(reveal.value, [0.55, 1], [0, 1], 'clamp');
    return { opacity: reduced ? 0 : interpolate(p, [0, 0.15, 0.85, 1], [0, 0.85, 0.85, 0]), transform: [{ translateX: -90 + (w + 120) * p }, { rotate: '18deg' }] };
  });

  return <Animated.View testID={breaking ? 'profile-voucher-unchaining' : 'profile-locked-voucher'} style={s.root}>
    {/* The ready card sits under the locked one; breaking lifts the grey, blur and chains off it. */}
    {breaking && <View aria-hidden accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <VoucherCard locale={locale} state="ready" testID="unchained-voucher-card"/>
    </View>}
    <Animated.View onLayout={e => setCardHeight(e.nativeEvent.layout.height)} aria-hidden accessibilityElementsHidden importantForAccessibility="no-hide-descendants"
      style={[breaking && StyleSheet.absoluteFill, veil]}>
      <VoucherCard locale={locale} state="locked" testID="locked-voucher-card"/>
    </Animated.View>
    {ch > 0 && <>
      <Animated.View pointerEvents="none" aria-hidden accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={[s.clip, veil]}>
        <BlurView intensity={22} tint="light" experimentalBlurMethod={Platform.OS === 'android' ? 'dimezisBlurView' : undefined} style={StyleSheet.absoluteFill}/>
      </Animated.View>
      <View pointerEvents="none" aria-hidden accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={s.clip}>
        {/* One chain falls from the top left and rises to the right; the other rises from the bottom left and falls away. */}
        {strandA.map((link, i) => <LinkView key={'a' + i} link={link} n={i} cross={cross} far={far} height={ch} t={breaking ? t : undefined} reduced={reduced}/>)}
        {strandB.map((link, i) => <LinkView key={'b' + i} link={link} n={i + 1} cross={cross} far={far} height={ch} t={breaking ? t : undefined} reduced={reduced}/>)}
        {breaking && <Animated.View style={[s.shine, { height: ch * 1.6, top: -ch * 0.3 }, shine]}/>}
      </View>
      <Pressable testID="profile-voucher-lock" accessibilityRole="button" accessibilityLanguage={locale} accessibilityLabel={breaking ? h.skipUnlock : h.lockLabel}
        onPress={tapLock} style={[s.lockHit, { left: cross.x - 32, top: cross.y - 6 }]}>
        <Animated.View style={[s.lock, lock]}>
          <Animated.View style={[s.shackle, shackle]}><View style={s.shackleShine}/></Animated.View>
          <View style={s.body}><View style={s.bodyShine}/><View style={s.keyhole}/><View style={s.keyStem}/></View>
        </Animated.View>
      </Pressable>
      {/* The link at the crossing sits over the shackle, so the lock reads as hung on the chain. */}
      <Animated.View pointerEvents="none" aria-hidden style={[s.ring, s.crossLink, { left: cross.x - RING_W / 2, top: cross.y - RING_H / 2 - 2 }, crossLink]}>
        <View style={s.ringShine}/>
      </Animated.View>
      {breaking && !reduced && <Spark t={t} cross={cross}/>}
      {breaking && <Pressable testID="profile-voucher-skip" accessibilityRole="button" accessibilityLanguage={locale} accessibilityLabel={h.skipUnlock}
        onPress={finish} style={StyleSheet.absoluteFill}/>}
    </>}
  </Animated.View>;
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
  clip: { ...StyleSheet.absoluteFillObject, overflow: 'hidden', borderRadius: 16 },
  ring: { position: 'absolute', width: RING_W, height: RING_H, borderRadius: RING_H / 2, borderWidth: 3.5, borderColor: silver.ring, ...linkShadow },
  ringShine: { position: 'absolute', top: -1, left: 6, right: 6, height: 1.5, borderRadius: 1, backgroundColor: silver.shine },
  edge: { position: 'absolute', width: EDGE_W, height: EDGE_H, borderRadius: EDGE_H / 2, backgroundColor: silver.edge, borderTopWidth: 1, borderTopColor: silver.shine, zIndex: 1, ...linkShadow },
  crossLink: { zIndex: 2 },
  flash: { position: 'absolute', width: 22, height: 22, borderRadius: 11, backgroundColor: '#FFF6D6' },
  fleck: { position: 'absolute', width: 9, height: 2.5, borderRadius: 1.25, backgroundColor: gold.spark },
  shine: { position: 'absolute', left: 0, width: 46, backgroundColor: 'rgba(255,253,240,0.75)' },
  // 64 x 72 tap area; the lock hangs inside it with its shackle over the crossing.
  lockHit: { position: 'absolute', width: 64, height: 72, alignItems: 'center', zIndex: 3 },
  lock: { alignItems: 'center' },
  shackle: { width: 26, height: SHACKLE_H, borderWidth: 5, borderBottomWidth: 0, borderColor: gold.shackle, borderTopLeftRadius: 13, borderTopRightRadius: 13, marginBottom: -3 },
  shackleShine: { position: 'absolute', top: -5, left: 2, width: 6, height: 2, borderRadius: 1, backgroundColor: gold.light },
  body: { width: 42, height: BODY_H, borderRadius: 10, borderTopLeftRadius: 8, borderTopRightRadius: 8, backgroundColor: gold.body, borderWidth: 1, borderColor: gold.rim, borderBottomWidth: 4, alignItems: 'center', paddingTop: 9, ...shadow },
  bodyShine: { position: 'absolute', top: 3, left: 5, right: 12, height: 3, borderRadius: 1.5, backgroundColor: gold.light },
  keyhole: { width: 9, height: 9, borderRadius: 4.5, backgroundColor: gold.hole },
  keyStem: { width: 4, height: 9, marginTop: -2, borderRadius: 1.5, backgroundColor: gold.hole },
});
