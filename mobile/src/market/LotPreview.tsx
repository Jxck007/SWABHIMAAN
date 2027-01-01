import { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Easing, FlatList, Modal, PanResponder, Platform, Pressable, ScrollView, Text, View, useWindowDimensions, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { languageFonts, type Locale } from '../onboarding/copy';
import { useTheme, useThemedStyles } from '../ui/theme';
import { motion, radius, type ThemeColors } from '../ui/tokens';
import type { ProduceLot } from './buyer-data';
import { categoryLabel, marketCopy } from './copy';
import { cropName, cropOf, varietyOf } from './crops';
import { LotGallery } from './LotGallery';
import { LotPhoto } from './LotPhoto';
import { MarketLineIcon } from './MarketLineIcon';
import { productNameFont } from './MarketLotCard';
import { marketPrice, marketProduceName, marketQuantity } from './presentation';
import { GrowerCard, Rating } from './Rating';

const gap = 10;
const webSnap = (style: object) => Platform.OS === 'web' ? style as ViewStyle : undefined;

export type LotPreviewProps = {
  locale: Locale; reduceMotion: boolean;
  lots: ProduceLot[]; lot: ProduceLot | null;
  /** The card has grown to the full screen. The parent holds it so that Back leaves one step at a time. */
  full: boolean; onFull: (full: boolean) => void;
  onLot: (lot: ProduceLot) => void; onClose: () => void; onOffer: (lot: ProduceLot) => void; onSeeAll: (lot: ProduceLot) => void;
  saved: { ids: string[]; ready: boolean; toggle: (id: string) => void };
};

/** Tap a lot for a floating card, swipe for the next lot, scroll the card or tap its photo for the full screen. */
export function LotPreview(props: LotPreviewProps) {
  const { lot, reduceMotion, full, onFull, onClose } = props;
  return <Modal visible={Boolean(lot)} transparent statusBarTranslucent animationType={reduceMotion ? 'none' : 'fade'} onRequestClose={() => full ? onFull(false) : onClose()}>
    {lot && <Preview {...props} lot={lot} />}
  </Modal>;
}

function Preview({ locale, reduceMotion, lots, lot, full, onFull, onLot, onClose, onOffer, onSeeAll, saved }: LotPreviewProps & { lot: ProduceLot }) {
  const styles = useThemedStyles(createStyles, locale), copy = marketCopy[locale];
  const window = useWindowDimensions(), insets = useSafeAreaInsets();
  const width = Math.min(window.width, 480), side = width < 350 ? 14 : 18, cardWidth = width - side * 2;
  const short = window.height < 560, top = insets.top + 32, bottom = insets.bottom + (short ? 16 : 92);
  const [start] = useState(() => Math.max(0, lots.findIndex(item => item.id === lot.id)));
  const index = Math.max(0, lots.findIndex(item => item.id === lot.id));
  const pager = useRef<FlatList<ProduceLot>>(null), thumbs = useRef<ScrollView>(null), fullScroll = useRef<ScrollView>(null);
  const grow = useRef(new Animated.Value(full ? 1 : 0)).current;
  const [mounted, setMounted] = useState(full), fullY = useRef(0);

  useEffect(() => {
    if (full) setMounted(true); else fullY.current = 0;
    const move = Animated.timing(grow, { toValue: full ? 1 : 0, duration: reduceMotion ? 0 : motion.sheetOpen, easing: Easing.out(Easing.cubic), useNativeDriver: false });
    move.start(({ finished }) => { if (finished && !full) setMounted(false); });
    return () => move.stop();
  }, [full, grow, reduceMotion]);
  useEffect(() => { thumbs.current?.scrollTo({ x: index * 58, animated: !reduceMotion }); }, [index, width, reduceMotion]);

  const go = (next: ProduceLot) => { onLot(next); pager.current?.scrollToIndex({ index: lots.findIndex(item => item.id === next.id), animated: !full && !reduceMotion }); };
  const edge = (from: number) => grow.interpolate({ inputRange: [0, 1], outputRange: [from, 0] });
  const body = (item: ProduceLot, isFull: boolean) => <LotBody lot={item} lots={lots} locale={locale} full={isFull} height={isFull ? Math.min(window.height * 0.44, width) : Math.min((window.height - top - bottom) * 0.44, cardWidth * 0.8)}
    top={isFull ? insets.top : 0} saved={saved.ids.includes(item.id)} saveReady={saved.ready} onSave={() => saved.toggle(item.id)}
    onDown={() => isFull ? onFull(false) : onClose()} onGrow={() => onFull(true)} onGo={go} onOffer={() => onOffer(item)} onSeeAll={() => onSeeAll(item)}
    scrollRef={isFull ? fullScroll : undefined}
    onScroll={y => { if (isFull) fullY.current = y; else if (item.id === lot.id && y > 6) { if (!full) onFull(true); if (y > fullY.current) fullScroll.current?.scrollTo({ y, animated: false }); } }} bottom={isFull ? insets.bottom : 0} />;

  return <View style={styles.shade} testID="lot-preview-sheet" accessibilityViewIsModal>
    <Pressable style={styles.fill} onPress={onClose} accessibilityRole="button" accessibilityLabel={copy.cancel} />
    <View pointerEvents="box-none" style={[styles.phone, { width }]}>
      <View pointerEvents={full ? 'none' : 'box-none'} aria-hidden={full} importantForAccessibility={full ? 'no-hide-descendants' : 'auto'} style={[styles.flex, { paddingTop: top, paddingBottom: bottom }]}>
        <FlatList ref={pager} testID="lot-preview-pager" horizontal data={lots} keyExtractor={item => item.id} showsHorizontalScrollIndicator={false}
          style={[styles.flex, webSnap({ scrollSnapType: 'x mandatory', scrollPaddingLeft: side })]} contentContainerStyle={{ paddingHorizontal: side, gap }}
          snapToInterval={cardWidth + gap} decelerationRate="fast" disableIntervalMomentum initialScrollIndex={start} windowSize={3} initialNumToRender={3}
          getItemLayout={(_, i) => ({ length: cardWidth + gap, offset: (cardWidth + gap) * i, index: i })} scrollEventThrottle={32}
          onScroll={event => { const at = Math.round(event.nativeEvent.contentOffset.x / (cardWidth + gap)), next = lots[at]; if (!full && next && next.id !== lot.id) onLot(next); }}
          extraData={[lot.id, saved.ids, full]}
          renderItem={({ item }) => <View style={[styles.card, { width: cardWidth }, webSnap({ scrollSnapAlign: 'start', scrollSnapStop: 'always' })]}
            aria-hidden={item.id !== lot.id} importantForAccessibility={item.id === lot.id ? 'auto' : 'no-hide-descendants'}>{body(item, false)}</View>} />
      </View>
      {!short && !full && <ScrollView ref={thumbs} testID="lot-preview-thumbs" horizontal showsHorizontalScrollIndicator={false} style={[styles.thumbs, { bottom: insets.bottom + 8 }]}
        contentContainerStyle={{ paddingHorizontal: width / 2 - 30, alignItems: 'center', gap: 10 }}>
        {lots.map(item => <Pressable key={item.id} accessibilityRole="button" accessibilityLabel={marketProduceName(item.id, item.title, locale)} accessibilityState={{ selected: item.id === lot.id }}
          onPress={() => go(item)}><LotPhoto source={item.image} label="" missingLabel="" style={[styles.thumb, item.id === lot.id && styles.thumbOn]} /></Pressable>)}
      </ScrollView>}
      {mounted && <Animated.View testID="lot-preview-full" style={[styles.full, { top: edge(top), bottom: edge(bottom), left: edge(side), right: edge(side), borderRadius: edge(20) }]}>{body(lot, true)}</Animated.View>}
    </View>
  </View>;
}

function LotBody({ lot, lots, locale, full, height, top, bottom, saved, saveReady, onSave, onDown, onGrow, onGo, onOffer, onSeeAll, onScroll, scrollRef }: {
  lot: ProduceLot; lots: ProduceLot[]; locale: Locale; full: boolean; height: number; top: number; bottom: number;
  saved: boolean; saveReady: boolean; onSave: () => void; onDown: () => void; onGrow: () => void; onGo: (lot: ProduceLot) => void;
  onOffer: () => void; onSeeAll: () => void; onScroll: (y: number) => void; scrollRef?: React.RefObject<ScrollView | null>;
}) {
  const styles = useThemedStyles(createStyles, locale), { colors, textSize } = useTheme(), copy = marketCopy[locale], fonts = languageFonts(locale, Platform.OS === 'web');
  const scale = textSize === 'system', strong = { fontFamily: fonts.strong }, regular = { fontFamily: fonts.regular }, unit = lot.unit ?? 'kg';
  const t = (en: string, ta: string, hi: string) => locale === 'ta' ? ta : locale === 'hi' ? hi : en;
  const name = (item: ProduceLot) => marketProduceName(item.id, item.title, locale);
  const key = cropOf(lot), crop = cropName(key, locale), variety = varietyOf(lot), photos = lot.images?.length ?? 1;
  const same = useMemo(() => lots.filter(item => cropOf(item) === key), [lots, key]);
  const step = unit === 'box' ? 5 : 50, minimum = Math.min(lot.availableKg, step);
  const offset = useRef(0), down = useRef(onDown); down.current = onDown;
  // Pulling the photo down goes back a step. Sideways swipes stay with the pager or the photo gallery.
  const pull = useRef(PanResponder.create({
    onMoveShouldSetPanResponderCapture: (_, g) => offset.current <= 0 && g.dy > 6 && g.dy > Math.abs(g.dx) * 1.3,
    onPanResponderRelease: (_, g) => { if (g.dy > 60) down.current(); },
  })).current;
  const facts: [string, string][] = [[marketQuantity(lot.availableKg, unit, locale), copy.availableStock], [marketQuantity(minimum, unit, locale), t('Minimum', 'குறைந்தபட்சம்', 'न्यूनतम')]];
  const details = ([[copy.categoryLabel, categoryLabel(lot.category, locale)], [copy.varietyLabel, variety], [copy.gradeLabel, lot.grade || copy.gradeUnspecified],
    [copy.harvestDateLabel, lot.harvestDate], [copy.qualityLabel, lot.quality], [t('Lot ID', 'லாட் ஐடி', 'लॉट आईडी'), lot.growerCode.replace(/^Grower /, '')]] as const).filter(([, value]) => value?.trim());

  return <View style={styles.flex}>
    <ScrollView ref={scrollRef} style={styles.flex} showsVerticalScrollIndicator={false} scrollEventThrottle={16} nestedScrollEnabled
      onScroll={event => { offset.current = event.nativeEvent.contentOffset.y; onScroll(offset.current); }}>
      <View {...pull.panHandlers} style={{ height: height + top }}>
        {full ? <LotGallery key={lot.id} images={lot.images} fallback={lot.image} height={height + top} resizeMode="cover" style={styles.gallery} label={name(lot)} missingLabel={copy.photoUnavailable}
          previousLabel={copy.previousPhoto} nextLabel={copy.nextPhoto} galleryTestID="buyer-lot-preview-gallery" />
          : <Pressable testID="lot-preview-grow" accessibilityRole="button" accessibilityLabel={`${name(lot)}, ${copy.moreDetails}`} onPress={onGrow} style={styles.flex}>
            <LotPhoto source={lot.image} style={styles.photo} label={name(lot)} missingLabel={copy.photoUnavailable} />
            {photos > 1 && <View style={styles.dots}>{Array.from({ length: photos }, (_, i) => <View key={i} style={[styles.dot, i === 0 && styles.dotOn]} />)}</View>}
          </Pressable>}
      </View>
      <View style={styles.content}>
        <View style={styles.between}>
          <Pressable testID="lot-preview-see-all" accessibilityRole="button" onPress={onSeeAll} style={styles.seeAll}>
            <Text allowFontScaling={scale} style={[styles.link, strong]}>{t(`See all ${crop.toLowerCase()} lots`, `${crop} அனைத்தும்`, `सभी ${crop}`)}</Text><MarketLineIcon name="chevron-right" size={14} color={colors.primary} />
          </Pressable>
          <Rating lot={lot} locale={locale} />
        </View>
        <Text allowFontScaling={scale} accessibilityRole="header" style={[styles.name, productNameFont(name(lot))]}>{name(lot)}</Text>
        {(variety || lot.grade) && <View style={styles.tags}>{[variety, lot.grade && (lot.grade.length < 3 ? `${copy.gradeLabel} ${lot.grade}` : lot.grade)].filter(Boolean).map(tag => <Text key={tag} allowFontScaling={scale} style={[styles.tag, regular]}>{tag}</Text>)}</View>}
        <View testID="buyer-lot-preview-attributes" style={styles.facts}>{facts.map(([value, label]) => <View key={label} style={styles.fact}>
          <Text allowFontScaling={scale} style={[styles.factValue, strong]}>{value}</Text><Text allowFontScaling={scale} style={[styles.small, regular]}>{label}</Text></View>)}</View>
        {same.length > 1 && <View style={styles.block}>
          <Text allowFontScaling={scale} style={[styles.heading, strong]}>{t(`Compare ${crop.toLowerCase()} lots`, `${crop} ஒப்பிடுங்கள்`, `${crop} की तुलना`)}</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.compareBleed} contentContainerStyle={styles.compare}>
            {same.map(item => <Pressable key={item.id} testID={`lot-compare-${item.id}`} accessibilityRole="button" accessibilityState={{ selected: item.id === lot.id }}
              accessibilityLabel={`${name(item)}, ${marketPrice(item.askingRate, item.unit ?? 'kg', locale)}`} onPress={() => onGo(item)} style={[styles.option, item.id === lot.id && styles.optionOn]}>
              <LotPhoto source={item.image} style={styles.optionPhoto} label="" missingLabel="" />
              <Text allowFontScaling={scale} style={[styles.optionPrice, strong]}>{marketPrice(item.askingRate, item.unit ?? 'kg', locale)}</Text>
              <Text allowFontScaling={scale} style={[styles.small, regular]}>{marketQuantity(item.availableKg, item.unit ?? 'kg', locale)}</Text>
              <Rating lot={item} locale={locale} />
            </Pressable>)}
          </ScrollView>
        </View>}
        <View style={styles.block}>
          <Text allowFontScaling={scale} style={[styles.heading, strong]}>{copy.produceDetails}</Text>
          {details.map(([label, value]) => <View key={label} style={styles.detail}><Text allowFontScaling={scale} style={[styles.detailLabel, regular]}>{label}</Text><Text allowFontScaling={scale} style={[styles.detailValue, strong]}>{value}</Text></View>)}
        </View>
        <View style={styles.block}>
          <Text allowFontScaling={scale} style={[styles.heading, strong]}>{t('Grower', 'விவசாயி', 'उत्पादक')}</Text>
          <GrowerCard lot={lot} locale={locale} />
          <Text allowFontScaling={scale} style={[styles.small, regular]}>{copy.privacyNote}</Text>
        </View>
      </View>
    </ScrollView>
    <View pointerEvents="box-none" style={[styles.buttons, { top: top + 2 }]}>
      <Pressable testID="lot-preview-down" accessibilityRole="button" accessibilityLabel={full ? copy.back : copy.cancel} onPress={onDown} style={styles.round}><View style={styles.roundFace}><MarketLineIcon name="chevron-down" size={18} color={colors.primary} /></View></Pressable>
      <Pressable testID="lot-preview-save" accessibilityRole="button" accessibilityLabel={saved ? copy.removeSavedLot : copy.saveLot} accessibilityState={{ selected: saved, disabled: !saveReady }} disabled={!saveReady} onPress={onSave} style={styles.round}>
        <View style={styles.roundFace}><MarketLineIcon name={saved ? 'bookmark-check' : 'bookmark'} size={18} color={colors.primary} /></View></Pressable>
    </View>
    <View style={[styles.bar, { paddingBottom: 10 + bottom }]}>
      <View style={styles.flex}><Text allowFontScaling={scale} style={[styles.small, regular]}>{marketQuantity(lot.availableKg, unit, locale)}</Text><Text allowFontScaling={scale} style={[styles.price, strong]}>{marketPrice(lot.askingRate, unit, locale)}</Text></View>
      <Pressable testID="lot-preview-offer" accessibilityRole="button" onPress={onOffer} style={({ pressed }) => [styles.offer, pressed && styles.offerPressed]}><Text allowFontScaling={scale} style={[styles.offerText, strong]}>{copy.makeOffer}</Text></Pressable>
    </View>
  </View>;
}

const createStyles = (colors: ThemeColors) => ({
  flex: { flex: 1, minWidth: 0 } as const,
  fill: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 } as const,
  shade: { flex: 1, alignItems: 'center', backgroundColor: 'rgba(10,20,14,0.66)' } as const,
  phone: { flex: 1, overflow: 'hidden' } as const,
  card: { height: '100%', borderRadius: 20, overflow: 'hidden', backgroundColor: colors.canvas } as const,
  full: { position: 'absolute', overflow: 'hidden', backgroundColor: colors.canvas } as const,
  thumbs: { position: 'absolute', left: 0, right: 0, height: 72 } as const,
  thumb: { width: 48, height: 48, borderRadius: 24, overflow: 'hidden', opacity: 0.85 } as const,
  thumbOn: { width: 60, height: 60, borderRadius: 30, borderWidth: 3, borderColor: '#FFFFFF', opacity: 1 } as const,
  gallery: { borderRadius: 0, borderWidth: 0 } as const,
  photo: { width: '100%', height: '100%' } as const,
  dots: { position: 'absolute', left: 0, right: 0, bottom: 10, flexDirection: 'row', justifyContent: 'center', gap: 5 } as const,
  dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: 'rgba(255,255,255,0.6)' } as const,
  dotOn: { width: 14, backgroundColor: '#FFFFFF' } as const,
  content: { padding: 14, paddingTop: 4, gap: 10 } as const,
  between: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', columnGap: 8 } as const,
  seeAll: { minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: 2 } as const,
  link: { fontSize: 13, lineHeight: 18, color: colors.primary } as const,
  name: { fontSize: 17, lineHeight: 24, color: colors.text, marginTop: -12 } as const,
  tags: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 } as const,
  tag: { fontSize: 12, lineHeight: 18, color: colors.primary, backgroundColor: colors.primarySoft, borderRadius: 8, overflow: 'hidden', paddingHorizontal: 8, paddingVertical: 2 } as const,
  facts: { flexDirection: 'row', gap: 20 } as const,
  fact: { flexShrink: 1 } as const,
  factValue: { fontSize: 14, lineHeight: 20, color: colors.text } as const,
  small: { fontSize: 12, lineHeight: 18, color: colors.secondary } as const,
  block: { gap: 6, paddingTop: 6 } as const,
  heading: { fontSize: 14, lineHeight: 20, color: colors.text } as const,
  compareBleed: { marginHorizontal: -14 } as const,
  compare: { gap: 8, paddingHorizontal: 14 } as const,
  option: { width: 112, padding: 8, borderRadius: radius.panel, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface } as const,
  optionOn: { borderColor: colors.primary, borderWidth: 2, padding: 7 } as const,
  optionPhoto: { width: '100%', height: 72, borderRadius: 10, overflow: 'hidden', marginBottom: 6 } as const,
  optionPrice: { fontSize: 14, lineHeight: 20, color: colors.primary } as const,
  detail: { flexDirection: 'row', justifyContent: 'space-between', gap: 12, paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: colors.border } as const,
  detailLabel: { fontSize: 13, lineHeight: 20, color: colors.secondary, flexShrink: 1 } as const,
  detailValue: { fontSize: 13, lineHeight: 20, color: colors.text, flexShrink: 1, textAlign: 'right' } as const,
  buttons: { position: 'absolute', left: 2, right: 2, flexDirection: 'row', justifyContent: 'space-between' } as const,
  round: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center' } as const,
  roundFace: { width: 36, height: 36, borderRadius: 18, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center' } as const,
  bar: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 14, paddingTop: 10, borderTopWidth: 1, borderTopColor: colors.border, backgroundColor: colors.surface } as const,
  price: { fontSize: 18, lineHeight: 24, color: colors.primary } as const,
  offer: { minHeight: 48, borderRadius: radius.control, paddingHorizontal: 20, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.action } as const,
  offerPressed: { backgroundColor: colors.actionPressed } as const,
  offerText: { fontSize: 15, lineHeight: 20, color: colors.onAction } as const,
});
