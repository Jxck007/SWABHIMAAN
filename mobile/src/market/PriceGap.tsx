import { Platform, Text, View } from 'react-native';
import { languageFonts, type Locale } from '../onboarding/copy';
import { useTheme, useThemedStyles } from '../ui/theme';
import { radius, type ThemeColors } from '../ui/tokens';

/** Two rates with the distance between them. */
export function PriceGap({ locale, from, to, apart }: { locale: Locale; from: [label: string, rate: string]; to: [label: string, rate: string]; apart: string }) {
  const styles = useThemedStyles(createStyles, locale), fonts = languageFonts(locale, Platform.OS === 'web'), scale = useTheme().textSize === 'system';
  const end = ([label, rate]: [string, string], right = false) => <View style={right ? styles.right : styles.left}>
    <Text allowFontScaling={scale} style={[styles.label, { fontFamily: fonts.regular }, right && styles.textRight]}>{label}</Text>
    <Text allowFontScaling={scale} style={styles.rate}>{rate}</Text>
  </View>;
  return <View style={styles.row}>
    {end(from)}
    <View style={styles.middle}>
      <View style={styles.dot} /><View style={styles.dash} />
      <View style={styles.pill}><Text allowFontScaling={scale} style={[styles.apart, { fontFamily: fonts.strong }]}>{apart}</Text></View>
      <View style={styles.dash} /><View style={[styles.dot, styles.dotOn]} />
    </View>
    {end(to, true)}
  </View>;
}

const createStyles = (colors: ThemeColors) => ({
  row: { flexDirection: 'row', alignItems: 'flex-end', gap: 8 } as const,
  left: { flexShrink: 1 } as const, right: { flexShrink: 1, alignItems: 'flex-end' } as const, textRight: { textAlign: 'right' } as const,
  label: { fontSize: 12, lineHeight: 18, color: colors.secondary } as const,
  rate: { fontFamily: 'Manrope700', fontSize: 20, lineHeight: 26, color: colors.text } as const,
  middle: { flex: 1, minWidth: 76, height: 26, flexDirection: 'row', alignItems: 'center' } as const,
  dot: { width: 8, height: 8, borderRadius: 4, borderWidth: 2, borderColor: colors.primary } as const, dotOn: { backgroundColor: colors.primary } as const,
  dash: { flex: 1, height: 1, borderTopWidth: 1, borderStyle: 'dashed', borderColor: colors.controlBorder } as const,
  pill: { backgroundColor: colors.pendingSurface, borderRadius: radius.pill, paddingHorizontal: 8, paddingVertical: 2 } as const,
  apart: { fontSize: 12, lineHeight: 18, color: colors.pendingText } as const,
});
