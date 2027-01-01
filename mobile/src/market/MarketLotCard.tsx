import { Platform, Pressable, Text, View } from 'react-native';
import { languageFonts, type Locale } from '../onboarding/copy';
import { useTheme, useThemedStyles } from '../ui/theme';
import type { ProduceLot } from './buyer-data';
import { marketCopy } from './copy';
import { LotGallery } from './LotGallery';
import { MarketLineIcon } from './MarketLineIcon';
import { createMarketStyles } from './market-styles';
import { marketGrowerCode, marketPrice, marketProduceName, marketQuantity } from './presentation';

export const marketFixedMetrics = /(money|count|price|amount|total|value|bigstat)(primary|dark)?$/i;

export function productNameFont(value: string) {
  return { fontFamily: /[\u0B80-\u0BFF]/.test(value) ? 'NotoTamil700' : /[\u0900-\u097F]/.test(value) ? 'NotoDevanagari700' : 'Manrope700' };
}

export function MarketLotCard({ lot, locale, compact, onOpen, onOffer, saved, saveReady, onSave }: {
  lot: ProduceLot;
  locale: Locale;
  compact: boolean;
  onOpen?: () => void;
  onOffer: () => void;
  saved?: boolean;
  saveReady?: boolean;
  onSave?: () => void;
}) {
  const { colors, textSize } = useTheme();
  const styles = useThemedStyles(createMarketStyles, locale, marketFixedMetrics);
  const copy = marketCopy[locale];
  const fonts = languageFonts(locale);
  const title = marketProduceName(lot.id, lot.title, locale);
  const grower = marketGrowerCode(lot.growerCode, locale);
  const price = marketPrice(lot.askingRate, lot.unit ?? 'kg', locale);
  const quantity = marketQuantity(lot.availableKg, lot.unit ?? 'kg', locale);
  const scale = textSize === 'system';
  const footer = (
    <View style={[styles.marketLotFooter, compact && styles.marketLotFooterNarrow]}>
      <Text allowFontScaling={scale} style={[styles.marketPrice, { fontFamily: fonts.strong }]}>{price}</Text>
      <Pressable accessibilityRole="button" testID={`lot-offer-${lot.id}`} onPress={onOffer}
        style={[styles.marketOfferBtn, compact && styles.marketOfferNarrow]}>
        <Text allowFontScaling={scale} style={[styles.marketOfferText, compact && styles.marketOfferTextNarrow, { fontFamily: fonts.strong }]}>{copy.makeOffer}</Text>
      </Pressable>
    </View>
  );
  const titleContent = <>
    <Text allowFontScaling={scale} style={[styles.marketLotTitle, productNameFont(title)]}>{title}</Text>
    <Text allowFontScaling={scale} style={[styles.compactMeta, { fontFamily: fonts.regular }]}>{lot.location || grower}{compact ? '\n' : ' · '}{quantity}</Text>
  </>;
  return <View style={compact ? styles.marketLotNarrow : undefined}>
    <View style={[styles.marketLotRow, compact && styles.marketLotRowNarrow]}>
      <View style={[styles.marketLotPhoto, compact && styles.marketLotPhotoCompact]}>
        <LotGallery images={lot.images} fallback={lot.image} height={compact ? 88 : 104} compact={compact}
          arrows={!compact} resizeMode="cover" label={title} missingLabel={copy.photoUnavailable}
          previousLabel={copy.previousPhoto} nextLabel={copy.nextPhoto}
          photoTestID="buyer-lot-cover-photo" galleryTestID={`lot-gallery-${lot.id}`}
          onOpen={onOpen} openLabel={`${title} · ${copy.lotDetails}`} />
      </View>
      <View style={styles.marketLotBody}>
        <View style={styles.marketLotTop}>
          {onOpen ? <Pressable accessibilityRole="button" accessibilityLabel={Platform.OS === 'web' ? undefined : `${title}, ${grower}, ${price}, ${quantity}`}
            accessibilityHint={copy.lotDetails} testID={`lot-card-${lot.id}`} style={styles.marketLotTitleArea} onPress={onOpen}>
            {titleContent}
          </Pressable> : <View style={styles.marketLotTitleArea}>{titleContent}</View>}
          {onSave && <Pressable testID={`lot-save-${lot.id}`} accessibilityRole="button"
            accessibilityLabel={saved ? copy.removeSavedLot : copy.saveLot} accessibilityState={{ selected: saved, disabled: !saveReady }}
            disabled={!saveReady} onPress={onSave} style={[styles.marketSaveButton, saved && styles.saveButtonSelected]}>
            <MarketLineIcon name={saved ? 'bookmark-check' : 'bookmark'} size={18} color={colors.primary} />
          </Pressable>}
        </View>
        {!compact && footer}
      </View>
    </View>
    {compact && footer}
  </View>;
}
