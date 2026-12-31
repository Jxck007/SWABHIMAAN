import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  PanResponder,
  Platform,
  StyleSheet,
  Text,
  View,
  type GestureResponderEvent,
  type PanResponderGestureState,
} from 'react-native';
import Animated, {
  Easing,
  interpolate,
  interpolateColor,
  ReduceMotion,
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';

export type SlideCommitProps = {
  label: string;
  doneLabel?: string;
  errorLabel?: string;
  onConfirm: () => Promise<void> | void;
  onDone?: () => void;
  onError?: (reason: unknown) => void;
  trackColor?: string;
  handleColor?: string;
  handleIconColor?: string;
  labelColor?: string;
  successColor?: string;
  dangerColor?: string;
  width?: number;
  height?: number;
  radius?: number;
  speed?: number;
  returnBounce?: number;
  landingDip?: number;
  holdMs?: number;
  disabled?: boolean;
  testID?: string;
  accessibilityLabel?: string;
};

type CommitState = 'idle' | 'confirming' | 'done' | 'error';

const PAD = 4;
const COMMIT_THRESHOLD = 0.84;

export function SlideCommit({
  label,
  doneLabel = 'Paid',
  errorLabel = 'Payment failed',
  onConfirm,
  onDone,
  onError,
  trackColor = '#262626',
  handleColor = '#f5f5f5',
  handleIconColor = '#143624',
  labelColor = '#FFFFFF',
  successColor = '#22c55e',
  dangerColor = '#e5484d',
  width,
  height = 56,
  radius = 28,
  speed = 50,
  returnBounce = 0.38,
  landingDip = 0.026,
  holdMs = 1500,
  disabled = false,
  testID,
  accessibilityLabel,
}: SlideCommitProps) {
  const [phase, setPhase] = useState<CommitState>('idle');
  const [trackW, setTrackW] = useState<number>(width ?? 280);
  const phaseRef = useRef<CommitState>('idle');
  const holdTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const mounted = useRef(true);

  const handleSize = Math.max(36, height - PAD * 2);
  const maxTravel = Math.max(1, trackW - handleSize - PAD * 2);
  const travelRef = useRef(maxTravel);
  travelRef.current = maxTravel;

  const progress = useSharedValue(0);
  const dip = useSharedValue(1);
  // 0 = default track, 1 = success, -1 = error
  const tone = useSharedValue(0);

  const dragStart = useRef<{ x: number; baseProgress: number; active: boolean }>({
    x: 0,
    baseProgress: 0,
    active: false,
  });

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      clearTimeout(holdTimer.current);
    };
  }, []);

  const setSafePhase = useCallback((next: CommitState) => {
    phaseRef.current = next;
    if (mounted.current) setPhase(next);
  }, []);

  const springReturn = useCallback(() => {
    const damping = Math.max(8, Math.round(24 * (1 - Math.min(0.85, Math.max(0, returnBounce)))));
    const stiffness = Math.max(160, Math.round(260 * (Math.max(20, speed) / 50)));
    progress.value = withSpring(0, { damping, stiffness, mass: 0.9, reduceMotion: ReduceMotion.System });
  }, [progress, returnBounce, speed]);

  const pulseDip = useCallback(() => {
    if (landingDip <= 0) return;
    const dipScale = Math.max(0.92, 1 - landingDip);
    dip.value = withSequence(
      withTiming(dipScale, { duration: 90, easing: Easing.out(Easing.quad), reduceMotion: ReduceMotion.System }),
      withSpring(1, { damping: 14, stiffness: 320, reduceMotion: ReduceMotion.System }),
    );
  }, [dip, landingDip]);

  const commit = useCallback(async () => {
    if (phaseRef.current !== 'idle' || disabled) return;
    setSafePhase('confirming');
    progress.value = withTiming(1, { duration: 150, easing: Easing.out(Easing.cubic), reduceMotion: ReduceMotion.System });
    pulseDip();
    try {
      await onConfirm();
      if (!mounted.current) return;
      setSafePhase('done');
      tone.value = withTiming(1, { duration: 220, easing: Easing.out(Easing.cubic), reduceMotion: ReduceMotion.System });
      pulseDip();
      clearTimeout(holdTimer.current);
      holdTimer.current = setTimeout(() => {
        if (!mounted.current) return;
        onDone?.();
      }, holdMs);
    } catch (reason) {
      if (!mounted.current) return;
      setSafePhase('error');
      tone.value = withTiming(-1, { duration: 220, easing: Easing.out(Easing.cubic), reduceMotion: ReduceMotion.System });
      pulseDip();
      clearTimeout(holdTimer.current);
      holdTimer.current = setTimeout(() => {
        if (!mounted.current) return;
        onError?.(reason);
        tone.value = withTiming(0, { duration: 220, easing: Easing.out(Easing.cubic), reduceMotion: ReduceMotion.System });
        springReturn();
        setSafePhase('idle');
      }, holdMs);
    }
  }, [disabled, holdMs, onConfirm, onDone, onError, progress, pulseDip, setSafePhase, springReturn, tone]);

  const triggerCommit = useCallback(() => {
    void commit();
  }, [commit]);

  const finishDrag = useCallback((currentP: number) => {
    if (currentP >= COMMIT_THRESHOLD) {
      triggerCommit();
    } else {
      springReturn();
    }
  }, [springReturn, triggerCommit]);

  const panResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => Platform.OS !== 'web' && phaseRef.current === 'idle' && !disabled,
      onMoveShouldSetPanResponder: (_, gs: PanResponderGestureState) =>
        Platform.OS !== 'web' && phaseRef.current === 'idle' && !disabled && Math.abs(gs.dx) > 4,
      onPanResponderGrant: () => {
        dragStart.current = { x: 0, baseProgress: progress.value, active: true };
      },
      onPanResponderMove: (_: GestureResponderEvent, gs: PanResponderGestureState) => {
        if (!dragStart.current.active || phaseRef.current !== 'idle') return;
        const next = Math.min(1, Math.max(0, dragStart.current.baseProgress + gs.dx / travelRef.current));
        progress.value = next;
      },
      onPanResponderRelease: () => {
        if (!dragStart.current.active) return;
        dragStart.current.active = false;
        runOnJS(finishDrag)(progress.value);
      },
      onPanResponderTerminate: () => {
        dragStart.current.active = false;
        runOnJS(springReturn)();
      },
    }),
  ).current;

  const trackStyle = useAnimatedStyle(() => ({
    backgroundColor: interpolateColor(tone.value, [-1, 0, 1], [dangerColor, trackColor, successColor]),
    transform: [{ scaleY: dip.value }],
  }));

  const fillStyle = useAnimatedStyle(() => ({
    opacity: tone.value === 0 ? interpolate(progress.value, [0, 0.15, 1], [0, 0.18, 0.28]) : 0,
    width: PAD * 2 + handleSize + progress.value * maxTravel,
  }));

  const handleStyle = useAnimatedStyle(() => ({
    opacity: interpolate(Math.abs(tone.value), [0, 0.45, 1], [1, 0.2, 0]),
    transform: [{ translateX: progress.value * maxTravel }],
  }));

  const labelStyle = useAnimatedStyle(() => ({
    opacity: tone.value === 0 ? interpolate(progress.value, [0, 0.55], [1, 0]) : 0,
    transform: [{ translateX: interpolate(progress.value, [0, 0.6], [0, 14]) }],
  }));

  const statusStyle = useAnimatedStyle(() => ({
    opacity: interpolate(Math.abs(tone.value), [0, 0.4, 1], [0, 0.5, 1]),
    transform: [{ scale: interpolate(Math.abs(tone.value), [0, 1], [0.92, 1]) }],
  }));

  const webPointerHandlers: Record<string, unknown> = Platform.OS === 'web' ? {
    onPointerDown: (e: React.PointerEvent<HTMLDivElement>) => {
      if (disabled || phaseRef.current !== 'idle') return;
      e.currentTarget.setPointerCapture?.(e.pointerId);
      dragStart.current = { x: e.clientX, baseProgress: progress.value, active: true };
    },
    onPointerMove: (e: React.PointerEvent<HTMLDivElement>) => {
      if (!dragStart.current.active || phaseRef.current !== 'idle') return;
      const dx = e.clientX - dragStart.current.x;
      const next = Math.min(1, Math.max(0, dragStart.current.baseProgress + dx / travelRef.current));
      progress.value = next;
    },
    onPointerUp: () => {
      if (!dragStart.current.active) return;
      dragStart.current.active = false;
      finishDrag(progress.value);
    },
    onPointerCancel: () => {
      if (!dragStart.current.active) return;
      dragStart.current.active = false;
      springReturn();
    },
    onKeyDown: (e: React.KeyboardEvent<HTMLDivElement>) => {
      if (disabled || phaseRef.current !== 'idle') return;
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        triggerCommit();
      }
    },
  } : {};

  return (
    <View
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ disabled: disabled || phase !== 'idle', busy: phase === 'confirming' }}
      onLayout={e => {
        const w = e.nativeEvent.layout.width;
        if (w > 0) setTrackW(w);
      }}
      style={[
        styles.outer,
        width !== undefined ? { width, maxWidth: '100%' } : styles.fullWidth,
        disabled && styles.disabled,
      ]}
    >
      <Animated.View
        style={[
          styles.track,
          { height, borderRadius: radius },
          trackStyle,
        ]}
        {...(Platform.OS === 'web'
          ? ({
              tabIndex: disabled ? -1 : 0,
              ...webPointerHandlers,
              style: [
                styles.track,
                { height, borderRadius: radius, touchAction: 'none', userSelect: 'none', cursor: disabled ? 'not-allowed' : phase === 'idle' ? 'grab' : 'default' },
                trackStyle,
              ],
            } as object)
          : panResponder.panHandlers)}
      >
        {/* Subtle progress fill following handle */}
        <Animated.View
          pointerEvents="none"
          style={[
            styles.progressFill,
            { height, borderRadius: radius, backgroundColor: handleColor },
            fillStyle,
          ]}
        />

        {/* Idle prompt label */}
        <Animated.View
          pointerEvents="none"
          style={[
            styles.labelLayer,
            { paddingLeft: handleSize + PAD + 4, paddingRight: PAD + 14 },
            labelStyle,
          ]}
        >
          <Text numberOfLines={1} style={[styles.labelText, { color: labelColor }]}>
            {label}
          </Text>
        </Animated.View>

        {/* Done / Error confirmation overlay */}
        <Animated.View pointerEvents="none" style={[styles.labelLayer, styles.statusRow, statusStyle]}>
          {phase === 'done' ? (
            <>
              <Text aria-hidden style={styles.statusIcon}>✓</Text>
              <Text style={styles.statusText}>{doneLabel}</Text>
            </>
          ) : phase === 'error' ? (
            <>
              <Text aria-hidden style={styles.statusIcon}>×</Text>
              <Text style={styles.statusText}>{errorLabel}</Text>
            </>
          ) : null}
        </Animated.View>

        {/* Draggable handle */}
        <Animated.View
          pointerEvents="none"
          style={[
            styles.handle,
            {
              left: PAD,
              top: PAD,
              width: handleSize,
              height: handleSize,
              borderRadius: Math.max(8, radius - PAD),
              backgroundColor: handleColor,
            },
            handleStyle,
          ]}
        >
          {phase === 'confirming' ? (
            <ActivityIndicator size="small" color={handleIconColor} />
          ) : Platform.OS === 'web' ? (
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <path d="M9 6l6 6-6 6" stroke={handleIconColor} strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          ) : (
            <Text aria-hidden style={[styles.chevron, { color: handleIconColor }]}>›</Text>
          )}
        </Animated.View>
      </Animated.View>
    </View>
  );
}

export default SlideCommit;

const styles = StyleSheet.create({
  outer: { alignSelf: 'center' },
  fullWidth: { width: '100%' },
  disabled: { opacity: 0.5 },
  track: {
    position: 'relative',
    width: '100%',
    overflow: 'hidden',
    justifyContent: 'center',
    shadowColor: '#143624',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.14,
    shadowRadius: 8,
    elevation: 3,
  },
  progressFill: {
    position: 'absolute',
    left: 0,
    top: 0,
  },
  labelLayer: {
    ...StyleSheet.absoluteFillObject,
    alignItems: 'center',
    justifyContent: 'center',
  },
  labelText: {
    fontFamily: 'NotoSans600',
    fontSize: 15,
    lineHeight: 20,
    letterSpacing: 0.2,
    textAlign: 'center',
  },
  statusRow: {
    flexDirection: 'row',
    gap: 8,
  },
  statusIcon: {
    color: '#FFFFFF',
    fontSize: 18,
    lineHeight: 20,
    fontWeight: '700',
  },
  statusText: {
    fontFamily: 'NotoSans600',
    fontSize: 15,
    lineHeight: 20,
    color: '#FFFFFF',
    letterSpacing: 0.15,
  },
  handle: {
    position: 'absolute',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.18,
    shadowRadius: 4,
    elevation: 3,
  },
  chevron: {
    fontSize: 24,
    lineHeight: 26,
    fontWeight: '600',
    marginLeft: 2,
  },
});
