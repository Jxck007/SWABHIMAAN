import { useEffect, useState } from 'react';
import { useIsFocused } from '@react-navigation/native';
import { AppState, Image, StyleSheet, View, type ImageSourcePropType } from 'react-native';
import Animated, {
  cancelAnimation,
  Easing,
  ReduceMotion,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { MascotGuide } from '../brand/MascotGuide';
import type { MascotEvent, MascotGuideProps } from '../brand/mascot-types';
import { useReducedMotion } from '../ui/useReducedMotion';
import { roles, type TradingRole } from './copy';

const roleAssets: Record<TradingRole, ImageSourcePropType> = {
  buyer: require('../../assets/onboarding-fresh/mascot-buyer.webp'),
  grower: require('../../assets/onboarding-fresh/mascot-grower.webp'),
  both: require('../../assets/onboarding-fresh/mascot-both.webp'),
};

const roleLabels: Record<TradingRole, string> = {
  buyer: 'SWABHIMAAN mascot holding a fresh produce basket',
  grower: 'SWABHIMAAN mascot holding a gardening trowel',
  both: 'SWABHIMAAN mascot holding a produce basket and a gardening trowel',
};

const blinkPatch: ImageSourcePropType = require('../../assets/onboarding-fresh/mascot-role-blink.webp');

// Shared 420×420 canvas crop box for the quadratic-shaded closed-eye blink patch
// (verified identical across buyer, grower, and both role illustrations).
const CANVAS = 420;
const BLINK_BOX = { x: 126, y: 168, w: 146, h: 84 } as const;

const TAU = 2 * Math.PI;
const ENTER_EASE = Easing.bezier(0.22, 1, 0.36, 1);
const POP_SPRING = { damping: 14, stiffness: 260, mass: 0.72, reduceMotion: ReduceMotion.System };

function usePoseIdleMotion(active: boolean, reduced: boolean) {
  const phase = useSharedValue(0);
  const blink = useSharedValue(0);

  useEffect(() => {
    cancelAnimation(phase);
    cancelAnimation(blink);
    if (reduced || !active) {
      phase.value = 0;
      blink.value = 0;
      return;
    }
    const start = phase.value;
    phase.value = withRepeat(
      withTiming(start + 1, { duration: 4800, easing: Easing.linear, reduceMotion: ReduceMotion.System }),
      -1,
      false,
    );
    blink.value = withRepeat(
      withSequence(
        withDelay(2400, withTiming(1, { duration: 65, easing: Easing.out(Easing.quad), reduceMotion: ReduceMotion.System })),
        withDelay(45, withTiming(0, { duration: 90, easing: Easing.out(Easing.cubic), reduceMotion: ReduceMotion.System })),
        withDelay(1900, withTiming(0, { duration: 1, reduceMotion: ReduceMotion.System })),
      ),
      -1,
      false,
    );
    return () => {
      cancelAnimation(phase);
      cancelAnimation(blink);
    };
  }, [active, blink, phase, reduced]);

  return { phase, blink };
}

function RolePoseLayer({
  role,
  selected,
  poseSize,
  active,
  reduced,
}: {
  role: TradingRole;
  selected: boolean;
  poseSize: number;
  active: boolean;
  reduced: boolean;
}) {
  const opacity = useSharedValue(selected ? 1 : 0);
  const scale = useSharedValue(selected ? 1 : 0.92);
  const shiftY = useSharedValue(selected ? 0 : 6);
  const { phase, blink } = usePoseIdleMotion(active && selected, reduced);

  useEffect(() => {
    if (reduced) {
      opacity.value = withTiming(selected ? 1 : 0, { duration: 150, easing: ENTER_EASE, reduceMotion: ReduceMotion.System });
      scale.value = 1;
      shiftY.value = 0;
      return;
    }
    if (selected) {
      opacity.value = withTiming(1, { duration: 210, easing: ENTER_EASE, reduceMotion: ReduceMotion.System });
      scale.value = withSpring(1, POP_SPRING);
      shiftY.value = withTiming(0, { duration: 230, easing: ENTER_EASE, reduceMotion: ReduceMotion.System });
    } else {
      opacity.value = withTiming(0, { duration: 135, easing: ENTER_EASE, reduceMotion: ReduceMotion.System });
      scale.value = withTiming(0.94, { duration: 135, easing: ENTER_EASE, reduceMotion: ReduceMotion.System });
      shiftY.value = withTiming(5, { duration: 135, easing: ENTER_EASE, reduceMotion: ReduceMotion.System });
    }
  }, [opacity, reduced, scale, selected, shiftY]);

  const pivot = poseSize * 0.44;
  const containerStyle = useAnimatedStyle(() => ({
    opacity: opacity.value,
    transform: [
      { translateY: shiftY.value },
      { scale: scale.value },
    ],
  }));

  const idleStyle = useAnimatedStyle(() => {
    if (reduced) return {};
    const wave = Math.sin(TAU * phase.value);
    const breath = Math.sin(TAU * phase.value * 2);
    return {
      transform: [
        { translateY: pivot },
        { rotate: `${1.05 * wave}deg` },
        { translateY: -pivot },
        { translateY: -1.8 * (0.5 + 0.5 * breath) },
        { scaleX: 1 - 0.008 * breath },
        { scaleY: 1 + 0.015 * breath },
      ],
    };
  });

  const blinkStyle = useAnimatedStyle(() => ({
    opacity: blink.value,
  }));

  const s = poseSize / CANVAS;

  return (
    <Animated.View
      testID={`mascot-role-${role}`}
      aria-hidden={!selected}
      importantForAccessibility={selected ? 'yes' : 'no-hide-descendants'}
      accessibilityRole={selected ? 'image' : undefined}
      accessibilityLabel={selected ? roleLabels[role] : undefined}
      pointerEvents="none"
      style={[styles.poseWrap, { width: poseSize, height: poseSize }, containerStyle]}
    >
      <Animated.View style={[styles.fill, idleStyle]}>
        <Image
          source={roleAssets[role]}
          fadeDuration={0}
          resizeMode="contain"
          accessible={false}
          style={styles.fill}
        />
        {!reduced && (
          <Animated.Image
            testID={`mascot-role-blink-${role}`}
            source={blinkPatch}
            fadeDuration={0}
            resizeMode="contain"
            accessible={false}
            style={[
              styles.blinkPatch,
              {
                left: BLINK_BOX.x * s,
                top: BLINK_BOX.y * s,
                width: BLINK_BOX.w * s,
                height: BLINK_BOX.h * s,
              },
              blinkStyle,
            ]}
          />
        )}
      </Animated.View>
    </Animated.View>
  );
}

export function RoleMascotStage({
  size,
  role,
  source,
  event,
  eventRevision,
}: {
  size: number;
  role: TradingRole | null;
  source?: MascotGuideProps['source'];
  event?: MascotEvent;
  eventRevision?: number;
}) {
  const reduced = useReducedMotion();
  const focused = useIsFocused();
  const [foreground, setForeground] = useState(AppState.currentState === 'active');

  useEffect(() => {
    const sub = AppState.addEventListener('change', state => setForeground(state === 'active'));
    return () => sub.remove();
  }, []);

  const hasRole = role !== null;
  const idleOpacity = useSharedValue(hasRole ? 0 : 1);
  const idleScale = useSharedValue(hasRole ? 0.94 : 1);

  useEffect(() => {
    if (reduced) {
      idleOpacity.value = withTiming(hasRole ? 0 : 1, { duration: 150, easing: ENTER_EASE, reduceMotion: ReduceMotion.System });
      idleScale.value = 1;
      return;
    }
    idleOpacity.value = withTiming(hasRole ? 0 : 1, { duration: hasRole ? 140 : 210, easing: ENTER_EASE, reduceMotion: ReduceMotion.System });
    idleScale.value = withTiming(hasRole ? 0.94 : 1, { duration: hasRole ? 140 : 220, easing: ENTER_EASE, reduceMotion: ReduceMotion.System });
  }, [hasRole, idleOpacity, idleScale, reduced]);

  const idleWrapStyle = useAnimatedStyle(() => ({
    opacity: idleOpacity.value,
    transform: [{ scale: idleScale.value }],
  }));

  // Slightly enlarge the wider 420×420 role artboard so the apple body and shoes
  // match the visual scale of the live Lottie mascot right next to it.
  const poseSize = Math.round(size * 1.1);
  const active = focused && foreground;

  return (
    <View testID="role-mascot-stage" pointerEvents="none" style={[styles.stage, { width: poseSize, height: size }]}>
      <Animated.View style={[styles.idleWrap, { width: size, height: size }, idleWrapStyle]} aria-hidden={hasRole}>
        <MascotGuide
          size={size}
          source={focused && !hasRole ? source : undefined}
          event={event}
          eventRevision={eventRevision}
        />
      </Animated.View>
      {roles.map(id => (
        <RolePoseLayer
          key={id}
          role={id}
          selected={role === id}
          poseSize={poseSize}
          active={active}
          reduced={reduced}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  stage: {
    position: 'relative',
    alignSelf: 'center',
    alignItems: 'center',
    justifyContent: 'flex-end',
    overflow: 'visible',
  },
  idleWrap: {
    position: 'absolute',
    bottom: 0,
    alignItems: 'center',
    justifyContent: 'flex-end',
  },
  poseWrap: {
    position: 'absolute',
    bottom: -2,
    alignItems: 'center',
    justifyContent: 'flex-end',
  },
  fill: {
    width: '100%',
    height: '100%',
  },
  blinkPatch: {
    position: 'absolute',
  },
});
