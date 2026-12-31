import { type ThemeColors, motion } from './tokens';
import { useThemedStyles } from './theme';
import { type ReactNode, useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSequence, withSpring, withTiming } from 'react-native-reanimated';
import { RollingLabel } from './RollingLabel';
import { useReducedMotion } from './useReducedMotion';

/** Unread count on an icon, after ExpoKit's NotificationBadge: springs in, pops when it changes, shrinks away once read. */
export function NotificationBadge({ count, testID, children }: { count: number; testID?: string; children: ReactNode }) {
  const styles = useThemedStyles(createStyles);
  const reduced = useReducedMotion();
  const shown = count > 9 ? '9+' : String(count);
  // The number stays readable while the badge shrinks away.
  const [last, setLast] = useState(shown);
  if (count > 0 && last !== shown) setLast(shown);
  const [present, setPresent] = useState(count > 0);
  if (count > 0 && !present) setPresent(true);
  const scale = useSharedValue(count > 0 ? 1 : 0);
  const before = useRef(count);
  useEffect(() => {
    const previous = before.current;
    before.current = count;
    if (previous === count) return;
    if (count > 0) {
      const spring = withSpring(1, { damping: 11, stiffness: 320, mass: 0.6 });
      scale.value = reduced ? 1 : previous > 0 ? withSequence(withTiming(1.25, { duration: 90 }), spring) : spring;
      return;
    }
    scale.value = reduced ? 0 : withTiming(0, { duration: motion.press });
  }, [count, reduced, scale]);
  useEffect(() => {
    if (count > 0) return;
    const timer = setTimeout(() => setPresent(false), motion.press);
    return () => clearTimeout(timer);
  }, [count]);
  const pop = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));
  return <View>
    {children}
    {present && <Animated.View testID={testID} aria-hidden importantForAccessibility="no-hide-descendants" pointerEvents="none" style={[styles.badge, pop]}>
      <RollingLabel text={last} style={styles.count} />
    </Animated.View>}
  </View>;
}

const createStyles = (colors: ThemeColors) => StyleSheet.create({
  badge: { position: 'absolute', top: -4, right: -4, minWidth: 22, height: 22, borderRadius: 11, borderWidth: 2, borderColor: colors.surface,
    backgroundColor: colors.danger, paddingHorizontal: 4, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  count: { fontFamily: 'NotoSans600', fontSize: 11, lineHeight: 16, color: colors.onPrimary },
});
