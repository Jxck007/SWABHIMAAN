import { useEffect, useRef, useSyncExternalStore } from 'react';
import { AccessibilityInfo, Animated, Platform, Pressable, StyleSheet, View } from 'react-native';
import { languageFonts, type Locale } from '../onboarding/copy';
import { appearanceColor, ThemedText as Text, useThemedStyles } from './theme';
import { lightColors, radius, space, type, type ThemeColors } from './tokens';
import { useReducedMotion } from './useReducedMotion';

/** One short message at the bottom of the screen, with an optional action. */
export type Toast = { id: number; message: string; actionLabel?: string; onAction?: () => void; dismissLabel: string; testID?: string };
const TOAST_MS = 5000;
let current: Toast | null = null, nextId = 1, timer: ReturnType<typeof setTimeout> | undefined;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach(listener => listener());
export function hideToast() { clearTimeout(timer); current = null; emit(); }
export function showToast(toast: Omit<Toast, 'id'>) {
  clearTimeout(timer);
  current = { ...toast, id: nextId++ };
  emit();
  AccessibilityInfo.announceForAccessibility?.(toast.message);
  timer = setTimeout(hideToast, TOAST_MS);
}
const subscribe = (listener: () => void) => { listeners.add(listener); return () => { listeners.delete(listener); }; };
const read = () => current;

/** Place once per screen, as the last child of its full-height surface. */
export function ToastHost({ locale }: { locale: Locale }) {
  const toast = useSyncExternalStore(subscribe, read, read);
  const reduced = useReducedMotion(), fade = useRef(new Animated.Value(0)).current;
  const f = languageFonts(locale, Platform.OS === 'web'), s = useThemedStyles(createSheet, locale);
  useEffect(() => {
    if (!toast) return;
    if (reduced) { fade.setValue(1); return; }
    fade.setValue(0);
    const a = Animated.timing(fade, { toValue: 1, duration: 180, useNativeDriver: Platform.OS !== 'web' }); a.start(); return () => a.stop();
  }, [toast, reduced, fade]);
  useEffect(() => () => hideToast(), []);
  if (!toast) return null;
  const small = locale === 'en' ? s.textEn : locale === 'ta' ? s.textTa : s.textHi;
  return <View pointerEvents="box-none" style={s.dock}>
    <Animated.View testID={toast.testID ?? 'app-toast'} accessibilityRole="alert" accessibilityLiveRegion="polite" accessibilityLanguage={locale}
      style={[s.toast, { opacity: fade, transform: [{ translateY: fade.interpolate({ inputRange: [0, 1], outputRange: [12, 0] }) }] }]}>
      <Text style={[s.text, small, { fontFamily: f.regular }]}>{toast.message}</Text>
      <View style={s.actions}>
        <Pressable testID={(toast.testID ?? 'app-toast') + '-dismiss'} accessibilityRole="button" accessibilityLanguage={locale} accessibilityLabel={toast.dismissLabel}
          onPress={hideToast} style={({ pressed }) => [s.dismiss, pressed && s.dismissPressed]}>
          <View aria-hidden style={[s.cross, { transform: [{ rotate: '45deg' }] }]}/>
          <View aria-hidden style={[s.cross, { transform: [{ rotate: '-45deg' }] }]}/>
        </Pressable>
        {toast.actionLabel && toast.onAction && <Pressable testID={(toast.testID ?? 'app-toast') + '-action'} accessibilityRole="link" accessibilityLanguage={locale}
          accessibilityLabel={toast.actionLabel} onPress={() => { const run = toast.onAction; hideToast(); run?.(); }}
          style={({ pressed }) => [s.action, pressed && s.actionPressed]}>
          <Text numberOfLines={1} style={[s.actionText, { fontFamily: f.strong }]}>{toast.actionLabel}</Text>
          <Text aria-hidden style={[s.actionText, { fontFamily: f.strong }]}>›</Text>
        </Pressable>}
      </View>
    </Animated.View>
  </View>;
}

const shadow = Platform.select({
  web: { boxShadow: '0 8px 22px rgba(20,54,36,0.30)' },
  default: { shadowColor: lightColors.text, shadowOpacity: 0.3, shadowRadius: 12, shadowOffset: { width: 0, height: 6 }, elevation: 8 },
}) as object;

// In the dark theme the toast is a raised dark surface, not a bright cream block.
const createSheet = (colors: ThemeColors) => StyleSheet.create({
  dock: { position: 'absolute', left: 0, right: 0, bottom: 0, paddingHorizontal: space.md, paddingBottom: space.base, alignItems: 'center', zIndex: 50 },
  toast: {
    width: '100%', maxWidth: 520, flexDirection: 'row', alignItems: 'center', gap: space.xs,
    backgroundColor: appearanceColor(colors, colors.text, 'surfaceRaised'), borderRadius: radius.panel, paddingLeft: space.md, paddingRight: space.xs, paddingVertical: space.xs, ...shadow,
  },
  text: { ...type.body, flex: 1, minWidth: 0, color: appearanceColor(colors, colors.surface, 'text'), paddingVertical: space.xs },
  textEn: { fontSize: 14, lineHeight: 20 }, textTa: { fontSize: 12.5, lineHeight: 18 }, textHi: { fontSize: 13.5, lineHeight: 20 },
  actions: { flexDirection: 'row', alignItems: 'center', flexShrink: 0 },
  action: { minHeight: 44, minWidth: 44, flexDirection: 'row', gap: 4, alignItems: 'center', justifyContent: 'center', paddingHorizontal: space.md, borderRadius: radius.pill, backgroundColor: colors.action },
  actionPressed: { backgroundColor: colors.actionPressed },
  actionText: { fontSize: 14, lineHeight: 20, color: colors.onAction },
  dismiss: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  dismissPressed: { backgroundColor: 'rgba(255,254,247,0.14)' },
  cross: { position: 'absolute', width: 14, height: 2, borderRadius: 1, backgroundColor: appearanceColor(colors, colors.surface, 'text') },
});
