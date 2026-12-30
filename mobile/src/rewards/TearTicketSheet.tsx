import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AccessibilityInfo, Image, Modal, PanResponder, Platform, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import Animated, {
  Easing, ReduceMotion, runOnJS, useAnimatedReaction, useAnimatedStyle, useFrameCallback, useSharedValue,
  withDelay, withRepeat, withSequence, withSpring, withTiming, type SharedValue,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { languageFonts, type Locale } from '../onboarding/copy';
import { PrimaryButton } from '../ui/PrimaryButton';
import { colors, radius, size, space } from '../ui/tokens';
import { useMotionPreference } from '../ui/useReducedMotion';
import { voucherArt } from './reward-art';
import { tearCopy } from './tear-copy';
import { guidedPointer, initialTear, stepTear, stubPoint, tearGeometry, type TearGeometry, type TearPointer, type TearState } from './tear-physics';

const RESTING: TearPointer = { down: false, x: 0, y: 0, vx: 0, vy: 0 };
const GRAB = 20;
type Props = { visible: boolean; locale: Locale; subject: string; onTear: () => void; onClose: () => void };

/** The one-time ticket rises from the bottom; tearing its stub spends it. */
export function TearTicketSheet({ visible, onClose, ...props }: Props) {
  return <Modal visible={visible} transparent statusBarTranslucent animationType="none" onRequestClose={onClose}>
    {visible && <TicketView {...props} onClose={onClose}/>}
  </Modal>;
}

function Fibre({ index, geo, tear, hint }: { index: number; geo: TearGeometry; tear: SharedValue<TearState>; hint: SharedValue<number> }) {
  const style = useAnimatedStyle(() => {
    const s = tear.value, y = geo.fibres[index], broken = s.broken[index];
    const end = stubPoint(s, geo, geo.perforation, y, hint.value);
    const startX = geo.perforation + s.bodyX, dx = end.x - startX, dy = end.y - y, gap = Math.sqrt(dx * dx + dy * dy);
    if (s.phase === 'gone' || gap < 0.35 || broken > 0.17) return { opacity: 0, transform: [{ translateX: 0 }, { translateY: 0 }, { rotate: '0rad' }, { scaleX: 1 }, { scaleY: 1 }] };
    // A snapped fibre springs back towards the paper it is still attached to.
    const left = broken < 0 ? 1 : (1 - broken / 0.17) ** 2;
    const length = broken < 0 ? gap : s.span[index] * 0.5 * left;
    const ux = dx / gap, uy = dy / gap;
    return { opacity: left, transform: [
      { translateX: startX + (ux * length) / 2 - 10 }, { translateY: y + (uy * length) / 2 - 1 },
      { rotate: `${Math.atan2(dy, dx)}rad` }, { scaleX: Math.max(0.01, length / 20) }, { scaleY: Math.max(0.35, 1 - gap / (geo.stretch * 1.6)) },
    ] };
  });
  return <Animated.View pointerEvents="none" style={[styles.fibre, style]}/>;
}

function TicketView({ locale, subject, onTear, onClose }: Omit<Props, 'visible'>) {
  const copy = tearCopy[locale], font = languageFonts(locale);
  const insets = useSafeAreaInsets(), { width, height } = useWindowDimensions();
  const preference = useMotionPreference(), reduced = preference !== false;
  const ticketWidth = Math.min(340, width - 48, Math.max(200, (height - 330) * 1.6));
  const geo = useMemo(() => tearGeometry(ticketWidth), [ticketWidth]);
  const stubWidth = geo.width - geo.perforation;
  const [torn, setTorn] = useState(false);
  const tornRef = useRef(false), closing = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const callbacks = useRef({ onTear, onClose });
  callbacks.current = { onTear, onClose };

  const tear = useSharedValue<TearState>(initialTear(geo));
  const pointer = useSharedValue<TearPointer>(RESTING);
  const guided = useSharedValue(-1);
  const hint = useSharedValue(0);
  const enter = useSharedValue(0);
  const spent = useSharedValue(0);

  useEffect(() => {
    if (preference === null) return;
    enter.value = preference ? withTiming(1, { duration: 1 }) : withSpring(1, { damping: 17, stiffness: 150, mass: 0.9 });
    // A small lift of the gold end shows where to pull; the first touch ends it.
    if (!preference) hint.value = withDelay(1100, withRepeat(withSequence(
      withTiming(0.05, { duration: 260, easing: Easing.out(Easing.quad) }), withTiming(0, { duration: 420, easing: Easing.inOut(Easing.quad) }), withDelay(1700, withTiming(0, { duration: 1 })),
    ), -1));
  }, [preference, enter, hint]);
  useEffect(() => () => clearTimeout(timer.current), []);

  const leave = useCallback(() => {
    if (closing.current) return;
    closing.current = true;
    clearTimeout(timer.current);
    enter.value = withTiming(0, { duration: reduced ? 1 : 260, easing: Easing.in(Easing.cubic), reduceMotion: ReduceMotion.Never });
    timer.current = setTimeout(() => callbacks.current.onClose(), reduced ? 0 : 270);
  }, [enter, reduced]);
  const finishTear = useCallback(() => {
    if (tornRef.current || closing.current) return;
    tornRef.current = true;
    setTorn(true);
    // Spend the ticket at the tear itself, so leaving early cannot lose the contact.
    callbacks.current.onTear();
    spent.value = withDelay(reduced ? 0 : 240, withTiming(1, { duration: reduced ? 1 : 420, easing: Easing.out(Easing.cubic) }));
    AccessibilityInfo.announceForAccessibility(`${copy.torn}. ${copy.used}`);
    timer.current = setTimeout(leave, reduced ? 1400 : 1750);
  }, [copy, leave, reduced, spent]);

  useFrameCallback(frame => {
    const dt = (frame.timeSincePreviousFrame ?? 16) / 1000;
    let input = pointer.value;
    if (guided.value >= 0) {
      guided.value += dt;
      input = guidedPointer(guided.value, geo);
    }
    const next = stepTear(tear.value, input, geo, dt);
    if (next !== tear.value) tear.value = next;
  });
  useAnimatedReaction(() => tear.value.torn, (now, before) => { if (now && !before) runOnJS(finishTear)(); });

  const tearNow = useCallback(() => {
    if (tornRef.current || closing.current) return;
    hint.value = 0;
    if (reduced) { tear.value = { ...initialTear(geo), phase: 'gone', fade: 0 }; finishTear(); }
    else if (guided.value < 0) guided.value = 0;
  }, [finishTear, geo, guided, hint, reduced, tear]);

  const drag = useRef({ active: false, x: 0, y: 0, dx: 0, dy: 0, vx: 0, vy: 0, at: 0 });
  const live = useRef({ geo, reduced, tearNow });
  live.current = { geo, reduced, tearNow };
  const begin = useCallback((localX: number, localY: number) => {
    if (tornRef.current || closing.current || guided.value >= 0) return;
    drag.current = { active: true, x: live.current.geo.perforation - GRAB + localX, y: localY - GRAB, dx: 0, dy: 0, vx: 0, vy: 0, at: Date.now() };
    hint.value = 0;
    if (!live.current.reduced) pointer.value = { down: true, x: drag.current.x, y: drag.current.y, vx: 0, vy: 0 };
  }, [guided, hint, pointer]);
  const drift = useCallback((dx: number, dy: number) => {
    const d = drag.current;
    if (!d.active) return;
    const now = Date.now(), dt = Math.max(0.004, (now - d.at) / 1000);
    d.vx += ((dx - d.dx) / dt - d.vx) * 0.35; d.vy += ((dy - d.dy) / dt - d.vy) * 0.35;
    d.dx = dx; d.dy = dy; d.at = now;
    if (!live.current.reduced) pointer.value = { down: true, x: d.x + dx, y: d.y + dy, vx: d.vx, vy: d.vy };
  }, [pointer]);
  const release = useCallback((completed: boolean) => {
    const d = drag.current;
    if (!d.active) return;
    d.active = false;
    if (live.current.reduced) { if (completed && Math.hypot(d.dx, d.dy) > 28) live.current.tearNow(); return; }
    const still = !completed || Date.now() - d.at > 80;
    pointer.value = { down: false, x: d.x + d.dx, y: d.y + d.dy, vx: still ? 0 : d.vx, vy: still ? 0 : d.vy };
  }, [pointer]);

  const responder = useRef(PanResponder.create({
    onStartShouldSetPanResponder: () => Platform.OS !== 'web',
    onMoveShouldSetPanResponder: () => Platform.OS !== 'web',
    onPanResponderTerminationRequest: () => false,
    onPanResponderGrant: event => begin(event.nativeEvent.locationX, event.nativeEvent.locationY),
    onPanResponderMove: (_, gesture) => drift(gesture.dx, gesture.dy),
    onPanResponderRelease: () => release(true),
    onPanResponderTerminate: () => release(false),
  })).current;
  const origin = useRef({ x: 0, y: 0 });
  const webHandlers: Record<string, unknown> = Platform.OS === 'web' ? {
    onPointerDown: (e: React.PointerEvent<HTMLDivElement>) => {
      e.currentTarget.setPointerCapture?.(e.pointerId);
      const box = e.currentTarget.getBoundingClientRect();
      origin.current = { x: e.clientX, y: e.clientY };
      begin(e.clientX - box.left, e.clientY - box.top);
    },
    onPointerMove: (e: React.PointerEvent<HTMLDivElement>) => drift(e.clientX - origin.current.x, e.clientY - origin.current.y),
    onPointerUp: () => release(true),
    onPointerCancel: () => release(false),
  } : responder.panHandlers as Record<string, unknown>;

  const veilStyle = useAnimatedStyle(() => ({ opacity: Math.min(1, Math.max(0, enter.value)) }));
  const riseStyle = useAnimatedStyle(() => ({ transform: [{ translateY: (1 - enter.value) * height * 0.75 }] }));
  const ticketStyle = useAnimatedStyle(() => ({ transform: [{ translateX: spent.value * stubWidth / 2 }, { rotate: `${-3 * (1 - spent.value)}deg` }] }));
  const bodyStyle = useAnimatedStyle(() => ({ transform: [{ translateX: tear.value.bodyX }] }));
  const stubStyle = useAnimatedStyle(() => {
    const s = tear.value, cx = geo.perforation + stubWidth / 2, cy = geo.height / 2, at = stubPoint(s, geo, cx, cy, hint.value);
    return { opacity: s.fade, transform: [{ translateX: at.x - cx }, { translateY: at.y - cy }, { rotate: `${(s.theta + hint.value) * s.sign}rad` }] };
  });
  const art = <Image source={voucherArt[locale]} accessible={false} fadeDuration={0} style={{ width: geo.width, height: geo.height }}/>;

  return <View accessibilityViewIsModal style={styles.root} testID="tear-ticket">
    <Animated.View style={[StyleSheet.absoluteFill, styles.veil, veilStyle]}>
      <Pressable accessible={false} testID="tear-ticket-backdrop" style={styles.fill} onPress={() => { if (!tornRef.current) leave(); }}/>
    </Animated.View>
    <Animated.View pointerEvents="box-none" style={[styles.panel, { paddingBottom: Math.max(insets.bottom, space.base) + space.sm }, riseStyle]}>
      <View style={styles.heading} accessibilityLiveRegion="polite">
        <Text testID="tear-ticket-title" accessibilityRole="header" style={[styles.title, { fontFamily: font.strong }]}>{torn ? copy.torn : copy.title}</Text>
        <Text style={[styles.text, { fontFamily: font.regular }]}>{torn ? copy.used : copy.hint}</Text>
      </View>
      <Animated.View style={[{ width: geo.width, height: geo.height }, styles.ticket, ticketStyle]}>
        <Animated.View testID="tear-ticket-body" pointerEvents="none" style={[styles.piece, { width: geo.perforation, height: geo.height }, bodyStyle]}>{art}</Animated.View>
        {geo.fibres.map((_, index) => <Fibre key={index} index={index} geo={geo} tear={tear} hint={hint}/>)}
        <Animated.View testID="tear-ticket-stub" pointerEvents="none" style={[styles.piece, { left: geo.perforation, width: stubWidth, height: geo.height }, stubStyle]}>
          <View style={{ marginLeft: -geo.perforation }}>{art}</View>
        </Animated.View>
        {!torn && <View {...webHandlers} testID="tear-ticket-grab" accessible accessibilityRole="button" accessibilityLanguage={locale}
          accessibilityLabel={`${copy.title}. ${copy.hint}`} accessibilityActions={[{ name: 'activate' }]} onAccessibilityAction={tearNow} onAccessibilityTap={tearNow}
          style={[styles.grab, { left: geo.perforation - GRAB, width: stubWidth + GRAB * 2, height: geo.height + GRAB * 2 }]}/>}
      </Animated.View>
      <Text style={[styles.subject, { fontFamily: font.regular }]}>{subject}</Text>
      <View style={[styles.actions, torn && styles.hidden]} pointerEvents={torn ? 'none' : 'auto'} aria-hidden={torn} importantForAccessibility={torn ? 'no-hide-descendants' : 'auto'}>
        <PrimaryButton testID="tear-ticket-auto" label={copy.auto} onPress={tearNow} disabled={torn} labelFontFamily={font.strong} accessibilityLanguage={locale}/>
        <Pressable testID="tear-ticket-later" accessibilityRole="button" accessibilityLanguage={locale} disabled={torn} onPress={leave} style={({ pressed }) => [styles.later, pressed && styles.pressed]}>
          <Text style={[styles.laterText, { fontFamily: font.strong }]}>{copy.later}</Text>
        </Pressable>
      </View>
    </Animated.View>
  </View>;
}

const noSelect = Platform.OS === 'web' ? { touchAction: 'none', cursor: 'grab', userSelect: 'none' } as object : null;
const styles = StyleSheet.create({
  root: { flex: 1, justifyContent: 'flex-end', overflow: 'hidden' },
  fill: { flex: 1 },
  veil: { backgroundColor: 'rgba(14,32,23,.95)' },
  panel: { alignItems: 'center', gap: space.lg, paddingHorizontal: space.xl },
  heading: { alignItems: 'center', gap: space.xs, maxWidth: 340 },
  title: { fontSize: 24, lineHeight: 34, color: colors.canvas, textAlign: 'center' },
  text: { fontSize: 15, lineHeight: 23, color: colors.canvas, textAlign: 'center' },
  ticket: { position: 'relative' },
  piece: { position: 'absolute', top: 0, left: 0, overflow: 'hidden' },
  fibre: { position: 'absolute', left: 0, top: 0, width: 20, height: 2, borderRadius: 1, backgroundColor: '#F1D79C' },
  grab: { position: 'absolute', top: -GRAB, ...noSelect },
  subject: { fontSize: 14, lineHeight: 21, color: colors.border, textAlign: 'center', maxWidth: 340 },
  actions: { alignSelf: 'stretch', maxWidth: 400, width: '100%', marginHorizontal: 'auto', gap: space.xs },
  hidden: { opacity: 0 },
  later: { minHeight: size.touch, justifyContent: 'center', alignItems: 'center', borderRadius: radius.control },
  laterText: { fontSize: 16, lineHeight: 24, color: colors.canvas, textAlign: 'center' },
  pressed: { opacity: 0.7 },
});
