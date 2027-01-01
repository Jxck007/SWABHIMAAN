import { useEffect, useRef, useState } from 'react';
import { BlurView } from 'expo-blur';
import { Animated, Easing, Platform, Pressable, StyleSheet, View } from 'react-native';
import { VoucherCard } from '../cards/VoucherCard';
import type { Locale } from '../onboarding/copy';
import { showToast } from '../ui/AppToast';
import { useReducedMotion } from '../ui/useReducedMotion';
import { profileCopy } from './copy';
import { helpCopy } from './help-copy';

const silver = { ring: '#A3A8AB', edge: '#868B8F', shine: '#E4E7E8' } as const;
const gold = { body: '#C9972E', rim: '#9A7020', light: '#EBC765', shackle: '#B4862A', hole: '#3B2C0C' } as const;
const RING_W = 26, RING_H = 15, EDGE_W = 18, EDGE_H = 5, STEP = 15;
const SHACKLE_H = 22, BODY_H = 36;
/** Half the lock's height: it swings from the top of its shackle. */
const PIVOT = (SHACKLE_H - 3 + BODY_H) / 2;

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

/**
 * Chain links. While breaking, every link comes loose on its own: the ones at the crossing go
 * first, each is thrown a little outward and up, spins, and falls off the card.
 */
function Links({ links, offset = 0, snap, cross, height }: { links: Link[]; offset?: number; snap?: Animated.Value; cross: Point; height: number }) {
  const far = Math.max(1, ...links.map(l => Math.hypot(l.x - cross.x, l.y - cross.y)));
  return <>{links.map((link, i) => {
    const n = i + offset, ring = n % 2 === 0, w = ring ? RING_W : EDGE_W, h = ring ? RING_H : EDGE_H;
    const base = { left: link.x - w / 2, top: link.y - h / 2 };
    if (!snap) return <View key={i} style={[ring ? s.ring : s.edge, base, { transform: [{ rotate: link.angle + 'rad' }] }]}>{ring && <View style={s.ringShine}/>}</View>;
    const away = link.x < cross.x ? -1 : 1, near = 1 - Math.hypot(link.x - cross.x, link.y - cross.y) / far;
    // Start: 0 at the crossing to 0.35 at the ends, with a little jitter.
    const start = Math.min(0.4, (1 - near) * 0.35 + rand(n, 1) * 0.05);
    const vx = away * (10 + near * 46 + rand(n, 2) * 26), up = 8 + near * 26 + rand(n, 3) * 14, drop = height * (0.9 + rand(n, 4) * 0.6);
    const spin = (rand(n, 5) - 0.5) * 540 + away * 90;
    const k = [0, 0.25, 0.5, 0.75, 1].map(t => start + (1 - start) * t);
    const p = [0, 0.25, 0.5, 0.75, 1];
    const tx = snap.interpolate({ inputRange: [0, ...k], outputRange: [0, ...p.map(t => vx * t)], extrapolate: 'clamp' });
    // Thrown up a little, then gravity: y = -up·t + drop·t².
    const ty = snap.interpolate({ inputRange: [0, ...k], outputRange: [0, ...p.map(t => -up * t * 2 * (1 - t) + drop * t * t)], extrapolate: 'clamp' });
    const rot = snap.interpolate({ inputRange: [0, k[0], 1], outputRange: [link.angle + 'rad', link.angle + 'rad', (link.angle + spin * Math.PI / 180) + 'rad'], extrapolate: 'clamp' });
    const fade = snap.interpolate({ inputRange: [0, k[2], k[4]], outputRange: [1, 1, 0], extrapolate: 'clamp' });
    return <Animated.View key={i} style={[ring ? s.ring : s.edge, base, { opacity: fade, transform: [{ translateX: tx }, { translateY: ty }, { rotate: rot }] }]}>
      {ring && <View style={s.ringShine}/>}
    </Animated.View>;
  })}</>;
}

const fire = { core: '#FFF6D6', red: '#FF4A14', flame: '#FF8A1F', yellow: '#FFC43D', gold: '#FFD24A', ember: '#FF6A1A', pale: '#FFF1B8' } as const;
const SPARKS = 34, EMBERS = 18;

/** The fiery burst where the chains snap. Purely decorative; it takes no touches. */
function Burst({ burst, cross }: { burst: Animated.Value; cross: Point }) {
  const at = (size: number) => ({ position: 'absolute' as const, left: cross.x - size / 2, top: cross.y - size / 2, width: size, height: size, borderRadius: size / 2 });
  return <View pointerEvents="none" aria-hidden accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={s.burstLayer}>
    {/* Fire bloom in three layers, red outside to yellow inside, then a white-hot flash on top. */}
    {([[fire.red, 5.6, 0.5], [fire.flame, 4.4, 0.45], [fire.yellow, 3.2, 0.38]] as const).map(([color, scale, end], i) =>
      <Animated.View key={'f' + i} style={[at(44), { backgroundColor: color, opacity: burst.interpolate({ inputRange: [0, 0.05, end], outputRange: [0, 0.92, 0], extrapolate: 'clamp' }),
        transform: [{ scale: burst.interpolate({ inputRange: [0, end], outputRange: [0.4, scale], extrapolate: 'clamp' }) }] }]}/>)}
    <Animated.View style={[at(40), { backgroundColor: fire.core, opacity: burst.interpolate({ inputRange: [0, 0.03, 0.2], outputRange: [0, 1, 0], extrapolate: 'clamp' }),
      transform: [{ scale: burst.interpolate({ inputRange: [0, 0.2], outputRange: [0.5, 4.2], extrapolate: 'clamp' }) }] }]}/>
    {/* Shock ring. */}
    <Animated.View style={[at(40), s.shock, { opacity: burst.interpolate({ inputRange: [0, 0.05, 0.6], outputRange: [0, 1, 0], extrapolate: 'clamp' }),
      transform: [{ scale: burst.interpolate({ inputRange: [0, 0.6], outputRange: [0.3, 7], extrapolate: 'clamp' }) }] }]}/>
    {/* Sparks thrown out in every direction, pulled down a little as they go. */}
    {Array.from({ length: SPARKS }, (_, i) => {
      const angle = (i / SPARKS) * Math.PI * 2 + rand(i, 7) * 0.5, dist = 90 + rand(i, 8) * 140, len = 12 + rand(i, 9) * 18;
      const color = [fire.gold, fire.flame, fire.pale][i % 3];
      const x = burst.interpolate({ inputRange: [0, 0.55], outputRange: [0, Math.cos(angle) * dist], extrapolate: 'clamp' });
      const y = burst.interpolate({ inputRange: [0, 0.3, 0.55], outputRange: [0, Math.sin(angle) * dist * 0.6, Math.sin(angle) * dist + 24], extrapolate: 'clamp' });
      return <Animated.View key={'s' + i} style={{ position: 'absolute', left: cross.x - len / 2, top: cross.y - 2, width: len, height: 4, borderRadius: 2, backgroundColor: color,
        opacity: burst.interpolate({ inputRange: [0, 0.03, 0.4, 0.55], outputRange: [0, 1, 1, 0], extrapolate: 'clamp' }),
        transform: [{ translateX: x }, { translateY: y }, { rotate: angle + 'rad' }, { scaleX: burst.interpolate({ inputRange: [0, 0.55], outputRange: [1.4, 0.3], extrapolate: 'clamp' }) }] }}/>;
    })}
    {/* Embers that drift up and fade after the flash. */}
    {Array.from({ length: EMBERS }, (_, i) => {
      const dx = (rand(i, 10) - 0.5) * 160, rise = 50 + rand(i, 11) * 80, size = 4 + rand(i, 12) * 5;
      return <Animated.View key={'e' + i} style={{ position: 'absolute', left: cross.x - size / 2, top: cross.y - size / 2, width: size, height: size, borderRadius: size / 2,
        backgroundColor: i % 2 ? fire.ember : fire.gold,
        opacity: burst.interpolate({ inputRange: [0, 0.1, 0.7, 1], outputRange: [0, 1, 0.8, 0], extrapolate: 'clamp' }),
        transform: [{ translateX: burst.interpolate({ inputRange: [0, 1], outputRange: [0, dx] }) }, { translateY: burst.interpolate({ inputRange: [0, 1], outputRange: [0, -rise] }) }] }}/>;
    })}
  </View>;
}

/**
 * The one-time voucher before both checks are done: greyed out, blurred and chained shut,
 * with a gold padlock hanging where two sagging chains cross. Tapping the lock shows a toast
 * whose Verify action starts the combined check.
 *
 * With `breaking`, the same scene plays once: the lock opens and drops, the chains burst
 * link by link from the crossing in a burst of fire, sparks and a shock ring as the card jolts
 * free, every link falls away, the grey lifts and a shine crosses the ready card. A tap skips
 * to the end; reduced motion fades it out instead.
 */
export function LockedVoucher({ locale, width, onVerify, breaking = false, onBroken }: {
  locale: Locale; width: number; onVerify?: () => void; breaking?: boolean; onBroken?: () => void;
}) {
  const h = helpCopy[locale], c = profileCopy[locale];
  const reduced = useReducedMotion();
  const [cardHeight, setCardHeight] = useState(0);
  const native = Platform.OS !== 'web';
  const swing = useRef(new Animated.Value(0)).current;
  // Break timeline pieces, each 0 → 1.
  const pop = useRef(new Animated.Value(0)).current, drop = useRef(new Animated.Value(0)).current;
  const snap = useRef(new Animated.Value(0)).current, lift = useRef(new Animated.Value(0)).current, shine = useRef(new Animated.Value(0)).current;
  // The burst where the chains snap: flash, fire, shock ring, sparks and embers; and the card's jolt.
  const burst = useRef(new Animated.Value(0)).current, jolt = useRef(new Animated.Value(0)).current;
  const done = useRef(false), run = useRef<Animated.CompositeAnimation | null>(null);
  const finish = () => {
    if (done.current) return;
    done.current = true; run.current?.stop();
    [pop, drop, snap, lift, shine, burst].forEach(v => v.setValue(1)); jolt.setValue(0);
    onBroken?.();
  };
  useEffect(() => {
    if (!breaking || cardHeight === 0 || done.current) return;
    const t = (v: Animated.Value, duration: number, easing = Easing.out(Easing.cubic)) => Animated.timing(v, { toValue: 1, duration, easing, useNativeDriver: native });
    if (reduced) run.current = Animated.parallel([t(drop, 300), t(snap, 300), t(lift, 300)]);
    else run.current = Animated.sequence([
      Animated.delay(450),
      Animated.sequence([-1, 1, -0.7, 0.7, 0].map(toValue => Animated.timing(swing, { toValue, duration: 60, useNativeDriver: native }))),
      t(pop, 140),
      Animated.parallel([
        Animated.timing(burst, { toValue: 1, duration: 1100, easing: Easing.out(Easing.quad), useNativeDriver: native }),
        Animated.sequence([1, -0.8, 0.6, -0.4, 0.2, 0].map(toValue => Animated.timing(jolt, { toValue, duration: 55, useNativeDriver: native }))),
        t(drop, 480, Easing.in(Easing.quad)),
        Animated.sequence([Animated.delay(40), t(snap, 1050, Easing.linear)]),
        Animated.sequence([Animated.delay(380), t(lift, 480)]),
        Animated.sequence([Animated.delay(760), t(shine, 520, Easing.inOut(Easing.quad))]),
      ]),
    ]);
    run.current.start(({ finished }) => { if (finished) finish(); });
    return () => run.current?.stop();
  }, [breaking, cardHeight, reduced]); // eslint-disable-line react-hooks/exhaustive-deps
  const tapLock = () => {
    if (breaking) { finish(); return; }
    if (!reduced) {
      swing.setValue(0);
      Animated.sequence([-1, 1, -0.6, 0.6, -0.25, 0].map(toValue => Animated.timing(swing, { toValue, duration: 70, useNativeDriver: native }))).start();
    }
    if (onVerify) showToast({ message: h.lockToast, actionLabel: c.verifyShort, onAction: onVerify, dismissLabel: h.dismissToast, testID: 'profile-voucher-toast' });
  };
  const w = Math.max(width, 1), ch = cardHeight, cross = { x: w / 2, y: ch * 0.44 };
  const strandA = ch ? linksAlong({ x: -14, y: ch * 0.06 }, cross, { x: w + 14, y: ch * 0.2 }) : [];
  const strandB = ch ? linksAlong({ x: -14, y: ch * 0.9 }, cross, { x: w + 14, y: ch * 0.82 }) : [];
  const rotate = swing.interpolate({ inputRange: [-1, 1], outputRange: ['-12deg', '12deg'] });
  const lockStyle = {
    opacity: drop.interpolate({ inputRange: [0, 0.7, 1], outputRange: [1, 1, 0] }),
    transform: [
      { translateY: drop.interpolate({ inputRange: [0, 1], outputRange: [0, ch] }) },
      { translateY: -PIVOT }, { rotate }, { rotate: drop.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '28deg'] }) }, { translateY: PIVOT },
    ],
  };
  const shackleStyle = { transform: [{ translateY: pop.interpolate({ inputRange: [0, 1], outputRange: [0, -7] }) }, { translateX: pop.interpolate({ inputRange: [0, 1], outputRange: [0, 4] }) }] };
  const veil = { opacity: lift.interpolate({ inputRange: [0, 1], outputRange: [1, 0] }) };
  const shineStyle = {
    opacity: shine.interpolate({ inputRange: [0, 0.15, 0.85, 1], outputRange: [0, 0.9, 0.9, 0] }),
    transform: [{ translateX: shine.interpolate({ inputRange: [0, 1], outputRange: [-90, w + 30] }) }, { rotate: '18deg' }],
  };
  const joltStyle = breaking ? { transform: [
    { translateX: jolt.interpolate({ inputRange: [-1, 1], outputRange: [-7, 7] }) },
    { scale: burst.interpolate({ inputRange: [0, 0.08, 0.3, 1], outputRange: [1, 1.045, 1, 1] }) },
  ] } : null;
  return <Animated.View testID={breaking ? 'profile-voucher-unchaining' : 'profile-locked-voucher'} style={[s.root, joltStyle]}>
    {/* A gold glow behind the card as it breaks free. */}
    {breaking && ch > 0 && <Animated.View pointerEvents="none" aria-hidden style={[s.halo, { opacity: burst.interpolate({ inputRange: [0, 0.2, 1], outputRange: [0, 0.55, 0] }),
      transform: [{ scale: burst.interpolate({ inputRange: [0, 1], outputRange: [1, 1.08] }) }] }]}/>}
    {/* The ready card sits under the locked one; breaking lifts the grey, blur and chains off it. */}
    {breaking && <View aria-hidden accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <VoucherCard locale={locale} state="ready" testID="unchained-voucher-card"/>
    </View>}
    <Animated.View onLayout={e => setCardHeight(e.nativeEvent.layout.height)} aria-hidden accessibilityElementsHidden importantForAccessibility="no-hide-descendants"
      style={[breaking && StyleSheet.absoluteFill, breaking && veil]}>
      <VoucherCard locale={locale} state="locked" testID="locked-voucher-card"/>
    </Animated.View>
    {ch > 0 && <>
      <Animated.View pointerEvents="none" aria-hidden accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={[s.clip, breaking && veil]}>
        <BlurView intensity={22} tint="light" experimentalBlurMethod={Platform.OS === 'android' ? 'dimezisBlurView' : undefined} style={StyleSheet.absoluteFill}/>
      </Animated.View>
      <View pointerEvents="none" aria-hidden accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={s.clip}>
        {/* One chain falls from the top left and rises to the right; the other rises from the bottom left and falls away. */}
        <Links links={strandA} snap={breaking ? snap : undefined} cross={cross} height={ch}/>
        <Links links={strandB} offset={1} snap={breaking ? snap : undefined} cross={cross} height={ch}/>
        {breaking && <Animated.View style={[s.shine, { height: ch * 1.6, top: -ch * 0.3 }, shineStyle]}/>}
      </View>
      <Pressable testID="profile-voucher-lock" accessibilityRole="button" accessibilityLanguage={locale} accessibilityLabel={breaking ? h.skipUnlock : h.lockLabel}
        onPress={tapLock} style={[s.lockHit, { left: cross.x - 32, top: cross.y - 6 }]}>
        <Animated.View style={[s.lock, lockStyle]}>
          <Animated.View style={[s.shackle, shackleStyle]}><View style={s.shackleShine}/></Animated.View>
          <View style={s.body}><View style={s.bodyShine}/><View style={s.keyhole}/><View style={s.keyStem}/></View>
        </Animated.View>
      </Pressable>
      {/* The link at the crossing sits over the shackle, so the lock reads as hung on the chain. */}
      <Animated.View pointerEvents="none" aria-hidden style={[s.ring, s.crossLink, { left: cross.x - RING_W / 2, top: cross.y - RING_H / 2 - 2 }, breaking && { opacity: snap.interpolate({ inputRange: [0, 0.2], outputRange: [1, 0], extrapolate: 'clamp' }) }]}>
        <View style={s.ringShine}/>
      </Animated.View>
      {breaking && <Burst burst={burst} cross={cross}/>}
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
  burstLayer: { ...StyleSheet.absoluteFillObject, zIndex: 4 },
  shock: { borderWidth: 5, borderColor: '#FFC43D', backgroundColor: 'transparent' },
  halo: { ...StyleSheet.absoluteFillObject, borderRadius: 20, backgroundColor: '#FFD24A' },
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
