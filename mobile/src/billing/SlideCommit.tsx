import { type ThemeColors, size } from '../ui/tokens';
import { ThemedText as Text, useTheme, useThemedStyles } from '../ui/theme';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, PanResponder, Platform, StyleSheet, View } from 'react-native';
import Animated, {
  Easing, interpolate, ReduceMotion, useAnimatedStyle, useSharedValue, withSequence, withSpring, withTiming,
} from 'react-native-reanimated';
import type { Locale } from '../onboarding/copy';
import { textStyle } from '../ui/typography';

const PAD = 4, HANDLE = size.action - PAD * 2, COMMIT_AT = 0.84;
const system = { reduceMotion: ReduceMotion.System };

/**
 * Slide to pay. It only starts the payment: the result is shown by the payment status,
 * never here, so the control can not say "Paid" before anything was confirmed.
 * A screen reader activates it with a normal double tap, a keyboard with Enter or Space.
 */
export function SlideCommit({ label, onConfirm, disabled = false, fontFamily, testID, locale }: {
  label: string; onConfirm: () => Promise<void> | void; disabled?: boolean; fontFamily: string; testID?: string; locale?: Locale;
}) {
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  const [busy, setBusy] = useState(false);
  const [width, setWidth] = useState(280);
  const mounted = useRef(true), committing = useRef(false);
  const progress = useSharedValue(0), dip = useSharedValue(1);
  const travel = Math.max(1, width - HANDLE - PAD * 2);
  const drag = useRef<{ x: number; from: number } | null>(null);
  useEffect(() => { mounted.current = true; return () => { mounted.current = false; }; }, []);

  const springBack = useCallback(() => {
    progress.value = withSpring(0, { damping: 16, stiffness: 260, mass: 0.9, ...system });
  }, [progress]);
  const commit = async () => {
    if (committing.current || disabled) return;
    committing.current = true;
    setBusy(true);
    progress.value = withTiming(1, { duration: 150, easing: Easing.out(Easing.cubic), ...system });
    dip.value = withSequence(withTiming(0.974, { duration: 90, ...system }), withSpring(1, { damping: 14, stiffness: 320, ...system }));
    // The handle lands before the slider goes away. On web this also lets the browser finish the touch:
    // removing the control inside its own touch leaves every later tap ignored.
    await new Promise(resolve => setTimeout(resolve, 160));
    try { if (mounted.current) await onConfirm(); } finally {
      committing.current = false;
      if (mounted.current) { setBusy(false); springBack(); }
    }
  };
  const start = (x: number) => { if (!committing.current && !disabled) drag.current = { x, from: progress.value }; };
  const move = (x: number) => {
    if (!drag.current || committing.current) return;
    progress.value = Math.min(1, Math.max(0, drag.current.from + (x - drag.current.x) / travel));
  };
  const end = (cancelled = false) => {
    if (!drag.current) return;
    drag.current = null;
    if (!cancelled && progress.value >= COMMIT_AT) void commit();
    else springBack();
  };
  // The responder is made once, so it reads the current handlers instead of the first ones.
  const live = useRef({ start, move, end });
  live.current = { start, move, end };
  const [pan] = useState(() => PanResponder.create({
    onStartShouldSetPanResponder: () => true,
    onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dx) > 4,
    onPanResponderGrant: () => live.current.start(0),
    onPanResponderMove: (_, g) => live.current.move(g.dx),
    onPanResponderRelease: () => live.current.end(),
    onPanResponderTerminate: () => live.current.end(true),
  }));

  const trackStyle = useAnimatedStyle(() => ({ transform: [{ scaleY: dip.value }] }));
  const fillStyle = useAnimatedStyle(() => ({
    opacity: interpolate(progress.value, [0, 0.15, 1], [0, 0.18, 0.28]), width: PAD * 2 + HANDLE + progress.value * travel,
  }));
  const handleStyle = useAnimatedStyle(() => ({ transform: [{ translateX: progress.value * travel }] }));
  const labelStyle = useAnimatedStyle(() => ({ opacity: interpolate(progress.value, [0, 0.55], [1, 0]) }));

  // On web the drag must not become a browser scroll gesture: its momentum would swallow the next tap,
  // which is the first choice on the step that opens after sliding.
  const outer = useRef<View>(null);
  useEffect(() => {
    if (Platform.OS !== 'web') return;
    const node = outer.current as unknown as HTMLElement | null, stop = (event: TouchEvent) => event.preventDefault();
    node?.addEventListener('touchstart', stop, { passive: false });
    return () => node?.removeEventListener('touchstart', stop);
  }, []);

  const web = Platform.OS === 'web' ? {
    tabIndex: disabled ? -1 : 0,
    onPointerDown: (e: React.PointerEvent<HTMLDivElement>) => { e.currentTarget.setPointerCapture?.(e.pointerId); start(e.clientX); },
    onPointerMove: (e: React.PointerEvent<HTMLDivElement>) => move(e.clientX),
    onPointerUp: () => end(),
    onPointerCancel: () => end(true),
    // Assistive technology sends a click with no pointer; a stray tap must not pay.
    onClick: (e: React.MouseEvent<HTMLDivElement>) => { if (e.detail === 0) void commit(); },
    onKeyDown: (e: React.KeyboardEvent<HTMLDivElement>) => {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); void commit(); }
    },
  } : pan.panHandlers;

  return <View ref={outer} testID={testID} accessible accessibilityRole="button" accessibilityLabel={label}
    accessibilityState={{ disabled: disabled || busy, busy }} accessibilityActions={[{ name: 'activate' }]}
    onAccessibilityAction={event => { if (event.nativeEvent.actionName === 'activate') void commit(); }}
    onLayout={event => { if (event.nativeEvent.layout.width > 0) setWidth(event.nativeEvent.layout.width); }}
    style={[styles.outer, disabled && styles.disabled, Platform.OS === 'web' && ({ touchAction: 'none', userSelect: 'none', cursor: disabled ? 'not-allowed' : 'grab' } as object)]}
    {...(web as object)}>
    <Animated.View style={[styles.track, trackStyle]}>
      <Animated.View pointerEvents="none" style={[styles.fill, fillStyle]}/>
      <Animated.View pointerEvents="none" style={[styles.labelLayer, labelStyle]}>
        {/* Wraps to two lines instead of shrinking; the language sets the size. */}
        <Text numberOfLines={2} maxFontSizeMultiplier={1.2} style={[styles.label, locale && textStyle('labelSmall', locale, 'strong'), !locale && { fontFamily }]}>{label}</Text>
      </Animated.View>
      <Animated.View pointerEvents="none" style={[styles.handle, handleStyle]}>
        {busy ? <ActivityIndicator size="small" color={colors.primary}/> : <View style={styles.chevron}/>}
      </Animated.View>
    </Animated.View>
  </View>;
}

const createStyles = (colors: ThemeColors) => StyleSheet.create({
  outer: { width: '100%', borderRadius: size.action / 2 },
  disabled: { opacity: 0.5 },
  track: { height: size.action, borderRadius: size.action / 2, overflow: 'hidden', justifyContent: 'center', backgroundColor: colors.primary },
  fill: { position: 'absolute', left: 0, top: 0, height: size.action, borderRadius: size.action / 2, backgroundColor: colors.surface },
  labelLayer: { ...StyleSheet.absoluteFillObject, alignItems: 'center', justifyContent: 'center', paddingLeft: HANDLE + PAD * 3, paddingRight: 18 },
  label: { fontSize: 15, lineHeight: 20, color: colors.onPrimary, textAlign: 'center', fontVariant: ['tabular-nums'] },
  handle: { position: 'absolute', left: PAD, top: PAD, width: HANDLE, height: HANDLE, borderRadius: HANDLE / 2, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center' },
  chevron: { width: 10, height: 10, borderTopWidth: 2.5, borderRightWidth: 2.5, borderColor: colors.primary, transform: [{ rotate: '45deg' }], marginRight: 4 },
});
