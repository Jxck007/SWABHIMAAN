import { Pressable, StyleSheet, View } from 'react-native';
import { businessKinds, type BusinessKind, type Workspace } from '../market/role-business';
import type { Locale } from '../onboarding/copy';
import { AppText } from '../ui/AppText';
import { useThemedStyles } from '../ui/theme';
import { radius, size, space, type ThemeColors } from '../ui/tokens';
import { roleBusinessCopy } from './role-business-copy';

/** What kind of buyer or grower this is. Optional, and never copied to the other role. */
export function KindChoice({ locale, workspace, title, value, onChange, disabled }: {
  title?: string; locale: Locale; workspace: Workspace; value?: BusinessKind; onChange: (kind?: BusinessKind) => void; disabled: boolean;
}) {
  const styles = useThemedStyles(createStyles), copy = roleBusinessCopy[locale];
  return <View style={styles.group}>
    <AppText locale={locale} variant="label">{title ? `${title} · ${copy.kind}` : copy.kind}</AppText>
    <View style={styles.kinds} accessibilityRole="radiogroup" accessibilityLabel={title ? `${title}, ${copy.kind}` : copy.kind}>
      {businessKinds[workspace].map(kind => <Pressable key={kind} testID={`business-kind-${kind}`} accessibilityRole="radio" accessibilityLabel={copy.kinds[kind]}
        accessibilityState={{ checked: value === kind, disabled }} aria-checked={value === kind} disabled={disabled}
        onPress={() => onChange(value === kind ? undefined : kind)} style={[styles.kind, value === kind && styles.kindOn]}>
        <AppText locale={locale} variant="labelSmall" tone={value === kind ? 'link' : 'default'}>{copy.kinds[kind]}</AppText>
      </Pressable>)}
    </View>
  </View>;
}

export function ShareDetails({ locale, workspace, both, checked, onChange, disabled }: {
  /** The two roles are being checked together. */
  both?: boolean; locale: Locale; workspace: Workspace; checked: boolean; onChange: (checked: boolean) => void; disabled: boolean;
}) {
  const styles = useThemedStyles(createStyles), copy = roleBusinessCopy[locale];
  const label = both ? copy.shareBoth : copy.share[workspace], help = both ? copy.shareBothHelp : copy.shareHelp;
  return <Pressable testID="share-business-details" accessibilityRole="checkbox" accessibilityLabel={label} accessibilityHint={help}
    accessibilityState={{ checked, disabled }} aria-checked={checked} disabled={disabled} onPress={() => onChange(!checked)} style={styles.share}>
    <View style={[styles.box, checked && styles.boxOn]}>{checked && <View style={styles.tick}/>}</View>
    <View style={styles.shareText}>
      <AppText locale={locale} variant="labelSmall">{label}</AppText>
      <AppText locale={locale} variant="caption" tone="secondary">{help}</AppText>
    </View>
  </Pressable>;
}

const createStyles = (colors: ThemeColors) => StyleSheet.create({
  group: { gap: space.sm },
  kinds: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  kind: { minHeight: size.touch, justifyContent: 'center', paddingHorizontal: space.md, paddingVertical: space.xs,
    borderRadius: radius.pill, borderWidth: 1, borderColor: colors.controlBorder, backgroundColor: colors.surface },
  kindOn: { borderColor: colors.primary, backgroundColor: colors.primarySoft },
  share: { minHeight: size.touch, flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: space.xs },
  shareText: { flex: 1, gap: 2 },
  box: { width: 24, height: 24, borderRadius: 7, borderWidth: 2, borderColor: colors.controlBorder, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center' },
  boxOn: { backgroundColor: colors.primary, borderColor: colors.primary },
  tick: { width: 6, height: 11, marginTop: -2, borderRightWidth: 2, borderBottomWidth: 2, borderColor: colors.onPrimary, transform: [{ rotate: '45deg' }] },
});
