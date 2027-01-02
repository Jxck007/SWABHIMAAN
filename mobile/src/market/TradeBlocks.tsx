import { Platform, Text, View } from 'react-native';
import { languageFonts, type Locale } from '../onboarding/copy';
import { useTheme, useThemedStyles } from '../ui/theme';
import { radius, type ThemeColors } from '../ui/tokens';
import { MarketLineIcon } from './MarketLineIcon';

/** "5h 47m": how long an open offer has left, or null when it has no clock. */
export function shortTimeLeft(expiresAtMs: number | undefined, nowMs: number): string | null {
  if (!expiresAtMs) return null;
  const minutes = Math.max(0, Math.ceil((expiresAtMs - nowMs) / 60000));
  return `${Math.floor(minutes / 60)}h ${minutes % 60}m`;
}

function useBlocks(locale: Locale) {
  const styles = useThemedStyles(createStyles, locale), { colors, textSize } = useTheme(), fonts = languageFonts(locale, Platform.OS === 'web');
  return { styles, colors, scale: textSize === 'system', strong: { fontFamily: fonts.strong }, regular: { fontFamily: fonts.regular } };
}

/** One line: what is happening on the left, time left on the right. */
export function StatusLine({ locale, label, color, time }: { locale: Locale; label?: string; color: string; time?: string | null }) {
  const { styles, colors, scale, strong } = useBlocks(locale);
  return <View style={styles.status}>
    {!!label && <View style={styles.statusLabel}><View style={[styles.dot, { backgroundColor: color }]} /><Text allowFontScaling={scale} style={[styles.statusText, strong, { color }]}>{label}</Text></View>}
    {!!time && <View style={styles.time}><MarketLineIcon name="clock" size={14} color={colors.pendingText} /><Text allowFontScaling={scale} style={[styles.statusText, strong, { color: colors.pendingText }]}>{time}</Text></View>}
  </View>;
}

/** Big numbers under small labels, then the total biggest of all. */
export function Figures({ locale, cells, totalLabel, total, testID, totalTestID }: { locale: Locale; cells: [label: string, value: string][]; totalLabel: string; total: string; testID?: string; totalTestID?: string }) {
  const { styles, scale, strong, regular } = useBlocks(locale);
  return <View testID={testID} style={styles.figures}>
    <View style={styles.cells}>{cells.map(([label, value]) => <View key={label} style={styles.cell}>
      <Text allowFontScaling={scale} style={[styles.label, regular]}>{label}</Text>
      <Text allowFontScaling={scale} style={[styles.value, strong]}>{value}</Text>
    </View>)}</View>
    <View style={styles.totalRow}>
      <Text allowFontScaling={scale} style={[styles.totalLabel, regular]}>{totalLabel}</Text>
      <Text testID={totalTestID} allowFontScaling={scale} style={[styles.total, strong]}>{total}</Text>
    </View>
  </View>;
}

/** Who is on the other side, by number only, and that the rest opens after a deal. */
export function LockLine({ locale, code }: { locale: Locale; code: string }) {
  const { styles, colors, scale, strong, regular } = useBlocks(locale);
  return <View style={styles.lock}>
    <MarketLineIcon name="lock" size={18} color={colors.primary} />
    <Text allowFontScaling={scale} style={[styles.lockCode, strong]}>{code}</Text>
    <Text allowFontScaling={scale} style={[styles.label, regular]}>{locale === 'ta' ? 'ஒப்பந்தம் வரை பெயர் மறைவு' : locale === 'hi' ? 'सौदे तक नाम छिपा' : 'Name hidden until deal'}</Text>
  </View>;
}

const createStyles = (colors: ThemeColors) => ({
  status: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', columnGap: 8 } as const,
  statusLabel: { flexDirection: 'row', alignItems: 'center', gap: 6, flexShrink: 1 } as const,
  dot: { width: 8, height: 8, borderRadius: 4 } as const,
  time: { flexDirection: 'row', alignItems: 'center', gap: 4, marginLeft: 'auto' } as const,
  statusText: { fontSize: 13, lineHeight: 20, flexShrink: 1 } as const,
  figures: { gap: 8, padding: 12, borderRadius: radius.panel, backgroundColor: colors.primarySoft } as const,
  cells: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', columnGap: 16, rowGap: 8 } as const,
  cell: { flexGrow: 1 } as const,
  label: { fontSize: 12, lineHeight: 18, color: colors.secondary, flexShrink: 1 } as const,
  value: { fontSize: 20, lineHeight: 28, color: colors.text } as const,
  totalRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', columnGap: 8, paddingTop: 8, borderTopWidth: 1, borderTopColor: colors.border } as const,
  totalLabel: { fontSize: 13, lineHeight: 20, color: colors.secondary } as const,
  total: { fontSize: 28, lineHeight: 36, color: colors.primary, marginLeft: 'auto' } as const,
  lock: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 8 } as const,
  lockCode: { fontSize: 14, lineHeight: 20, color: colors.text } as const,
});
