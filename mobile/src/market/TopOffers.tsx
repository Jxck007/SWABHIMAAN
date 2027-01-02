import { Platform, Pressable, Text, View } from 'react-native';
import { languageFonts, type Locale } from '../onboarding/copy';
import { useTheme, useThemedStyles } from '../ui/theme';
import { radius, type ThemeColors } from '../ui/tokens';
import type { ProduceLot } from './buyer-data';
import { marketPrice, marketUnitLabel } from './presentation';
import { formatCurrency } from './buyer-data';

/** The three highest offers already on a lot, as a small table. Who made them never shows. */
export function TopOffers({ lot, locale, compact = false, onBeat }: { lot: ProduceLot; locale: Locale; /** One line of rates, so the fields stay in view while typing. */ compact?: boolean; /** Fills the rate field with one rupee above the best rival. */ onBeat?: (rate: number) => void }) {
  const styles = useThemedStyles(createStyles, locale), fonts = languageFonts(locale, Platform.OS === 'web'), scale = useTheme().textSize === 'system';
  const t = (en: string, ta: string, hi: string) => locale === 'ta' ? ta : locale === 'hi' ? hi : en;
  const strong = { fontFamily: fonts.strong }, regular = { fontFamily: fonts.regular }, unit = lot.unit ?? 'kg';
  if (!lot.topOffers) return null;
  const rival = lot.topOffers.find(offer => !offer.mine);
  if (compact) return lot.topOffers.length === 0 ? null : <View testID="lot-top-offers" style={styles.box}>
    <Text allowFontScaling={scale} style={[styles.small, regular]}>{t('Top offers', 'உயர்ந்த விலைகள்', 'ऊँची बोलियाँ')}{lot.topOffersSample ? ` · ${t('Sample', 'மாதிரி', 'नमूना')}` : ''}</Text>
    <View style={styles.chips}>{lot.topOffers.map((offer, i) => <View key={offer.id} testID={`top-offer-${i + 1}`} style={styles.chip}>
      <Text allowFontScaling={scale} style={[styles.rate, strong]}>{marketPrice(offer.rate, unit, locale)}</Text>
      {offer.mine && <Text allowFontScaling={scale} style={[styles.small, regular]}>{t('Yours', 'உங்களது', 'आपकी')}</Text>}
    </View>)}</View>
    {onBeat && rival && <Pressable testID="top-offer-beat" accessibilityRole="button" onPress={() => onBeat(rival.rate + 1)} style={styles.beat}>
      <Text allowFontScaling={scale} style={[styles.beatText, strong]}>{t(`Use ${marketPrice(rival.rate + 1, unit, locale)} to lead`, `முன்னிலைக்கு ${marketPrice(rival.rate + 1, unit, locale)}`, `आगे रहने के लिए ${marketPrice(rival.rate + 1, unit, locale)}`)}</Text>
    </Pressable>}
  </View>;
  const cells = (values: string[], style: object[], testID?: string, key?: string, mine?: boolean) => <View key={key} testID={testID} style={[styles.row, mine && styles.mine]}>
    {values.map((value, i) => <Text key={i} allowFontScaling={scale} style={[i === 0 ? styles.rank : i === 3 ? styles.last : styles.cell, ...style]}>{value}</Text>)}
  </View>;
  return <View testID="lot-top-offers" style={styles.box}>
    <Text allowFontScaling={scale} accessibilityRole="header" style={[styles.heading, strong]}>{t('Top offers', 'உயர்ந்த விலைகள்', 'ऊँची बोलियाँ')}{lot.topOffersSample ? <Text style={[styles.small, regular]}>{`  ${t('Sample', 'மாதிரி', 'नमूना')}`}</Text> : null}</Text>
    {lot.topOffers.length === 0 && <Text allowFontScaling={scale} style={[styles.small, regular]}>{t('No offers yet', 'இன்னும் விலை வரவில்லை', 'अभी कोई बोली नहीं')}</Text>}
    {lot.topOffers.length > 0 && cells([t('Rank', 'இடம்', 'क्रम'), `₹/${marketUnitLabel(unit, locale)}`, marketUnitLabel(unit, locale), t('Total', 'மொத்தம்', 'कुल')], [styles.small, regular])}
    {lot.topOffers.map((offer, i) => cells([`#${i + 1}${offer.mine ? ` ${t('You', 'நீங்கள்', 'आप')}` : ''}`, formatCurrency(offer.rate), offer.quantityKg.toLocaleString('en-IN'), formatCurrency(offer.rate * offer.quantityKg)], [styles.value, strong], `top-offer-${i + 1}`, offer.id, offer.mine))}
  </View>;
}

const createStyles = (colors: ThemeColors) => ({
  box: { gap: 6, padding: 12, borderRadius: radius.panel, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface } as const,
  heading: { fontSize: 14, lineHeight: 20, color: colors.text } as const,
  row: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 32, paddingHorizontal: 4, borderRadius: 8 } as const,
  mine: { backgroundColor: colors.primarySoft } as const,
  rank: { width: 56 } as const,
  cell: { flex: 1, textAlign: 'right' } as const,
  last: { flex: 1.3, textAlign: 'right' } as const,
  value: { fontSize: 14, lineHeight: 20, color: colors.text } as const,
  flex: { flex: 1, minWidth: 0 } as const,
  beat: { minHeight: 48, borderRadius: radius.control, borderWidth: 1, borderColor: colors.primary, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 12 } as const,
  beatText: { fontSize: 14, lineHeight: 20, color: colors.primary, textAlign: 'center' } as const,
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 } as const,
  chip: { paddingHorizontal: 10, paddingVertical: 2, borderRadius: radius.pill, backgroundColor: colors.primarySoft, alignItems: 'center' } as const,
  small: { fontSize: 12, lineHeight: 18, color: colors.secondary } as const,
  rate: { fontSize: 16, lineHeight: 22, color: colors.text } as const,
});
