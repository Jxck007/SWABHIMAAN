import { StyleSheet, View } from 'react-native';
import type { RoleBusiness, Workspace } from '../market/role-business';
import { onboardingCopy, type Locale } from '../onboarding/copy';
import { roleStatusLabel } from '../setup/role-business-copy';
import { AppText } from '../ui/AppText';
import { RoleBadge } from '../ui/RoleBadge';
import { useNarrow } from '../ui/useNarrow';
import { useThemedStyles } from '../ui/theme';
import { radius, space, type ThemeColors } from '../ui/tokens';

/** Where each role's own business check stands, for an account that trades in both. */
export function RoleChecks({ locale, businesses, active }: { locale: Locale; businesses: Record<Workspace, RoleBusiness>; active: Workspace }) {
  const styles = useThemedStyles(createStyles), narrow = useNarrow();
  // Side by side only where every status fits without breaking a word.
  const stacked = narrow || locale === 'ta';
  return <View style={[styles.row, stacked && styles.column]} testID="profile-role-checks">
    {(['buyer', 'grower'] as const).map(role => { const { status } = businesses[role], label = onboardingCopy[locale].roleLabels[role];
      return <View key={role} testID={`profile-check-${role}`} accessible accessibilityLabel={`${label}, ${roleStatusLabel(locale, status)}`} style={[styles.cell, stacked && styles.line, role === active && styles.active]}>
        <RoleBadge role={role} size={28} active={role === active} />
        <View style={[styles.text, stacked && styles.textLine]}>
          <AppText locale={locale} variant="labelSmall">{label}</AppText>
          <AppText locale={locale} variant="caption" tone={status === 'verified' ? 'link' : 'secondary'}>{roleStatusLabel(locale, status)}</AppText>
        </View>
      </View>; })}
  </View>;
}
const createStyles = (colors: ThemeColors) => StyleSheet.create({
  row: { flexDirection: 'row', gap: space.sm, paddingTop: space.md },
  cell: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: space.sm, padding: space.sm, borderRadius: radius.control, borderWidth: 1, borderColor: colors.border },
  column: { flexDirection: 'column' }, line: { flex: 0 },
  textLine: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', columnGap: space.sm },
  active: { borderColor: colors.controlBorder },
  text: { flex: 1, minWidth: 0 },
});
