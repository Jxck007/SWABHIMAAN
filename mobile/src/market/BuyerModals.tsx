import type { ThemeColors } from '../ui/tokens';
import { ThemedText, useTheme, useThemedStyles, appearanceColor } from '../ui/theme';
import { MarketLineIcon } from './MarketLineIcon';
import { TopOffers } from './TopOffers';
import { offerPlace } from './top-offers';
import { LotGallery } from './LotGallery';
import { categoryLabel, marketCopy } from './copy';
import { marketPrice, marketProduceName, marketQuantity, marketUnitLabel } from './presentation';
import {localizeBuyerSystemText} from './system-copy';
import { languageFonts } from '../onboarding/copy';
import { useOnboardingPreferences } from '../onboarding/preferences';
import { useEffect, useState, useRef } from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  type TextInputProps,
  type TextProps,
  View,
} from 'react-native';
import {
  getMinimumLotQuantity,
  isBidExpired,
  validateBidSubmission,
  validateUnitFilters,
} from './bid-domain';
import {
  type BuyerBid,
  defaultFilters,
  type FilterState,
  formatCurrency,
  getHarvestTheme,
  type ProduceCategory,
  type ProduceLot,
  type SortOption,
} from './buyer-data';

// Native-script fonts are already bundled. Do not force a Latin-only face on translations.
function SheetText({ style, ...props }: TextProps) {
  const { locale } = useOnboardingPreferences();
  const font = languageFonts(locale);
  const strong = /600|700/.test(String(StyleSheet.flatten(style)?.fontFamily ?? ''));
  return <ThemedText {...props} style={[style, locale !== 'en' && { fontFamily: strong ? font.strong : font.regular }]} />;
}
function SheetInput({ style, ...props }: TextInputProps) {
  const { locale } = useOnboardingPreferences();
  return <TextInput {...props} style={[style, locale !== 'en' && { fontFamily: languageFonts(locale).regular }]} />;
}

const defaultCategories: ProduceCategory[] = ['All', 'Fruits', 'Vegetables', 'Grains'];
const sortOptions: { id: SortOption; label: string }[] = [
  { id: 'price_asc', label: 'Price: Low to High' },
  { id: 'price_desc', label: 'Price: High to Low' },
  { id: 'stock_desc', label: 'Highest Stock' },
];

export function SearchFiltersSheet({
  visible,
  initial,
  availableCategories=defaultCategories,
  reduceMotion = false,
  onClose,
  onApply,
}: {
  visible: boolean;
  initial: FilterState;
  availableCategories?:ProduceCategory[];
  reduceMotion?: boolean;
  onClose: () => void;
  onApply: (next: FilterState) => void;
}) {
  const { colors } = useTheme();
  const harvestTheme = getHarvestTheme(colors);
  const styles = useThemedStyles(createStyles);
  const {locale} = useOnboardingPreferences();
  const t=(en:string,ta:string,hi:string)=>locale==='ta'?ta:locale==='hi'?hi:en;
  const [draft, setDraft] = useState<FilterState>(initial);
  const validFilters = validateUnitFilters(draft);
  useEffect(() => {
    if (visible) setDraft(initial);
  }, [visible, initial]);

  return (
    <Modal visible={visible} transparent animationType={reduceMotion ? 'none' : 'fade'} onRequestClose={onClose}>
      <KeyboardAvoidingView
        style={styles.backdrop}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <Pressable style={styles.dismissArea} onPress={onClose} />
        <View testID="market-filter-sheet" style={styles.filterSheet} accessibilityViewIsModal>
          <View style={styles.filterHandle} />
          <View style={styles.filterHeader}>
            <SheetText style={styles.filterTitle}>{t("Search & Filters", "தேடல் மற்றும் வடிகட்டிகள்", "खोज और फ़िल्टर")}</SheetText>
            <Pressable accessibilityRole="button" accessibilityLabel={t("Close", "மூடு", "बंद करें")} style={({pressed})=>[styles.closeButton,pressed&&{opacity:0.75}]} onPress={onClose}>
              <MarketLineIcon name="close" size={20} color={harvestTheme.primary}/>
            </Pressable>
          </View>

          <ScrollView style={styles.sheetBody} contentContainerStyle={styles.filterBodyContent} keyboardShouldPersistTaps="handled">
            <View style={styles.filterCard}>
              <SheetText style={styles.filterSectionLabel}>{t("Category", "வகை", "श्रेणी")}</SheetText>
              <View style={styles.filterChipRow} accessibilityRole="radiogroup" accessibilityLabel={t("Category","வகை","श्रेणी")}>
                {availableCategories.map((cat) => {
                  const active = draft.category === cat;
                  return (
                    <Pressable
                      key={cat} testID={`filter-category-${cat.toLowerCase()}`}
                      accessibilityRole="radio" accessibilityState={{ checked: active }} aria-checked={active}
                      onPress={() => setDraft((prev) => ({ ...prev, category: cat }))}
                      style={({pressed})=>[styles.filterChip, active && styles.filterChipActive, pressed && !active && styles.filterChipPressed]}
                    >
                      <SheetText style={[styles.filterChipText, active && styles.filterChipTextActive]}>{categoryLabel(cat,locale)}</SheetText>
                    </Pressable>
                  );
                })}
              </View>
            </View>

            <View style={styles.filterCard}>
              <SheetText style={styles.filterSectionLabel}>{t('Unit', 'அலகு', 'इकाई')}</SheetText>
              <View style={styles.segmentTrack} accessibilityRole="radiogroup" accessibilityLabel={t('Unit', 'அலகு', 'इकाई')}>
                {(['all', 'kg', 'box'] as const).map(unit => {
                  const active = draft.unit === unit;
                  return (
                    <Pressable key={unit} testID={`unit-filter-${unit}`} accessibilityRole="radio" accessibilityState={{selected: active, checked: active}} aria-checked={active}
                      style={({pressed})=>[styles.segmentItem, active && styles.segmentItemActive, pressed && !active && {opacity:0.75}]}
                      onPress={() => setDraft(prev => ({...prev, unit, minPrice: '', maxPrice: '', minQuantity: ''}))}>
                      <SheetText style={[styles.segmentText, active && styles.segmentTextActive]}>{unit === 'all' ? t('All units','அனைத்தும்','सभी') : unit === 'kg' ? t('kg','கிலோ','किलो') : t('Box','பெட்டி','बक्सा')}</SheetText>
                    </Pressable>
                  );
                })}
              </View>
              {draft.unit === 'all' && <SheetText style={styles.filterHint}>{t('Choose a unit to filter by price or quantity. Results are sorted within each unit.', 'விலை அல்லது அளவை வடிகட்ட அலகைத் தேர்ந்தெடுக்கவும்.', 'दर या मात्रा फ़िल्टर करने के लिए इकाई चुनें।')}</SheetText>}
              {draft.unit !== 'all' && <View style={styles.filterInputsWrap}>
                <View style={styles.filterInputGroup}>
                  <SheetText style={styles.filterInputLabel}>{t("Price range", "விலை வரம்பு", "दर की सीमा")} (₹/{marketUnitLabel(draft.unit, locale)})</SheetText>
                  <View style={styles.rowGap}>
                    <SheetInput
                      style={[styles.filterInput, styles.flexInput]}
                      placeholder={t("₹ min", "₹ குறைந்த", "₹ न्यून")}
                      placeholderTextColor={harvestTheme.muted}
                      keyboardType="numeric"
                      value={draft.minPrice}
                      testID="filter-min-price" accessibilityLabel={t('Minimum price','குறைந்த விலை','न्यूनतम दर')}
                      onChangeText={(v) => setDraft((prev) => ({ ...prev, minPrice: v }))}
                    />
                    <SheetText style={styles.dash}>–</SheetText>
                    <SheetInput
                      style={[styles.filterInput, styles.flexInput]}
                      placeholder={t("₹ max", "₹ அதிக", "₹ अधिक")}
                      placeholderTextColor={harvestTheme.muted}
                      keyboardType="numeric"
                      value={draft.maxPrice}
                      testID="filter-max-price" accessibilityLabel={t('Maximum price','அதிக விலை','अधिकतम दर')}
                      onChangeText={(v) => setDraft((prev) => ({ ...prev, maxPrice: v }))}
                    />
                  </View>
                </View>

                <View style={styles.filterInputGroup}>
                  <SheetText style={styles.filterInputLabel}>{t("Minimum quantity", "குறைந்த அளவு", "न्यूनतम मात्रा")} ({marketUnitLabel(draft.unit, locale)})</SheetText>
                  <SheetInput
                    style={styles.filterInput}
                    placeholder={t("Enter quantity", "அளவை உள்ளிடு", "मात्रा भरें")}
                    placeholderTextColor={harvestTheme.muted}
                    keyboardType="numeric"
                    value={draft.minQuantity}
                    testID="filter-min-qty" accessibilityLabel={t('Minimum quantity','குறைந்த அளவு','न्यूनतम मात्रा')}
                    onChangeText={(v) => setDraft((prev) => ({ ...prev, minQuantity: v }))}
                  />
                </View>
              </View>}
              {!validFilters && <SheetText accessibilityLiveRegion="polite" style={styles.errorText}>{t('Enter whole numbers and a valid price range.', 'முழு எண்களையும் சரியான விலை வரம்பையும் உள்ளிடவும்.', 'पूरी संख्या और सही दर सीमा भरें।')}</SheetText>}
            </View>

            <View style={styles.filterCard}>
              <SheetText style={styles.filterSectionLabel}>{t("Sort By", "வரிசைப்படுத்து", "क्रम चुनें")}</SheetText>
              <View style={styles.sortList} accessibilityRole="radiogroup" accessibilityLabel={t("Sort By", "வரிசைப்படுத்து", "क्रम चुनें")}>
                {sortOptions.map((opt, idx) => {
                  const active = draft.sortBy === opt.id;
                  return (
                    <Pressable
                      key={opt.id}
                      accessibilityRole="radio" accessibilityState={{ selected: active, checked: active }} aria-checked={active}
                      onPress={() => setDraft((prev) => ({ ...prev, sortBy: opt.id }))}
                      style={({pressed})=>[styles.sortRow, idx > 0 && styles.sortRowBorder, active && styles.sortRowActive, pressed && !active && styles.filterChipPressed]}
                    >
                      <SheetText style={[styles.sortRowText, active && styles.sortRowTextActive]}>{({price_asc:t('Price: Low to High','விலை: குறை முதல் அதிகம்','दर: कम से अधिक'),price_desc:t('Price: High to Low','விலை: அதிகம் முதல் குறை','दर: अधिक से कम'),stock_desc:t('Highest Stock','அதிக இருப்பு','अधिकतम स्टॉक')})[opt.id]}</SheetText>
                      <View aria-hidden style={[styles.radioOuter, active && styles.radioOuterActive]}>
                        {active && <View style={styles.radioInner} />}
                      </View>
                    </Pressable>
                  );
                })}
              </View>
            </View>
          </ScrollView>

          <View style={styles.filterFooter}>
            <Pressable
              testID="filter-reset" accessibilityRole="button" style={({pressed})=>[styles.filterResetBtn, styles.flex1, pressed && styles.filterChipPressed]}
              onPress={() => {
                setDraft(defaultFilters);
                onApply(defaultFilters);
                onClose();
              }}
            >
              <SheetText style={styles.filterResetText}>{t("Reset", "மீட்டமை", "रीसेट करें")}</SheetText>
            </Pressable>
            <Pressable
              testID="apply-unit-filters" accessibilityRole="button" accessibilityLabel={t("Apply Filters", "வடிகட்டிகளைப் பயன்படுத்து", "फ़िल्टर लागू करें")} accessibilityState={{ disabled: !validFilters }} disabled={!validFilters}
              style={({pressed})=>[styles.filterApplyBtn, styles.flex1, pressed && validFilters && styles.filterApplyPressed, !validFilters && styles.btnDisabled]}
              onPress={() => {
                if (!validFilters) return;
                onApply(draft);
                onClose();
              }}
            >
              <SheetText style={styles.filterApplyText}>{t("Apply Filters", "பயன்படுத்து", "फ़िल्टर लागू करें")}</SheetText>
            </Pressable>
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

export type OfferDraftText = { priceText: string; qtyText: string };
export type OfferFormOptions = {
  draft?: OfferDraftText;
  onDraftChange?: (lotId: string, next: OfferDraftText) => void;
  onSubmit: (lot: ProduceLot, offerPrice: number, quantityKg: number) => void;
  /** Set while the buyer still has to verify: the main button keeps the typed offer and starts verification. */
  verifyLabel?: string;
  onVerify?: (lot: ProduceLot) => void;
};

/** The one place an offer is typed, checked and sent. The drawer and the lot page both use it. */
export function useOfferForm(lot: ProduceLot | null, { draft, onDraftChange, onSubmit, verifyLabel, onVerify }: OfferFormOptions) {
  const [priceText, setPriceText] = useState('');
  const [qtyText, setQtyText] = useState('');
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [reviewing,setReviewing]=useState(false);
  const reviewLot=useRef<string|null>(null);

  const unit = lot?.unit ?? 'kg';
  const unitStep = unit === 'box' ? 5 : 50;
  const verifyFirst = Boolean(verifyLabel && onVerify);

  useEffect(() => {
    if (lot) {
      setPriceText(draft?.priceText ?? '');
      setQtyText(draft?.qtyText ?? '');
      setSubmitError(null);
    }
  }, [lot, draft, unitStep, unit]);

  useEffect(()=>{
    if(reviewLot.current!==(lot?.id??null)){setReviewing(false);reviewLot.current=lot?.id??null;}
  },[lot?.id]);

  const minQty = lot ? getMinimumLotQuantity(lot.availableKg, unitStep) : 0;
  const validation = validateBidSubmission({
    availableKg: lot?.availableKg ?? 0,
    quantityRaw: qtyText,
    rateRaw: priceText,
    step: unitStep,
    isOwnListing: false,
  });
  const change = (next: OfferDraftText) => {
    if (!lot) return;
    setPriceText(next.priceText); setQtyText(next.qtyText);
    onDraftChange?.(lot.id, next);
    setSubmitError(null); setReviewing(false);
  };
  const error = (!validation.ok && (priceText.length>0 || qtyText.length>0)) || submitError
    ? submitError || (!validation.ok ? validation.error : '') : '';

  return {
    unit, unitStep, minQty, priceText, qtyText, validation, reviewing, verifyFirst, verifyLabel, error,
    total: validation.ok ? validation.price * validation.quantityKg : null,
    updatePrice: (next: string) => change({ priceText: next, qtyText }),
    updateQty: (next: string) => change({ priceText, qtyText: next }),
    edit: () => setReviewing(false),
    press: () => {
      if (!lot) return;
      if (!validation.ok) { setSubmitError(validation.error); return; }
      // The price summary comes first. Verification follows it; the draft is already saved by onDraftChange.
      if (!reviewing){setReviewing(true);return;}
      if (verifyFirst){onVerify?.(lot);return;}
      onSubmit(lot, validation.price, validation.quantityKg);
    },
  };
}
export type OfferForm = ReturnType<typeof useOfferForm>;

/** How far the typed price sits from the seller's, in words. */
const priceApart = (gap: number, t: (en: string, ta: string, hi: string) => string) => gap === 0 ? t('Same price', 'அதே விலை', 'वही दर')
  : gap < 0 ? t(`${formatCurrency(-gap)} less`, `${formatCurrency(-gap)} குறைவு`, `${formatCurrency(-gap)} कम`)
  : t(`${formatCurrency(gap)} more`, `${formatCurrency(gap)} அதிகம்`, `${formatCurrency(gap)} ज़्यादा`);

/** Terms, the two fields (or the review) and any message. */
export function OfferFields({ lot, form, resumed = false }: { lot: ProduceLot; form: OfferForm; resumed?: boolean }) {
  const { colors } = useTheme();
  const harvestTheme = getHarvestTheme(colors);
  const styles = useThemedStyles(createStyles);
  const {locale} = useOnboardingPreferences();
  const t=(en:string,ta:string,hi:string)=>locale==='ta'?ta:locale==='hi'?hi:en;
  const { unit, unitStep, minQty, priceText, qtyText, validation, reviewing, verifyFirst, error } = form;
  return <>
          {!reviewing && <TopOffers lot={lot} locale={locale} compact onBeat={rate => form.updatePrice(String(rate))} />}
          {!reviewing && <View style={styles.offerTerms}>
            <View style={styles.rowBetweenInline}><SheetText style={styles.label}>{t('Asking rate','கேட்கும் விலை','माँगी दर')}</SheetText><SheetText style={styles.availHint}>{marketPrice(lot.askingRate,unit,locale)}</SheetText></View>
            <View style={styles.rowBetweenInline}><SheetText style={styles.label}>{t('Minimum quantity','குறைந்த அளவு','न्यूनतम मात्रा')}</SheetText><SheetText style={styles.availHint}>{marketQuantity(minQty,unit,locale)}</SheetText></View>
          </View>}
          {reviewing && validation.ok ? <View style={styles.offerTerms} testID="offer-review">
            <SheetText style={styles.offerName}>{t('Your offer summary','உங்கள் விலைச் சுருக்கம்','आपके प्रस्ताव का सार')}</SheetText>
            {([[t('Your price','உங்கள் விலை','आपकी दर'), marketPrice(validation.price,unit,locale)],
              [t('Seller price','விற்பவர் விலை','विक्रेता की दर'), marketPrice(lot.askingRate,unit,locale)],
              [t('Difference','வித்தியாசம்','अंतर'), priceApart(validation.price - lot.askingRate, t)],
              [t('Quantity','அளவு','मात्रा'), marketQuantity(validation.quantityKg,unit,locale)]] as const).map(([label,value],row) =>
              <View key={label} style={styles.rowBetweenInline}><SheetText style={styles.label}>{label}</SheetText><SheetText style={row===0?styles.offerName:styles.availHint}>{value}</SheetText></View>)}
            {!!lot.topOffers?.length && <SheetText testID="offer-place" style={styles.offerNote}>{(place => place === 1
              ? t('Yours would be the highest offer.', 'உங்களுடையதே உயர்ந்த விலையாக இருக்கும்.', 'आपकी बोली सबसे ऊँची होगी।')
              : t(`Yours would be number ${place}. Offer more than ${formatCurrency(lot.topOffers!.find(offer => !offer.mine)!.rate)} to be highest.`, `உங்களுடையது ${place}-வது இடம். முதலிடத்திற்கு ${formatCurrency(lot.topOffers!.find(offer => !offer.mine)!.rate)}-ஐ விட அதிகம் கூறுங்கள்.`, `आपकी बोली ${place} नंबर पर होगी। सबसे ऊपर आने के लिए ${formatCurrency(lot.topOffers!.find(offer => !offer.mine)!.rate)} से ज़्यादा दें।`))(offerPlace(lot.topOffers, validation.price))}</SheetText>}
            <Pressable accessibilityRole="button" style={styles.secondaryBtn} onPress={form.edit} testID="offer-edit-review"><SheetText style={styles.secondaryBtnText}>{t('Edit offer','விலையைத் திருத்து','प्रस्ताव बदलें')}</SheetText></Pressable>
          </View>:<View style={styles.offerFields}>
            <View style={[styles.fieldGroup,styles.flex1]}>
              <SheetText style={styles.label}>{t('Your rate','உங்கள் விலை','आपकी दर')} (₹/{marketUnitLabel(unit,locale)})</SheetText>
              <SheetInput style={styles.input} keyboardType="decimal-pad" accessibilityLabel={t(`Offer price per ${unit} in rupees`,`ஒரு ${marketUnitLabel(unit,locale)} விலை ரூபாயில்`,`प्रति ${marketUnitLabel(unit,locale)} दर रुपये में`)} value={priceText} testID="offer-rate" onChangeText={form.updatePrice} placeholder={String(Math.round(lot.askingRate))} placeholderTextColor={harvestTheme.muted}/>
            </View>
            <View style={[styles.fieldGroup,styles.flex1]}>
              <SheetText style={styles.label}>{t('Quantity','அளவு','मात्रा')} ({marketUnitLabel(unit,locale)})</SheetText>
              <SheetInput style={styles.input} keyboardType="decimal-pad" accessibilityLabel={t(`Offer quantity in ${unit}`,`${marketUnitLabel(unit,locale)} அளவு`,`${marketUnitLabel(unit,locale)} में मात्रा`)} value={qtyText} testID="offer-quantity" onChangeText={form.updateQty} placeholder={String(minQty||unitStep)} placeholderTextColor={harvestTheme.muted}/>
            </View>
          </View>}
          {!!error && (
            <SheetText accessibilityLiveRegion="polite" testID="offer-error" style={styles.errorText}>{localizeBuyerSystemText(error,locale,unit==='box'?'box':'kg')}</SheetText>
          )}
          {verifyFirst && <SheetText testID="offer-kept-note" style={styles.offerNote}>{t("We'll keep this offer while you verify your business. It will be here, ready to send.","வணிகத்தைச் சரிபார்க்கும் வரை இந்த விலையை வைத்திருப்போம். பிறகு அனுப்பத் தயாராக இருக்கும்.","व्यवसाय सत्यापित होने तक यह प्रस्ताव सहेजा रहेगा। फिर यह भेजने के लिए तैयार मिलेगा।")}</SheetText>}
          {!verifyFirst && resumed && <SheetText testID="offer-resumed-note" style={styles.offerNote}>{t('Your offer is saved. Review it and send.','உங்கள் விலை சேமிக்கப்பட்டது. பார்த்து அனுப்புங்கள்.','आपका प्रस्ताव सहेजा गया है। देखकर भेजें।')}</SheetText>}
  </>;
}

/** Running total and the one button: review, then send (or verify first). */
export function OfferFooter({ form }: { form: OfferForm }) {
  const styles = useThemedStyles(createStyles);
  const {locale} = useOnboardingPreferences();
  const t=(en:string,ta:string,hi:string)=>locale==='ta'?ta:locale==='hi'?hi:en;
  const { unit, validation, total, reviewing, verifyFirst, verifyLabel } = form;
  const sendsToVerify = verifyFirst && reviewing;
  const canSubmit = validation.ok;
  return <>
          <View style={styles.stickyTotal} accessibilityLiveRegion="polite">
            <View style={styles.flex1}><SheetText style={styles.totalLabel}>{t("Total", "மொத்தம்", "कुल")}</SheetText>
            {validation.ok&&<SheetText style={styles.availHint}>{marketQuantity(validation.quantityKg,unit,locale)} × {formatCurrency(validation.price)}</SheetText>}</View>
            <SheetText testID="offer-total" style={styles.totalValue}>{total===null?'—':formatCurrency(total)}</SheetText>
          </View>
          <Pressable
            testID={sendsToVerify?"offer-verify-first":reviewing?"offer-confirm":"offer-submit"} accessibilityRole="button" accessibilityState={{disabled: !canSubmit}}
            disabled={!canSubmit}
            onPress={form.press}
            style={[styles.primaryBtn, !canSubmit && styles.btnDisabled]}
          >
            <SheetText style={styles.primaryBtnText}>{sendsToVerify?verifyLabel:reviewing?t("Send offer", "விலை அனுப்பு", "बोली भेजें"):t("Review offer","விலையைப் பரிசீலி","प्रस्ताव की समीक्षा करें")}</SheetText>
          </Pressable>
  </>;
}

export function PlaceBidSheet({
  lot,
  reduceMotion = false,
  onClose,
  resumed = false,
  ...options
}: OfferFormOptions & {
  lot: ProduceLot | null;
  reduceMotion?: boolean;
  onClose: () => void;
  /** The offer was typed before verification and is back, ready to send. */
  resumed?: boolean;
}) {
  const { colors } = useTheme();
  const harvestTheme = getHarvestTheme(colors);
  const styles = useThemedStyles(createStyles);
  const {locale} = useOnboardingPreferences();
  const t=(en:string,ta:string,hi:string)=>locale==='ta'?ta:locale==='hi'?hi:en;
  const form = useOfferForm(lot, options);
  const { unit } = form;

  if (!lot) return null;

  return (
    <Modal visible={Boolean(lot)} transparent animationType={reduceMotion ? 'none' : 'slide'} onRequestClose={onClose}>
      <KeyboardAvoidingView
        style={styles.backdrop}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <Pressable style={styles.dismissArea} onPress={onClose} />
        <View style={[styles.sheet,styles.tradeSheet]} accessibilityViewIsModal testID="buyer-offer-sheet">
          <View style={[styles.handle,styles.tradeHandle]} />
          <View style={styles.sheetHeader}>
            <SheetText style={[styles.sheetTitle,styles.tradeTitle]}>{t("Make an offer", "விலை முன்வை", "बोली लगाएँ")}</SheetText>
            <Pressable accessibilityRole="button" style={styles.closeButton} onPress={onClose} accessibilityLabel={t("Close offer drawer", "விலையை மூடு", "पेशकश बंद करें")}>
              <MarketLineIcon name="close" size={20} color={harvestTheme.primary}/>
            </Pressable>
          </View>

          <ScrollView style={styles.offerScroll} contentContainerStyle={styles.sheetBodyContent} keyboardShouldPersistTaps="handled">
          <View style={styles.offerLotHeader}>
            <LotGallery key={lot.id} images={lot.images} fallback={lot.image} height={96} compact resizeMode="cover" style={styles.offerPhoto}
              label={marketProduceName(lot.id, lot.title, locale)} missingLabel={marketCopy[locale].photoUnavailable}
              previousLabel={marketCopy[locale].previousPhoto} nextLabel={marketCopy[locale].nextPhoto} galleryTestID="buyer-offer-gallery" />
            <View style={styles.flex1}><SheetText style={styles.offerName}>{marketProduceName(lot.id,lot.title,locale)}</SheetText>
              <SheetText style={styles.availHint}>{marketQuantity(lot.availableKg,unit,locale)} {t('available','கிடைக்கும்','उपलब्ध')}</SheetText></View>
          </View>
          <OfferFields lot={lot} form={form} resumed={resumed} />
          </ScrollView>
          <OfferFooter form={form} />
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

export function ReviewCounterofferSheet({
  bid,
  nowMs = Date.now(),
  hasVoucher = false,
  reduceMotion = false,
  onClose,
  onAccept,
  onDecline,
}: {
  bid: BuyerBid | null;
  nowMs?:number;
  hasVoucher?: boolean;
  reduceMotion?: boolean;
  onClose: () => void;
  onAccept: (bid: BuyerBid) => void;
  onDecline: (bid: BuyerBid) => void;
}) {
  const styles = useThemedStyles(createStyles);
  const { colors } = useTheme(), harvestTheme = getHarvestTheme(colors);
  const {locale}=useOnboardingPreferences();
  const t=(en:string,ta:string,hi:string)=>locale==='ta'?ta:locale==='hi'?hi:en;
  if (!bid || !bid.counterPrice) return null;
  const unit = bid.unit ?? 'kg';
  const newTotal = bid.counterPrice * bid.quantityKg;
  const expired = isBidExpired(bid.expiresAtMs,nowMs);
  const remainingMinutes=bid.expiresAtMs===undefined?null:Math.max(0,Math.ceil((bid.expiresAtMs-nowMs)/60000));
  const expiry=remainingMinutes===null?null:expired?t('Expired','காலாவதியானது','समाप्त'):t('Time left','மீதமுள்ள நேரம்','शेष समय')+' '+Math.floor(remainingMinutes/60)+'h '+remainingMinutes%60+'m';

  return (
    <Modal visible={Boolean(bid)} transparent animationType={reduceMotion ? 'none' : 'slide'} onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <Pressable style={styles.dismissArea} onPress={onClose} />
        <View style={[styles.sheet,styles.tradeSheet]} accessibilityViewIsModal testID="buyer-counter-sheet">
          <View style={[styles.handle,styles.tradeHandle]} />
          <View style={styles.sheetHeader}>
            <SheetText style={[styles.sheetTitle,styles.tradeTitle]}>{t("Price changed", "விலை மாறியது", "दर बदली")}</SheetText>
            <Pressable accessibilityRole="button" style={styles.closeButton} onPress={onClose} accessibilityLabel={t("Close", "மூடு", "बंद करें")}>
              <MarketLineIcon name="close" size={20} color={harvestTheme.primary}/>
            </Pressable>
          </View>

          <ScrollView style={styles.offerScroll} contentContainerStyle={styles.sheetBodyContent}>
          <View style={styles.counterSummary}>
            <SheetText style={styles.counterStatus}>{expired?t('Expired','காலாவதியானது','समाप्त'):t("Your response needed","உங்கள் பதில் தேவை","आपका जवाब चाहिए")}</SheetText>
            <SheetText style={styles.sheetTitle}>{marketProduceName(bid.lotId,bid.title,locale)}</SheetText>
            <SheetText style={styles.availHint}>{marketQuantity(bid.quantityKg,unit,locale)}{expiry?' · '+expiry:''}</SheetText>
          </View>
          <View style={[styles.compareCard,styles.compareCardHighlight]}>
            <SheetText style={styles.compareLabel}>{t("Grower counter", "விவசாயி எதிர் விலை", "उत्पादक की नई दर")}</SheetText>
            <SheetText style={styles.counterRate}>{marketPrice(bid.counterPrice,unit,locale)}</SheetText>
            <SheetText style={styles.compareLabel}>{t("Your offer", "உங்கள் விலை", "आपकी पेशकश")} · {marketPrice(bid.offerPrice,unit,locale)}</SheetText>
          </View>
          {hasVoucher && (
            <View style={styles.voucherHint}>
              <SheetText style={styles.voucherHintText}>
                {t("Voucher remains available until contact access is confirmed.", "தொடர்பு அணுகல் உறுதிப்படுத்தும் வரை வவுச்சர் கிடைக்கும்.", "संपर्क की पुष्टि तक कूपन उपलब्ध रहेगा।")}
              </SheetText>
            </View>
          )}

          </ScrollView>
          <View style={styles.stickyTotal}><View style={styles.flex1}><SheetText style={styles.totalLabel}>{t("Total", "மொத்தம்", "कुल")}</SheetText><SheetText style={styles.availHint}>{marketQuantity(bid.quantityKg,unit,locale)} × {formatCurrency(bid.counterPrice)}</SheetText></View><SheetText testID="counter-total" style={styles.totalValue}>{formatCurrency(newTotal)}</SheetText></View>
          <View style={styles.sheetFooterRow}>
            <Pressable accessibilityRole="button" style={[styles.secondaryBtn, styles.flex1]} onPress={() => onDecline(bid)}>
              <SheetText style={styles.secondaryBtnText}>{t("Decline", "நிராகரி", "अस्वीकारें")}</SheetText>
            </Pressable>
            <Pressable style={[styles.primaryBtn,styles.flex1,expired&&styles.btnDisabled]} accessibilityRole="button" accessibilityState={{disabled:expired}} disabled={expired} onPress={() => onAccept(bid)}>
              <SheetText style={styles.primaryBtnText}>
                {t("Accept offer", "விலையை ஏற்கவும்", "पेशकश स्वीकारें")}
              </SheetText>
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
}

export function WithdrawBidDialog({
  bid,
  reduceMotion = false,
  onCancel,
  onConfirm,
}: {
  bid: BuyerBid | null;
  reduceMotion?: boolean;
  onCancel: () => void;
  onConfirm: (bid: BuyerBid, reason: string) => void;
}) {
  const { colors } = useTheme();
  const harvestTheme = getHarvestTheme(colors);
  const styles = useThemedStyles(createStyles);
  const {locale} = useOnboardingPreferences();
  const t=(en:string,ta:string,hi:string)=>locale==='ta'?ta:locale==='hi'?hi:en;
  const [reason, setReason] = useState('');
  useEffect(() => { setReason(''); }, [bid?.id]);
  if (!bid) return null;
  const valid = reason.trim().length > 0 && reason.trim().length <= 240;
  const label = t('Reason (required)', 'காரணம் (கட்டாயம்)', 'कारण (ज़रूरी)');
  const reasons = [
    {id:'price', label:t('Price changed', 'விலை மாறியது', 'दर बदल गई')},
    {id:'needs', label:t('No longer needed', 'இனி தேவையில்லை', 'अब ज़रूरत नहीं')},
    {id:'another', label:t('Found another lot', 'வேறு சரக்கு கிடைத்தது', 'दूसरी खेप मिल गई')},
  ];
  return (
    <Modal visible={Boolean(bid)} transparent animationType={reduceMotion ? 'none' : 'slide'} onRequestClose={onCancel}>
      <KeyboardAvoidingView style={styles.backdrop} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <Pressable style={styles.dismissArea} onPress={onCancel} accessible={false} />
        <View style={[styles.sheet,styles.withdrawSheet]} accessibilityViewIsModal testID="withdraw-sheet">
          <View style={styles.handle} />
          <View style={styles.sheetHeader}>
            <SheetText style={styles.sheetTitle}>{t('Withdraw bid?', 'ஏலத்தைத் திரும்பப் பெறவா?', 'बोली वापस लें?')}</SheetText>
            <Pressable accessibilityRole="button" style={styles.closeButton} onPress={onCancel}
              accessibilityLabel={t('Close withdrawal', 'திரும்பப் பெறுவதை மூடு', 'वापसी बंद करें')}>
              <MarketLineIcon name="close" size={20} color={harvestTheme.primary}/>
            </Pressable>
          </View>
          <ScrollView style={styles.sheetBody} keyboardShouldPersistTaps="handled" contentContainerStyle={styles.withdrawContent}>
            <SheetText style={styles.withdrawSummary}>{marketProduceName(bid.lotId, bid.title, locale)} · {marketQuantity(bid.quantityKg, bid.unit ?? 'kg', locale)} @ {marketPrice(bid.counterPrice ?? bid.offerPrice, bid.unit ?? 'kg', locale)}</SheetText>
            <SheetText style={styles.label}>{label}</SheetText>
            <View style={styles.pillRow}>
              {reasons.map(option => {
                const selected=reason === option.label;
                return <Pressable key={option.id} testID={`withdraw-reason-${option.id}`} accessibilityRole="radio"
                  accessibilityState={{ checked: selected }} aria-checked={selected} onPress={() => setReason(option.label)}
                  style={[styles.pill, selected && styles.pillActive]}>
                  <SheetText style={[styles.pillText, selected && styles.pillTextActive]}>{option.label}</SheetText>
                </Pressable>;
              })}
            </View>
            <SheetInput testID="withdraw-reason" accessibilityLabel={label} style={[styles.input, styles.withdrawInput]}
              placeholder={t('Or write your reason', 'அல்லது காரணத்தை எழுதவும்', 'या अपना कारण लिखें')}
              placeholderTextColor={harvestTheme.muted} value={reason} onChangeText={setReason} multiline maxLength={240} />
          </ScrollView>
          <View style={styles.withdrawActions}>
            <Pressable testID="withdraw-cancel" accessibilityRole="button" style={[styles.secondaryBtn, styles.flex1]} onPress={onCancel}>
              <SheetText style={styles.secondaryBtnText}>{t('Cancel', 'ரத்து', 'रद्द करें')}</SheetText>
            </Pressable>
            <Pressable testID="withdraw-confirm" accessibilityRole="button" accessibilityState={{ disabled: !valid }}
              disabled={!valid} style={[styles.dangerBtn, styles.withdrawConfirm, styles.flex1, !valid && styles.btnDisabled]}
              onPress={() => { if (valid) onConfirm(bid, reason.trim()); }}>
              <SheetText style={[styles.primaryBtnText, { color: colors.onDanger }]}>{t('Withdraw', 'திரும்பப் பெறு', 'वापस लें')}</SheetText>
            </Pressable>
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const createStyles = (colors: ThemeColors) => {
  const harvestTheme = getHarvestTheme(colors);
  return StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: appearanceColor(colors, 'rgba(17, 30, 24, 0.45)', 'scrim'),
    justifyContent: 'flex-end',
    alignItems: 'center',
  },
  dismissArea: { flex: 1, width: '100%' },
  sheet: {
    width: '100%',
    maxWidth: 430,
    backgroundColor: harvestTheme.surface,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingHorizontal: 20,
    paddingTop: 10,
    paddingBottom: 24,
    gap: 16,
    maxHeight: '92%',
  },
  tradeSheet:{gap:6,paddingHorizontal:14,paddingBottom:14,backgroundColor:harvestTheme.surface},
  tradeHandle:{backgroundColor:harvestTheme.primary},
  tradeTitle:{color:harvestTheme.primary},
  offerLotHeader:{flexDirection:'row',alignItems:'center',gap:10},
  offerPhoto:{width:96,borderRadius:9},
  offerName:{fontFamily:'Manrope700',fontSize:15,color:harvestTheme.text},
  offerTerms:{borderWidth:1,borderColor:harvestTheme.border,backgroundColor:harvestTheme.bg,borderRadius:12,padding:10,gap:6},
  offerFields:{flexDirection:'row',alignItems:'flex-end',gap:10},
  tradeField:{backgroundColor:harvestTheme.surface,borderColor:harvestTheme.border,borderWidth:1,borderRadius:12,padding:12},
  stickyTotal:{backgroundColor:harvestTheme.softMint,borderWidth:1,borderColor:harvestTheme.border,padding:10,borderRadius:12,flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:6},
  counterSummary:{gap:4},
  counterStatus:{alignSelf:'flex-start',fontFamily:'NotoSans600',fontSize:13,backgroundColor:harvestTheme.amberBg,color:harvestTheme.amberText,borderRadius:10,paddingHorizontal:8,paddingVertical:5},
  counterRate:{fontFamily:'Manrope700',fontSize:26,color:harvestTheme.primary},
  handle: {
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: colors.controlBorder,
    opacity: 0.55,
    alignSelf: 'center',
  },
  filterSheet: {
    width: '100%',
    maxWidth: 480,
    backgroundColor: colors.canvas,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    borderTopWidth: 1,
    borderLeftWidth: 1,
    borderRightWidth: 1,
    borderColor: colors.border,
    paddingTop: 10,
    paddingBottom: 0,
    maxHeight: '90%',
    shadowColor: '#143624',
    shadowOffset: { width: 0, height: -8 },
    shadowOpacity: 0.14,
    shadowRadius: 24,
    elevation: 16,
    overflow: 'hidden',
  },
  filterHandle: {
    width: 40,
    height: 4,
    borderRadius: 999,
    backgroundColor: colors.controlBorder,
    opacity: 0.5,
    alignSelf: 'center',
    marginBottom: 8,
  },
  filterHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    backgroundColor: colors.canvas,
  },
  filterTitle: {
    fontFamily: 'Manrope700',
    fontSize: 20,
    lineHeight: 26,
    color: colors.text,
    flexShrink: 1,
  },
  filterBodyContent: {
    paddingHorizontal: 16,
    paddingVertical: 14,
    gap: 12,
  },
  filterCard: {
    backgroundColor: colors.surface,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 14,
    gap: 10,
  },
  filterSectionLabel: {
    fontFamily: 'NotoSans600',
    fontSize: 13,
    lineHeight: 18,
    letterSpacing: 0.2,
    color: colors.secondary,
  },
  filterChipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  filterChip: {
    minHeight: 48,
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 12,
    backgroundColor: colors.canvas,
    borderWidth: 1,
    borderColor: colors.border,
    justifyContent: 'center',
    alignItems: 'center',
  },
  filterChipActive: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  filterChipPressed: {
    backgroundColor: colors.primarySoft,
  },
  filterChipText: {
    fontFamily: 'NotoSans600',
    fontSize: 14,
    lineHeight: 20,
    color: colors.text,
  },
  filterChipTextActive: {
    color: colors.onPrimary,
  },
  segmentTrack: {
    flexDirection: 'row',
    backgroundColor: appearanceColor(colors, '#F4EEDB', 'primarySoft'),
    borderRadius: 14,
    padding: 4,
    gap: 4,
    borderWidth: 1,
    borderColor: colors.border,
  },
  segmentItem: {
    flex: 1,
    minHeight: 48,
    borderRadius: 10,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 8,
  },
  segmentItemActive: {
    backgroundColor: colors.primary,
  },
  segmentText: {
    fontFamily: 'NotoSans600',
    fontSize: 13,
    lineHeight: 18,
    color: colors.secondary,
    textAlign: 'center',
  },
  segmentTextActive: {
    color: colors.onPrimary,
  },
  filterHint: {
    fontFamily: 'NotoSans400',
    fontSize: 12.5,
    lineHeight: 18,
    color: colors.secondary,
  },
  filterInputsWrap: {
    gap: 10,
    paddingTop: 4,
  },
  filterInputGroup: {
    gap: 6,
  },
  filterInputLabel: {
    fontFamily: 'NotoSans600',
    fontSize: 13,
    lineHeight: 18,
    color: colors.text,
  },
  filterInput: {
    minHeight: 48,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.controlBorder,
    backgroundColor: colors.canvas,
    paddingHorizontal: 12,
    fontFamily: 'NotoSans400',
    fontSize: 15,
    color: colors.text,
  },
  sortList: {
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.canvas,
    overflow: 'hidden',
  },
  sortRow: {
    minHeight: 50,
    paddingHorizontal: 14,
    paddingVertical: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  sortRowBorder: {
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  sortRowActive: {
    backgroundColor: colors.primarySoft,
  },
  sortRowText: {
    fontFamily: 'NotoSans400',
    fontSize: 14,
    lineHeight: 20,
    color: colors.text,
    flex: 1,
  },
  sortRowTextActive: {
    fontFamily: 'NotoSans600',
    color: colors.primary,
  },
  radioOuter: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 2,
    borderColor: colors.controlBorder,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioOuterActive: {
    borderColor: colors.primary,
    backgroundColor: colors.primary,
  },
  radioInner: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: appearanceColor(colors, colors.action, 'onPrimary'),
  },
  filterFooter: {
    flexDirection: 'row',
    gap: 10,
    alignItems: 'stretch',
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 20,
    backgroundColor: colors.canvas,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  filterResetBtn: {
    minHeight: 52,
    borderRadius: 24,
    backgroundColor: colors.surface,
    borderWidth: 1.5,
    borderColor: colors.controlBorder,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 14,
  },
  filterResetText: {
    fontFamily: 'NotoSans600',
    fontSize: 15,
    color: colors.text,
    textAlign: 'center',
  },
  filterApplyBtn: {
    minHeight: 52,
    borderRadius: 24,
    backgroundColor: colors.action,
    borderWidth: 1.5,
    borderColor: colors.action,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 14,
  },
  filterApplyPressed: {
    backgroundColor: colors.actionPressed,
    borderColor: colors.actionPressed,
  },
  filterApplyText: {
    fontFamily: 'NotoSans600',
    fontSize: 15,
    color: colors.onAction,
    textAlign: 'center',
  },
  closeButton: { minWidth: 48, minHeight: 48, justifyContent: 'center', alignItems: 'center', paddingHorizontal: 8, flexShrink: 0 },
  offerScroll: { flexGrow: 0, flexShrink: 1 },
  sheetHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  sheetTitle: {
    fontFamily: 'Manrope700',
    fontSize: 18,
    flexShrink: 1,
    color: harvestTheme.text,
  },
  sheetBody: { flexGrow: 0, flexShrink: 1 },
  sheetBodyContent: { gap: 16, paddingBottom: 8 },
  fieldGroup: { gap: 6 },
  label: {
    fontFamily: 'NotoSans600',
    fontSize: 14, lineHeight: 21,
    color: harvestTheme.text,
  },
  pillRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  pill: {
    minHeight: 48, justifyContent: 'center',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
    backgroundColor: harvestTheme.bg,
    borderWidth: 1,
    borderColor: harvestTheme.borderSubtle,
  },
  pillActive: {
    backgroundColor: harvestTheme.softMint,
    borderColor: harvestTheme.primary,
  },
  pillText: {
    fontFamily: 'NotoSans600',
    fontSize: 13,
    color: harvestTheme.muted,
  },
  pillTextActive: {
    color: harvestTheme.primary,
  },
  rowGap: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  rowBetweenInline: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 6 },
  availHint: { fontFamily: 'NotoSans600', fontSize: 12, color: harvestTheme.primary },
  stepperRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  stepBtn: {
    minHeight: 48,
    paddingHorizontal: 10, minWidth: 48,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: harvestTheme.border,
    backgroundColor: harvestTheme.surfaceLow,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepBtnText: { fontFamily: 'NotoSans600', fontSize: 13, color: harvestTheme.primary },
  stepperInput: { flex: 1, minWidth: 0, textAlign: 'center', fontFamily: 'Manrope700' },
  priceInputWrap: {
    minHeight: 48,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: harvestTheme.outline,
    backgroundColor: harvestTheme.surface,
    paddingHorizontal: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  currencyPrefix: { fontFamily: 'Manrope700', fontSize: 16, color: harvestTheme.primary },
  priceInput: {
    flex: 1, minWidth: 0,
    fontFamily: 'Manrope700',
    fontSize: 16,
    color: harvestTheme.text,
  },
  unitSuffix: { fontFamily: 'NotoSans600', fontSize: 13, color: harvestTheme.muted },
  voucherHint: {
    backgroundColor: harvestTheme.softMint,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  voucherHintText: {
    fontFamily: 'NotoSans600',
    fontSize: 12,
    color: harvestTheme.primary,
    textAlign: 'center',
  },
  dash: { fontFamily: 'NotoSans600', fontSize: 16, color: harvestTheme.muted },
  flexInput: { flex: 1, minWidth: 0 },
  input: {
    minHeight: 48,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: harvestTheme.outline,
    backgroundColor: harvestTheme.surface,
    paddingHorizontal: 12,
    fontFamily: 'NotoSans400',
    fontSize: 15,
    color: harvestTheme.text,
  },
  summaryPill: {
    backgroundColor: harvestTheme.tabPillSoft,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: harvestTheme.border,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  summaryPillText: {
    fontFamily: 'NotoSans600',
    fontSize: 13,
    color: harvestTheme.primary,
  },
  totalBox: {
    backgroundColor: harvestTheme.bg,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: harvestTheme.border,
    padding: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap', gap: 6,
  },
  totalLabel: {
    fontFamily: 'NotoSans600',
    fontSize: 14,
    color: harvestTheme.muted,
  },
  totalValue: {
    fontFamily: 'Manrope700',
    fontSize: 20,
    color: harvestTheme.primary,
  },
  compareRow: { flexDirection: 'row', gap: 10 },
  compareCard: {
    flex: 1,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: harvestTheme.borderSubtle,
    backgroundColor: harvestTheme.bg,
    padding: 12,
    gap: 4,
  },
  compareCardHighlight: {
    backgroundColor: harvestTheme.softMint,
    borderColor: harvestTheme.primary,
  },
  compareLabel: {
    fontFamily: 'NotoSans400',
    fontSize: 12,
    color: harvestTheme.muted,
  },
  compareValue: {
    fontFamily: 'Manrope700',
    fontSize: 18,
    color: harvestTheme.text,
  },
  offerNote: { fontFamily: 'NotoSans400', fontSize: 13, lineHeight: 20, color: harvestTheme.muted, backgroundColor: harvestTheme.softMint, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 8 },
  errorText: {
    fontFamily: 'NotoSans600',
    fontSize: 13,
    color: harvestTheme.coralText,
  },
  sheetFooterRow: { flexDirection: 'row', gap: 10, alignItems: 'stretch' },
  flex1: { flex: 1, minWidth: 0 },
  primaryBtn: {
    borderRadius: 12,
    // Same lime primary as every other main action.
    backgroundColor: colors.action,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 10, paddingVertical: 12, minHeight: 56,
  },
  primaryBtnText: {
    fontFamily: 'NotoSans600',
    fontSize: 15,
    color: colors.onAction, textAlign: 'center',
  },
  secondaryBtn: {
    minHeight: 48,
    borderRadius: 12,
    backgroundColor: colors.surfaceRaised,
    borderWidth: 1,
    borderColor: harvestTheme.border,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 10, paddingVertical: 10,
  },
  secondaryBtnText: {
    fontFamily: 'NotoSans600',
    fontSize: 15,
    color: harvestTheme.text, textAlign: 'center',
  },
  dangerBtn: {
    minHeight: 48,
    borderRadius: 12,
    backgroundColor: harvestTheme.coralText,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
  },
  btnDisabled: { opacity: 0.5 },
  withdrawSheet: { gap: 10 },
  withdrawContent: { gap: 10, paddingBottom: 4 },
  withdrawSummary: { color: harvestTheme.muted, fontSize: 14, lineHeight: 20 },
  withdrawInput: { minHeight: 76, textAlignVertical: 'top', paddingTop: 10 },
  withdrawActions: { flexDirection: 'row', alignItems: 'stretch', flexShrink: 0, gap: 8 },
  withdrawConfirm: { minHeight: 56, paddingHorizontal: 8, paddingVertical: 10 },

});
};
