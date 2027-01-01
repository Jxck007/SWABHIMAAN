import { Platform, Pressable, StyleSheet, View } from 'react-native';
import type { Entitlements } from '../billing/entitlements';
import { ink } from '../cards/card-ink';
import { membershipDetail } from '../cards/MembershipCard';
import { languageFonts, type Locale } from '../onboarding/copy';
import { ThemedText as Text, useThemedStyles } from '../ui/theme';
import { lightColors, radius, space } from '../ui/tokens';
import { profileCopy } from './copy';
import { helpCopy } from './help-copy';

/** A small gold crown drawn from plain shapes: three points on a band. */
export function Crown({ size = 22 }: { size?: number }) {
  const point = size * 0.34;
  return <View aria-hidden style={{ width: size, height: size * 0.78, justifyContent: 'flex-end' }}>
    <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end', paddingHorizontal: 1, height: point }}>
      {[0, 1, 2].map(i => <View key={i} style={{ width: point, height: point, backgroundColor: ink.gold, transform: [{ translateY: i === 1 ? -point * 0.35 : 0 }, { rotate: '45deg' }], borderRadius: 1.5 }}/>)}
    </View>
    <View style={{ height: size * 0.3, borderRadius: 2, backgroundColor: ink.gold, marginTop: -point * 0.3 }}/>
  </View>;
}

/**
 * Monthly membership as one slim strip: an upgrade offer until it is bought, then the
 * member's own line with its end date. It replaces the big membership card on Profile.
 */
export function MembershipBanner({ locale, decision, expires, onPress }: { locale: Locale; decision: Entitlements; expires?: string; onPress: () => void }) {
  const s = useThemedStyles(createSheet, locale);
  const h = helpCopy[locale], c = profileCopy[locale], f = languageFonts(locale, Platform.OS === 'web');
  const price = membershipDetail(locale, 'none', undefined, decision.period);
  const { title, line } = decision.active
    ? { title: h.memberTitle, line: membershipDetail(locale, 'active', expires, decision.period) ?? '' }
    : decision.status === 'paused' ? { title: h.memberTitle, line: c.paused }
    : decision.status === 'expired' ? { title: h.renewTitle, line: membershipDetail(locale, 'expired', expires, decision.period) ?? '' }
    : { title: h.upgradeTitle, line: [h.upgradeLine, price].filter(Boolean).join(' · ') };
  return <Pressable testID={decision.active ? 'profile-membership' : 'profile-upgrade'} accessibilityRole="button" accessibilityLanguage={locale}
    accessibilityLabel={title + ', ' + line} onPress={onPress} style={({ pressed }) => [s.banner, pressed && s.pressed]}>
    <View style={s.badge}><Crown/></View>
    <View style={s.text}>
      <Text style={[s.title, { fontFamily: f.strong }]}>{title}</Text>
      {!!line && <Text style={[s.line, { fontFamily: f.regular }]}>{line}</Text>}
    </View>
    <View aria-hidden style={s.chevron}/>
  </Pressable>;
}

// A card plate: it keeps its green and gold in both themes, but follows the text size setting.
const createSheet = () => StyleSheet.create({
  banner: { minHeight: 72, flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: space.md, paddingLeft: space.md, paddingRight: space.base,
    borderRadius: radius.panel, backgroundColor: lightColors.membershipBase, borderWidth: 1, borderColor: lightColors.membershipRim },
  pressed: { opacity: 0.9 },
  badge: { width: 44, height: 44, borderRadius: 22, backgroundColor: 'rgba(243,212,136,0.14)', borderWidth: 1, borderColor: 'rgba(243,212,136,0.45)', alignItems: 'center', justifyContent: 'center' },
  text: { flex: 1, minWidth: 0, gap: 2 },
  title: { fontSize: 16, lineHeight: 23, color: ink.cream },
  line: { fontSize: 13, lineHeight: 19, color: ink.gold },
  chevron: { width: 8, height: 8, borderTopWidth: 1.5, borderRightWidth: 1.5, borderColor: ink.cream, transform: [{ rotate: '45deg' }], flexShrink: 0 },
});
