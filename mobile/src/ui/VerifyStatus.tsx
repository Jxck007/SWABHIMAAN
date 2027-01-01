import { lightColors, type ThemeColors, motion, space, type } from './tokens';
import { ThemedText as Text, appearanceColor, useTheme, useThemedStyles } from './theme';
import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { cancelAnimation, Easing, ReduceMotion, type SharedValue, useAnimatedStyle, useSharedValue, withDelay, withRepeat, withSequence, withSpring, withTiming } from 'react-native-reanimated';
import { useMotionPreference } from './useReducedMotion';

// Native redraw of ExpoKit's Dot Loader "verifying" ring (MIT: ./LICENSE.expokit).
// ExpoKit loops a check while it is still waiting. Here the check, or the cross,
// is only drawn once the real answer arrives.
export type VerifyState = 'checking' | 'success' | 'error';

const DOTS = 28;
const ring = Array.from({ length: DOTS }, (_, i) => {
  const angle = (Math.PI * 2 * i) / DOTS - Math.PI / 2;
  return { x: Math.cos(angle), y: Math.sin(angle), tail: Math.max(0, 1 - ((DOTS - i) % DOTS) / 12) };
});
const between = (a: readonly [number, number], b: readonly [number, number], n: number, skipFirst = false) =>
  Array.from({ length: n }, (_, i) => i / (n - 1)).slice(skipFirst ? 1 : 0).map(f => [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f] as const);
const check = [...between([-0.36, 0.03], [-0.1, 0.28], 4), ...between([-0.1, 0.28], [0.38, -0.24], 7, true)];
const cross = [...between([-0.27, -0.27], [0.27, 0.27], 7), ...between([0.27, -0.27], [-0.27, 0.27], 7).filter((_, i) => i !== 3)];

export function VerifyStatus({ state, size = 112, testID = 'verify-status' }: { state: VerifyState; size?: number; testID?: string }) {
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  const reduced = useMotionPreference();
  const turn = useSharedValue(0);
  const settled = useSharedValue(0);
  const drawn = useSharedValue(0);
  const nudge = useSharedValue(0);
  const answered = state !== 'checking';

  useEffect(() => {
    if (reduced === null) return;
    cancelAnimation(turn);
    turn.value = 0;
    if (!reduced && !answered) turn.value = withRepeat(withTiming(1, { duration: 1300, easing: Easing.steps(DOTS), reduceMotion: ReduceMotion.System }), -1, false);
    return () => cancelAnimation(turn);
  }, [answered, reduced, turn]);
  useEffect(() => {
    if (reduced === null) return;
    nudge.value = 0;
    if (!answered || reduced) {
      settled.value = answered ? 1 : 0;
      drawn.value = answered ? 1 : 0;
      return;
    }
    settled.value = 0;
    drawn.value = 0;
    settled.value = withSpring(1, { damping: 13, stiffness: 210, mass: 0.7 });
    drawn.value = withDelay(90, withTiming(1, { duration: 340, easing: Easing.out(Easing.quad) }));
    if (state === 'error') nudge.value = withDelay(120, withSequence(...[-8, 7, -5, 3, 0].map(x => withTiming(x, { duration: 60 }))));
  }, [answered, drawn, nudge, reduced, settled, state]);

  const shake = useAnimatedStyle(() => ({ transform: [{ translateX: nudge.value }] }));
  const spin = useAnimatedStyle(() => ({ opacity: 1 - Math.min(1, settled.value), transform: [{ rotate: `${turn.value * 360}deg` }] }));
  const full = useAnimatedStyle(() => ({ opacity: Math.min(1, settled.value) }));
  const disc = useAnimatedStyle(() => ({ opacity: Math.min(1, settled.value * 2), transform: [{ scale: 0.4 + 0.6 * settled.value }] }));

  const tone = state === 'error' ? colors.danger : colors.primary;
  const radius = size / 2;
  const reach = radius * 0.92;
  const dot = size * 0.045;
  const at = (x: number, y: number, d: number) => ({ width: d, height: d, borderRadius: d / 2, left: radius + x - d / 2, top: radius + y - d / 2 });
  const circle = (opacity: (tail: number) => number, color: string) => ring.map((p, i) =>
    <View key={i} style={[styles.dot, at(p.x * reach, p.y * reach, dot), { backgroundColor: color, opacity: opacity(p.tail) }]} />);
  const face = size * 0.76;
  const glyph = state === 'error' ? cross : check;

  return (
    <Animated.View testID={testID} accessible={false} aria-hidden importantForAccessibility="no-hide-descendants" pointerEvents="none"
      style={[{ width: size, height: size }, shake]}>
      <View style={StyleSheet.absoluteFill}>{circle(() => 0.18, tone)}</View>
      {!answered && <Animated.View style={[StyleSheet.absoluteFill, spin]}>{circle(tail => tail, tone)}</Animated.View>}
      {answered && <>
        <Animated.View style={[StyleSheet.absoluteFill, full]}>{circle(() => 1, tone)}</Animated.View>
        <Animated.View style={[styles.dot, at(0, 0, face), { backgroundColor: tone }, disc]} />
        {glyph.map(([x, y], i) => <GlyphDot key={state + i} order={i / glyph.length} drawn={drawn} color={state === 'error' ? colors.onDanger : appearanceColor(colors, lightColors.action, 'onPrimary')} place={at(x * radius, y * radius, size * 0.07)} />)}
      </>}
    </Animated.View>
  );
}

function GlyphDot({ order, drawn, color, place }: { order: number; drawn: SharedValue<number>; color: string; place: object }) {
  const styles = useThemedStyles(createStyles);
  const pop = useAnimatedStyle(() => {
    const on = Math.min(1, Math.max(0, (drawn.value - order * 0.75) / 0.25));
    return { opacity: on, transform: [{ scale: 0.3 + 0.7 * on }] };
  });
  return <Animated.View style={[styles.dot, place, { backgroundColor: color }, pop]} />;
}

/** How long an answer stays up. Input under a cross keeps working, so a retry never waits for it. */
export const verifyHold = { success: 900, error: 900 } as const;

/** Covers its parent while a check runs and for a moment after the answer. */
export function VerifyOverlay({ state, label, fontFamily, language, size = 112, fullScreen = false, onErrorShown }: {
  state: VerifyState | null; label?: string; fontFamily?: string; language?: string; size?: number; fullScreen?: boolean; onErrorShown?: () => void;
}) {
  const styles = useThemedStyles(createStyles);
  const shown = useSharedValue(0);
  useEffect(() => { shown.value = withTiming(state ? 1 : 0, { duration: motion.press, reduceMotion: ReduceMotion.System }); }, [shown, state]);
  useEffect(() => {
    if (state !== 'error' || !onErrorShown) return;
    const timer = setTimeout(onErrorShown, verifyHold.error);
    return () => clearTimeout(timer);
  }, [onErrorShown, state]);
  const fade = useAnimatedStyle(() => ({ opacity: shown.value }));
  if (!state) return null;
  return (
    <Animated.View testID="verify-overlay" pointerEvents={state === 'error' ? 'none' : 'auto'} style={[styles.overlay, fullScreen && styles.fullScreen, fade]}>
      <VerifyStatus state={state} size={size} testID={'verify-' + state} />
      {!!label && <Text accessibilityLiveRegion="polite" accessibilityLanguage={language} style={[styles.label, !!fontFamily && { fontFamily }]}>{label}</Text>}
    </Animated.View>
  );
}

const createStyles = (colors: ThemeColors) => StyleSheet.create({
  dot: { position: 'absolute' },
  overlay: { ...StyleSheet.absoluteFillObject, zIndex: 2, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center', gap: space.md, padding: space.base },
  fullScreen: { backgroundColor: colors.canvas },
  label: { ...type.button, color: colors.text, textAlign: 'center' },
});
