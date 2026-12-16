import { useEffect, useRef } from 'react';
import { Animated, Easing, Platform, StyleSheet, useWindowDimensions, View } from 'react-native';
import { makePaperBurst } from './reward-motion';

export function RewardPaperFallback({ fire }: { fire: boolean }) {
  const { width } = useWindowDimensions();
  const tick = useRef(new Animated.Value(0)).current;
  const pieces = useRef(makePaperBurst()).current;
  useEffect(() => {
    if (!fire) return;
    const run = Animated.timing(tick, { toValue: 1, duration: 1150, easing: Easing.linear, useNativeDriver: Platform.OS !== 'web' });
    run.start();
    return () => run.stop();
  }, [fire, tick]);
  if (!fire) return null;
  return <View testID="reward-paper-fallback" pointerEvents="none" importantForAccessibility="no-hide-descendants" style={[StyleSheet.absoluteFill, { zIndex: 8, overflow: 'hidden' }]}>
    {pieces.map((p, i) => {
      const left = i % 2 === 0;
      const travel = Math.min(width * 0.68, 240) * (0.58 + Math.abs(p.x) / 370) * (left ? 1 : -1);
      return <Animated.View key={i} style={{
        position: 'absolute', top: '66%', [left ? 'left' : 'right']: 0,
        width: p.width, height: p.height, backgroundColor: p.color,
        opacity: tick.interpolate({ inputRange: [0, 0.08, 0.76, 1], outputRange: [0, 1, 1, 0] }),
        transform: [
          { translateX: tick.interpolate({ inputRange: [0, 0.45, 1], outputRange: [0, travel * 0.68, travel] }) },
          { translateY: tick.interpolate({ inputRange: [0, 0.32, 0.62, 1], outputRange: [0, -68 + p.y * 0.45, -38 + p.y * 0.5, 100] }) },
          { rotate: tick.interpolate({ inputRange: [0, 1], outputRange: ['0deg', `${p.spin}deg`] }) },
          { scaleX: tick.interpolate({ inputRange: [0, 0.3, 0.63, 0.9, 1], outputRange: [1, 0.18, 0.93, 0.22, 0.6] }) },
        ],
      }} />;
    })}
  </View>;
}
