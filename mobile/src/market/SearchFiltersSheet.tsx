import { useEffect, useMemo, useState } from 'react';
import { KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { languageFonts } from '../onboarding/copy';
import { useOnboardingPreferences } from '../onboarding/preferences';
import { useTextScale, useTheme, useThemedStyles } from '../ui/theme';
import { radius, type ThemeColors } from '../ui/tokens';
import { validateUnitFilters } from './bid-domain';
import { defaultFilters, type FilterState, type ProduceLot, type SortOption } from './buyer-data';
import { categoryLabel } from './copy';
import { cropName } from './crops';
import { filterChips } from './filter-chips';
import { lotFacets, matchingLots, priceScale, type LotQuery } from './lot-query';
import { MarketLineIcon } from './MarketLineIcon';
import { marketUnitLabel } from './presentation';
import { RangeSlider } from './RangeSlider';

export type FilterSection = 'sort' | 'category' | 'crop' | 'variety' | 'grade' | 'price' | 'quantity' | 'unit' | 'rating' | 'grower';
const QUANTITY_STEPS = { kg: [100, 500, 1000, 5000], box: [10, 50, 100, 500] };

/** The one Market filter drawer. Options and their counts come from the lots themselves. */
export function SearchFiltersSheet({ visible, initial, crop, lots, reduceMotion = false, onClose, onApply }: {
  visible: boolean; initial: FilterState; crop: string | null; lots: ProduceLot[]; reduceMotion?: boolean;
  onClose: () => void; onApply: (next: FilterState, crop: string | null) => void;
}) {
  const { colors, textSize } = useTheme(), { locale } = useOnboardingPreferences(), styles = useThemedStyles(createStyles, locale);
  const fonts = languageFonts(locale, Platform.OS === 'web'), scale = textSize === 'system', big = useTextScale() > 1.3;
  const strong = { fontFamily: fonts.strong }, regular = { fontFamily: fonts.regular };
  const t = (en: string, ta: string, hi: string) => locale === 'ta' ? ta : locale === 'hi' ? hi : en;
  const [draft, setDraft] = useState<LotQuery>({ ...initial, crop });
  const [section, setSection] = useState<FilterSection>('sort');
  const [exact, setExact] = useState(false);
  const [dragging, setDragging] = useState(false);
  useEffect(() => { if (visible) { setDraft({ ...initial, crop }); setExact(false); setDragging(false); setSection(crop ? 'variety' : 'sort'); } }, [visible, initial, crop]);

  const valid = validateUnitFilters(draft);
  const facets = useMemo(() => lotFacets(lots, draft), [lots, draft]);
  const price = useMemo(() => priceScale(lots, draft), [lots, draft]);
  const quantityPool = useMemo(() => matchingLots(lots, draft, 'quantity'), [lots, draft]);
  if (!visible) return null;

  const set = (next: Partial<LotQuery>) => setDraft(old => ({ ...old, ...next }));
  const flip = (list: string[], value: string) => list.includes(value) ? list.filter(item => item !== value) : [...list, value];
  const countText = (n: number) => t(n === 1 ? '1 lot' : `${n} lots`, `${n} சரக்கு`, `${n} खेप`);

  const text = (value: string, style: object) => <Text allowFontScaling={scale} style={style}>{value}</Text>;
  const hint = (value: string) => text(value, [styles.hint, regular]);
  /** One option per row: tick or dot on the left, how many lots on the right. */
  const row = (id: string, label: string, on: boolean, count: number | null, press: () => void, kind: 'radio' | 'checkbox' = 'radio') => {
    const off = count === 0 && !on;
    return <Pressable key={id} testID={id} accessibilityRole={kind} accessibilityState={{ checked: on, disabled: off }} aria-checked={on} disabled={off}
      accessibilityLabel={count === null ? label : `${label}, ${countText(count)}`} onPress={press}
      style={({ pressed }) => [styles.row, pressed && styles.pressed, off && styles.off]}>
      <View aria-hidden style={[styles.mark, kind === 'radio' && styles.round, on && styles.markOn]}>{on && <Text style={[styles.tick, strong]}>✓</Text>}</View>
      <Text allowFontScaling={scale} style={[styles.rowText, on ? strong : regular]}>{label}</Text>
      {count !== null && text(String(count), [styles.count, regular])}
    </Pressable>;
  };
  const input = (id: string, label: string, value: string, placeholder: string, change: (value: string) => void) =>
    <TextInput testID={id} allowFontScaling={scale} accessibilityLabel={label} keyboardType="numeric" value={value} placeholder={placeholder}
      placeholderTextColor={colors.secondary} onChangeText={change} style={[styles.input, regular]} />;

  const low = price ? Number(draft.minPrice || price.min) : 0, high = price ? Number(draft.maxPrice || price.max) : 0;
  const rupees = (value: number) => `₹${value.toLocaleString('en-IN')}`;
  const peak = price?.histogram ? Math.max(...price.histogram) : 0;
  const steps = draft.unit === 'all' ? [] : QUANTITY_STEPS[draft.unit]
    .map(value => ({ value, count: quantityPool.filter(lot => lot.availableKg >= value).length }))
    .filter(step => step.count > 0 && (step.count < quantityPool.length || draft.minQuantity === String(step.value)));
  const showExact = exact || !price || !valid;
  const unitName = (value: 'all' | 'kg' | 'box') => value === 'all' ? t('All units', 'அனைத்தும்', 'सभी') : value === 'kg' ? t('kg', 'கிலோ', 'किलो') : t('Box', 'பெட்டி', 'बक्सा');
  const units = (['all', 'kg', 'box'] as const).map(value => row(`unit-filter-${value}`, unitName(value), draft.unit === value,
    value === 'all' ? null : facets.units.find(option => option.value === value)?.count ?? 0, () => set({ unit: value, minPrice: '', maxPrice: '', minQuantity: '' })));
  const chooseCrop = hint(t('Choose a crop first to see its varieties and grades.', 'ரகம், தரம் பார்க்க முதலில் ஒரு பயிரைத் தேர்ந்தெடுக்கவும்.', 'किस्म और ग्रेड देखने के लिए पहले फ़सल चुनें।'));
  const sorts: [SortOption, string][] = [
    ['relevance', t('Relevance', 'பொருத்தம்', 'प्रासंगिकता')],
    ['price_asc', t('Price: Low to High', 'விலை: குறை முதல் அதிகம்', 'दर: कम से अधिक')],
    ['price_desc', t('Price: High to Low', 'விலை: அதிகம் முதல் குறை', 'दर: अधिक से कम')],
    ['stock_desc', t('Highest Stock', 'அதிக இருப்பு', 'अधिकतम स्टॉक')],
  ];

  const sections: { id: FilterSection; label: string; on: boolean; body: () => React.ReactNode }[] = [
    { id: 'sort', label: t('Sort by', 'வரிசை', 'क्रम'), on: draft.sortBy !== defaultFilters.sortBy, body: () => <>
      {sorts.map(([id, label]) => row(`filter-sort-${id}`, label, draft.sortBy === id, null, () => set({ sortBy: id })))}
      {draft.sortBy === 'relevance' && hint(t('Crops in season first, then higher rated growers.', 'பருவப் பயிர்கள் முதலில், பிறகு அதிக மதிப்பீடு.', 'पहले मौसम की फ़सल, फिर बेहतर रेटिंग।'))}
    </> },
    { id: 'category', label: t('Category', 'வகை', 'श्रेणी'), on: draft.category !== 'All', body: () => <>
      {row('filter-category-all', categoryLabel('All', locale), draft.category === 'All', facets.allCategories, () => set({ category: 'All', crop: null, varieties: [], grades: [] }))}
      {facets.categories.map(option => row(`filter-category-${option.value.toLowerCase()}`, categoryLabel(option.value, locale), draft.category === option.value, option.count,
        () => set({ category: option.value, crop: null, varieties: [], grades: [] })))}
    </> },
    { id: 'crop', label: t('Crop', 'பயிர்', 'फ़सल'), on: Boolean(draft.crop), body: () => <>
      {facets.crops.map(option => row(`filter-crop-${option.value}`, cropName(option.value, locale), draft.crop === option.value, option.count,
        () => set({ crop: draft.crop === option.value ? null : option.value, varieties: [], grades: [] })))}
    </> },
    { id: 'variety', label: t('Variety', 'ரகம்', 'किस्म'), on: draft.varieties.length > 0, body: () => !draft.crop ? chooseCrop : facets.varieties.length ? <>
      {facets.varieties.map(option => row(`filter-variety-${option.value}`, option.value, draft.varieties.includes(option.value), option.count, () => set({ varieties: flip(draft.varieties, option.value) }), 'checkbox'))}
    </> : hint(t('No varieties listed.', 'ரகங்கள் இல்லை.', 'कोई किस्म नहीं।')) },
    { id: 'grade', label: t('Grade', 'தரம்', 'ग्रेड'), on: draft.grades.length > 0, body: () => !draft.crop ? chooseCrop : facets.grades.length ? <>
      {facets.grades.map(option => row(`filter-grade-${option.value}`, option.value, draft.grades.includes(option.value), option.count, () => set({ grades: flip(draft.grades, option.value) }), 'checkbox'))}
    </> : hint(t('No grades listed.', 'தரங்கள் இல்லை.', 'कोई ग्रेड नहीं।')) },
    { id: 'price', label: t('Price', 'விலை', 'दर'), on: Boolean(draft.minPrice || draft.maxPrice), body: () => <>
      {price ? <>
        {text(`₹/${marketUnitLabel(price.unit, locale)}`, [styles.hint, regular])}
        <View style={styles.rangeValues}>{text(rupees(low), [styles.rangeValue, strong])}{text(rupees(high), [styles.rangeValue, strong])}</View>
        {price.histogram && <View testID="price-histogram" style={styles.bars} aria-hidden importantForAccessibility="no-hide-descendants">
          {price.histogram.map((count, i) => {
            const from = price.min + (price.max - price.min) * i / price.histogram!.length, to = price.min + (price.max - price.min) * (i + 1) / price.histogram!.length;
            return <View key={i} style={[styles.bar, { height: Math.max(2, count / peak * 40) }, to >= low && from <= high && styles.barOn]} />;
          })}
        </View>}
        <RangeSlider min={price.min} max={price.max} low={low} high={high} format={rupees} onDragging={setDragging}
          lowLabel={t('Minimum price', 'குறைந்த விலை', 'न्यूनतम दर')} highLabel={t('Maximum price', 'அதிக விலை', 'अधिकतम दर')}
          onChange={(from, to) => set({ unit: price.unit, minPrice: from <= price.min ? '' : String(from), maxPrice: to >= price.max ? '' : String(to) })} />
        <Pressable testID="filter-exact" accessibilityRole="button" accessibilityState={{ expanded: showExact }} aria-expanded={showExact} style={styles.link}
          onPress={() => { setExact(!showExact); if (!showExact && draft.unit === 'all') set({ unit: price.unit }); }}>
          {text(t('Type exact prices', 'சரியான விலையை உள்ளிடு', 'सही दर लिखें'), [styles.linkText, strong])}
        </Pressable>
      </> : draft.unit === 'all' && <>{hint(t('Choose a unit to filter by price.', 'விலையை வடிகட்ட அலகைத் தேர்ந்தெடுக்கவும்.', 'दर फ़िल्टर करने के लिए इकाई चुनें।'))}{units}</>}
      {showExact && draft.unit !== 'all' && <View style={styles.inputs}>
        {input('filter-min-price', t('Minimum price', 'குறைந்த விலை', 'न्यूनतम दर'), draft.minPrice, t('₹ min', '₹ குறைந்த', '₹ न्यून'), value => set({ minPrice: value }))}
        {input('filter-max-price', t('Maximum price', 'அதிக விலை', 'अधिकतम दर'), draft.maxPrice, t('₹ max', '₹ அதிக', '₹ अधिक'), value => set({ maxPrice: value }))}
      </View>}
    </> },
    { id: 'quantity', label: t('Quantity', 'அளவு', 'मात्रा'), on: Boolean(draft.minQuantity), body: () => draft.unit === 'all'
      ? <>{hint(t('Choose a unit to filter by quantity.', 'அளவை வடிகட்ட அலகைத் தேர்ந்தெடுக்கவும்.', 'मात्रा फ़िल्टर करने के लिए इकाई चुनें।'))}{units}</>
      : <>
        {steps.map(step => row(`filter-qty-${step.value}`, `${step.value.toLocaleString('en-IN')}+ ${marketUnitLabel(draft.unit as 'kg' | 'box', locale)}`, draft.minQuantity === String(step.value), step.count,
          () => set({ minQuantity: draft.minQuantity === String(step.value) ? '' : String(step.value) }), 'checkbox'))}
        <View style={styles.inputs}>{input('filter-min-qty', t('Minimum quantity', 'குறைந்த அளவு', 'न्यूनतम मात्रा'), draft.minQuantity, t('Or type', 'அல்லது உள்ளிடு', 'या लिखें'), value => set({ minQuantity: value }))}</View>
      </> },
    { id: 'unit', label: t('Unit', 'அலகு', 'इकाई'), on: draft.unit !== 'all', body: () => <>{units}</> },
    ...(facets.ratings.length || draft.minRating ? [{ id: 'rating' as const, label: t('Rating', 'மதிப்பீடு', 'रेटिंग'), on: draft.minRating > 0, body: () => <>
      {row('filter-rating-0', t('Any rating', 'எந்த மதிப்பீடும்', 'कोई भी रेटिंग'), !draft.minRating, null, () => set({ minRating: 0 }))}
      {facets.ratings.map(option => row(`filter-rating-${option.value}`, `${'★'.repeat(Math.floor(option.value))} ${option.value}+`, draft.minRating === option.value, option.count, () => set({ minRating: option.value })))}
    </> }] : []),
    ...(facets.verified || draft.verifiedOnly ? [{ id: 'grower' as const, label: t('Grower', 'விவசாயி', 'किसान'), on: draft.verifiedOnly, body: () => <>
      {row('filter-verified', t('Verified only', 'சரிபார்க்கப்பட்டவர் மட்டும்', 'केवल सत्यापित'), draft.verifiedOnly, facets.verified, () => set({ verifiedOnly: !draft.verifiedOnly }), 'checkbox')}
    </> }] : []),
  ];
  const open = sections.find(item => item.id === section) ?? sections[0];
  const chips = filterChips(draft, locale, setDraft);

  return <Modal visible transparent animationType={reduceMotion ? 'none' : 'fade'} onRequestClose={onClose}>
    <KeyboardAvoidingView style={styles.backdrop} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Pressable style={styles.dismiss} onPress={onClose} accessibilityRole="button" accessibilityLabel={t('Close', 'மூடு', 'बंद करें')} />
      <View testID="market-filter-sheet" style={styles.sheet} accessibilityViewIsModal>
        <View style={styles.header}>
          <Text allowFontScaling={scale} accessibilityRole="header" style={[styles.title, strong]}>{t('Filters', 'வடிகட்டிகள்', 'फ़िल्टर')}</Text>
          <Pressable testID="filter-close" accessibilityRole="button" accessibilityLabel={t('Close', 'மூடு', 'बंद करें')} style={styles.close} onPress={onClose}><MarketLineIcon name="close" size={20} color={colors.primary} /></Pressable>
        </View>
        {chips.length > 0 && <ScrollView testID="filter-chosen" horizontal showsHorizontalScrollIndicator={false} style={styles.chosen} contentContainerStyle={styles.chosenRow}>
          {chips.map(chip => <Pressable key={chip.key} testID={`filter-chosen-${chip.key}`} accessibilityRole="button" accessibilityLabel={t(`Remove filter ${chip.label}`, `${chip.label} வடிகட்டியை நீக்கு`, `${chip.label} फ़िल्टर हटाएँ`)}
            style={styles.chip} onPress={chip.onRemove}>{text(chip.label, [styles.chipText, strong])}<MarketLineIcon name="close" size={14} color={colors.primary} /></Pressable>)}
        </ScrollView>}
        <View style={styles.panes}>
          <ScrollView accessibilityRole="tablist" style={styles.rail} showsVerticalScrollIndicator={false}>
            {sections.map(item => <Pressable key={item.id} testID={`filter-tab-${item.id}`} accessibilityRole="tab" aria-selected={open.id === item.id} accessibilityState={{ selected: open.id === item.id }}
              accessibilityLabel={item.on ? `${item.label}, ${t('applied', 'பயன்படுத்தப்பட்டது', 'लागू')}` : item.label} onPress={() => setSection(item.id)} style={[styles.tab, open.id === item.id && styles.tabOn]}>
              <Text allowFontScaling={scale} style={[styles.tabText, open.id === item.id ? strong : regular]}>{item.label}</Text>
              {item.on && <View aria-hidden style={styles.dot} />}
            </Pressable>)}
          </ScrollView>
          <ScrollView key={open.id} testID={`filter-pane-${open.id}`} style={styles.pane} contentContainerStyle={styles.paneContent} scrollEnabled={!dragging} keyboardShouldPersistTaps="handled">
            {open.body()}
            {!valid && <Text allowFontScaling={scale} accessibilityLiveRegion="polite" style={[styles.error, regular]}>{t('Enter whole numbers and a valid price range.', 'முழு எண்களையும் சரியான விலை வரம்பையும் உள்ளிடவும்.', 'पूरी संख्या और सही दर सीमा भरें।')}</Text>}
          </ScrollView>
        </View>

        <View style={[styles.footer, big && styles.footerTall]}>
          <Pressable testID="filter-reset" accessibilityRole="button" style={({ pressed }) => [styles.reset, !big && styles.half, pressed && styles.pressed]}
            onPress={() => { onApply(defaultFilters, null); onClose(); }}>
            {text(t('Reset', 'மீட்டமை', 'रीसेट करें'), [styles.resetText, strong])}
          </Pressable>
          <Pressable testID="apply-unit-filters" accessibilityRole="button" accessibilityState={{ disabled: !valid }} disabled={!valid}
            accessibilityLabel={`${t('Apply Filters', 'வடிகட்டிகளைப் பயன்படுத்து', 'फ़िल्टर लागू करें')}, ${countText(facets.total)}`}
            style={({ pressed }) => [styles.apply, !big && styles.half, pressed && styles.applyPressed, !valid && styles.off]}
            onPress={() => { const { crop: nextCrop, ...next } = draft; onApply(next, nextCrop); onClose(); }}>
            {text(`${t('Show', 'காட்டு', 'देखें')} · ${countText(facets.total)}`, [styles.applyText, strong])}
          </Pressable>
        </View>
      </View>
    </KeyboardAvoidingView>
  </Modal>;
}

const createStyles = (colors: ThemeColors) => ({
  backdrop: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,0.45)' } as const,
  dismiss: { flex: 1, minHeight: 48 } as const,
  // A fixed height, so the sheet does not jump as sections of different lengths open.
  sheet: { height: '90%', width: '100%', maxWidth: 640, alignSelf: 'center', backgroundColor: colors.canvas, borderTopLeftRadius: 24, borderTopRightRadius: 24, overflow: 'hidden' } as const,
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, paddingLeft: 24, paddingRight: 12, paddingTop: 8, paddingBottom: 4 } as const,
  title: { flex: 1, fontSize: 18, lineHeight: 26, color: colors.text } as const,
  close: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center' } as const,
  chosen: { flexGrow: 0, flexShrink: 0 } as const,
  chosenRow: { gap: 8, paddingHorizontal: 16, paddingBottom: 8 } as const,
  chip: { minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 12, borderRadius: radius.pill, backgroundColor: colors.primarySoft } as const,
  chipText: { fontSize: 12, lineHeight: 18, color: colors.primary } as const,
  panes: { flex: 1, flexDirection: 'row', borderTopWidth: 1, borderTopColor: colors.border } as const,
  rail: { flexGrow: 0, flexShrink: 0, width: '32%', maxWidth: 180, backgroundColor: colors.primarySoft } as const,
  tab: { minHeight: 56, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 4, paddingLeft: 12, paddingRight: 8, paddingVertical: 8, borderLeftWidth: 3, borderLeftColor: 'transparent' } as const,
  tabOn: { backgroundColor: colors.canvas, borderLeftColor: colors.primary } as const,
  tabText: { flex: 1, fontSize: 13, lineHeight: 18, color: colors.text } as const,
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.primary } as const,
  pane: { flex: 1, minWidth: 0 } as const,
  paneContent: { paddingHorizontal: 12, paddingVertical: 8 } as const,
  row: { minHeight: 52, flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: colors.border } as const,
  pressed: { backgroundColor: colors.primarySoft } as const,
  off: { opacity: 0.45 } as const,
  mark: { width: 22, height: 22, borderRadius: 6, borderWidth: 2, borderColor: colors.controlBorder, alignItems: 'center', justifyContent: 'center' } as const,
  round: { borderRadius: 11 } as const,
  markOn: { backgroundColor: colors.primary, borderColor: colors.primary } as const,
  tick: { fontSize: 13, lineHeight: 16, color: colors.onPrimary } as const,
  rowText: { flex: 1, minWidth: 0, fontSize: 13, lineHeight: 20, color: colors.text } as const,
  count: { fontSize: 12, lineHeight: 18, color: colors.secondary } as const,
  hint: { fontSize: 12, lineHeight: 18, color: colors.secondary, paddingVertical: 8 } as const,
  rangeValues: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', gap: 8 } as const,
  rangeValue: { fontSize: 17, lineHeight: 26, color: colors.primary } as const,
  bars: { flexDirection: 'row', alignItems: 'flex-end', height: 40, gap: 2, marginHorizontal: 24, marginBottom: -16 } as const,
  bar: { flex: 1, borderTopLeftRadius: 3, borderTopRightRadius: 3, backgroundColor: colors.border } as const,
  barOn: { backgroundColor: colors.primary } as const,
  link: { minHeight: 48, alignSelf: 'flex-start', justifyContent: 'center' } as const,
  linkText: { fontSize: 13, lineHeight: 20, color: colors.primary, textDecorationLine: 'underline' } as const,
  inputs: { gap: 8, paddingTop: 8 } as const,
  input: { minWidth: 0, minHeight: 48, paddingHorizontal: 12, borderRadius: radius.control, borderWidth: 1, borderColor: colors.controlBorder, backgroundColor: colors.surface, color: colors.text, fontSize: 14 } as const,
  error: { fontSize: 12, lineHeight: 18, color: colors.danger, paddingTop: 8 } as const,
  footer: { flexDirection: 'row', gap: 12, paddingHorizontal: 24, paddingTop: 12, paddingBottom: 20, borderTopWidth: 1, borderTopColor: colors.border } as const,
  footerTall: { flexDirection: 'column' } as const,
  half: { flex: 1, minWidth: 0 } as const,
  reset: { minHeight: 56, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 12, borderRadius: radius.control, borderWidth: 1, borderColor: colors.controlBorder } as const,
  resetText: { fontSize: 14, lineHeight: 20, color: colors.primary, textAlign: 'center' } as const,
  apply: { minHeight: 56, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 12, borderRadius: radius.control, backgroundColor: colors.action } as const,
  applyPressed: { backgroundColor: colors.actionPressed } as const,
  applyText: { fontSize: 14, lineHeight: 20, color: colors.onAction, textAlign: 'center' } as const,
});
