import { Platform, Pressable, ScrollView, Text, View } from 'react-native';
import { languageFonts, type Locale } from '../onboarding/copy';
import { useTextScale, useTheme, useThemedStyles } from '../ui/theme';
import { radius, type ThemeColors } from '../ui/tokens';
import type { BuyerBid, ProduceLot } from './buyer-data';
import type { ProduceCategory } from './category';
import { marketCopy } from './copy';
import { cropName, cropsInMarket, cropOf } from './crops';
import { LotPhoto } from './LotPhoto';
import { MarketLineIcon } from './MarketLineIcon';
import { productNameFont } from './MarketLotCard';
import { PriceGap } from './PriceGap';
import { marketPrice, marketProduceName, marketQuantity } from './presentation';

const money = (value: number) => `₹${Math.round(value).toLocaleString('en-IN')}`;

/** Buyer Home: the bid that needs an answer, then crops and lots, then the account step and past deals. */
export function BuyerHome({ locale, lots, attention, timeLeft, attentionCount, waitingCount, deals, dealCount, dealValue, verifyStep,
  onReply, onBids, onCrop, onLot, onMarket, onVerify, onDeals, onDeal }: {
  locale: Locale; lots: ProduceLot[];
  /** The grower's counter-offer to answer first, if there is one. */
  attention?: BuyerBid; timeLeft?: string; attentionCount: number; waitingCount: number;
  deals: BuyerBid[]; dealCount: number; dealValue: number;
  /** 2 or 3 while the profile is unfinished. */
  verifyStep?: 2 | 3;
  onReply: (bid: BuyerBid) => void; onBids: () => void; onCrop: (crop: string, category: ProduceCategory) => void;
  onLot: (lot: ProduceLot, among: ProduceLot[]) => void; onMarket: () => void; onVerify: () => void; onDeals: () => void; onDeal: (bid: BuyerBid) => void;
}) {
  const styles = useThemedStyles(createStyles, locale), { colors, textSize } = useTheme(), bigText = useTextScale() > 1.3;
  const copy = marketCopy[locale], fonts = languageFonts(locale, Platform.OS === 'web'), scale = textSize === 'system';
  const strong = { fontFamily: fonts.strong }, regular = { fontFamily: fonts.regular };
  const t = (en: string, ta: string, hi: string) => locale === 'ta' ? ta : locale === 'hi' ? hi : en;
  const nameOf = (item: BuyerBid) => marketProduceName(item.lotId, item.title, locale);
  const crops = cropsInMarket(lots, new Date().getMonth());
  const seen = new Set<string>(), fresh = [...lots.filter(lot => { const crop = cropOf(lot); return !seen.has(crop) && seen.add(crop); })].slice(0, 8);
  const arrow = <MarketLineIcon name="chevron-right" size={18} color={colors.primary} />;
  const waiting = waitingCount === 0 ? '' : t(
    attention ? `${waitingCount} more ${waitingCount === 1 ? 'bid waits' : 'bids wait'} for the grower` : `${waitingCount} ${waitingCount === 1 ? 'bid waits' : 'bids wait'} for the grower`,
    `${waitingCount} ஏலம் விவசாயியின் பதிலுக்குக் காத்திருக்கிறது`, `${waitingCount} ${waitingCount === 1 ? 'बोली' : 'बोलियाँ'} उत्पादक के जवाब के इंतज़ार में`);
  const waitingRow = <Pressable testID="dashboard-active-bids" accessibilityRole="button" accessibilityHint={copy.myBids} onPress={onBids}
    style={({ pressed }) => [styles.waiting, !attention && styles.card, pressed && styles.pressed]}>
    <Text allowFontScaling={scale} style={[styles.rowText, strong]}>{waiting}</Text>{arrow}
  </Pressable>;
  const asked = attention?.counterPrice ?? attention?.offerPrice ?? 0, unit = attention?.unit ?? 'kg';

  return <View style={styles.page}>
    {attention ? <View style={styles.block}>
      <Text testID="dashboard-priority-label" allowFontScaling={scale} accessibilityRole="header" aria-level={1} style={[styles.title, strong]}>
        {attentionCount > 1 ? t(`${attentionCount} growers want your reply`, `${attentionCount} விவசாயிகள் பதிலுக்குக் காத்திருக்கிறார்கள்`, `${attentionCount} उत्पादक आपके जवाब के इंतज़ार में`)
          : t('A grower wants your reply', 'ஒரு விவசாயி உங்கள் பதிலுக்குக் காத்திருக்கிறார்', 'एक उत्पादक को आपका जवाब चाहिए')}
      </Text>
      <View style={[styles.card, styles.clip]}>
        <View style={[styles.hero, bigText && styles.heroBig]}>
          <LotPhoto source={attention.image} style={styles.heroPhoto} label={nameOf(attention)} missingLabel={copy.photoUnavailable} />
          {!!timeLeft && <View style={styles.time}><MarketLineIcon name="clock" size={14} color={colors.primary} /><Text allowFontScaling={scale} style={[styles.timeText, strong]}>{`${timeLeft} ${copy.timeLeft}`}</Text></View>}
          <View style={styles.heroCopy}>
            <Text testID="dashboard-priority-title" allowFontScaling={scale} style={[styles.heroName, productNameFont(nameOf(attention))]}>{nameOf(attention)}</Text>
            <Text allowFontScaling={scale} style={[styles.heroFacts, regular]}>{`${marketQuantity(attention.quantityKg, unit, locale)}, ${money(asked * attention.quantityKg)} ${t('in total', 'மொத்தம்', 'कुल')}`}</Text>
          </View>
        </View>
        <View style={styles.offer}>
          <PriceGap locale={locale} from={[t('You offered', 'உங்கள் ஏலம்', 'आपकी बोली'), `₹${attention.offerPrice}`]} to={[t('Grower asks', 'கேட்பது', 'उत्पादक की दर'), `₹${asked}`]}
            apart={t(`₹${Math.abs(asked - attention.offerPrice)} apart`, `₹${Math.abs(asked - attention.offerPrice)} வித்தியாசம்`, `₹${Math.abs(asked - attention.offerPrice)} का अंतर`)} />
          <Pressable testID="dashboard-priority-counter" accessibilityRole="button" accessibilityLabel={Platform.OS === 'web' ? undefined : `${t('Reply to grower', 'விவசாயிக்குப் பதிலளி', 'उत्पादक को जवाब दें')}, ${nameOf(attention)}`}
            onPress={() => onReply(attention)} style={({ pressed }) => [styles.action, pressed && styles.actionPressed]}>
            <Text allowFontScaling={scale} style={[styles.actionText, strong]}>{t('Reply to grower', 'விவசாயிக்குப் பதிலளி', 'उत्पादक को जवाब दें')}</Text>
          </Pressable>
        </View>
        {waitingCount > 0 && waitingRow}
      </View>
    </View> : waitingCount > 0 && waitingRow}

    {crops.length > 0 && <View style={styles.block}>
      <Text allowFontScaling={scale} accessibilityRole="header" aria-level={2} style={[styles.heading, strong]}>{t('Shop by crop', 'பயிர் வாரியாக வாங்கு', 'फसल के हिसाब से खरीदें')}</Text>
      <ScrollView testID="dashboard-crops" horizontal showsHorizontalScrollIndicator={false} style={styles.bleed} contentContainerStyle={styles.crops}>
        {crops.map(entry => <Pressable key={entry.key} testID={`dashboard-crop-${entry.key}`} accessibilityRole="button" style={({ pressed }) => [styles.crop, pressed && styles.pressed]}
          onPress={() => onCrop(entry.key, lots.find(lot => cropOf(lot) === entry.key)!.category)}>
          <LotPhoto source={entry.image} style={styles.cropPhoto} label="" missingLabel="" />
          <Text allowFontScaling={scale} style={[styles.cropName, strong]}>{cropName(entry.key, locale)}</Text>
        </Pressable>)}
      </ScrollView>
    </View>}

    <View style={styles.block}>
      <View style={styles.headRow}>
        <Text allowFontScaling={scale} accessibilityRole="header" aria-level={2} style={[styles.heading, strong]}>{t('In the market now', 'இப்போது சந்தையில்', 'अभी बाज़ार में')}</Text>
        <Pressable testID="dashboard-browse" accessibilityRole="button" accessibilityLabel={copy.browseMarket} onPress={onMarket} style={({ pressed }) => [styles.link, pressed && styles.pressed]}>
          <Text allowFontScaling={scale} style={[styles.linkText, strong]}>{lots.length ? t(`See all ${lots.length}`, `அனைத்தும் ${lots.length}`, `सभी ${lots.length} देखें`) : copy.browseMarket}</Text>
        </Pressable>
      </View>
      {fresh.length > 0 ? <ScrollView testID="dashboard-lots" horizontal showsHorizontalScrollIndicator={false} style={styles.bleed} contentContainerStyle={styles.lots}>
        {fresh.map(lot => { const title = marketProduceName(lot.id, lot.title, locale); return <Pressable key={lot.id} testID={`dashboard-lot-${lot.id}`} accessibilityRole="button" accessibilityHint={copy.lotDetails}
          style={({ pressed }) => [styles.lot, pressed && styles.pressed]} onPress={() => onLot(lot, fresh)}>
          <View style={styles.lotFrame}><LotPhoto source={lot.image} style={styles.fill} label={title} missingLabel={copy.photoUnavailable} /></View>
          <Text allowFontScaling={scale} style={[styles.lotName, productNameFont(title)]}>{title}</Text>
          <View style={styles.lotLine}>
            <Text allowFontScaling={scale} style={[styles.lotPrice, strong]}>{marketPrice(lot.askingRate, lot.unit ?? 'kg', locale)}</Text>
            <Text allowFontScaling={scale} style={[styles.small, regular]}>{marketQuantity(lot.availableKg, lot.unit ?? 'kg', locale)}</Text>
          </View>
        </Pressable>; })}
      </ScrollView> : <Text allowFontScaling={scale} style={[styles.small, regular]}>{t('No lots yet. New lots show here.', 'இன்னும் சரக்கு இல்லை. புதியவை இங்கே தோன்றும்.', 'अभी कोई खेप नहीं। नई खेप यहाँ दिखेगी।')}</Text>}
    </View>

    {verifyStep && <Pressable testID="dashboard-profile-next" accessibilityRole="button" onPress={onVerify} style={({ pressed }) => [styles.card, styles.verify, pressed && styles.pressed]}>
      <MarketLineIcon name="shield" size={22} color={colors.primary} />
      <View testID="dashboard-profile-progress" style={styles.flex}>
        <Text allowFontScaling={scale} style={[styles.rowText, strong]}>{verifyStep === 2 ? t('Verify your business to send offers', 'விலை கூற வணிகத்தைச் சரிபார்க்கவும்', 'बोली देने के लिए व्यवसाय सत्यापित करें')
          : t('Verify your identity to finish', 'முடிக்க அடையாளத்தைச் சரிபார்க்கவும்', 'पूरा करने के लिए पहचान सत्यापित करें')}</Text>
        <View testID="profile-progress" style={styles.steps} accessibilityRole="progressbar" aria-valuemin={0} aria-valuemax={3} aria-valuenow={verifyStep - 1} accessibilityLabel={t(`Step ${verifyStep} of 3`, `3 படிகளில் ${verifyStep}வது படி`, `3 में से चरण ${verifyStep}`)}>
          {[1, 2, 3].map(step => <View key={step} testID="progress-step" style={[styles.step, step <= verifyStep && styles.stepNow, step < verifyStep && styles.stepDone]} />)}
          <Text allowFontScaling={scale} style={[styles.small, regular]}>{t(`Step ${verifyStep} of 3`, `3 படிகளில் ${verifyStep}வது படி`, `3 में से चरण ${verifyStep}`)}</Text>
        </View>
      </View>
      {arrow}
    </Pressable>}

    {deals.length > 0 && <View testID="dashboard-deal-summary">
      <Pressable testID="dashboard-accepted-deals" accessibilityRole="button" accessibilityLabel={Platform.OS === 'web' ? undefined : `${copy.recordedDeals} ${dealCount}, ${money(dealValue)}`} onPress={onDeals} style={({ pressed }) => [styles.headRow, pressed && styles.pressed]}>
        <Text allowFontScaling={scale} style={[styles.heading, strong]}>{t('Your deals', 'உங்கள் ஒப்பந்தங்கள்', 'आपके सौदे')}</Text>
        <Text testID="dashboard-deal-value" allowFontScaling={scale} style={styles.total}>{money(dealValue)}</Text>
      </Pressable>
      <View>{deals.map((deal, index) => <Pressable key={deal.id} testID={`dashboard-deal-${deal.id}`} accessibilityRole="button" accessibilityHint={copy.viewDealBtn} onPress={() => onDeal(deal)}
        style={({ pressed }) => [styles.deal, index > 0 && styles.dealLine, pressed && styles.pressed]}>
        <LotPhoto source={deal.image} style={styles.dealPhoto} label="" missingLabel="" />
        <View style={styles.flex}>
          <Text allowFontScaling={scale} style={[styles.rowText, productNameFont(nameOf(deal))]}>{nameOf(deal)}</Text>
          <Text allowFontScaling={scale} style={[styles.small, regular]}>{`${marketQuantity(deal.quantityKg, deal.unit ?? 'kg', locale)}, ${marketPrice(deal.offerPrice, deal.unit ?? 'kg', locale)}`}</Text>
        </View>
        <Text allowFontScaling={scale} style={styles.dealTotal}>{money(deal.offerPrice * deal.quantityKg)}</Text>
      </Pressable>)}</View>
    </View>}
  </View>;
}

const createStyles = (colors: ThemeColors) => ({
  flex: { flex: 1, minWidth: 0 } as const, fill: { width: '100%', height: '100%' } as const, pressed: { opacity: 0.8 } as const, clip: { overflow: 'hidden' } as const,
  page: { gap: 28, paddingTop: 8, paddingBottom: 8 } as const, block: { gap: 12 } as const,
  title: { fontSize: 22, lineHeight: 29, color: colors.text } as const,
  heading: { fontSize: 18, lineHeight: 25, color: colors.text, flexShrink: 1 } as const,
  headRow: { minHeight: 48, marginVertical: -6, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', columnGap: 12 } as const,
  card: { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: radius.panel } as const,
  hero: { width: '100%', aspectRatio: 1.58, maxHeight: 340, overflow: 'hidden', justifyContent: 'flex-end', backgroundColor: colors.primarySoft } as const, heroBig: { aspectRatio: 1.1 } as const,
  // Taller than its frame: the crop keeps the produce and drops the foot of the crate.
  heroPhoto: { position: 'absolute', top: '-12%', left: 0, width: '100%', height: '145%' } as const,
  time: { position: 'absolute', top: 12, left: 12, flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 10, paddingVertical: 4, borderRadius: radius.pill, backgroundColor: colors.surface } as const,
  timeText: { fontSize: 12, lineHeight: 18, color: colors.text } as const,
  heroCopy: { paddingHorizontal: 14, paddingVertical: 10, backgroundColor: 'rgba(13,49,36,0.78)' } as const,
  heroName: { fontSize: 18, lineHeight: 25, color: '#FFFFFF' } as const, heroFacts: { fontSize: 13, lineHeight: 19, color: '#FFFFFF' } as const,
  offer: { padding: 14, gap: 14 } as const,
  action: { minHeight: 48, borderRadius: radius.control, backgroundColor: colors.action, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 16, paddingVertical: 10 } as const,
  actionPressed: { backgroundColor: colors.actionPressed } as const, actionText: { fontSize: 16, lineHeight: 22, color: colors.onAction, textAlign: 'center' } as const,
  waiting: { minHeight: 52, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, paddingHorizontal: 14, paddingVertical: 10, borderTopWidth: 1, borderColor: colors.border } as const,
  rowText: { flexShrink: 1, fontSize: 14, lineHeight: 20, color: colors.text } as const,
  small: { fontSize: 12, lineHeight: 18, color: colors.secondary } as const,
  bleed: { marginHorizontal: -16 } as const, crops: { paddingHorizontal: 16, gap: 8 } as const,
  crop: { width: 76, alignItems: 'center', gap: 6 } as const, cropPhoto: { width: 68, height: 68, borderRadius: 34, backgroundColor: colors.primarySoft } as const,
  cropName: { fontSize: 12, lineHeight: 17, color: colors.text, textAlign: 'center' } as const,
  link: { minHeight: 48, justifyContent: 'center' } as const, linkText: { fontSize: 14, lineHeight: 20, color: colors.primary } as const,
  lots: { paddingHorizontal: 16, gap: 12 } as const, lot: { width: 152 } as const,
  lotFrame: { width: 152, height: 136, borderRadius: radius.panel, overflow: 'hidden', backgroundColor: colors.primarySoft, marginBottom: 8 } as const,
  lotName: { fontSize: 14, lineHeight: 20, color: colors.text } as const,
  lotLine: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', justifyContent: 'space-between', columnGap: 8 } as const,
  lotPrice: { fontSize: 16, lineHeight: 23, color: colors.primary } as const,
  verify: { minHeight: 64, flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 14, paddingVertical: 10 } as const,
  steps: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 2 } as const, step: { width: 18, height: 4, borderRadius: 2, marginRight: 2, backgroundColor: colors.border } as const,
  stepNow: { backgroundColor: colors.mango } as const, stepDone: { backgroundColor: colors.primary } as const,
  total: { fontFamily: 'Manrope700', fontSize: 18, lineHeight: 25, color: colors.primary } as const,
  deal: { minHeight: 68, flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10 } as const, dealLine: { borderTopWidth: 1, borderColor: colors.border } as const,
  dealPhoto: { width: 48, height: 48, borderRadius: radius.control, backgroundColor: colors.primarySoft } as const,
  dealTotal: { fontFamily: 'Manrope700', fontSize: 15, lineHeight: 21, color: colors.primary } as const,
});
