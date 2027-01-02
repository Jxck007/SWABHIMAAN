import { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Easing, FlatList, KeyboardAvoidingView, Modal, PanResponder, Platform, Pressable, ScrollView, Text, View, useWindowDimensions, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { languageFonts, type Locale } from '../onboarding/copy';
import { useTheme, useThemedStyles } from '../ui/theme';
import { motion, radius, type ThemeColors } from '../ui/tokens';
import { BookmarkIcon } from './BookmarkIcon';
import { OfferFields, OfferFooter, useOfferForm, type OfferDraftText } from './BuyerModals';
import type { ProduceLot } from './buyer-data';
import { marketCopy } from './copy';
import { cropName, cropOf, varietyOf } from './crops';
import { LotGallery } from './LotGallery';
import { LotPhoto } from './LotPhoto';
import { MarketLineIcon } from './MarketLineIcon';
import { productNameFont } from './MarketLotCard';
import { marketPrice, marketProduceName, marketQuantity } from './presentation';
import { GrowerCard, Rating } from './Rating';
import { TopOffers } from './TopOffers';

const gap = 10;
const webSnap = (style: object) => Platform.OS === 'web' ? style as ViewStyle : undefined;

/** Offering from inside the lot page: the form opens in the page, not in a drawer. */
export type PageOffer = {
  drafts: Record<string, OfferDraftText>;
  onDraftChange: (lotId: string, next: OfferDraftText) => void;
  /** False when the parent has to step in first (a pass is needed, or an offer is already going). */
  start: (lot: ProduceLot) => boolean;
  onSubmit: (lot: ProduceLot, price: number, quantity: number) => void;
  verifyLabel?: string;
  onVerify: (lot: ProduceLot) => void;
};

export type LotPreviewProps = {
  /** Lot whose offer form should open with the page, once. */
  resumeOffer?: string | null; onResumed?: () => void;
  locale: Locale; reduceMotion: boolean;
  lots: ProduceLot[]; lot: ProduceLot | null;
  /** The card has grown to the full screen. The parent holds it so that Back leaves one step at a time. */
  full: boolean; onFull: (full: boolean) => void;
  onLot: (lot: ProduceLot) => void; onClose: () => void; offer: PageOffer; onSeeAll: (lot: ProduceLot) => void;
  saved: { ids: string[]; ready: boolean; toggle: (id: string) => void };
};

/** Tap a lot for a floating card, swipe for the next lot, scroll the card or tap its photo for the full screen. */
export function LotPreview(props: LotPreviewProps) {
  const { lot, reduceMotion, full, onFull, onClose } = props;
  // The lot whose offer is being typed. Back leaves the offer first, then the full page, then the carousel.
  const [offerFor, setOfferFor] = useState<string | null>(null);
  useEffect(() => { if (!lot || !full) setOfferFor(null); }, [lot, full]);
  // Back from verification: the offer the person was typing is open again.
  const { resumeOffer, onResumed } = props;
  useEffect(() => { if (resumeOffer && full && lot?.id === resumeOffer) { setOfferFor(resumeOffer); onResumed?.(); } }, [resumeOffer, full, lot, onResumed]);
  return <Modal visible={Boolean(lot)} transparent statusBarTranslucent animationType={reduceMotion ? 'none' : 'fade'} onRequestClose={() => offerFor ? setOfferFor(null) : full ? onFull(false) : onClose()}>
    {lot && <Preview {...props} lot={lot} offerFor={offerFor} setOfferFor={setOfferFor} />}
  </Modal>;
}

function Preview({ locale, reduceMotion, lots, lot, full, onFull, onLot, onClose, offer, onSeeAll, saved, offerFor, setOfferFor }: LotPreviewProps & { lot: ProduceLot; offerFor: string | null; setOfferFor: (id: string | null) => void }) {
  const styles = useThemedStyles(createStyles, locale), copy = marketCopy[locale];
  const window = useWindowDimensions(), insets = useSafeAreaInsets();
  const width = Math.min(window.width, 480), side = width < 350 ? 14 : 18, cardWidth = width - side * 2;
  const short = window.height < 560, top = insets.top + 32, bottom = insets.bottom + (short ? 16 : 92);
  const [start] = useState(() => Math.max(0, lots.findIndex(item => item.id === lot.id)));
  const index = Math.max(0, lots.findIndex(item => item.id === lot.id));
  const pager = useRef<FlatList<ProduceLot>>(null), thumbs = useRef<ScrollView>(null), fullScroll = useRef<ScrollView>(null);
  const grow = useRef(new Animated.Value(full ? 1 : 0)).current;
  const [mounted, setMounted] = useState(full), fullY = useRef(0);
  const photoAt = useRef<Record<string, number>>({});
  const startOffer = (item: ProduceLot) => {
    if (!offer.start(item)) return;
    setOfferFor(item.id);
    if (item.id !== lot.id) onLot(item);
    if (!full) onFull(true);
  };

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
    onDown={() => isFull ? onFull(false) : onClose()} onGrow={() => onFull(true)} onGo={go} onOffer={() => startOffer(item)}
    offer={offer} offerOpen={isFull && offerFor === item.id} onOfferCancel={() => setOfferFor(null)} photoAt={photoAt} reduceMotion={reduceMotion}
    onPull={dy => { if (!reduceMotion) grow.setValue(Math.max(0, 1 - dy / 320)); }}
    onPullEnd={back => { if (back) onFull(false); else Animated.timing(grow, { toValue: 1, duration: reduceMotion ? 0 : motion.sheetOpen, easing: Easing.out(Easing.cubic), useNativeDriver: false }).start(); }} onSeeAll={() => onSeeAll(item)}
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
          extraData={[lot.id, saved.ids, full, offer.drafts]}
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

function LotBody({ lot, lots, locale, full, height, top, bottom, saved, saveReady, onSave, onDown, onGrow, onGo, onOffer, onSeeAll, onScroll, scrollRef, offer, offerOpen, onOfferCancel, photoAt, reduceMotion, onPull, onPullEnd }: {
  lot: ProduceLot; lots: ProduceLot[]; locale: Locale; full: boolean; height: number; top: number; bottom: number;
  saved: boolean; saveReady: boolean; onSave: () => void; onDown: () => void; onGrow: () => void; onGo: (lot: ProduceLot) => void;
  onOffer: () => void; onSeeAll: () => void; onScroll: (y: number) => void; scrollRef?: React.RefObject<ScrollView | null>;
  offer: PageOffer; offerOpen: boolean; onOfferCancel: () => void; photoAt: React.MutableRefObject<Record<string, number>>; reduceMotion: boolean;
  onPull: (dy: number) => void; onPullEnd: (back: boolean) => void;
}) {
  const styles = useThemedStyles(createStyles, locale), { colors, textSize } = useTheme(), copy = marketCopy[locale], fonts = languageFonts(locale, Platform.OS === 'web');
  const scale = textSize === 'system', strong = { fontFamily: fonts.strong }, regular = { fontFamily: fonts.regular }, unit = lot.unit ?? 'kg';
  const t = (en: string, ta: string, hi: string) => locale === 'ta' ? ta : locale === 'hi' ? hi : en;
  const name = (item: ProduceLot) => marketProduceName(item.id, item.title, locale);
  const key = cropOf(lot), crop = cropName(key, locale), variety = varietyOf(lot), photos = lot.images?.length ?? 1;
  // Same crop first, then the rest of its category.
  const similar = useMemo(() => [...lots.filter(item => item.id !== lot.id && cropOf(item) === key),
    ...lots.filter(item => item.category === lot.category && cropOf(item) !== key)].slice(0, 8), [lots, lot.id, lot.category, key]);
  const step = unit === 'box' ? 5 : 50, minimum = Math.min(lot.availableKg, step);
  const form = useOfferForm(lot, { draft: offer.drafts[lot.id], onDraftChange: offer.onDraftChange, onSubmit: offer.onSubmit, verifyLabel: offer.verifyLabel, onVerify: offer.onVerify });
  const offset = useRef(0), live = useRef({ full, onDown, onPull, onPullEnd });
  live.current = { full, onDown, onPull, onPullEnd };
  // At the top of the page, pulling down goes back one step: full page to the swipe carousel, carousel to the list.
  // Sideways swipes stay with the pager or the photo gallery, and the page scrolls as usual once moved.
  const pull = useRef(PanResponder.create({
    onMoveShouldSetPanResponderCapture: (_, g) => offset.current <= 0 && g.dy > 8 && g.dy > Math.abs(g.dx) * 1.3,
    onPanResponderMove: (_, g) => { if (live.current.full) live.current.onPull(Math.max(0, g.dy)); },
    onPanResponderRelease: (_, g) => {
      if (live.current.full) live.current.onPullEnd(g.dy > 90);
      else if (g.dy > 60) live.current.onDown();
    },
    onPanResponderTerminate: () => { if (live.current.full) live.current.onPullEnd(false); },
    onPanResponderTerminationRequest: () => false,
  })).current;
  const facts: [string, string][] = [[marketPrice(lot.askingRate, unit, locale), t('Price', 'விலை', 'दर')], [marketQuantity(lot.availableKg, unit, locale), t('Stock', 'இருப்பு', 'स्टॉक')], [marketQuantity(minimum, unit, locale), t('Minimum', 'குறைந்தபட்சம்', 'न्यूनतम')]];
  // Only what the listing actually says; nothing is listed just to say it is missing.
  const details = ([[copy.varietyLabel, variety], [copy.gradeLabel, lot.grade],
    [copy.qualityLabel, lot.quality], [copy.harvestDateLabel, lot.harvestDate], [t('Packing', 'பொதி', 'पैकिंग'), lot.packaging],
    [t('Delivery or pickup', 'விநியோகம் அல்லது எடுத்தல்', 'डिलीवरी या पिकअप'), lot.fulfilment], [t('Last updated', 'கடைசியாகப் புதுப்பித்தது', 'आखिरी अपडेट'), lot.listedUpdatedAt],
    [t('Lot ID', 'லாட் ஐடி', 'लॉट आईडी'), lot.growerCode.replace(/^Grower /, '')]] as const).filter(([, value]) => value?.trim());

  // Making an offer shows the offer alone: which lot, what to type, then the price summary.
  if (offerOpen) return <KeyboardAvoidingView style={styles.flex} behavior="padding" enabled={Platform.OS !== 'web'}>
    <ScrollView style={styles.flex} keyboardShouldPersistTaps="handled" contentContainerStyle={[styles.offerPage, { paddingTop: top + 8 }]}>
      <View testID="lot-inline-offer" style={styles.offerHead}>
        <LotPhoto source={lot.image} style={styles.offerThumb} label="" missingLabel="" />
        <Text allowFontScaling={scale} accessibilityRole="header" style={[styles.flex, styles.heading, productNameFont(name(lot))]}>{name(lot)}</Text>
        <Pressable testID="lot-offer-cancel" accessibilityRole="button" onPress={onOfferCancel} style={styles.seeAll}><Text allowFontScaling={scale} style={[styles.link, strong]}>{copy.cancel}</Text></Pressable>
      </View>
      <OfferFields lot={lot} form={form} />
    </ScrollView>
    <View style={[styles.offerBar, { paddingBottom: bottom }]}><OfferFooter form={form} /></View>
  </KeyboardAvoidingView>;

  return <KeyboardAvoidingView style={styles.flex} behavior="padding" enabled={full && Platform.OS !== 'web'}>
    <View style={styles.flex} {...(full ? pull.panHandlers : {})}>
    <ScrollView ref={scrollRef} style={styles.flex} showsVerticalScrollIndicator={false} scrollEventThrottle={16} nestedScrollEnabled keyboardShouldPersistTaps="handled"
      onScroll={event => { offset.current = event.nativeEvent.contentOffset.y; onScroll(offset.current); }}>
      <View {...(full ? {} : pull.panHandlers)} style={{ height: height + top }}>
        {full ? <LotGallery key={lot.id} images={lot.images} fallback={lot.image} height={height + top} resizeMode="cover" style={styles.gallery}
          initialIndex={photoAt.current[lot.id]} onIndexChange={index => { photoAt.current[lot.id] = index; }} label={name(lot)} missingLabel={copy.photoUnavailable}
          previousLabel={copy.previousPhoto} nextLabel={copy.nextPhoto} galleryTestID="buyer-lot-preview-gallery" />
          : <Pressable testID="lot-preview-grow" accessibilityRole="button" accessibilityLabel={`${name(lot)}, ${copy.moreDetails}`} onPress={onGrow} style={styles.flex}>
            <LotPhoto source={lot.image} style={styles.photo} label={name(lot)} missingLabel={copy.photoUnavailable} />
            {photos > 1 && <View style={styles.dots}>{Array.from({ length: photos }, (_, i) => <View key={i} style={[styles.dot, i === 0 && styles.dotOn]} />)}</View>}
          </Pressable>}
      </View>
      <View style={styles.content}>
        <View style={styles.between}>
          <Pressable testID="lot-preview-see-all" accessibilityRole="button" onPress={onSeeAll} style={styles.seeAll}>
            <Text allowFontScaling={scale} style={[styles.link, strong]}>{t(`All ${crop.toLowerCase()} lots`, `${crop} அனைத்தும்`, `सभी ${crop}`)}</Text><MarketLineIcon name="chevron-right" size={14} color={colors.primary} />
          </Pressable>
          <Rating lot={lot} locale={locale} />
        </View>
        <Text allowFontScaling={scale} accessibilityRole="header" style={[styles.name, productNameFont(name(lot))]}>{name(lot)}</Text>
        {(variety || lot.grade) && <View style={styles.tags}>{[variety, lot.grade && (lot.grade.length < 3 ? `${copy.gradeLabel} ${lot.grade}` : lot.grade)].filter(Boolean).map(tag => <Text key={tag} allowFontScaling={scale} style={[styles.tag, regular]}>{tag}</Text>)}</View>}
        <View testID="buyer-lot-preview-attributes" style={styles.facts}>{facts.map(([value, label]) => <View key={label} style={styles.fact}>
          <Text allowFontScaling={scale} style={[styles.factValue, strong]}>{value}</Text><Text allowFontScaling={scale} style={[styles.small, regular]}>{label}</Text></View>)}</View>
        <TopOffers lot={lot} locale={locale} />
        <View style={styles.block}>
          <Text allowFontScaling={scale} accessibilityRole="header" style={[styles.heading, strong]}>{copy.produceDetails}</Text>
          {details.map(([label, value]) => <View key={label} style={styles.detail}><Text allowFontScaling={scale} style={[styles.detailLabel, regular]}>{label}</Text><Text allowFontScaling={scale} style={[styles.detailValue, strong]}>{value}</Text></View>)}
        </View>
        <View style={styles.block}>
                    <GrowerCard lot={lot} locale={locale} />
          {lot.sellerVerified && <Text allowFontScaling={scale} style={[styles.small, strong]}>{t('Verified grower', 'சரிபார்க்கப்பட்ட விவசாயி', 'सत्यापित उत्पादक')}</Text>}
        </View>
        {similar.length > 0 && <View testID="lot-similar" style={styles.block}>
          <Text allowFontScaling={scale} accessibilityRole="header" style={[styles.heading, strong]}>{t('You may also like', 'உங்களுக்குப் பிடிக்கலாம்', 'आपको ये भी पसंद आ सकते हैं')}</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.compareBleed} contentContainerStyle={styles.compare}>
            {similar.map(item => <Pressable key={item.id} testID={`lot-similar-${item.id}`} accessibilityRole="button"
              accessibilityLabel={`${name(item)}, ${marketPrice(item.askingRate, item.unit ?? 'kg', locale)}`} onPress={() => onGo(item)} style={styles.option}>
              <LotPhoto source={item.image} style={styles.optionPhoto} label="" missingLabel="" />
              <Text allowFontScaling={scale} numberOfLines={2} style={[styles.small, strong]}>{name(item)}</Text>
              <Text allowFontScaling={scale} style={[styles.optionPrice, strong]}>{marketPrice(item.askingRate, item.unit ?? 'kg', locale)}</Text>
              <Text allowFontScaling={scale} style={[styles.small, regular]}>{marketQuantity(item.availableKg, item.unit ?? 'kg', locale)}</Text>
              <Rating lot={item} locale={locale} />
            </Pressable>)}
          </ScrollView>
        </View>}
      </View>
    </ScrollView>
    </View>
    <View pointerEvents="box-none" style={[styles.buttons, { top: top + 2 }]}>
      <Pressable testID="lot-preview-down" accessibilityRole="button" accessibilityLabel={full ? copy.back : copy.cancel} onPress={onDown} style={styles.round}><View style={styles.roundFace}><MarketLineIcon name="chevron-down" size={18} color={colors.primary} /></View></Pressable>
      <Pressable testID="lot-preview-save" accessibilityRole="button" accessibilityLabel={saved ? copy.removeSavedLot : copy.saveLot} accessibilityState={{ selected: saved, disabled: !saveReady }} disabled={!saveReady} onPress={onSave} style={styles.round}>
        <View style={styles.roundFace}><BookmarkIcon saved={saved} size={18} color={colors.primary} /></View></Pressable>
    </View>
    <View style={[styles.bar, { paddingBottom: 10 + bottom }]}>
      <View style={styles.barPrice}><Text allowFontScaling={scale} style={[styles.price, strong]}>{marketPrice(lot.askingRate, unit, locale)}</Text></View>
      <Pressable testID="lot-preview-offer" accessibilityRole="button" onPress={onOffer} style={({ pressed }) => [styles.offer, pressed && styles.offerPressed]}><Text allowFontScaling={scale} style={[styles.offerText, strong]}>{copy.makeOffer}</Text></Pressable>
    </View>
  </KeyboardAvoidingView>;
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
  facts: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 20, rowGap: 8 } as const,
  fact: { flexShrink: 1 } as const,
  factValue: { fontSize: 22, lineHeight: 30, color: colors.text } as const,
  small: { fontSize: 12, lineHeight: 18, color: colors.secondary } as const,
  block: { gap: 6, paddingTop: 6 } as const,
  heading: { fontSize: 14, lineHeight: 20, color: colors.text } as const,
  compareBleed: { marginHorizontal: -14 } as const,
  compare: { gap: 8, paddingHorizontal: 14 } as const,
  option: { width: 112, padding: 8, borderRadius: radius.panel, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface } as const,
  optionPhoto: { width: '100%', height: 72, borderRadius: 10, overflow: 'hidden', marginBottom: 6 } as const,
  optionPrice: { fontSize: 14, lineHeight: 20, color: colors.primary } as const,
  detail: { flexDirection: 'row', justifyContent: 'space-between', gap: 12, paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: colors.border } as const,
  detailLabel: { fontSize: 13, lineHeight: 20, color: colors.secondary, flexShrink: 1 } as const,
  detailValue: { fontSize: 13, lineHeight: 20, color: colors.text, flexShrink: 1, textAlign: 'right' } as const,
  buttons: { position: 'absolute', left: 2, right: 2, flexDirection: 'row', justifyContent: 'space-between' } as const,
  round: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center' } as const,
  roundFace: { width: 36, height: 36, borderRadius: 18, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center' } as const,
  offerPage: { paddingHorizontal: 14, paddingBottom: 16, gap: 10 } as const,
  offerHead: { flexDirection: 'row', alignItems: 'center', gap: 10 } as const,
  offerThumb: { width: 48, height: 48, borderRadius: 10, overflow: 'hidden' } as const,
  offerBar: { gap: 8, paddingTop: 8, borderTopWidth: 1, borderTopColor: colors.border, backgroundColor: colors.surface } as const,
  barPrice: { flexGrow: 1 } as const,
  bar: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 12, paddingHorizontal: 14, paddingTop: 10, borderTopWidth: 1, borderTopColor: colors.border, backgroundColor: colors.surface } as const,
  price: { fontSize: 24, lineHeight: 32, color: colors.primary } as const,
  offer: { minHeight: 48, borderRadius: radius.control, paddingHorizontal: 20, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.action } as const,
  offerPressed: { backgroundColor: colors.actionPressed } as const,
  offerText: { fontSize: 15, lineHeight: 20, color: colors.onAction } as const,
});
