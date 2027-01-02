import { Image, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import type { RoleBusiness, Workspace } from '../market/role-business';
import { checkoutCopy } from '../billing/checkout-copy';
import type { MembershipPeriod } from '../billing/domain';
import { MembershipCard, membershipDetail, membershipName } from '../cards/MembershipCard';
import { languageFonts, onboardingCopy, type Locale } from '../onboarding/copy';
import { roleStatusLabel } from '../setup/role-business-copy';
import { useThemedStyles } from '../ui/theme';
import { radius, space, type ThemeColors } from '../ui/tokens';
import { Shine } from '../ui/Shine';
import { AccountAvatar } from './EditProfileSheet';
import { profileCopy } from './copy';

type Member = { status: 'active' | 'paused' | 'expired'; period: MembershipPeriod; expires?: string };
export function AccountHero({ locale, name, phone, photo, member, verified, sample, businessDone, identityDone, role, activeMode, businesses, narrow, onPhoto, onEdit, onVerify, onMembership }: {
  locale: Locale; name: string; phone: string; photo?: string; member?: Member; verified: boolean; sample: boolean;
  businessDone: boolean; identityDone: boolean; role: string; activeMode: Workspace; businesses: Record<Workspace, RoleBusiness>; narrow: boolean;
  onPhoto: () => void; onEdit: () => void; onVerify: () => void; onMembership: () => void;
}) {
  const s = useThemedStyles(create, locale), c = profileCopy[locale], f = languageFonts(locale, Platform.OS === 'web');
  const done = Number(businessDone) + Number(identityDone);
  const yearly = member?.period === 'yearly';
  const person = () => <View style={s.person}>
    <Pressable testID="profile-photo" accessibilityRole="button" accessibilityLabel={photo ? c.changePhoto : c.addPhoto} onPress={onPhoto} style={[s.avatar]}>
      <AccountAvatar name={name} photo={photo} locale={locale} size={narrow ? 48 : 56}/>
    </Pressable>
    <View style={s.fill}>
      <View style={s.nameRow}>
        <Text testID="profile-account-name" numberOfLines={2} style={[s.name, { fontFamily: f.strong }]}>{name || c.guest}</Text>
        {verified && <View testID="profile-verified-tick" accessible accessibilityLabel={sample ? c.sampleChecks : c.verifiedShort} style={[s.tick]}><View style={[s.check]}/></View>}
      </View>
      <Text testID="profile-phone" style={[s.phone, { fontFamily: f.regular }]}>{phone}</Text>
    </View>
    <Pressable testID="profile-edit" accessibilityRole="button" accessibilityLabel={c.edit} onPress={onEdit} style={s.edit}>
      <Image source={require('../../assets/profile/edit-pencil.png')} accessible={false} style={[s.pencil]}/>
    </Pressable>
  </View>;
  // One line and one button: what is left, and the way to do it.
  const flow = !verified && <View style={s.flow} testID="profile-verify-flow">
    <Text style={[s.flowText, { fontFamily: f.regular }]}>{done ? checkoutCopy[locale].left(businessDone ? c.aadhaarShort : c.businessShort) : c.verifyBoth}</Text>
    <Pressable testID="profile-verification-status" accessibilityRole="button" accessibilityLabel={(done ? checkoutCopy[locale].continueVerify : c.verifyShort) + ', ' + c.verifyBoth} onPress={onVerify} style={({ pressed }) => [s.verify, pressed && s.verifyPressed]}>
      <Text style={[s.verifyText, { fontFamily: f.strong }]}>{done ? checkoutCopy[locale].continueVerify : c.verifyShort}</Text>
    </Pressable>
  </View>;
  const roles = role === 'both' && <Text testID="profile-role-checks" style={[s.roles, { fontFamily: f.regular }]}>
    {(['buyer', 'grower'] as const).map((r, i) => { const label = onboardingCopy[locale].roleLabels[r], state = roleStatusLabel(locale, businesses[r].status);
      return <Text key={r} testID={'profile-check-' + r} accessibilityLabel={label + ', ' + state}>{(i ? '  ·  ' : '') + label + ': ' + state}</Text>; })}
  </Text>;
  if (!member) return <View style={s.card} testID="profile-identity">{person()}{flow}{roles}</View>;
  const detail = membershipDetail(locale, member.status, member.expires, member.period);
  return <View testID="profile-identity" style={s.stack}>
    <View style={s.card}>{person()}{flow}{roles}</View>
    <Pressable testID="profile-membership" accessibilityRole="button" accessibilityLabel={membershipName(locale, member.period) + ', ' + (detail ?? '')} onPress={onMembership} style={s.member}>
      <MembershipCard testID="profile-member-card" locale={locale} status={member.status} expires={member.expires} period={member.period ?? 'monthly'}/>
      <Shine delay={900} rest={yearly ? 1600 : 3400} tint={yearly ? 'rgba(255,222,140,0.22)' : 'rgba(255,255,255,0.12)'}/>
    </Pressable>
  </View>;
}
const create = (colors: ThemeColors) => StyleSheet.create({
  stack: { gap: space.sm },
  card: { backgroundColor: colors.surface, borderRadius: radius.panel, borderWidth: 1, borderColor: colors.border, padding: space.base, gap: space.md },
  person: { flexDirection: 'row', alignItems: 'center', gap: space.md }, fill: { flex: 1, minWidth: 0 },
  avatar: { borderRadius: 999 },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  name: { flexShrink: 1, fontSize: 18, lineHeight: 26, color: colors.text },
  phone: { fontSize: 14, lineHeight: 20, color: colors.secondary },
  tick: { width: 22, height: 22, borderRadius: 11, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' },
  check: { width: 6, height: 11, borderRightWidth: 2, borderBottomWidth: 2, borderColor: colors.onPrimary, transform: [{ translateY: -1 }, { rotate: '45deg' }] },
  edit: { minWidth: 48, minHeight: 48, alignItems: 'flex-end', justifyContent: 'center' }, pencil: { width: 18, height: 18, tintColor: colors.primary },
  flow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: space.sm },
  flowText: { flexGrow: 1, flexShrink: 1, flexBasis: 140, fontSize: 14, lineHeight: 22, color: colors.secondary },
  verify: { minHeight: 48, borderRadius: radius.pill, backgroundColor: colors.action, alignItems: 'center', justifyContent: 'center', paddingHorizontal: space.lg }, verifyPressed: { backgroundColor: colors.actionPressed },
  verifyText: { fontSize: 16, lineHeight: 24, color: colors.onAction },
  roles: { fontSize: 12.5, lineHeight: 18, color: colors.secondary },
  member: { minHeight: 48, borderRadius: radius.panel, overflow: 'hidden' },
});
