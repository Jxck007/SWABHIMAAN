import { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Pressable, View, type StyleProp, type TextStyle, type ViewStyle } from 'react-native';
import type { Locale } from '../onboarding/copy';
import { ThemedText as Text, useTheme } from '../ui/theme';
import { motion } from '../ui/tokens';
import { useReducedMotion } from '../ui/useReducedMotion';

type Styles = { item: StyleProp<ViewStyle>; question: ViewStyle; pressed: ViewStyle; questionText: StyleProp<TextStyle>; answerText: StyleProp<TextStyle> };

/** One closed-by-default answer. The body stays mounted only while it is open or closing. */
export function FaqItem({ index, locale, question, answer, expanded, onToggle, styles }: {
  index: number; locale: Locale; question: string; answer: string; expanded: boolean; onToggle: () => void; styles: Styles;
}) {
  const reduced = useReducedMotion(), { colors } = useTheme();
  const open = useRef(new Animated.Value(expanded ? 1 : 0)).current;
  const [mounted, setMounted] = useState(expanded);
  const [height, setHeight] = useState(0);
  if (expanded && !mounted) setMounted(true);
  useEffect(() => {
    const animation = Animated.timing(open, { toValue: expanded ? 1 : 0, duration: reduced ? 0 : motion.enter, easing: Easing.out(Easing.cubic), useNativeDriver: false });
    animation.start(({ finished }) => { if (finished && !expanded) setMounted(false); });
    return () => animation.stop();
  }, [expanded, reduced, open]);
  return <View style={styles.item}>
    <Pressable testID={'help-faq-' + index} accessibilityRole="button" accessibilityLanguage={locale} accessibilityState={{ expanded }} aria-expanded={expanded}
      onPress={onToggle} style={({ pressed }) => [styles.question, pressed && styles.pressed]}>
      <Text style={styles.questionText}>{question}</Text>
      <Animated.View aria-hidden style={{ width: 8, height: 8, flexShrink: 0, marginRight: 4, borderRightWidth: 1.5, borderBottomWidth: 1.5, borderColor: colors.primary,
        marginTop: open.interpolate({ inputRange: [0, 1], outputRange: [-3, 3] }),
        transform: [{ rotate: open.interpolate({ inputRange: [0, 1], outputRange: ['45deg', '225deg'] }) }] }} />
    </Pressable>
    {mounted && <Animated.View style={{ overflow: 'hidden', opacity: open, height: open.interpolate({ inputRange: [0, 1], outputRange: [0, height] }) }}>
      <View style={{ position: 'absolute', top: 0, left: 0, right: 0 }} onLayout={event => setHeight(event.nativeEvent.layout.height)}>
        <Text testID={'help-faq-answer-' + index} style={styles.answerText}>{answer}</Text>
      </View>
    </Animated.View>}
  </View>;
}
