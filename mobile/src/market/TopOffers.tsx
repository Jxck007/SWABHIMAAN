import { Platform, Pressable, Text, View } from 'react-native';
import { languageFonts, type Locale } from '../onboarding/copy';
import { useTheme, useThemedStyles } from '../ui/theme';
import { radius, type ThemeColors } from '../ui/tokens';
import type { ProduceLot } from './buyer-data';
import { marketPrice, marketQuantity } from './presentation';

/** The three highest offers already on a lot. Who made them stays hidden; only a rating shows. */
export function TopOffers({ lot, locale, compact = false, onBeat }: { lot: ProduceLot; locale: Locale; /** One line of rates, so the fields stay in view while typing. */ compact?: boolean; /** Fills the rate field with one rupee above the best rival. */ onBeat?: (rate: number) => void }) {
  const styles = useThemedStyles(createStyles, locale), fonts = languageFonts(locale, Platform.OS === 'web'), scale = useTheme().textSize === 'system';
  const t = (en: string, ta: string, hi: string) => locale === 'ta' ? ta : locale === 'hi' ? hi : en;
  const strong = { fontFamily: fonts.strong }, regular = { fontFamily: fonts.regular }, unit = lot.unit ?? 'kg';
  if (!lot.topOffers) return null;
  const rival = lot.topOffers.find(offer => !offer.mine);
  if (compact) return lot.topOffers.length === 0 ? null : <View testID="lot-top-offers" style={styles.box}>
    <Text allowFontScaling={scale} style={[styles.small, regular]}>{t('Top offers from other buyers', 'மற்ற வாங்குபவர்களின் உயர்ந்த விலைகள்', 'दूसरे खरीदारों की सबसे ऊँची बोलियाँ')}{lot.topOffersSample ? ` · ${t('Sample', 'மாதிரி', 'नमूना')}` : ''}</Text>
    <View style={styles.chips}>{lot.topOffers.map((offer, i) => <View key={offer.id} testID={`top-offer-${i + 1}`} style={styles.chip}>
      <Text allowFontScaling={scale} style={[styles.rate, strong]}>{marketPrice(offer.rate, unit, locale)}</Text>
      {offer.mine && <Text allowFontScaling={scale} style={[styles.small, regular]}>{t('Yours', 'உங்களது', 'आपकी')}</Text>}
    </View>)}</View>
    {onBeat && rival && <Pressable testID="top-offer-beat" accessibilityRole="button" onPress={() => onBeat(rival.rate + 1)} style={styles.beat}>
      <Text allowFontScaling={scale} style={[styles.beatText, strong]}>{t(`Use ${marketPrice(rival.rate + 1, unit, locale)} to lead`, `முன்னிலைக்கு ${marketPrice(rival.rate + 1, unit, locale)}`, `आगे रहने के लिए ${marketPrice(rival.rate + 1, unit, locale)}`)}</Text>
    </Pressable>}
  </View>;
  return <View testID="lot-top-offers" style={styles.box}>
    <Text allowFontScaling={scale} accessibilityRole="header" style={[styles.heading, strong]}>{t('Top offers from other buyers', 'மற்ற வாங்குபவர்களின் உயர்ந்த விலைகள்', 'दूसरे खरीदारों की सबसे ऊँची बोलियाँ')}</Text>
    {lot.topOffers.length === 0 && <Text allowFontScaling={scale} style={[styles.small, regular]}>{t('No offers yet', 'இன்னும் விலை வரவில்லை', 'अभी कोई बोली नहीं')}</Text>}
    {lot.topOffers.map((offer, i) => <View key={offer.id} testID={`top-offer-${i + 1}`} style={styles.row}>
      <Text allowFontScaling={scale} style={[styles.place, strong]}>{i + 1}</Text>
      <View style={styles.flex}>
        <Text allowFontScaling={scale} style={[styles.small, regular]}>{offer.mine ? t('Your offer', 'உங்கள் விலை', 'आपकी बोली') : t('Buyer hidden', 'வாங்குபவர் மறைக்கப்பட்டார்', 'खरीदार छिपा है')}{offer.rating ? `  ★ ${offer.rating.score.toFixed(1)}` : ''}</Text>
        <Text allowFontScaling={scale} style={[styles.small, regular]}>{marketQuantity(offer.quantityKg, unit, locale)}</Text>
      </View>
      <Text allowFontScaling={scale} style={[styles.rate, strong]}>{marketPrice(offer.rate, unit, locale)}</Text>
    </View>)}
    {lot.topOffers.length > 0 && <Text allowFontScaling={scale} style={[styles.small, regular]}>{t('The grower chooses. The highest rate may not win.', 'விவசாயியே தேர்வு செய்வார். அதிக விலை வெல்லும் என்பது உறுதி இல்லை.', 'चुनाव उत्पादक करता है। सबसे ऊँची दर का जीतना तय नहीं।')}</Text>}
    {lot.topOffersSample && <Text allowFontScaling={scale} style={[styles.small, regular]}>{t('Sample offers', 'மாதிரி விலைகள்', 'नमूना बोलियाँ')}</Text>}
  </View>;
}

const createStyles = (colors: ThemeColors) => ({
  box: { gap: 6, padding: 12, borderRadius: radius.panel, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface } as const,
  heading: { fontSize: 14, lineHeight: 20, color: colors.text } as const,
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 } as const,
  place: { width: 24, height: 24, borderRadius: 12, overflow: 'hidden', textAlign: 'center', fontSize: 12, lineHeight: 24, color: colors.primary, backgroundColor: colors.primarySoft } as const,
  flex: { flex: 1, minWidth: 0 } as const,
  beat: { minHeight: 48, borderRadius: radius.control, borderWidth: 1, borderColor: colors.primary, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 12 } as const,
  beatText: { fontSize: 14, lineHeight: 20, color: colors.primary, textAlign: 'center' } as const,
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 } as const,
  chip: { paddingHorizontal: 10, paddingVertical: 2, borderRadius: radius.pill, backgroundColor: colors.primarySoft, alignItems: 'center' } as const,
  small: { fontSize: 12, lineHeight: 18, color: colors.secondary } as const,
  rate: { fontSize: 16, lineHeight: 22, color: colors.text } as const,
});
