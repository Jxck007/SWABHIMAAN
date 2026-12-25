import { MarketLineIcon } from './MarketLineIcon';
import { LotGallery } from './LotGallery';
import { categoryLabel, marketCopy } from './copy';
import { marketPrice, marketProduceName, marketQuantity, marketUnitLabel } from './presentation';
import {localizeBuyerSystemText} from './system-copy';
import { languageFonts } from '../onboarding/copy';
import { useOnboardingPreferences } from '../onboarding/preferences';
import { useEffect, useState } from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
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
  validateWholeRupeeRate,
} from './bid-domain';
import {
  type BuyerBid,
  defaultFilters,
  type FilterState,
  formatCurrency,
  harvestTheme,
  type ProduceCategory,
  type ProduceLot,
  type SortOption,
} from './buyer-data';

// Native-script fonts are already bundled. Do not force a Latin-only face on translations.
function SheetText({ style, ...props }: TextProps) {
  const { locale } = useOnboardingPreferences();
  const font = languageFonts(locale);
  const strong = /600|700/.test(String(StyleSheet.flatten(style)?.fontFamily ?? ''));
  return <Text {...props} style={[style, locale !== 'en' && { fontFamily: strong ? font.strong : font.regular }]} />;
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
  const {locale} = useOnboardingPreferences();
  const t=(en:string,ta:string,hi:string)=>locale==='ta'?ta:locale==='hi'?hi:en;
  const [draft, setDraft] = useState<FilterState>(initial);
  const validFilters = validateUnitFilters(draft);
  useEffect(() => {
    if (visible) setDraft(initial);
  }, [visible, initial]);

  return (
    <Modal visible={visible} transparent animationType={reduceMotion ? 'none' : 'slide'} onRequestClose={onClose}>
      <KeyboardAvoidingView
        style={styles.backdrop}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <Pressable style={styles.dismissArea} onPress={onClose} />
        <View style={styles.sheet} accessibilityViewIsModal>
          <View style={styles.handle} />
          <View style={styles.sheetHeader}>
            <SheetText style={styles.sheetTitle}>{t("Search & Filters", "தேடல் மற்றும் வடிகட்டிகள்", "खोज और फ़िल्टर")}</SheetText>
            <Pressable accessibilityRole="button" style={styles.closeButton} onPress={onClose}>
              <SheetText style={styles.closeText}>{t("Close", "மூடு", "बंद करें")}</SheetText>
            </Pressable>
          </View>

          <ScrollView style={styles.sheetBody} contentContainerStyle={styles.sheetBodyContent} keyboardShouldPersistTaps="handled">
            <View style={styles.fieldGroup}>
              <SheetText style={styles.label}>{t("Category", "வகை", "श्रेणी")}</SheetText>
              <View style={styles.pillRow}>
                {availableCategories.map((cat) => {
                  const active = draft.category === cat;
                  return (
                    <Pressable
                      key={cat}
                      accessibilityRole="radio" accessibilityState={{ selected: active }}
                      onPress={() => setDraft((prev) => ({ ...prev, category: cat }))}
                      style={[styles.pill, active && styles.pillActive]}
                    >
                      <SheetText style={[styles.pillText, active && styles.pillTextActive]}>{categoryLabel(cat,locale)}</SheetText>
                    </Pressable>
                  );
                })}
              </View>
            </View>

            <View style={styles.fieldGroup}>
              <SheetText style={styles.label}>{t('Unit', 'அலகு', 'इकाई')}</SheetText>
              <View style={styles.pillRow}>
                {(['all', 'kg', 'box'] as const).map(unit => (
                  <Pressable key={unit} testID={`unit-filter-${unit}`} accessibilityRole="radio" accessibilityState={{selected: draft.unit === unit}} style={[styles.pill, draft.unit === unit && styles.pillActive]} onPress={() => setDraft(prev => ({...prev, unit, minPrice: '', maxPrice: '', minQuantity: ''}))}>
                    <SheetText style={[styles.pillText, draft.unit === unit && styles.pillTextActive]}>{unit === 'all' ? t('All units','அனைத்து அலகுகள்','सभी इकाइयाँ') : unit === 'kg' ? t('kg','கிலோ','किलो') : t('Box','பெட்டி','बक्सा')}</SheetText>
                  </Pressable>
                ))}
              </View>
              {draft.unit === 'all' && <SheetText style={styles.availHint}>{t('Choose a unit to filter by price or quantity. Results are sorted within each unit.', 'விலை அல்லது அளவை வடிகட்ட அலகைத் தேர்ந்தெடுக்கவும்.', 'दर या मात्रा फ़िल्टर करने के लिए इकाई चुनें।')}</SheetText>}
            </View>
            {draft.unit !== 'all' && <>
            <View style={styles.fieldGroup}>
              <SheetText style={styles.label}>{t("Price range", "விலை வரம்பு", "दर की सीमा")} (₹/{marketUnitLabel(draft.unit, locale)})</SheetText>
              <View style={styles.rowGap}>
                <SheetInput
                  style={[styles.input, styles.flexInput]}
                  placeholder={t("₹ min", "₹ குறைந்த", "₹ न्यून")}
                  placeholderTextColor={harvestTheme.muted}
                  keyboardType="numeric"
                  value={draft.minPrice}
                  testID="filter-min-price" accessibilityLabel={t('Minimum price','குறைந்த விலை','न्यूनतम दर')}
                  onChangeText={(v) => setDraft((prev) => ({ ...prev, minPrice: v }))}
                />
                <SheetText style={styles.dash}>–</SheetText>
                <SheetInput
                  style={[styles.input, styles.flexInput]}
                  placeholder={t("₹ max", "₹ அதிக", "₹ अधिक")}
                  placeholderTextColor={harvestTheme.muted}
                  keyboardType="numeric"
                  value={draft.maxPrice}
                  testID="filter-max-price" accessibilityLabel={t('Maximum price','அதிக விலை','अधिकतम दर')}
                  onChangeText={(v) => setDraft((prev) => ({ ...prev, maxPrice: v }))}
                />
              </View>
            </View>

            <View style={styles.fieldGroup}>
              <SheetText style={styles.label}>{t("Minimum quantity", "குறைந்த அளவு", "न्यूनतम मात्रा")} ({marketUnitLabel(draft.unit, locale)})</SheetText>
              <SheetInput
                style={styles.input}
                placeholder={t("Enter quantity", "அளவை உள்ளிடு", "मात्रा भरें")}
                placeholderTextColor={harvestTheme.muted}
                keyboardType="numeric"
                value={draft.minQuantity}
                testID="filter-min-qty" accessibilityLabel={t('Minimum quantity','குறைந்த அளவு','न्यूनतम मात्रा')}
                onChangeText={(v) => setDraft((prev) => ({ ...prev, minQuantity: v }))}
              />
            </View>

            </>}
            {!validFilters && <SheetText accessibilityLiveRegion="polite" style={styles.errorText}>{t('Enter whole numbers and a valid price range.', 'முழு எண்களையும் சரியான விலை வரம்பையும் உள்ளிடவும்.', 'पूरी संख्या और सही दर सीमा भरें।')}</SheetText>}
            <View style={styles.fieldGroup}>
              <SheetText style={styles.label}>{t("Sort By", "வரிசைப்படுத்து", "क्रम चुनें")}</SheetText>
              <View style={styles.pillRow}>
                {sortOptions.map((opt) => {
                  const active = draft.sortBy === opt.id;
                  return (
                    <Pressable
                      key={opt.id}
                      accessibilityRole="radio" accessibilityState={{ selected: active }}
                      onPress={() => setDraft((prev) => ({ ...prev, sortBy: opt.id }))}
                      style={[styles.pill, active && styles.pillActive]}
                    >
                      <SheetText style={[styles.pillText, active && styles.pillTextActive]}>{({price_asc:t('Price: Low to High','விலை: குறை முதல் அதிகம்','दर: कम से अधिक'),price_desc:t('Price: High to Low','விலை: அதிகம் முதல் குறை','दर: अधिक से कम'),stock_desc:t('Highest Stock','அதிக இருப்பு','अधिकतम स्टॉक')})[opt.id]}</SheetText>
                    </Pressable>
                  );
                })}
              </View>
            </View>
          </ScrollView>

          <View style={styles.sheetFooterRow}>
            <Pressable
              accessibilityRole="button" style={[styles.secondaryBtn, styles.flex1]}
              onPress={() => {
                setDraft(defaultFilters);
                onApply(defaultFilters);
                onClose();
              }}
            >
              <SheetText style={styles.secondaryBtnText}>{t("Reset", "மீட்டமை", "रीसेट करें")}</SheetText>
            </Pressable>
            <Pressable
              testID="apply-unit-filters" accessibilityRole="button" accessibilityLabel={t("Apply Filters", "வடிகட்டிகளைப் பயன்படுத்து", "फ़िल्टर लागू करें")} accessibilityState={{ disabled: !validFilters }} disabled={!validFilters}
              style={[styles.primaryBtn, styles.flex1, !validFilters && styles.btnDisabled]}
              onPress={() => {
                if (!validFilters) return;
                onApply(draft);
                onClose();
              }}
            >
              <SheetText style={styles.primaryBtnText}>{t("Apply Filters", "பயன்படுத்து", "फ़िल्टर लागू करें")}</SheetText>
            </Pressable>
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

export function PlaceBidSheet({
  lot,
  draft,
  reduceMotion = false,
  onDraftChange,
  onClose,
  onSubmit,
}: {
  lot: ProduceLot | null;
  draft?: { priceText: string; qtyText: string };
  reduceMotion?: boolean;
  onDraftChange?: (lotId: string, next: { priceText: string; qtyText: string }) => void;
  onClose: () => void;
  onSubmit: (lot: ProduceLot, offerPrice: number, quantityKg: number) => void;
}) {
  const {locale} = useOnboardingPreferences();
  const t=(en:string,ta:string,hi:string)=>locale==='ta'?ta:locale==='hi'?hi:en;
  const [priceText, setPriceText] = useState('');
  const [qtyText, setQtyText] = useState('');
  const [submitError, setSubmitError] = useState<string | null>(null);

  const unit = lot?.unit ?? 'kg';
  const unitStep = unit === 'box' ? 5 : 50;

  useEffect(() => {
    if (lot) {
      if (draft) {
        setPriceText(draft.priceText);
        setQtyText(draft.qtyText);
      } else {
        setPriceText(String(Math.max(1, Math.round(lot.askingRate - 1))));
        const minQty = getMinimumLotQuantity(lot.availableKg, unitStep);
        const defaultQty = unit === 'box' ? Math.min(lot.availableKg, Math.max(minQty, 20)) : Math.min(lot.availableKg, Math.max(minQty, 100));
        setQtyText(String(lot.availableKg < unitStep ? minQty : defaultQty));
      }
      setSubmitError(null);
    }
  }, [lot, draft, unitStep, unit]);

  if (!lot) return null;

  const minQty = getMinimumLotQuantity(lot.availableKg, unitStep);
  const rateValidation = validateWholeRupeeRate(priceText);
  const validation = validateBidSubmission({
    availableKg: lot.availableKg,
    quantityRaw: qtyText,
    rateRaw: priceText,
    step: unitStep,
    isOwnListing: false,
  });
  const qty = /^[0-9]+$/.test(qtyText.trim()) ? Number(qtyText.trim()) : 0;
  const total = validation.ok ? validation.price * validation.quantityKg : null;
  const canSubmit = validation.ok;

  const updatePrice = (nextPrice: string) => {
    setPriceText(nextPrice);
    onDraftChange?.(lot.id, { priceText: nextPrice, qtyText });
    setSubmitError(null);
  };

  const updateQty = (nextQty: string) => {
    setQtyText(nextQty);
    onDraftChange?.(lot.id, { priceText, qtyText: nextQty });
    setSubmitError(null);
  };

  const stepPrice = (delta: number) => {
    const base = rateValidation.ok ? rateValidation.value : Math.max(1, Math.round(lot.askingRate));
    const next = Math.min(999999, Math.max(1, base + delta));
    updatePrice(String(next));
  };

  const stepQty = (delta: number) => {
    const base = qty > 0 ? qty : minQty;
    updateQty(String(Math.max(minQty, Math.min(Math.floor(lot.availableKg), base + delta))));
  };

  return (
    <Modal visible={Boolean(lot)} transparent animationType={reduceMotion ? 'none' : 'slide'} onRequestClose={onClose}>
      <KeyboardAvoidingView
        style={styles.backdrop}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <Pressable style={styles.dismissArea} onPress={onClose} />
        <View style={[styles.sheet,styles.tradeSheet]} accessibilityViewIsModal testID="buyer-offer-sheet">
          <View style={styles.handle} />
          <View style={styles.sheetHeader}>
            <SheetText style={styles.sheetTitle}>{t("Make an offer", "விலை முன்வை", "बोली लगाएँ")}</SheetText>
            <Pressable accessibilityRole="button" style={styles.closeButton} onPress={onClose} accessibilityLabel={t("Close offer drawer", "விலையை மூடு", "पेशकश बंद करें")}>
              <MarketLineIcon name="close" size={20} color={harvestTheme.primary}/>
            </Pressable>
          </View>

          <ScrollView style={styles.offerScroll} contentContainerStyle={styles.sheetBodyContent} keyboardShouldPersistTaps="handled">
          <LotGallery key={lot.id} images={lot.images} fallback={lot.image} height={112} style={{borderRadius:12}}
            label={marketProduceName(lot.id, lot.title, locale)} missingLabel={marketCopy[locale].photoUnavailable}
            previousLabel={marketCopy[locale].previousPhoto} nextLabel={marketCopy[locale].nextPhoto} galleryTestID="buyer-offer-gallery" />
          <View style={styles.summaryPill}>
            <SheetText style={styles.summaryPillText}>
              {marketProduceName(lot.id, lot.title, locale)} · {t("Asking","கேட்கும் விலை","माँगी दर")} {marketPrice(lot.askingRate, unit, locale)} ·{' '}
              {marketQuantity(lot.availableKg, unit, locale)} {t("available","கிடைக்கும்","उपलब्ध")}
            </SheetText>
          </View>

          <View style={[styles.fieldGroup,styles.tradeField]}>
            <View style={styles.rowBetweenInline}>
              <SheetText style={styles.label}>{t('Quantity','அளவு','मात्रा')} ({marketUnitLabel(unit, locale)}) · {t('Min','குறைந்தது','न्यूनतम')} {minQty}</SheetText>
              <SheetText style={styles.availHint}>{t("Avail:", "கிடைக்கும்:", "उपलब्ध:")} {marketQuantity(lot.availableKg, unit, locale)}</SheetText>
            </View>
            <View style={styles.stepperRow}>
              <Pressable
                style={styles.stepBtn}
                onPress={() => stepQty(-unitStep)}
                accessibilityRole="button"
                accessibilityLabel={t(`Decrease quantity by ${unitStep} ${unit}`,`${unitStep} ${marketUnitLabel(unit,locale)} குறை`,`${unitStep} ${marketUnitLabel(unit,locale)} घटाएँ`)}
              >
                <SheetText style={styles.stepBtnText}>-{unitStep}</SheetText>
              </Pressable>
              <SheetInput
                style={[styles.input, styles.stepperInput]}
                keyboardType="decimal-pad"
                accessibilityLabel={t(`Offer quantity in ${unit}`,`${marketUnitLabel(unit,locale)} அளவு`,`${marketUnitLabel(unit,locale)} में मात्रा`)}
                value={qtyText}
                testID="offer-quantity"
                onChangeText={updateQty}
                placeholder={String(minQty || unitStep)}
                placeholderTextColor={harvestTheme.muted}
              />
              <Pressable
                style={styles.stepBtn}
                onPress={() => stepQty(unitStep)}
                accessibilityRole="button"
                accessibilityLabel={t(`Increase quantity by ${unitStep} ${unit}`,`${unitStep} ${marketUnitLabel(unit,locale)} உயர்த்து`,`${unitStep} ${marketUnitLabel(unit,locale)} बढ़ाएँ`)}
              >
                <SheetText style={styles.stepBtnText}>+{unitStep}</SheetText>
              </Pressable>
            </View>
          </View>

          <View style={[styles.fieldGroup,styles.tradeField]}>
            <SheetText style={styles.label}>{t("Your offer (₹/", "உங்கள் விலை (₹/", "आपकी पेशकश (₹/")}{marketUnitLabel(unit, locale)})</SheetText>
            <View style={styles.stepperRow}>
              <Pressable
                style={styles.stepBtn}
                onPress={() => stepPrice(-1)}
                accessibilityRole="button"
                accessibilityLabel={t("Decrease offer price by 1 rupee", "விலை ₹1 குறை", "दर ₹1 घटाएँ")}
              >
                <SheetText style={styles.stepBtnText}>-₹1</SheetText>
              </Pressable>
              <View style={[styles.priceInputWrap, styles.flex1]}>
                <SheetText style={styles.currencyPrefix}>₹</SheetText>
                <SheetInput
                  style={styles.priceInput}
                  keyboardType="decimal-pad"
                  accessibilityLabel={t(`Offer price per ${unit} in rupees`,`ஒரு ${marketUnitLabel(unit,locale)} விலை ரூபாயில்`,`प्रति ${marketUnitLabel(unit,locale)} दर रुपये में`)}
                  value={priceText}
                  testID="offer-rate"
                  onChangeText={updatePrice}
                  placeholder={String(Math.round(lot.askingRate))}
                  placeholderTextColor={harvestTheme.muted}
                />
              </View>
              <Pressable
                style={styles.stepBtn}
                onPress={() => stepPrice(1)}
                accessibilityRole="button"
                accessibilityLabel={t("Increase offer price by 1 rupee", "விலை ₹1 உயர்த்து", "दर ₹1 बढ़ाएँ")}
              >
                <SheetText style={styles.stepBtnText}>+₹1</SheetText>
              </Pressable>
            </View>
          </View>

          {(!validation.ok || submitError) && (
            <SheetText accessibilityLiveRegion="polite" testID="offer-error" style={styles.errorText}>{localizeBuyerSystemText(submitError || (!validation.ok ? validation.error : ''),locale,unit==='box'?'box':'kg')}</SheetText>
          )}

          </ScrollView>
          <View style={styles.stickyTotal} accessibilityLiveRegion="polite">
            <View style={styles.flex1}><SheetText style={styles.totalLabel}>{t("Total", "மொத்தம்", "कुल")}</SheetText>
            {validation.ok&&<SheetText style={styles.availHint}>{marketQuantity(validation.quantityKg,unit,locale)} × {formatCurrency(validation.price)}</SheetText>}</View>
            <SheetText testID="offer-total" style={styles.totalValue}>{total===null?'—':formatCurrency(total)}</SheetText>
          </View>
          <Pressable
            testID="offer-submit" accessibilityRole="button" accessibilityState={{disabled: !canSubmit}}
            disabled={!canSubmit}
            onPress={() => {
              if (!validation.ok) {
                setSubmitError(validation.error);
                return;
              }
              onSubmit(lot, validation.price, validation.quantityKg);
            }}
            style={[styles.primaryBtn, !canSubmit && styles.btnDisabled]}
          >
            <SheetText style={styles.primaryBtnText}>{t("Send offer", "விலை அனுப்பு", "बोली भेजें")}</SheetText>
          </Pressable>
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
          <View style={styles.handle} />
          <View style={styles.sheetHeader}>
            <SheetText style={styles.sheetTitle}>{t("Price changed", "விலை மாறியது", "दर बदली")}</SheetText>
            <Pressable accessibilityRole="button" style={styles.closeButton} onPress={onClose}>
              <SheetText style={styles.closeText}>{t("Close", "மூடு", "बंद करें")}</SheetText>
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
              <SheetText style={styles.closeText}>{t('Close', 'மூடு', 'बंद करें')}</SheetText>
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
              <SheetText style={styles.primaryBtnText}>{t('Withdraw', 'திரும்பப் பெறு', 'वापस लें')}</SheetText>
            </Pressable>
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(17, 30, 24, 0.45)',
    justifyContent: 'flex-end',
    alignItems: 'center',
  },
  dismissArea: { flex: 1, width: '100%' },
  sheet: {
    width: '100%',
    maxWidth: 430,
    backgroundColor: harvestTheme.surface,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    paddingHorizontal: 20,
    paddingTop: 10,
    paddingBottom: 24,
    gap: 16,
    maxHeight: '92%',
  },
  tradeSheet:{gap:10,paddingHorizontal:16,paddingBottom:14},
  tradeField:{backgroundColor:harvestTheme.surface,borderColor:harvestTheme.border,borderWidth:1,borderRadius:12,padding:12},
  stickyTotal:{backgroundColor:harvestTheme.bg,borderTopWidth:1,borderColor:harvestTheme.border,padding:12,borderRadius:12,flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:6},
  counterSummary:{gap:4},
  counterStatus:{alignSelf:'flex-start',fontFamily:'NotoSans600',fontSize:13,backgroundColor:harvestTheme.amberBg,color:harvestTheme.amberText,borderRadius:10,paddingHorizontal:8,paddingVertical:5},
  counterRate:{fontFamily:'Manrope700',fontSize:26,color:harvestTheme.primary},
  handle: {
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: '#cbd5e1',
    alignSelf: 'center',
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
  closeText: {
    fontFamily: 'NotoSans600',
    fontSize: 14,
    color: harvestTheme.primary,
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
    backgroundColor: harvestTheme.bg,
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
  errorText: {
    fontFamily: 'NotoSans600',
    fontSize: 13,
    color: harvestTheme.coralText,
  },
  sheetFooterRow: { flexDirection: 'row', gap: 10, alignItems: 'stretch' },
  flex1: { flex: 1, minWidth: 0 },
  primaryBtn: {
    borderRadius: 12,
    backgroundColor: harvestTheme.primary,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 10, paddingVertical: 12, minHeight: 56,
  },
  primaryBtnText: {
    fontFamily: 'NotoSans600',
    fontSize: 15,
    color: '#ffffff', textAlign: 'center',
  },
  secondaryBtn: {
    minHeight: 48,
    borderRadius: 12,
    backgroundColor: '#ffffff',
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
