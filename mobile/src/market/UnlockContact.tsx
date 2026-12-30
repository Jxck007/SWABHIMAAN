import { StyleSheet, Text, View } from 'react-native';
import { languageFonts, type Locale } from '../onboarding/copy';
import { tearCopy } from '../rewards/tear-copy';
import { PrimaryButton } from '../ui/PrimaryButton';
import { colors, space, type } from '../ui/tokens';

export type UnlockWay = 'membership' | 'ticket' | 'coins' | 'verify' | 'plans';

/** Membership costs nothing extra, so it goes first; the one-time ticket goes before paid coins. */
export function unlockWay(input: { member: boolean; ticket: boolean; coins: boolean; verified: boolean }): UnlockWay {
  if (input.member) return 'membership';
  if (input.ticket) return 'ticket';
  if (input.coins) return 'coins';
  return input.verified ? 'plans' : 'verify';
}

export function UnlockContactBar({ locale, way, onPress }: { locale: Locale; way: UnlockWay; onPress: () => void }) {
  const c = tearCopy[locale], font = languageFonts(locale);
  const label = way === 'verify' ? c.verify : way === 'plans' ? c.plans : c.unlock;
  const note = { membership: c.withMembership, ticket: c.withTicket, coins: c.withCoins, verify: c.needVerify, plans: c.needPlan }[way];
  return <View style={styles.bar} testID="unlock-contact-bar">
    <Text style={[styles.note, { fontFamily: font.regular }]}>{note}</Text>
    <PrimaryButton testID="unlock-contact" label={label} onPress={onPress} labelFontFamily={font.strong} accessibilityLanguage={locale}/>
  </View>;
}

const styles = StyleSheet.create({
  bar: { flex: 1, gap: space.sm },
  note: { ...type.caption, color: colors.secondary, textAlign: 'center' },
});
