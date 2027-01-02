import { Image, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import type { RoleBusiness, Workspace } from '../market/role-business';
import { checkoutCopy } from '../billing/checkout-copy';
import type { MembershipPeriod } from '../billing/domain';
import { CardPlate, Emblem, MeasuredCard } from '../cards/CardPlate';
import { ink } from '../cards/card-ink';
import { membershipDetail, membershipName } from '../cards/MembershipCard';
import { languageFonts, onboardingCopy, type Locale } from '../onboarding/copy';
import { roleStatusLabel } from '../setup/role-business-copy';
import { useThemedStyles } from '../ui/theme';
import { radius, space, type ThemeColors } from '../ui/tokens';
import Animated, { useAnimatedStyle, useSharedValue, withRepeat, withSequence, withTiming } from 'react-native-reanimated';
import { useEffect } from 'react';
import { useReducedMotion } from '../ui/useReducedMotion';
import { Glint, Shine } from '../ui/Shine';
import { Crown } from './MembershipBanner';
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
  // The step that is next breathes gently, so the eye goes to it.
  const reduced = useReducedMotion(), beat = useSharedValue(0);
  useEffect(() => { if (!reduced) beat.value = withRepeat(withSequence(withTiming(1, { duration: 800 }), withTiming(0, { duration: 800 })), -1); }, [reduced, beat]);
  const halo = useAnimatedStyle(() => ({ opacity: 0.7 - beat.value * 0.7, transform: [{ scale: 1 + beat.value * 0.55 }] }));
  const yearly = member?.period === 'yearly';
  const person = (onPlate: boolean) => <View style={s.person}>
    <Pressable testID="profile-photo" accessibilityRole="button" accessibilityLabel={photo ? c.changePhoto : c.addPhoto} onPress={onPhoto} style={[s.avatar, onPlate && s.avatarPlate]}>
      <AccountAvatar name={name} photo={photo} locale={locale} size={narrow ? 48 : 56}/>
    </Pressable>
    <View style={s.fill}>
      <View style={s.nameRow}>
        <Text testID="profile-account-name" numberOfLines={2} style={[s.name, onPlate && s.cream, { fontFamily: f.strong }]}>{name || c.guest}</Text>
        {verified && <View testID="profile-verified-tick" accessible accessibilityLabel={sample ? c.sampleChecks : c.verifiedShort} style={[s.tick, onPlate && s.tickPlate]}><View style={[s.check, onPlate && s.checkPlate]}/></View>}
      </View>
      <Text testID="profile-phone" style={[s.phone, onPlate && s.cream, { fontFamily: f.regular }]}>{phone}</Text>
    </View>
    <Pressable testID="profile-edit" accessibilityRole="button" accessibilityLabel={c.edit} onPress={onEdit} style={s.edit}>
      <Image source={require('../../assets/profile/edit-pencil.png')} accessible={false} style={[s.pencil, onPlate && s.pencilPlate]}/>
    </Pressable>
  </View>;
  const steps = [[c.businessShort, businessDone], [c.aadhaarShort, identityDone]] as const;
  const flow = !verified && <View style={s.flow} testID="profile-verify-flow">
    <View style={s.track}>
      {steps.map(([label, ok], i) => { const current = !ok && i === (businessDone ? 1 : 0);
        return <View key={label} style={s.step}>
          {i > 0 && <View style={[s.line, businessDone && s.lineDone]}/>}
          <View style={[s.dot, current && s.dotCurrent, ok && s.dotDone]}>{current && <Animated.View aria-hidden pointerEvents="none" style={[s.halo, halo]}/>}{ok ? <View style={[s.check, s.checkDot]}/> : <Text style={[s.dotText, current && s.dotTextCurrent, { fontFamily: f.strong }]}>{i + 1}</Text>}</View>
          <Text numberOfLines={1} style={[s.stepText, { fontFamily: current ? f.strong : f.regular }]}>{label}</Text>
        </View>; })}
    </View>
    <Pressable testID="profile-verification-status" accessibilityRole="button" accessibilityLabel={(done ? checkoutCopy[locale].continueVerify : c.verifyShort) + ', ' + c.verifyBoth} onPress={onVerify} style={({ pressed }) => [s.verify, pressed && s.verifyPressed]}>
      <Shine radius={radius.pill} tint="rgba(255,255,255,0.55)"/>
      <Text style={[s.verifyText, { fontFamily: f.strong }]}>{done ? checkoutCopy[locale].continueVerify : c.verifyShort}</Text>
    </Pressable>
  </View>;
  const roles = role === 'both' && <Text testID="profile-role-checks" style={[s.roles, { fontFamily: f.regular }]}>
    {(['buyer', 'grower'] as const).map(r => onboardingCopy[locale].roleLabels[r] + ': ' + roleStatusLabel(locale, businesses[r].status)).join('  ·  ')}
  </Text>;
  if (!member) return <View style={s.card} testID="profile-identity">{person(false)}{flow}{roles}</View>;
  const detail = membershipDetail(locale, member.status, member.expires, member.period);
  return <View testID="profile-identity" style={s.stack}>
    <MeasuredCard>{w => <CardPlate testID="profile-member-card" name={member.status !== 'active' ? 'membership-muted' : yearly ? 'membership-yearly' : 'membership'} width={w}>
      <View style={{ paddingHorizontal: w * 0.055, paddingTop: w * 0.05, paddingBottom: w * (narrow ? 0.22 : 0.14), gap: w * 0.03 }}>
        {person(true)}
        {yearly ? <View style={s.goldRule}><View style={s.goldLine}/><Crown size={18}/><View style={s.goldLine}/></View> : <View style={s.rule}/>}
        <Pressable testID="profile-membership" accessibilityRole="button" accessibilityLabel={membershipName(locale, member.period) + ', ' + (detail ?? '')} onPress={onMembership} style={s.memberRow}>
          <Emblem gold height={36}/>
          <View style={s.fill}>
            <Text style={[s.memberName, yearly && s.memberGold, { fontFamily: f.strong }]}>{membershipName(locale, member.period)}</Text>
            {!!detail && <Text style={[s.memberDate, { fontFamily: f.regular }]}>{detail}</Text>}
          </View>
          <View aria-hidden style={s.chevron}/>
        </Pressable>
      </View>
      <Shine delay={900} rest={yearly ? 1600 : 3400} tint={yearly ? 'rgba(255,222,140,0.22)' : 'rgba(255,255,255,0.12)'}/>
      {yearly && member.status === 'active' && <><Glint top={16} right={64} size={13} color={ink.gold}/><Glint top={72} right={30} size={18} delay={600} color={ink.gold}/><Glint top={112} right={96} size={10} delay={1100} color={ink.gold}/></>}
    </CardPlate>}</MeasuredCard>
    {(flow || roles) ? <View style={s.card}>{flow}{roles}</View> : null}
  </View>;
}
const create = (colors: ThemeColors) => StyleSheet.create({
  stack: { gap: space.sm },
  card: { backgroundColor: colors.surface, borderRadius: radius.panel, borderWidth: 1, borderColor: colors.border, padding: space.base, gap: space.md },
  person: { flexDirection: 'row', alignItems: 'center', gap: space.md }, fill: { flex: 1, minWidth: 0 },
  avatar: { borderRadius: 999 }, avatarPlate: { borderWidth: 2, borderColor: ink.gold },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  name: { flexShrink: 1, fontSize: 18, lineHeight: 26, color: colors.text }, cream: { color: ink.cream }, gold: { color: ink.gold },
  phone: { fontSize: 14, lineHeight: 20, color: colors.secondary },
  tick: { width: 22, height: 22, borderRadius: 11, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' }, tickPlate: { backgroundColor: colors.action },
  check: { width: 6, height: 11, borderRightWidth: 2, borderBottomWidth: 2, borderColor: colors.onPrimary, transform: [{ translateY: -1 }, { rotate: '45deg' }] }, checkPlate: { borderColor: colors.onAction },
  edit: { minWidth: 48, minHeight: 48, alignItems: 'flex-end', justifyContent: 'center' }, pencil: { width: 18, height: 18, tintColor: colors.primary }, pencilPlate: { tintColor: ink.gold },
  flow: { gap: space.md, borderTopWidth: 0 },
  track: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  step: { flexDirection: 'row', alignItems: 'center', gap: space.sm, flexShrink: 1 },
  line: { width: 28, height: 2, backgroundColor: colors.border }, lineDone: { backgroundColor: colors.primary },
  dot: { width: 26, height: 26, borderRadius: 13, borderWidth: 2, borderColor: colors.border, alignItems: 'center', justifyContent: 'center' },
  dotCurrent: { borderColor: colors.primary }, dotDone: { backgroundColor: colors.primary, borderColor: colors.primary }, checkDot: { borderColor: colors.onPrimary },
  dotText: { fontSize: 13, color: colors.secondary }, dotTextCurrent: { color: colors.primary },
  stepText: { flexShrink: 1, fontSize: 14, lineHeight: 22, color: colors.text },
  verify: { minHeight: 48, borderRadius: radius.pill, backgroundColor: colors.action, alignItems: 'center', justifyContent: 'center', paddingHorizontal: space.md }, verifyPressed: { backgroundColor: colors.actionPressed },
  verifyText: { fontSize: 16, lineHeight: 24, color: colors.onAction },
  roles: { fontSize: 12.5, lineHeight: 18, color: colors.secondary },
  rule: { height: 1, backgroundColor: ink.rule },
  goldRule: { flexDirection: 'row', alignItems: 'center', gap: space.sm }, goldLine: { flex: 1, height: 1, backgroundColor: ink.gold }, memberGold: { color: ink.gold, fontSize: 18, lineHeight: 26 },
  halo: { position: 'absolute', width: 26, height: 26, borderRadius: 13, borderWidth: 2, borderColor: colors.primary },
  memberRow: { minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: space.md },
  memberName: { fontSize: 16, lineHeight: 24, color: ink.cream }, memberDate: { fontSize: 13, lineHeight: 20, color: ink.cream },
  chevron: { height: 9, width: 9, borderTopWidth: 2, borderRightWidth: 2, borderColor: ink.gold, transform: [{ rotate: '45deg' }] },
});
