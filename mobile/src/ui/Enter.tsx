import { useEffect, type ReactNode } from 'react';
import type { StyleProp, ViewStyle } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';
import { motion } from './tokens';
import { useMotionPreference } from './useReducedMotion';

/** A section settles into place once, slightly after the one above it. It never delays touch. */
export function Enter({ step, style, testID, children }: { step: number; testID?: string; style?: StyleProp<ViewStyle>; children: ReactNode }) {
  const reduced = useMotionPreference();
  const shown = useSharedValue(0);
  useEffect(() => {
    if (reduced === null) return;
    shown.value = reduced ? 1 : withDelay(step * motion.stagger, withTiming(1, { duration: motion.enter, easing: Easing.out(Easing.cubic) }));
  }, [reduced, shown, step]);
  const settle = useAnimatedStyle(() => ({ opacity: shown.value, transform: [{ translateY: (1 - shown.value) * 8 }] }));
  return <Animated.View testID={testID} style={[style, settle]}>{children}</Animated.View>;
}
