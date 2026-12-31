import { useLayoutEffect, useRef } from 'react';
import { useTheme } from './theme';
import type { StyleProp, TextStyle } from 'react-native';
import Animated, { Easing, ReduceMotion, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';

/** When the words change, the new ones rise into place. Whole labels move, so Tamil and Hindi letters stay joined. */
export function RollingLabel({ text, style, maxFontSizeMultiplier }: { text: string; style?: StyleProp<TextStyle>; maxFontSizeMultiplier?: number }) {
  const { textSize } = useTheme();
  const shown = useRef(text);
  const rise = useSharedValue(1);
  useLayoutEffect(() => {
    if (shown.current === text) return;
    shown.current = text;
    rise.value = 0;
    rise.value = withTiming(1, { duration: 200, easing: Easing.out(Easing.cubic), reduceMotion: ReduceMotion.System });
  }, [rise, text]);
  // Never fully transparent: the words can be read from the first frame.
  const roll = useAnimatedStyle(() => ({ opacity: 0.4 + 0.6 * rise.value, transform: [{ translateY: (1 - rise.value) * 9 }] }));
  return <Animated.Text allowFontScaling={textSize === 'system'} maxFontSizeMultiplier={maxFontSizeMultiplier} style={[style, roll]}>{text}</Animated.Text>;
}
