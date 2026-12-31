import { type ThemeColors, motion, space, type } from './tokens';
import { ThemedText as Text, useTheme, useThemedStyles, appearanceColor } from './theme';
import { Feather } from '@expo/vector-icons';
import { type ComponentProps, useEffect, useRef, useState } from 'react';
import { Animated, Easing, PanResponder, Platform, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { languageFonts, type Locale } from '../onboarding/copy';
import { useMotionPreference } from './useReducedMotion';

export type SheetAction = { label: string; icon: ComponentProps<typeof Feather>['name']; onPress: () => void; destructive?: boolean; testID?: string };

/** Native take on ExpoKit's ActionSheet (MIT: ./LICENSE.expokit). Give it to AppBottomSheet's `overlay`, which holds focus here. */
export function ActionSheet({ locale, title, message, cancelLabel, actions, onClose }: {
  locale: Locale; title: string; message?: string; cancelLabel: string; actions: SheetAction[]; onClose: () => void;
}) {
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  const reduced = useMotionPreference();
  const inset = useSafeAreaInsets();
  const fonts = languageFonts(locale, Platform.OS === 'web');
  const strong = { fontFamily: fonts.strong };
  const [height, setHeight] = useState(0);
  const [open] = useState(() => new Animated.Value(0));
  const [drag] = useState(() => new Animated.Value(0));
  const leaving = useRef(false);
  const useNativeDriver = Platform.OS !== 'web';
  const ready = height > 0 && reduced !== null;
  useEffect(() => {
    if (!ready) return;
    if (reduced) { open.setValue(1); return; }
    const spring = Animated.spring(open, { toValue: 1, damping: 24, stiffness: 260, mass: 0.8, useNativeDriver });
    spring.start();
    return () => spring.stop();
  }, [open, ready, reduced, useNativeDriver]);

  // The choice runs inside the tap itself: a browser only opens its file picker from a real tap.
  const leave = (action?: () => void) => {
    if (leaving.current) return;
    leaving.current = true;
    action?.();
    if (reduced) { onClose(); return; }
    Animated.timing(open, { toValue: 0, duration: motion.sheetClose, easing: Easing.out(Easing.quad), useNativeDriver }).start(() => onClose());
  };
  const release = useRef(leave);
  release.current = leave;
  const settle = () => Animated.spring(drag, { toValue: 0, damping: 22, stiffness: 260, mass: 0.8, useNativeDriver }).start();
  const [pan] = useState(() => PanResponder.create({
    onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dy) > 8 && Math.abs(g.dy) > Math.abs(g.dx),
    onPanResponderMove: (_, g) => drag.setValue(g.dy > 0 ? g.dy : g.dy * 0.15),
    onPanResponderRelease: (_, g) => { if (g.dy > 90 || g.vy > 0.8) release.current(); else settle(); },
    onPanResponderTerminate: settle,
  }));

  return <View accessibilityViewIsModal style={styles.stage}>
    <Animated.View style={[StyleSheet.absoluteFill, { opacity: open }]}>
      <Pressable testID="action-sheet-backdrop" accessible={false} importantForAccessibility="no" focusable={false} tabIndex={-1} aria-hidden style={styles.scrim} onPress={() => leave()} />
    </Animated.View>
    <Animated.View testID="action-sheet" role="alertdialog" aria-label={title} onLayout={event => setHeight(event.nativeEvent.layout.height)} {...pan.panHandlers}
      style={[styles.sheet, { paddingBottom: Math.max(inset.bottom, space.md), opacity: ready ? 1 : 0 },
        { transform: [{ translateY: open.interpolate({ inputRange: [0, 1], outputRange: [height, 0] }) }, { translateY: drag }] }]}>
      <View style={styles.card}>
        <View style={styles.heading}>
          <Text accessibilityRole="header" style={[styles.title, strong]}>{title}</Text>
          {!!message && <Text style={[styles.message, { fontFamily: fonts.regular }]}>{message}</Text>}
        </View>
        {actions.map(action => <Pressable key={action.label} testID={action.testID} accessibilityRole="button" accessibilityLabel={action.label} accessibilityLanguage={locale}
          onPress={() => leave(action.onPress)} style={({ pressed }) => [styles.row, pressed && (action.destructive ? styles.dangerPressed : styles.pressed)]}>
          <Feather name={action.icon} size={22} color={action.destructive ? colors.danger : colors.primary} aria-hidden />
          <Text style={[styles.label, strong, action.destructive && styles.danger]}>{action.label}</Text>
        </Pressable>)}
      </View>
      <Pressable testID="action-sheet-cancel" accessibilityRole="button" accessibilityLabel={cancelLabel} accessibilityLanguage={locale} onPress={() => leave()}
        style={({ pressed }) => [styles.card, styles.cancel, pressed && styles.pressed]}>
        <Text style={[styles.label, strong, styles.centered]}>{cancelLabel}</Text>
      </Pressable>
    </Animated.View>
  </View>;
}

const createStyles = (colors: ThemeColors) => StyleSheet.create({
  stage: { ...StyleSheet.absoluteFillObject, justifyContent: 'flex-end', zIndex: 3 },
  scrim: { flex: 1, backgroundColor: appearanceColor(colors, '#14362466', 'scrim') },
  sheet: { width: '100%', maxWidth: 480, alignSelf: 'center', paddingHorizontal: space.md, gap: space.sm },
  card: { backgroundColor: colors.surface, borderRadius: 24, overflow: 'hidden' },
  heading: { paddingHorizontal: space.xl, paddingVertical: space.base, gap: space.xs, alignItems: 'center' },
  title: { ...type.button, color: colors.text, textAlign: 'center' },
  message: { ...type.caption, color: colors.secondary, textAlign: 'center' },
  row: { minHeight: 56, paddingHorizontal: space.xl, paddingVertical: space.md, flexDirection: 'row', alignItems: 'center', gap: space.base, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.controlBorder },
  label: { ...type.button, color: colors.primary, flexShrink: 1 },
  danger: { color: colors.danger },
  pressed: { backgroundColor: colors.primarySoft },
  dangerPressed: { backgroundColor: colors.dangerSoft },
  cancel: { minHeight: 56, paddingHorizontal: space.xl, paddingVertical: space.md, alignItems: 'center', justifyContent: 'center' },
  centered: { textAlign: 'center' },
});
