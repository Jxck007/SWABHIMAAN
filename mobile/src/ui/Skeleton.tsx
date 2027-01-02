import { type ThemeColors, radius, space } from './tokens';
import { useTheme, useThemedStyles } from './theme';
import { useEffect } from 'react';
import { type DimensionValue, type StyleProp, StyleSheet, View, type ViewStyle } from 'react-native';
import Animated, { cancelAnimation, Easing, ReduceMotion, useAnimatedStyle, useSharedValue, withDelay, withRepeat, withTiming } from 'react-native-reanimated';
import { useReducedMotion } from './useReducedMotion';

/** One placeholder block. `order` makes a group brighten from top to bottom, and it stays still with reduced motion. */
export function Bone({ width = '100%', height = 14, round = 7, order = 0, style }: { width?: DimensionValue; height?: DimensionValue; round?: number; order?: number; style?: StyleProp<ViewStyle> }) {
  const { colors } = useTheme();
  const reduced = useReducedMotion();
  const glow = useSharedValue(1);
  useEffect(() => {
    cancelAnimation(glow);
    glow.value = 1;
    if (!reduced) glow.value = withDelay(order * 90, withRepeat(withTiming(0.45, { duration: 750, easing: Easing.inOut(Easing.quad), reduceMotion: ReduceMotion.System }), -1, true));
    return () => cancelAnimation(glow);
  }, [glow, order, reduced]);
  const pulse = useAnimatedStyle(() => ({ opacity: glow.value }));
  return <Animated.View style={[{ width, height, borderRadius: round, backgroundColor: colors.border }, style, pulse]} />;
}

/** Icon, title and two lines: the shape of a notification or a list row. */
export function RowSkeleton({ order = 0 }: { order?: number }) {
  const styles = useThemedStyles(createStyles);
  return <View style={styles.row}>
    <Bone width={40} height={40} round={20} order={order} />
    <View style={styles.lines}><Bone width="62%" height={16} order={order} /><Bone width="88%" height={12} order={order + 1} /></View>
  </View>;
}

/** The grower dashboard's own layout: header, summary card, two tiles, then produce rows. */
export function DashboardSkeleton({ header = true }: { header?: boolean }) {
  const styles = useThemedStyles(createStyles);
  return <View style={styles.dashboard}>
    {header && <View style={styles.header}><Bone width={40} height={40} round={20} /><Bone width="42%" height={18} /><View style={styles.push} /><Bone width={40} height={40} round={18} /></View>}
    <Bone height={148} round={radius.panel} order={1} />
    <View style={styles.tiles}><Bone height={92} round={radius.panel} order={2} style={styles.tile} /><Bone height={92} round={radius.panel} order={2} style={styles.tile} /></View>
    <Bone width="46%" height={18} order={3} />
    <RowSkeleton order={3} /><RowSkeleton order={4} /><RowSkeleton order={5} />
  </View>;
}

const createStyles = (colors: ThemeColors) => StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.base, borderRadius: radius.panel, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface },
  lines: { flex: 1, gap: space.sm },
  dashboard: { width: '100%', maxWidth: 480, alignSelf: 'center', gap: space.base },
  header: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  push: { flex: 1 },
  tiles: { flexDirection: 'row', gap: space.md },
  tile: { flex: 1 },
});
