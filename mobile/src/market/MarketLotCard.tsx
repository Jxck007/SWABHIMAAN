import { Platform, Pressable, Text, View } from 'react-native';
import { languageFonts, type Locale } from '../onboarding/copy';
import { useTheme, useThemedStyles } from '../ui/theme';
import { radius, type ThemeColors } from '../ui/tokens';
import type { ProduceLot } from './buyer-data';
import { marketCopy } from './copy';
import { LotPhoto } from './LotPhoto';
import { MarketLineIcon } from './MarketLineIcon';
import { marketPrice, marketProduceName, marketQuantity } from './presentation';
import { Rating, ratingLabel } from './Rating';

export const marketFixedMetrics = /(money|count|price|amount|total|value|bigstat)(primary|dark)?$/i;

export function productNameFont(value: string) {
  return { fontFamily: /[\u0B80-\u0BFF]/.test(value) ? 'NotoTamil700' : /[\u0900-\u097F]/.test(value) ? 'NotoDevanagari700' : 'Manrope700' };
}

/** One lot in the two-column Market. It fills its column; the place and the grower are never shown here. */
export function MarketLotCard({ lot, locale, onOpen, onOffer, saved, saveReady, onSave }: {
  lot: ProduceLot;
  locale: Locale;
  onOpen?: () => void;
  onOffer: () => void;
  saved?: boolean;
  saveReady?: boolean;
  onSave?: () => void;
}) {
  const { colors, textSize } = useTheme();
  const styles = useThemedStyles(createStyles, locale);
  const copy = marketCopy[locale], fonts = languageFonts(locale, Platform.OS === 'web'), scale = textSize === 'system';
  const title = marketProduceName(lot.id, lot.title, locale);
  const price = marketPrice(lot.askingRate, lot.unit ?? 'kg', locale), quantity = marketQuantity(lot.availableKg, lot.unit ?? 'kg', locale);
  const offer = locale === 'ta' ? 'விலை கூறு' : locale === 'hi' ? 'बोली दें' : 'Offer';
  return <View style={styles.card}>
    <Pressable accessibilityRole="button" disabled={!onOpen} testID={`lot-card-${lot.id}`} onPress={onOpen}
      accessibilityLabel={Platform.OS === 'web' ? undefined : `${title}, ${price}, ${quantity}, ${ratingLabel(lot, locale)}`} accessibilityHint={copy.lotDetails}>
      <View style={styles.frame}><LotPhoto source={lot.image} style={styles.photo} label={title} missingLabel={copy.photoUnavailable} testID="buyer-lot-cover-photo" /></View>
      <View style={styles.line}>
        <Text allowFontScaling={scale} style={[styles.price, { fontFamily: fonts.strong }]}>{price}</Text>
        <Text allowFontScaling={scale} style={[styles.weight, { fontFamily: fonts.regular }]}>{quantity}</Text>
      </View>
      <Text allowFontScaling={scale} style={[styles.title, productNameFont(title)]}>{title}</Text>
      <Rating lot={lot} locale={locale} />
    </Pressable>
    {/* The two actions sit over the photo but outside the card's own button. */}
    <View pointerEvents="box-none" style={styles.over}>
      {onSave ? <Pressable testID={`lot-save-${lot.id}`} accessibilityRole="button" accessibilityLabel={saved ? copy.removeSavedLot : copy.saveLot}
        accessibilityState={{ selected: saved, disabled: !saveReady }} disabled={!saveReady} onPress={onSave} style={styles.save}>
        <View style={styles.saveFace}><MarketLineIcon name={saved ? 'bookmark-check' : 'bookmark'} size={16} color={colors.primary} /></View>
      </Pressable> : <View />}
      <Pressable accessibilityRole="button" testID={`lot-offer-${lot.id}`} accessibilityLabel={`${copy.makeOffer}, ${title}`} onPress={onOffer} style={styles.offer}>
        <View style={styles.offerFace}><Text allowFontScaling={scale} style={[styles.offerText, { fontFamily: fonts.strong }]}>{offer}</Text></View>
      </Pressable>
    </View>
  </View>;
}

const createStyles = (colors: ThemeColors) => ({
  card: { flex: 1, minWidth: 0 } as const,
  // The frame holds the square: a bundled picture brings its own height on web.
  frame: { width: '100%', aspectRatio: 1, borderRadius: radius.panel, overflow: 'hidden', backgroundColor: colors.primarySoft } as const,
  photo: { width: '100%', height: '100%' } as const,
  over: { position: 'absolute', top: 0, left: 0, right: 0, aspectRatio: 1, justifyContent: 'space-between', alignItems: 'flex-end' } as const,
  save: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center' } as const,
  saveFace: { width: 32, height: 32, borderRadius: 16, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center' } as const,
  offer: { minHeight: 48, minWidth: 48, paddingHorizontal: 6, justifyContent: 'center' } as const,
  offerFace: { minHeight: 34, borderRadius: radius.control, paddingHorizontal: 12, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.controlBorder, justifyContent: 'center' } as const,
  offerText: { fontSize: 13, lineHeight: 18, color: colors.primary } as const,
  line: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', justifyContent: 'space-between', columnGap: 6, marginTop: 6 } as const,
  price: { fontSize: 16, lineHeight: 22, color: colors.primary } as const,
  weight: { fontSize: 12, lineHeight: 18, color: colors.secondary } as const,
  title: { fontSize: 13, lineHeight: 18, color: colors.text } as const,
});
