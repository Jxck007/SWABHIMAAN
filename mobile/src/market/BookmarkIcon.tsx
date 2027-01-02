import { useEffect, useRef } from 'react';
import { Animated, View } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';
import { MarketLineIcon } from './MarketLineIcon';

/** Outline when not saved, filled when saved, with a small pop at the moment of saving. */
export function BookmarkIcon({ saved, size, color }: { saved: boolean; size: number; color: string }) {
  const reduceMotion = useReducedMotion();
  const scale = useRef(new Animated.Value(1)).current, was = useRef(saved);
  useEffect(() => {
    const justSaved = saved && !was.current;
    was.current = saved;
    if (!justSaved || reduceMotion) { scale.setValue(1); return; }
    scale.setValue(0.6);
    const pop = Animated.spring(scale, { toValue: 1, friction: 4, tension: 160, useNativeDriver: true });
    pop.start();
    return () => pop.stop();
  }, [saved, reduceMotion, scale]);
  const k = size / 24;
  // The outline runs from x 6 to 18 and y 3 to 21, with a notch up to y 16.
  const tail = { position: 'absolute', top: 16 * k, width: 0, height: 0, borderTopWidth: 5 * k, borderTopColor: color } as const;
  return <Animated.View testID={saved ? 'bookmark-filled' : 'bookmark-outline'} pointerEvents="none" style={{ width: size, height: size, transform: [{ scale }] }}>
    {saved && <View aria-hidden style={{ position: 'absolute', left: 0, top: 0, width: size, height: size }}>
      <View style={{ position: 'absolute', left: 6 * k, top: 3 * k, width: 12 * k, height: 13 * k, backgroundColor: color }} />
      <View style={[tail, { left: 6 * k, borderRightWidth: 6 * k, borderRightColor: 'transparent' }]} />
      <View style={[tail, { left: 12 * k, borderLeftWidth: 6 * k, borderLeftColor: 'transparent' }]} />
    </View>}
    <MarketLineIcon name="bookmark" size={size} color={color} />
  </Animated.View>;
}
