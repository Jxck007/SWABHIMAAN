import { useMemo } from 'react';
import { Keyboard, Platform, Pressable, ScrollView, SectionList, Text, View, useWindowDimensions } from 'react-native';
import { languageFonts, type Locale } from '../onboarding/copy';
import { useTextScale, useTheme, useThemedStyles } from '../ui/theme';
import { radius, type ThemeColors } from '../ui/tokens';
import type { ProduceLot } from './buyer-data';
import type { ProduceCategory } from './category';
import type { FilterChip } from './filter-chips';
import { categoryLabel, marketCopy } from './copy';
import { cropName, cropOf, cropsInMarket, groupByVariety, lotMatches, type CropEntry } from './crops';
import { LotPhoto } from './LotPhoto';
import { MarketLineIcon } from './MarketLineIcon';
import { MarketLotCard } from './MarketLotCard';
import { StateMascot } from '../brand/StateMascot';
import { marketProduceName } from './presentation';

export type MarketBrowseProps = {
  locale: Locale;
  /** Every lot that passes the filter sheet, in the order the buyer chose there. Its category is the open tab. */
  lots: ProduceLot[];
  category: ProduceCategory; onCategory: (category: ProduceCategory) => void;
  crop: string | null; onCrop: (crop: string | null) => void;
  query: string; onQuery: (query: string) => void;
  sortLabel: string; filtersActive: boolean; onReset: () => void; chips: FilterChip[]; onAdjust: () => void;
  saved: { ids: string[]; ready: boolean; toggle: (id: string) => void; storageError?: unknown };
  onOpen: (lot: ProduceLot, among: ProduceLot[]) => void; onOffer: (lot: ProduceLot) => void;
  /** Room for the shell's search, which lies over the top. */ topInset: number;
};

const rows = (lots: ProduceLot[], columns: number) => Array.from({ length: Math.ceil(lots.length / columns) }, (_, i) => lots.slice(i * columns, (i + 1) * columns));

/** The Market: crops in the side rail, lots in columns grouped by variety. */
export function MarketBrowse({ locale, lots, category, onCategory, crop, onCrop, query, onQuery, sortLabel, filtersActive, onReset, chips, onAdjust, saved, onOpen, onOffer, topInset }: MarketBrowseProps) {
  const styles = useThemedStyles(createStyles, locale), { colors, textSize } = useTheme(), { width } = useWindowDimensions();
  const copy = marketCopy[locale], fonts = languageFonts(locale, Platform.OS === 'web'), scale = textSize === 'system', bigText = useTextScale() > 1.3;
  const strong = { fontFamily: fonts.strong }, regular = { fontFamily: fonts.regular };
  const t = (en: string, ta: string, hi: string) => locale === 'ta' ? ta : locale === 'hi' ? hi : en;
  const count = (n: number) => t(n === 1 ? '1 lot' : `${n} lots`, `${n} சரக்கு`, `${n} खेप`);
  const month = new Date().getMonth(), searching = query.trim().length > 0;

  const inCategory = useMemo(() => category === 'All' ? lots : lots.filter(lot => lot.category === category), [lots, category]);
  const crops = useMemo(() => cropsInMarket(inCategory, month), [inCategory, month]);
  const active = crops.some(entry => entry.key === crop) ? crop : null;
  const found = useMemo(() => searching ? lots.filter(lot => lotMatches(lot, query, marketProduceName(lot.id, lot.title, locale))) : [], [lots, query, searching, locale]);
  const foundCrops = useMemo(() => cropsInMarket(found, month), [found, month]);
  const shown = useMemo(() => searching ? found : active ? inCategory.filter(lot => cropOf(lot) === active) : inCategory, [searching, found, active, inCategory]);

  const railWidth = width < 350 ? 66 : 76, listWidth = Math.min(width, 1152) - (searching ? 0 : railWidth) - 20;
  const columns = bigText && listWidth < 400 ? 1 : Math.max(2, Math.floor(listWidth / 220));
  const groups = active && !searching ? groupByVariety(shown) : [{ variety: '', lots: shown }];
  const sections = shown.length ? groups.map(group => ({ key: group.variety || 'rest', variety: group.variety, total: group.lots.length, data: rows(group.lots, columns) })) : [];
  const ordered = groups.flatMap(group => group.lots);
  // Swiping the preview goes on to the other crops of the open category.
  const open = (lot: ProduceLot) => onOpen(lot, searching ? ordered : [...ordered, ...inCategory.filter(item => !ordered.includes(item))]);

  const seasons = crops.some(entry => entry.season) && crops.some(entry => !entry.season);
  const all = category === 'All' ? t('All crops', 'எல்லாம்', 'सभी') : t(`All ${categoryLabel(category, locale).toLowerCase()}`, 'எல்லாம்', 'सभी');
  const railItem = (key: string | null, label: string, image?: CropEntry['image']) => <Pressable key={key ?? 'all'} testID={`market-crop-${key ?? 'all'}`}
    accessibilityRole="tab" aria-selected={active === key} accessibilityLabel={label} onPress={() => onCrop(key)}
    style={[styles.railItem, active === key && styles.railOn]}>
    {active === key && <View style={styles.railMark} />}
    {image ? <LotPhoto source={image} style={[styles.railPhoto, active === key && styles.railPhotoOn]} label="" missingLabel="" />
      : <View style={[styles.railPhoto, styles.railAll, active === key && styles.railPhotoOn]}><MarketLineIcon name="store" size={20} color={colors.primary} /></View>}
    <Text allowFontScaling={scale} style={[styles.railText, strong, active === key && styles.railTextOn]}>{label}</Text>
  </Pressable>;

  const header = <>
    {searching && foundCrops.length > 0 && <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={styles.foundRow}>
      {foundCrops.map(entry => <Pressable key={entry.key} testID={`market-found-${entry.key}`} accessibilityRole="button" style={styles.found}
        onPress={() => { const first = found.find(lot => cropOf(lot) === entry.key); if (first) onCategory(first.category); onCrop(entry.key); onQuery(''); Keyboard.dismiss(); }}>
        <LotPhoto source={entry.image} style={styles.foundPhoto} label="" missingLabel="" />
        <View><Text allowFontScaling={scale} style={[styles.foundName, strong]}>{cropName(entry.key, locale)}</Text><Text allowFontScaling={scale} style={[styles.small, regular]}>{count(entry.count)}</Text></View>
      </Pressable>)}
    </ScrollView>}
    <View style={styles.head}>
      <Text testID="market-heading" allowFontScaling={scale} accessibilityRole="header" aria-level={1} style={[styles.heading, strong]}>
        {searching ? t('Results', 'முடிவுகள்', 'नतीजे') : active ? cropName(active, locale) : all}<Text style={[styles.small, regular]}>{`  ${count(shown.length)}`}</Text>
      </Text>
      <Text allowFontScaling={scale} style={[styles.small, regular]}>{sortLabel}</Text>
    </View>
    {chips.length > 0 && <View testID="market-filter-chips" style={styles.chips}>
      {chips.map(chip => <Pressable key={chip.key} testID={`market-chip-${chip.key}`} accessibilityRole="button" style={styles.chip} onPress={chip.onRemove}
        accessibilityLabel={t(`Remove filter ${chip.label}`, `${chip.label} வடிகட்டியை நீக்கு`, `${chip.label} फ़िल्टर हटाएँ`)}>
        <Text allowFontScaling={scale} style={[styles.chipText, strong]}>{chip.label}</Text><MarketLineIcon name="close" size={14} color={colors.primary} />
      </Pressable>)}
    </View>}
    {Boolean(saved.storageError) && <Text allowFontScaling={scale} accessibilityLiveRegion="polite" style={[styles.small, regular]}>{t('Could not save changes', 'சேமிக்க முடியவில்லை', 'सहेज नहीं सके')}</Text>}
  </>;

  return <View style={[styles.flex, { paddingTop: topInset }]} testID="market-home">
    <View style={styles.body}>
      {!searching && crops.length > 0 && <ScrollView testID="market-rail" accessibilityRole="tablist" style={[styles.rail, { width: railWidth }]} showsVerticalScrollIndicator={false} contentContainerStyle={styles.railContent}>
        {railItem(null, all)}
        {seasons && <Text allowFontScaling={scale} style={[styles.railHead, regular]}>{t('In season', 'பருவத்தில்', 'मौसम में')}</Text>}
        {crops.filter(entry => entry.season || !seasons).map(entry => railItem(entry.key, cropName(entry.key, locale), entry.image))}
        {seasons && <Text allowFontScaling={scale} style={[styles.railHead, regular]}>{t('Other', 'மற்றவை', 'अन्य')}</Text>}
        {seasons && crops.filter(entry => !entry.season).map(entry => railItem(entry.key, cropName(entry.key, locale), entry.image))}
      </ScrollView>}
      <SectionList key={`${category}-${active}-${searching}-${columns}`} testID="buyer-scroll-content" style={styles.flex} contentContainerStyle={styles.list}
        sections={sections} keyExtractor={row => row[0].id} stickySectionHeadersEnabled keyboardShouldPersistTaps="handled" ListHeaderComponent={header}
        renderSectionHeader={({ section }) => section.variety || sections.length > 1 ? <View style={styles.variety}>
          <Text allowFontScaling={scale} accessibilityRole="header" style={[styles.varietyName, strong]}>{section.variety || t('Other kinds', 'மற்ற வகைகள்', 'अन्य किस्में')}</Text>
          <Text allowFontScaling={scale} style={[styles.small, regular]}>{count(section.total)}</Text>
        </View> : null}
        renderItem={({ item: row }) => <View style={styles.row}>
          {row.map(lot => <MarketLotCard key={lot.id} lot={lot} locale={locale} onOpen={() => open(lot)} onOffer={() => onOffer(lot)}
            saved={saved.ids.includes(lot.id)} saveReady={saved.ready} onSave={() => saved.toggle(lot.id)} />)}
          {Array.from({ length: columns - row.length }, (_, i) => <View key={i} style={styles.flex} />)}
        </View>}
        ListEmptyComponent={<View testID="market-empty" style={styles.empty}>
          <StateMascot pose="basket" size={76} />
          <Text allowFontScaling={scale} style={[styles.varietyName, styles.center, strong]}>{filtersActive && !searching ? t('No lots match your filters.', 'உங்கள் வடிகட்டிகளுக்கு எந்தச் சரக்கும் பொருந்தவில்லை.', 'आपके फ़िल्टर से कोई खेप नहीं मिली।') : copy.noProduce}</Text>
          {searching && <Text allowFontScaling={scale} style={[styles.small, styles.center, regular]}>{t('Try a crop name in English, Tamil or Hindi, a variety, or a lot ID.', 'ஆங்கிலம், தமிழ் அல்லது இந்தியில் பயிர் பெயர், வகை அல்லது லாட் ஐடியை முயலுங்கள்.', 'अंग्रेज़ी, तमिल या हिंदी में फ़सल का नाम, किस्म या लॉट आईडी आज़माएँ।')}</Text>}
          {filtersActive && !searching ? <>
            <Pressable testID="market-adjust-filters" accessibilityRole="button" style={[styles.reset, styles.adjust]} onPress={onAdjust}><Text allowFontScaling={scale} style={[styles.resetText, styles.adjustText, strong]}>{t('Adjust filters', 'வடிகட்டிகளை மாற்று', 'फ़िल्टर बदलें')}</Text></Pressable>
            <Pressable testID="market-clear-filters" accessibilityRole="button" style={styles.reset} onPress={onReset}><Text allowFontScaling={scale} style={[styles.resetText, strong]}>{t('Clear filters', 'வடிகட்டிகளை அழி', 'फ़िल्टर हटाएँ')}</Text></Pressable>
          </> : <Pressable accessibilityRole="button" style={styles.reset} onPress={() => { onQuery(''); onReset(); }}><Text allowFontScaling={scale} style={[styles.resetText, strong]}>{copy.resetFilters}</Text></Pressable>}
        </View>} />
    </View>
  </View>;
}

const createStyles = (colors: ThemeColors) => ({
  flex: { flex: 1, minWidth: 0 } as const,
  body: { flex: 1, flexDirection: 'row', width: '100%', maxWidth: 1152, alignSelf: 'center' } as const,
  rail: { flexGrow: 0, flexShrink: 0, borderRightWidth: 1, borderRightColor: colors.border } as const,
  railContent: { paddingTop: 8, paddingBottom: 24 } as const,
  railHead: { fontSize: 11, lineHeight: 16, color: colors.secondary, textAlign: 'center', paddingTop: 8 } as const,
  railItem: { minHeight: 72, paddingVertical: 6, paddingHorizontal: 3, alignItems: 'center', gap: 4 } as const,
  railOn: { backgroundColor: colors.primarySoft } as const,
  railMark: { position: 'absolute', left: 0, top: 12, bottom: 12, width: 3, borderTopRightRadius: 3, borderBottomRightRadius: 3, backgroundColor: colors.primary } as const,
  railPhoto: { width: 48, height: 48, borderRadius: 24, overflow: 'hidden', backgroundColor: colors.primarySoft } as const,
  railPhotoOn: { borderWidth: 2, borderColor: colors.primary } as const,
  railAll: { alignItems: 'center', justifyContent: 'center', backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.controlBorder } as const,
  railText: { fontSize: 11, lineHeight: 15, color: colors.secondary, textAlign: 'center', alignSelf: 'stretch' } as const,
  railTextOn: { color: colors.primary } as const,
  list: { paddingHorizontal: 10, paddingBottom: 24 } as const,
  head: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', justifyContent: 'space-between', columnGap: 8, paddingTop: 10, paddingBottom: 6 } as const,
  heading: { fontSize: 17, lineHeight: 24, color: colors.text } as const,
  small: { fontSize: 12, lineHeight: 18, color: colors.secondary } as const,
  variety: { backgroundColor: colors.canvas, flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: 8, paddingVertical: 6 } as const,
  varietyName: { fontSize: 14, lineHeight: 20, color: colors.text, flexShrink: 1 } as const,
  row: { flexDirection: 'row', gap: 10, paddingBottom: 16 } as const,
  foundRow: { gap: 8, paddingTop: 12 } as const,
  found: { minHeight: 56, flexDirection: 'row', alignItems: 'center', gap: 8, paddingLeft: 6, paddingRight: 14, borderRadius: radius.control, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface } as const,
  foundPhoto: { width: 40, height: 40, borderRadius: 20, overflow: 'hidden' } as const,
  foundName: { fontSize: 13, lineHeight: 18, color: colors.text } as const,
  empty: { alignItems: 'center', gap: 8, paddingVertical: 32, paddingHorizontal: 12 } as const,
  center: { textAlign: 'center' } as const,
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, paddingBottom: 8 } as const,
  chip: { minHeight: 48, maxWidth: '100%', flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 12, borderRadius: radius.pill, backgroundColor: colors.primarySoft } as const,
  chipText: { fontSize: 12, lineHeight: 18, color: colors.primary, flexShrink: 1 } as const,
  adjust: { backgroundColor: colors.action, borderColor: colors.action } as const,
  adjustText: { color: colors.onAction } as const,
  reset: { minHeight: 48, justifyContent: 'center', borderRadius: radius.control, paddingHorizontal: 20, borderWidth: 1, borderColor: colors.controlBorder } as const,
  resetText: { fontSize: 14, lineHeight: 20, color: colors.primary } as const,
});
