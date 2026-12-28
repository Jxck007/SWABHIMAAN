import { type ReactNode, useEffect, useRef, useState } from 'react';
import { type LayoutChangeEvent, type StyleProp, StyleSheet, View, type ViewStyle } from 'react-native';
import Animated, { cancelAnimation, Easing, ReduceMotion, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { useReducedMotion } from '../ui/useReducedMotion';
import { harvestTheme } from './buyer-data';

type Index = 0 | 1 | 2;
const DOT_WIDTH = 54;
const DOT_HEIGHT = 26;
const EASE = Easing.out(Easing.cubic);

export function MarketRubberNav({ index, children, style }: {
  index: Index;
  style?: StyleProp<ViewStyle>;
  children: (measureCapsule: (at: Index, event: LayoutChangeEvent) => void) => ReactNode;
}) {
  const reduceMotion = useReducedMotion();
  const [width, setWidth] = useState(0);
  const [tops, setTops] = useState<Partial<Record<Index, number>>>({});
  const previous = useRef<Index>(index);
  const left = useSharedValue<number>(index);
  const right = useSharedValue<number>(index);

  useEffect(() => {
    const from = previous.current;
    previous.current = index;
    if (reduceMotion) {
      cancelAnimation(left);
      cancelAnimation(right);
      left.value = right.value = index;
      return;
    }
    const rightward = index > from;
    const timing = (duration: number) => ({ duration, easing: EASE, reduceMotion: ReduceMotion.System });
    // One edge leads while the other catches up. The settled capsule is unchanged.
    left.value = withTiming(index, timing(rightward ? 350 : 215));
    right.value = withTiming(index, timing(rightward ? 215 : 350));
  }, [index, left, reduceMotion, right]);

  const step = width / 3;
  const capsuleWidth = Math.max(0, Math.min(DOT_WIDTH, step - 6));
  const top = tops[index];
  const animation = useAnimatedStyle(() => {
    const x1 = Math.min(left.value, right.value) * step;
    const x2 = Math.max(left.value, right.value) * step;
    return {
      opacity: top === undefined || !capsuleWidth ? 0 : 1,
      top: top ?? 0,
      left: (step - capsuleWidth) * 0.5 + x1,
      width: capsuleWidth + x2 - x1,
    };
  });

  const measureCapsule = (at: Index, event: LayoutChangeEvent) => {
    const y = event.nativeEvent.layout.y;
    if (Number.isFinite(y)) setTops(old => old[at] === y ? old : { ...old, [at]: y });
  };

  return (
    <View style={style} onLayout={event => setWidth(event.nativeEvent.layout.width)}>
      <Animated.View
        testID="market-rubber-nav-highlight"
        pointerEvents="none"
        accessible={false}
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        aria-hidden
        style={[styles.highlight, animation]}
      />
      {children(measureCapsule)}
    </View>
  );
}

const styles = StyleSheet.create({
  highlight: { position:'absolute', height:DOT_HEIGHT, borderRadius:16, backgroundColor:harvestTheme.softMint },
});
