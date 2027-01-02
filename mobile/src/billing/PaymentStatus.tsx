import { useMemo, type ReactNode } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import { languageFonts, type Locale } from '../onboarding/copy';
import { LottieScene } from '../rewards/LottieScene';
import { ThemedText as Text, useTheme, useThemedStyles } from '../ui/theme';
import { radius, space, type, type ThemeColors } from '../ui/tokens';
import { useMotionPreference } from '../ui/useReducedMotion';
import { paymentStatusFile } from './payment-status-lottie';
import type { PaymentView } from './payment-view';

/** Every payment result looks the same: sign, title, one explanation, then the payment's details. */
export function PaymentStatus({ view, title, note, locale, children }: { view: PaymentView; title: string; note?: string | null; locale: Locale; children?: ReactNode }) {
  const { colors } = useTheme(), s = useThemedStyles(createS), f = languageFonts(locale, Platform.OS === 'web');
  const reduced = useMotionPreference();
  const source = useMemo(() => paymentStatusFile(view, colors), [view, colors]);
  return <View testID={'payment-status-' + view} style={s.stack}>
    <View style={s.intro}>
      <View testID="billing-status-symbol" style={s.sign} aria-hidden accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        {reduced !== null && <LottieScene key={view} source={source} atEnd={reduced} loop={view === 'processing'}/>}
      </View>
      <Text accessibilityRole="header" aria-level={3} style={[s.title, { fontFamily: f.strong }]}>{title}</Text>
      {!!note && <Text style={[s.note, { fontFamily: f.regular }]}>{note}</Text>}
    </View>
    {!!children && <View style={s.details}>{children}</View>}
  </View>;
}
const createS = (colors: ThemeColors) => StyleSheet.create({
  stack: { gap: space.lg },
  intro: { gap: space.sm, alignItems: 'center' },
  sign: { width: 96, height: 96, marginBottom: space.xs },
  title: { ...type.headline, fontSize: 24, lineHeight: 32, color: colors.text, textAlign: 'center' },
  note: { ...type.body, fontSize: 15, lineHeight: 23, color: colors.secondary, textAlign: 'center' },
  details: { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: radius.panel, paddingHorizontal: space.md, paddingVertical: space.sm },
});
