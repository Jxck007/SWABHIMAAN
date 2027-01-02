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
import { lotFacets, matchingLots, priceScale, type LotQuery } from './lot-query';
import { MarketLineIcon } from './MarketLineIcon';
import { marketUnitLabel } from './presentation';
import { RangeSlider } from './RangeSlider';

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
  const [exact, setExact] = useState(false);
  const [dragging, setDragging] = useState(false);
  useEffect(() => { if (visible) { setDraft({ ...initial, crop }); setExact(false); setDragging(false); } }, [visible, initial, crop]);

  const valid = validateUnitFilters(draft);
  const facets = useMemo(() => lotFacets(lots, draft), [lots, draft]);
  const price = useMemo(() => priceScale(lots, draft), [lots, draft]);
  const quantityPool = useMemo(() => matchingLots(lots, draft, 'quantity'), [lots, draft]);
  if (!visible) return null;

  const set = (next: Partial<LotQuery>) => setDraft(old => ({ ...old, ...next }));
  const flip = (list: string[], value: string) => list.includes(value) ? list.filter(item => item !== value) : [...list, value];
  const countText = (n: number) => t(n === 1 ? '1 lot' : `${n} lots`, `${n} சரக்கு`, `${n} खेप`);

  const text = (value: string, style: object) => <Text allowFontScaling={scale} style={style}>{value}</Text>;
  const heading = (value: string) => <Text allowFontScaling={scale} accessibilityRole="header" style={[styles.label, strong]}>{value}</Text>;
  const chip = (id: string, label: string, on: boolean, count: number | null, press: () => void, kind: 'radio' | 'checkbox' = 'radio') => {
    const off = count === 0 && !on;
    return <Pressable key={id} testID={id} accessibilityRole={kind} accessibilityState={{ checked: on, disabled: off }} aria-checked={on} disabled={off}
      accessibilityLabel={count === null ? label : `${label}, ${countText(count)}`} onPress={press}
      style={({ pressed }) => [styles.chip, on && styles.chipOn, pressed && !on && styles.pressed, off && styles.off]}>
      <Text allowFontScaling={scale} style={[styles.chipText, strong, on && styles.chipTextOn]}>{label}{count === null ? '' : <Text style={[styles.count, regular, on && styles.chipTextOn]}>{`  ${count}`}</Text>}</Text>
    </Pressable>;
  };
  const input = (id: string, label: string, value: string, placeholder: string, change: (value: string) => void) =>
    <TextInput testID={id} allowFontScaling={scale} accessibilityLabel={label} keyboardType="numeric" value={value} placeholder={placeholder}
      placeholderTextColor={colors.secondary} onChangeText={change} style={[styles.input, regular]} />;

  const unit = draft.unit === 'all' ? price?.unit ?? null : draft.unit;
  const low = price ? Number(draft.minPrice || price.min) : 0, high = price ? Number(draft.maxPrice || price.max) : 0;
  const rupees = (value: number) => `₹${value.toLocaleString('en-IN')}`;
  const peak = price?.histogram ? Math.max(...price.histogram) : 0;
  const steps = draft.unit === 'all' ? [] : QUANTITY_STEPS[draft.unit]
    .map(value => ({ value, count: quantityPool.filter(lot => lot.availableKg >= value).length }))
    .filter(step => step.count > 0 && (step.count < quantityPool.length || draft.minQuantity === String(step.value)));
  const showExact = exact || !price || !valid;
  const sorts: [SortOption, string][] = [
    ['price_asc', t('Price: Low to High', 'விலை: குறை முதல் அதிகம்', 'दर: कम से अधिक')],
    ['price_desc', t('Price: High to Low', 'விலை: அதிகம் முதல் குறை', 'दर: अधिक से कम')],
    ['stock_desc', t('Highest Stock', 'அதிக இருப்பு', 'अधिकतम स्टॉक')],
  ];

  const category = <View style={styles.section} key="category">
    {heading(t('Category', 'வகை', 'श्रेणी'))}
    <View style={styles.chips} accessibilityRole="radiogroup">
      {chip('filter-category-all', categoryLabel('All', locale), draft.category === 'All', facets.allCategories, () => set({ category: 'All', crop: null, varieties: [], grades: [] }))}
      {facets.categories.map(option => chip(`filter-category-${option.value.toLowerCase()}`, categoryLabel(option.value, locale), draft.category === option.value, option.count,
        () => set({ category: option.value, crop: null, varieties: [], grades: [] })))}
    </View>
  </View>;
  const crops = <View style={styles.section} key="crop">
    {heading(t('Crop', 'பயிர்', 'फ़सल'))}
    <View style={styles.chips} accessibilityRole="radiogroup">
      {facets.crops.map(option => chip(`filter-crop-${option.value}`, cropName(option.value, locale), draft.crop === option.value, option.count,
        () => set({ crop: draft.crop === option.value ? null : option.value, varieties: [], grades: [] })))}
    </View>
  </View>;
  const kinds = draft.crop ? <View key="kinds" style={styles.group}>
    {facets.varieties.length > 0 && <View style={styles.section}>
      {heading(t('Variety', 'ரகம்', 'किस्म'))}
      <View style={styles.chips}>{facets.varieties.map(option => chip(`filter-variety-${option.value}`, option.value, draft.varieties.includes(option.value), option.count,
        () => set({ varieties: flip(draft.varieties, option.value) }), 'checkbox'))}</View>
    </View>}
    {facets.grades.length > 0 && <View style={styles.section}>
      {heading(t('Grade', 'தரம்', 'ग्रेड'))}
      <View style={styles.chips}>{facets.grades.map(option => chip(`filter-grade-${option.value}`, option.value, draft.grades.includes(option.value), option.count,
        () => set({ grades: flip(draft.grades, option.value) }), 'checkbox'))}</View>
    </View>}
  </View> : null;

  return <Modal visible transparent animationType={reduceMotion ? 'none' : 'fade'} onRequestClose={onClose}>
    <KeyboardAvoidingView style={styles.backdrop} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Pressable style={styles.dismiss} onPress={onClose} accessibilityRole="button" accessibilityLabel={t('Close', 'மூடு', 'बंद करें')} />
      <View testID="market-filter-sheet" style={styles.sheet} accessibilityViewIsModal>
        <View style={styles.header}>
          <Text allowFontScaling={scale} accessibilityRole="header" style={[styles.title, strong]}>{t('Search & Filters', 'தேடல் மற்றும் வடிகட்டிகள்', 'खोज और फ़िल्टर')}</Text>
          <Pressable accessibilityRole="button" accessibilityLabel={t('Close', 'மூடு', 'बंद करें')} style={styles.close} onPress={onClose}><MarketLineIcon name="close" size={20} color={colors.primary} /></Pressable>
        </View>
        <ScrollView style={styles.body} contentContainerStyle={styles.bodyContent} scrollEnabled={!dragging} keyboardShouldPersistTaps="handled">
          {/* Inside one crop its own attributes come first. */}
          {crop ? <>{kinds}{crops}</> : <>{category}{crops}{kinds}</>}
          {!draft.crop && text(t('Choose a crop to filter by variety and grade.', 'ரகம், தரம் வடிகட்ட ஒரு பயிரைத் தேர்ந்தெடுக்கவும்.', 'किस्म और ग्रेड के लिए फ़सल चुनें।'), [styles.hint, regular])}

          <View style={styles.section}>
            {heading(unit ? `${t('Price range', 'விலை வரம்பு', 'दर की सीमा')} (₹/${marketUnitLabel(unit, locale)})` : t('Price range', 'விலை வரம்பு', 'दर की सीमा'))}
            <View style={styles.chips} accessibilityRole="radiogroup" accessibilityLabel={t('Unit', 'அலகு', 'इकाई')}>
              {(['all', 'kg', 'box'] as const).filter(value => value === 'all' || draft.unit === value || facets.units.some(option => option.value === value)).map(value =>
                chip(`unit-filter-${value}`, value === 'all' ? t('All units', 'அனைத்தும்', 'सभी') : value === 'kg' ? t('kg', 'கிலோ', 'किलो') : t('Box', 'பெட்டி', 'बक्सा'), draft.unit === value,
                  value === 'all' ? null : facets.units.find(option => option.value === value)?.count ?? 0, () => set({ unit: value, minPrice: '', maxPrice: '', minQuantity: '' })))}
            </View>
            {price && <>
              <View style={styles.rangeValues}>
                {text(rupees(low), [styles.rangeValue, strong])}
                {text(rupees(high), [styles.rangeValue, strong])}
              </View>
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
            </>}
            {!price && draft.unit === 'all' && text(t('Choose a unit to filter by price or quantity.', 'விலை அல்லது அளவை வடிகட்ட அலகைத் தேர்ந்தெடுக்கவும்.', 'दर या मात्रा फ़िल्टर करने के लिए इकाई चुनें।'), [styles.hint, regular])}
            {showExact && draft.unit !== 'all' && <View style={styles.inputs}>
              {input('filter-min-price', t('Minimum price', 'குறைந்த விலை', 'न्यूनतम दर'), draft.minPrice, t('₹ min', '₹ குறைந்த', '₹ न्यून'), value => set({ minPrice: value }))}
              {input('filter-max-price', t('Maximum price', 'அதிக விலை', 'अधिकतम दर'), draft.maxPrice, t('₹ max', '₹ அதிக', '₹ अधिक'), value => set({ maxPrice: value }))}
            </View>}
          </View>

          {draft.unit !== 'all' && <View style={styles.section}>
            {heading(`${t('Available quantity', 'கிடைக்கும் அளவு', 'उपलब्ध मात्रा')} (${marketUnitLabel(draft.unit, locale)})`)}
            {steps.length > 0 && <View style={styles.chips}>
              {steps.map(step => chip(`filter-qty-${step.value}`, `${step.value.toLocaleString('en-IN')}+`, draft.minQuantity === String(step.value), step.count,
                () => set({ minQuantity: draft.minQuantity === String(step.value) ? '' : String(step.value) }), 'checkbox'))}
            </View>}
            <View style={styles.inputs}>{input('filter-min-qty', t('Minimum quantity', 'குறைந்த அளவு', 'न्यूनतम मात्रा'), draft.minQuantity, t('Or type an amount', 'அல்லது அளவை உள்ளிடு', 'या मात्रा लिखें'), value => set({ minQuantity: value }))}</View>
          </View>}
          {!valid && <Text allowFontScaling={scale} accessibilityLiveRegion="polite" style={[styles.error, regular]}>{t('Enter whole numbers and a valid price range.', 'முழு எண்களையும் சரியான விலை வரம்பையும் உள்ளிடவும்.', 'पूरी संख्या और सही दर सीमा भरें।')}</Text>}

          {(facets.verified > 0 || draft.verifiedOnly || facets.ratings.length > 0) && <View style={styles.section}>
            {heading(t('Grower', 'விவசாயி', 'किसान'))}
            <View style={styles.chips}>
              {(facets.verified > 0 || draft.verifiedOnly) && chip('filter-verified', t('Verified only', 'சரிபார்க்கப்பட்டவர் மட்டும்', 'केवल सत्यापित'), draft.verifiedOnly, facets.verified, () => set({ verifiedOnly: !draft.verifiedOnly }), 'checkbox')}
              {facets.ratings.map(option => chip(`filter-rating-${option.value}`, `★ ${option.value}+`, draft.minRating === option.value, option.count,
                () => set({ minRating: draft.minRating === option.value ? 0 : option.value }), 'checkbox'))}
            </View>
          </View>}

          {crop ? category : null}
          <View style={styles.section}>
            {heading(t('Sort By', 'வரிசைப்படுத்து', 'क्रम चुनें'))}
            <View style={styles.chips} accessibilityRole="radiogroup">{sorts.map(([id, label]) => chip(`filter-sort-${id}`, label, draft.sortBy === id, null, () => set({ sortBy: id })))}</View>
          </View>
        </ScrollView>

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
  sheet: { maxHeight: '90%', width: '100%', maxWidth: 640, alignSelf: 'center', backgroundColor: colors.canvas, borderTopLeftRadius: 24, borderTopRightRadius: 24, overflow: 'hidden' } as const,
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, paddingLeft: 24, paddingRight: 12, paddingTop: 12 } as const,
  title: { flex: 1, fontSize: 18, lineHeight: 26, color: colors.text } as const,
  close: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center' } as const,
  body: { flexGrow: 0, flexShrink: 1 } as const,
  bodyContent: { paddingHorizontal: 24, paddingBottom: 16, gap: 20 } as const,
  group: { gap: 20 } as const,
  section: { gap: 8 } as const,
  label: { fontSize: 14, lineHeight: 20, color: colors.text } as const,
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 } as const,
  chip: { minHeight: 48, maxWidth: '100%', justifyContent: 'center', paddingHorizontal: 14, paddingVertical: 8, borderRadius: radius.control, borderWidth: 1, borderColor: colors.controlBorder, backgroundColor: colors.surface } as const,
  chipOn: { backgroundColor: colors.primary, borderColor: colors.primary } as const,
  pressed: { backgroundColor: colors.primarySoft } as const,
  off: { opacity: 0.45 } as const,
  chipText: { fontSize: 13, lineHeight: 20, color: colors.text } as const,
  chipTextOn: { color: colors.onPrimary } as const,
  count: { fontSize: 12, color: colors.secondary } as const,
  hint: { fontSize: 12, lineHeight: 18, color: colors.secondary } as const,
  rangeValues: { flexDirection: 'row', justifyContent: 'space-between', gap: 12 } as const,
  rangeValue: { fontSize: 18, lineHeight: 26, color: colors.primary } as const,
  bars: { flexDirection: 'row', alignItems: 'flex-end', height: 40, gap: 2, marginHorizontal: 24, marginBottom: -16 } as const,
  bar: { flex: 1, borderTopLeftRadius: 3, borderTopRightRadius: 3, backgroundColor: colors.border } as const,
  barOn: { backgroundColor: colors.primary } as const,
  link: { minHeight: 48, alignSelf: 'flex-start', justifyContent: 'center' } as const,
  linkText: { fontSize: 13, lineHeight: 20, color: colors.primary, textDecorationLine: 'underline' } as const,
  inputs: { flexDirection: 'row', gap: 12 } as const,
  input: { flex: 1, minWidth: 0, minHeight: 48, paddingHorizontal: 12, borderRadius: radius.control, borderWidth: 1, borderColor: colors.controlBorder, backgroundColor: colors.surface, color: colors.text, fontSize: 14 } as const,
  error: { fontSize: 12, lineHeight: 18, color: colors.danger } as const,
  footer: { flexDirection: 'row', gap: 12, paddingHorizontal: 24, paddingTop: 12, paddingBottom: 20, borderTopWidth: 1, borderTopColor: colors.border } as const,
  footerTall: { flexDirection: 'column' } as const,
  half: { flex: 1, minWidth: 0 } as const,
  reset: { minHeight: 56, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 12, borderRadius: radius.control, borderWidth: 1, borderColor: colors.controlBorder } as const,
  resetText: { fontSize: 14, lineHeight: 20, color: colors.primary, textAlign: 'center' } as const,
  apply: { minHeight: 56, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 12, borderRadius: radius.control, backgroundColor: colors.action } as const,
  applyPressed: { backgroundColor: colors.actionPressed } as const,
  applyText: { fontSize: 14, lineHeight: 20, color: colors.onAction, textAlign: 'center' } as const,
});
