import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withDelay, withRepeat, withSequence, withTiming } from 'react-native-reanimated';
import { useReducedMotion } from './useReducedMotion';

/** A band of light that crosses its parent now and then. Decorative, and off with reduced motion. */
export function Shine({ radius = 16, delay = 600, rest = 2600, tint = 'rgba(255,255,255,0.22)' }: { radius?: number; delay?: number; rest?: number; tint?: string }) {
  const reduced = useReducedMotion(), at = useSharedValue(0), [width, setWidth] = useState(0);
  useEffect(() => {
    at.value = 0;
    if (!reduced) at.value = withDelay(delay, withRepeat(withSequence(withTiming(1, { duration: 900, easing: Easing.inOut(Easing.quad) }), withDelay(rest, withTiming(0, { duration: 0 }))), -1));
  }, [reduced, at, delay, rest]);
  const moving = useAnimatedStyle(() => ({ transform: [{ translateX: -90 + at.value * (width + 180) }, { rotate: '18deg' }] }));
  if (reduced) return null;
  return <View pointerEvents="none" aria-hidden style={[StyleSheet.absoluteFill, { overflow: 'hidden', borderRadius: radius }]} onLayout={e => setWidth(e.nativeEvent.layout.width)}>
    <Animated.View style={[styles.band, moving]}><View style={[styles.soft, { backgroundColor: tint }]}/><View style={[styles.core, { backgroundColor: tint }]}/><View style={[styles.soft, { backgroundColor: tint }]}/></Animated.View>
  </View>;
}

/** A small four-point glint that fades in and out where it is placed. */
export function Glint({ top, right, size = 12, delay = 0, color }: { top: number; right: number; size?: number; delay?: number; color: string }) {
  const reduced = useReducedMotion(), on = useSharedValue(0.35);
  useEffect(() => {
    if (!reduced) on.value = withDelay(delay, withRepeat(withSequence(withTiming(1, { duration: 700 }), withTiming(0, { duration: 900 })), -1));
  }, [reduced, on, delay]);
  const style = useAnimatedStyle(() => ({ opacity: on.value, transform: [{ scale: 0.5 + on.value * 0.5 }] }));
  return <Animated.Text pointerEvents="none" aria-hidden style={[{ position: 'absolute', top, right, fontSize: size, color }, style]}>✦</Animated.Text>;
}
const styles = StyleSheet.create({ band: { position: 'absolute', top: -60, bottom: -60, left: 0, flexDirection: 'row' }, soft: { width: 22, opacity: 0.4 }, core: { width: 18 } });
