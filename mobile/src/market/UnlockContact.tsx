import { type ThemeColors, space, type } from '../ui/tokens';
import { ThemedText as Text, useThemedStyles } from '../ui/theme';
import { StyleSheet, View } from 'react-native';
import { languageFonts, type Locale } from '../onboarding/copy';
import { tearCopy } from '../rewards/tear-copy';
import { PrimaryButton } from '../ui/PrimaryButton';

import type { ContactWay } from '../billing/entitlements';
export type UnlockWay = ContactWay;

export function UnlockContactBar({ locale, way, onPress }: { locale: Locale; way: UnlockWay; onPress: () => void }) {
  const styles = useThemedStyles(createStyles);
  const c = tearCopy[locale], font = languageFonts(locale);
  const label = way === 'verify' ? c.verify : way === 'plans' ? c.plans : c.unlock;
  const note = { membership: c.withMembership, ticket: c.withTicket, coins: c.withCoins, verify: c.needVerify, plans: c.needPlan }[way];
  return <View style={styles.bar} testID="unlock-contact-bar">
    <Text style={[styles.note, { fontFamily: font.regular }]}>{note}</Text>
    <PrimaryButton testID="unlock-contact" label={label} onPress={onPress} labelFontFamily={font.strong} accessibilityLanguage={locale}/>
  </View>;
}

const createStyles = (colors: ThemeColors) => StyleSheet.create({
  bar: { flex: 1, gap: space.sm },
  note: { ...type.caption, color: colors.secondary, textAlign: 'center' },
});
