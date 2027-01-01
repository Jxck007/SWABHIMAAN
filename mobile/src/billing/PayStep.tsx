import { type ThemeColors, radius, size, space } from '../ui/tokens';
import { ThemedText as Text, useTheme, useThemedStyles } from '../ui/theme';
import { Image, Platform, Pressable, StyleSheet, View } from 'react-native';
import { MarketLineIcon } from '../market/MarketLineIcon';
import { languageFonts, type Locale } from '../onboarding/copy';
import { SecondaryButton } from '../ui/SecondaryButton';
import { checkoutCopy } from './checkout-copy';
import type { PaymentMethod } from './domain';
import { SheetDialog } from './SheetDialog';

/** Sample apps for the demo. The live list belongs to the store's own payment sheet. */
const sampleUpiApps = [
  { name: 'Google Pay', logo: require('../../assets/billing/pay-apps/google-pay.png') },
  { name: 'PhonePe', logo: require('../../assets/billing/pay-apps/phonepe.png') },
  { name: 'Paytm', logo: require('../../assets/billing/pay-apps/paytm.png'), rounded: true },
];

/** Demo stand-in for the store's payment sheet: one tap picks the app or card and goes on. It takes no payment details. */
export function PayStep({ locale, total, methods, closing, onPick, onCancel, onClosed }: {
  locale: Locale; total: string; methods: readonly PaymentMethod[]; closing: boolean;
  onPick: (method: PaymentMethod) => void; onCancel: () => void; onClosed: () => void;
}) {
  const { colors } = useTheme();
  const s = useThemedStyles(createS);
  const k = checkoutCopy[locale], f = languageFonts(locale, Platform.OS === 'web');
  const row = (id: string, method: PaymentMethod, label: string, first: boolean, app?: typeof sampleUpiApps[number]) => <Pressable key={id} testID={'pay-step-' + id} accessibilityRole="button"
    accessibilityLabel={label} accessibilityLanguage={locale} disabled={closing} onPress={() => onPick(method)} style={({ pressed }) => [s.row, !first && s.divided, pressed && s.pressed]}>
    <View style={s.mark}>{app ? <Image source={app.logo} resizeMode="contain" accessible={false} style={[s.logo, app.rounded && s.logoRounded]}/>
      : <MarketLineIcon name="credit-card" size={26} color={colors.primary}/>}</View>
    <Text style={[s.label, { fontFamily: f.strong }]}>{label}</Text>
    <MarketLineIcon name="chevron-right" size={18} color={colors.secondary}/>
  </Pressable>;
  const group = (label: string) => <Text accessibilityRole="header" aria-level={4} style={[s.group, { fontFamily: f.strong }]}>{label}</Text>;
  return <SheetDialog locale={locale} testID="billing-pay-step" title={k.choosePay + ' · ' + total} lines={[k.payStepNote]} closing={closing} onClosed={onClosed} content={<>
    {methods.includes('upi') && <View style={s.section}>{group(k.upi)}<View style={s.panel}>
      {sampleUpiApps.map((app, i) => row('upi-' + i, 'upi', app.name, i === 0, app))}
    </View></View>}
    {methods.includes('card') && <View style={s.section}>{group(k.card)}<View style={s.panel}>{row('card', 'card', k.cardChoice, true)}</View></View>}
  </>}>
    <SecondaryButton label={k.notNow} testID="pay-step-cancel" disabled={closing} onPress={onCancel} labelFontFamily={f.strong} accessibilityLanguage={locale}/>
  </SheetDialog>;
}
const createS = (colors: ThemeColors) => StyleSheet.create({
  section: { gap: space.xs },
  group: { fontSize: 14, lineHeight: 21, color: colors.secondary },
  panel: { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: radius.panel, overflow: 'hidden' },
  row: { minHeight: size.action, flexDirection: 'row', alignItems: 'center', gap: space.md, paddingHorizontal: space.md, paddingVertical: space.sm },
  mark: { width: 60, height: 32, alignItems: 'center', justifyContent: 'center' },
  logo: { width: 60, height: 32 }, logoRounded: { width: 32, borderRadius: 7 },
  divided: { borderTopWidth: 1, borderColor: colors.border },
  pressed: { backgroundColor: colors.primarySoft },
  label: { flex: 1, minWidth: 0, fontSize: 16, lineHeight: 23, color: colors.text },
});
