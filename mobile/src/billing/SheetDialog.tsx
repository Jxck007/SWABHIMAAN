import { type ThemeColors, radius, space, type } from '../ui/tokens';
import { useThemedStyles, appearanceColor } from '../ui/theme';
import { useEffect, useRef, type ReactNode } from 'react';
import { AccessibilityInfo, Animated, Easing, findNodeHandle, Platform, ScrollView, StyleSheet, Text } from 'react-native';
import { languageFonts, type Locale } from '../onboarding/copy';
import { useMotionPreference } from '../ui/useReducedMotion';

/** A short question over the billing sheet. Give it to AppBottomSheet's `overlay`, which keeps focus inside. */
export function SheetDialog({ locale, title, lines, content, children, testID, closing = false, onClosed }: {
  locale: Locale; title: string; lines: string[]; /** Scrolls with the text, so a long list or large text never pushes the buttons away. */ content?: ReactNode; children: ReactNode; testID: string; closing?: boolean; onClosed?: () => void;
}) {
  const s = useThemedStyles(createS);
  const f = languageFonts(locale, Platform.OS === 'web'), reduced = useMotionPreference();
  const heading = useRef<Text>(null), motion = useRef(new Animated.Value(0)).current, closed = useRef(onClosed);
  closed.current = onClosed;
  useEffect(() => {
    if (reduced === null) return;
    const toValue = closing ? 0 : 1;
    if (reduced) { motion.setValue(toValue); if (closing) closed.current?.(); return; }
    const run = Animated.timing(motion, { toValue, duration: closing ? 220 : 245, easing: Easing.out(Easing.cubic), useNativeDriver: Platform.OS !== 'web' });
    run.start(({ finished }) => { if (finished && closing) closed.current?.(); });
    return () => run.stop();
  }, [closing, motion, reduced]);
  useEffect(() => {
    const node = Platform.OS === 'web' ? null : findNodeHandle(heading.current);
    if (node) AccessibilityInfo.setAccessibilityFocus(node);
  }, []);
  return <Animated.View style={[s.shade, { opacity: motion }]} accessibilityViewIsModal role="alertdialog" aria-modal aria-label={title}>
    <Animated.View testID={testID} style={[s.card, { transform: [{ translateY: motion.interpolate({ inputRange: [0, 1], outputRange: [8, 0] }) }] }]}>
      <ScrollView style={s.scroll} contentContainerStyle={s.words}>
        <Text accessibilityRole="header" aria-level={3} ref={heading} style={[s.title, { fontFamily: f.strong }]}>{title}</Text>
        {lines.map(line => <Text key={line} style={[s.body, { fontFamily: f.regular }]}>{line}</Text>)}
        {content}
      </ScrollView>
      {children}
    </Animated.View>
  </Animated.View>;
}
const createS = (colors: ThemeColors) => StyleSheet.create({
  shade: { ...StyleSheet.absoluteFillObject, backgroundColor: appearanceColor(colors, '#14362466', 'scrim'), alignItems: 'center', justifyContent: 'center', padding: space.xl, zIndex: 2 },
  card: { width: '100%', maxWidth: 360, maxHeight: '100%', backgroundColor: colors.canvas, borderRadius: radius.panel, padding: space.lg, gap: space.md },
  scroll: { flexGrow: 0, flexShrink: 1 }, words: { gap: space.sm },
  title: { fontSize: 18, lineHeight: 26, color: colors.text },
  body: { ...type.body, fontSize: 15, lineHeight: 23, color: colors.secondary },
});
