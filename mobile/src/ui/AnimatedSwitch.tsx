import { type ThemeColors, motion, size } from './tokens';
import { useTheme, useThemedStyles } from './theme';
import { useEffect } from 'react';
import { Pressable, StyleSheet } from 'react-native';
import Animated, { interpolateColor, ReduceMotion, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import type { Locale } from '../onboarding/copy';

const timing = { duration: motion.press, reduceMotion: ReduceMotion.System };

/** Native port of shadcn's Switch: the thumb slides and the track recolours together. */
export function AnimatedSwitch({ checked, label, locale, testID, onToggle }: {
  checked: boolean; label: string; locale: Locale; testID: string; onToggle: (next: boolean) => void;
}) {
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  const on = useSharedValue(checked ? 1 : 0);
  const held = useSharedValue(0);
  useEffect(() => { on.value = withTiming(checked ? 1 : 0, timing); }, [checked, on]);
  const track = useAnimatedStyle(() => ({ backgroundColor: interpolateColor(on.value, [0, 1], [colors.controlBorder, colors.primary]) }));
  const thumb = useAnimatedStyle(() => ({ width: 20 + held.value * 4, transform: [{ translateX: on.value * (20 - held.value * 4) }] }));
  return (
    <Pressable testID={testID} accessibilityRole="switch" accessibilityLabel={label} accessibilityLanguage={locale}
      accessibilityState={{ checked }} aria-checked={checked} onPress={() => onToggle(!checked)}
      onPressIn={() => { held.value = withTiming(1, timing); }} onPressOut={() => { held.value = withTiming(0, timing); }}
      style={styles.hit}>
      <Animated.View style={[styles.track, track]}><Animated.View style={[styles.thumb, thumb]} /></Animated.View>
    </Pressable>
  );
}

const createStyles = (colors: ThemeColors) => StyleSheet.create({
  hit: { minWidth: size.touch, minHeight: size.touch, alignItems: 'flex-end', justifyContent: 'center', flexShrink: 0 },
  track: { width: 46, height: 26, borderRadius: 13, padding: 3, justifyContent: 'center' },
  thumb: { height: 20, borderRadius: 10, backgroundColor: colors.onPrimary },
});
