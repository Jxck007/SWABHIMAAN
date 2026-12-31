import { useTheme } from './theme';
import { useEffect } from 'react';
import { Image, StyleSheet } from 'react-native';
import Animated, {
  cancelAnimation,
  Easing,
  ReduceMotion,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';

import { tradingPreferenceBadgeSources, type RoleBadgeKind } from './roleBadgeArtwork';
export type { RoleBadgeKind } from './roleBadgeArtwork';

const sources: Record<RoleBadgeKind, ReturnType<typeof require>> = {
  buyer: require('../../assets/trade-polish/buyer.webp'),
  grower: require('../../assets/trade-polish/grower.webp'),
  both: require('../../assets/trade-polish/both.webp'),
};

const EASE = Easing.inOut(Easing.sin);

export function RoleBadge({
  role,
  size = 44,
  active = false,
  testID,
  tradingPreference = false,
}: {
  role: RoleBadgeKind;
  size?: number;
  active?: boolean;
  testID?: string;
  tradingPreference?: boolean;
}) {
  const { scheme, colors } = useTheme();
  const sway = useSharedValue(0);
  const pop = useSharedValue(active ? 1.03 : 1);

  useEffect(() => {
    pop.value = withTiming(active ? 1.04 : 1, {
      duration: 200,
      easing: Easing.bezier(0.22, 1, 0.36, 1),
      reduceMotion: ReduceMotion.System,
    });
  }, [active, pop]);

  useEffect(() => {
    const duration = role === 'grower' ? 1700 : role === 'buyer' ? 1550 : 1850;
    sway.value = withRepeat(
      withSequence(
        withTiming(1, { duration, easing: EASE, reduceMotion: ReduceMotion.System }),
        withTiming(-1, { duration, easing: EASE, reduceMotion: ReduceMotion.System }),
      ),
      -1,
      true,
      undefined,
      ReduceMotion.System,
    );
    return () => cancelAnimation(sway);
  }, [role, sway]);

  const animStyle = useAnimatedStyle(() => {
    const deg = role === 'grower' ? sway.value * 3.4 : role === 'buyer' ? sway.value * 2.2 : sway.value * 2.0;
    const ty = role === 'buyer' ? -Math.abs(sway.value) * 1.1 : -sway.value * 0.6;
    return {
      transform: [{ translateY: ty }, { rotate: `${deg}deg` }, { scale: pop.value }],
    };
  });

  return (
    <Animated.View
      testID={testID}
      pointerEvents="none"
      accessible={false}
      importantForAccessibility="no-hide-descendants"
      style={[styles.wrap, { width: size, height: size }, scheme === 'dark' && { backgroundColor: colors.primarySoft, borderRadius: size / 2 }, animStyle]}
    >
      <Image source={(tradingPreference ? tradingPreferenceBadgeSources : sources)[role]} resizeMode="contain" style={{ width: size, height: size }} accessible={false} />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  wrap: { flexShrink: 0, alignItems: 'center', justifyContent: 'center' },
});
