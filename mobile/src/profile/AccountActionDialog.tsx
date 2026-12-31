import { type ThemeColors, radius, space, type } from '../ui/tokens';
import { ThemedText as Text, useThemedStyles, appearanceColor } from '../ui/theme';
import { useRef } from 'react';
import { AccessibilityInfo, findNodeHandle, Modal, Platform, Pressable, ScrollView, StyleSheet, View, type Text as NativeText } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { languageFonts, type Locale } from '../onboarding/copy';
import { ActionButton } from '../ui/ActionButton';
import { SecondaryButton } from '../ui/SecondaryButton';
import { useReducedMotion } from '../ui/useReducedMotion';
import { profileCopy } from './copy';

type Props = {
  locale: Locale;
  onClose: () => void;
  onConfirm: () => void;
};

export function AccountActionDialog(props: Props) {
  const styles = useThemedStyles(createStyles);
  const { locale, onClose, onConfirm } = props;
  const c = profileCopy[locale];
  const font = languageFonts(locale);
  const inset = useSafeAreaInsets();
  const reduced = useReducedMotion();
  const heading = useRef<NativeText>(null);
  const footer = useRef<View>(null);
  const confirmed = useRef(false);
  const title = c.signout;
  const button = { labelFontFamily: font.strong, accessibilityLanguage: locale };
  return <Modal visible transparent animationType={reduced === false ? 'fade' : 'none'}
    onRequestClose={onClose} onShow={() => {
      if (Platform.OS === 'web') {
        requestAnimationFrame(() => {
          (footer.current as unknown as HTMLElement | null)?.querySelector<HTMLElement>('[data-testid="account-action-safe"]')?.focus({ preventScroll: true });
        });
        return;
      }
      const node = findNodeHandle(heading.current);
      if (node) AccessibilityInfo.setAccessibilityFocus(node);
    }} {...(Platform.OS === 'web' ? { 'aria-label': title } : {})}>
    <View style={[styles.stage, { paddingTop: Math.max(inset.top, space.base), paddingBottom: Math.max(inset.bottom, space.base) }]}>
      <Pressable testID="account-action-backdrop" style={styles.backdrop} onPress={onClose}
        accessible={false} importantForAccessibility="no" focusable={false} tabIndex={-1} aria-hidden />
      <View testID="profile-panel-signout" accessibilityViewIsModal onAccessibilityEscape={onClose}
        accessibilityLanguage={locale} style={styles.dialog}>
        <ScrollView style={styles.scroll} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <Text ref={heading} accessibilityRole="header" style={[styles.heading, { fontFamily: font.strong }]}>{title}</Text>
          <Text style={[styles.body, { fontFamily: font.regular }]}>{c.signoutHelp}</Text>
        </ScrollView>
        <View ref={footer} style={styles.actions}>
            <ActionButton {...button} variant="danger" label={c.signout} onPress={() => {
              if (confirmed.current) return;
              confirmed.current = true;
              onConfirm();
            }}/>
            <SecondaryButton {...button} testID="account-action-safe" label={c.cancel} onPress={onClose}/>
        </View>
      </View>
    </View>
  </Modal>;
}

const createStyles = (colors: ThemeColors) => StyleSheet.create({
  stage: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: space.xl },
  backdrop: { ...StyleSheet.absoluteFillObject, backgroundColor: appearanceColor(colors, '#14362466', 'primarySoft') },
  dialog: { width: '100%', maxWidth: 420, maxHeight: '100%', flexShrink: 1, backgroundColor: colors.canvas,
    borderColor: colors.border, borderWidth: 1, borderRadius: radius.panel },
  scroll: { flexGrow: 0, flexShrink: 1, minHeight: 0 },
  content: { padding: space.lg, paddingBottom: 0, gap: space.sm },
  heading: { ...type.headline, fontSize: 23, lineHeight: 30, color: colors.text },
  body: { ...type.body, color: colors.secondary },
  actions: { gap: space.sm, padding: space.lg, paddingTop: space.base, flexShrink: 0 },
});
