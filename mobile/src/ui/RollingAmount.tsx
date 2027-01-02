import { useLayoutEffect, useRef } from 'react';
import { StyleSheet, View, type StyleProp, type TextStyle } from 'react-native';
import Animated, { Easing, ReduceMotion, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { ThemedText } from './theme';

/** Room is kept for these, so a longer amount grows to the right and the words before it stay where they are. */
const sizes = ['₹0,000', '₹00,00,000', '₹00,00,00,000'];
const roomFor = (amount: string) => sizes.find((room, i) => amount.length <= room.length + (i === 0 ? 1 : 0)) ?? amount;

/** A money amount whose changed digits rise into place. Everything that did not change stays still. */
export function RollingAmount({ amount, style, maxFontSizeMultiplier }: { amount: string; style?: StyleProp<TextStyle>; maxFontSizeMultiplier?: number }) {
  return <View testID="rolling-amount" style={styles.box}>
    <ThemedText aria-hidden numberOfLines={1} maxFontSizeMultiplier={maxFontSizeMultiplier} style={[style, styles.digits, styles.room]}>{roomFor(amount)}</ThemedText>
    <View style={styles.row}>
      {[...amount].map((char, i) => <Digit key={i} char={char} style={[style, styles.digits]} maxFontSizeMultiplier={maxFontSizeMultiplier}/>)}
    </View>
  </View>;
}

function Digit({ char, style, maxFontSizeMultiplier }: { char: string; style: StyleProp<TextStyle>; maxFontSizeMultiplier?: number }) {
  const shown = useRef(char), rise = useSharedValue(1);
  useLayoutEffect(() => {
    if (shown.current === char) return;
    shown.current = char;
    rise.value = 0;
    rise.value = withTiming(1, { duration: 180, easing: Easing.out(Easing.cubic), reduceMotion: ReduceMotion.System });
  }, [char, rise]);
  const roll = useAnimatedStyle(() => ({ opacity: 0.35 + 0.65 * rise.value, transform: [{ translateY: (1 - rise.value) * 7 }] }));
  return <Animated.View style={roll}><ThemedText maxFontSizeMultiplier={maxFontSizeMultiplier} style={style}>{char}</ThemedText></Animated.View>;
}

const styles = StyleSheet.create({
  box: { flexShrink: 0 },
  digits: { fontVariant: ['tabular-nums'] },
  room: { opacity: 0 },
  row: { position: 'absolute', left: 0, top: 0, flexDirection: 'row' },
});
