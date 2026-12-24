import {localizeBuyerSystemText} from './system-copy';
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
  View,
} from 'react-native';
import {
  getMinimumLotQuantity,
  validateBidSubmission,
  validateWholeRupeeRate,
} from './bid-domain';
import {
  type BuyerBid,
  defaultFilters,
  type FilterState,
  formatCurrency,
  formatPricePerKg,
  formatWeight,
  harvestTheme,
  type ProduceCategory,
  type ProduceLot,
  type SortOption,
} from './buyer-data';

const categories: ProduceCategory[] = ['All', 'Fruits', 'Vegetables', 'Grains'];
const sortOptions: { id: SortOption; label: string }[] = [
  { id: 'price_asc', label: 'Price: Low to High' },
  { id: 'price_desc', label: 'Price: High to Low' },
  { id: 'stock_desc', label: 'Highest Stock' },
];

export function SearchFiltersSheet({
  visible,
  initial,
  reduceMotion = false,
  onClose,
  onApply,
}: {
  visible: boolean;
  initial: FilterState;
  reduceMotion?: boolean;
  onClose: () => void;
  onApply: (next: FilterState) => void;
}) {
  const {locale} = useOnboardingPreferences();
  const t=(en:string,ta:string,hi:string)=>locale==='ta'?ta:locale==='hi'?hi:en;
  const [draft, setDraft] = useState<FilterState>(initial);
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
        <View style={styles.sheet}>
          <View style={styles.handle} />
          <View style={styles.sheetHeader}>
            <Text style={styles.sheetTitle}>{t("Search & Filters", "தேடல் மற்றும் வடிகட்டிகள்", "खोज और फ़िल्टर")}</Text>
            <Pressable onPress={onClose} hitSlop={10}>
              <Text style={styles.closeText}>{t("Close", "மூடு", "बंद करें")}</Text>
            </Pressable>
          </View>

          <ScrollView style={styles.sheetBody} contentContainerStyle={styles.sheetBodyContent} keyboardShouldPersistTaps="handled">
            <View style={styles.fieldGroup}>
              <Text style={styles.label}>{t("Category", "வகை", "श्रेणी")}</Text>
              <View style={styles.pillRow}>
                {categories.map((cat) => {
                  const active = draft.category === cat;
                  return (
                    <Pressable
                      key={({All:t('All','அனைத்தும்','सभी'),Fruits:t('Fruits','பழங்கள்','फल'),Vegetables:t('Vegetables','காய்கறிகள்','सब्ज़ियाँ'),Grains:t('Grains','தானியங்கள்','अनाज')})[cat]}
                      onPress={() => setDraft((prev) => ({ ...prev, category: cat }))}
                      style={[styles.pill, active && styles.pillActive]}
                    >
                      <Text style={[styles.pillText, active && styles.pillTextActive]}>{({All:t('All','அனைத்தும்','सभी'),Fruits:t('Fruits','பழங்கள்','फल'),Vegetables:t('Vegetables','காய்கறிகள்','सब्ज़ियाँ'),Grains:t('Grains','தானியங்கள்','अनाज')})[cat]}</Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>

            <View style={styles.fieldGroup}>
              <Text style={styles.label}>{t("Price Range (₹/kg)", "விலை வரம்பு (₹/கிலோ)", "दर की सीमा (₹/किलो)")}</Text>
              <View style={styles.rowGap}>
                <TextInput
                  style={[styles.input, styles.flexInput]}
                  placeholder={t("₹ min", "₹ குறைந்த", "₹ न्यून")}
                  placeholderTextColor={harvestTheme.muted}
                  keyboardType="numeric"
                  value={draft.minPrice}
                  onChangeText={(v) => setDraft((prev) => ({ ...prev, minPrice: v.replace(/[^0-9]/g, '') }))}
                />
                <Text style={styles.dash}>–</Text>
                <TextInput
                  style={[styles.input, styles.flexInput]}
                  placeholder={t("₹ max", "₹ அதிக", "₹ अधिक")}
                  placeholderTextColor={harvestTheme.muted}
                  keyboardType="numeric"
                  value={draft.maxPrice}
                  onChangeText={(v) => setDraft((prev) => ({ ...prev, maxPrice: v.replace(/[^0-9]/g, '') }))}
                />
              </View>
            </View>

            <View style={styles.fieldGroup}>
              <Text style={styles.label}>{t("Min Quantity (Kg)", "குறைந்த அளவு", "न्यूनतम मात्रा")}</Text>
              <TextInput
                style={styles.input}
                placeholder={t("Enter quantity", "அளவை உள்ளிடு", "मात्रा भरें")}
                placeholderTextColor={harvestTheme.muted}
                keyboardType="numeric"
                value={draft.minQuantity}
                onChangeText={(v) => setDraft((prev) => ({ ...prev, minQuantity: v.replace(/[^0-9]/g, '') }))}
              />
            </View>

            <View style={styles.fieldGroup}>
              <Text style={styles.label}>{t("Sort By", "வரிசைப்படுத்து", "क्रम चुनें")}</Text>
              <View style={styles.pillRow}>
                {sortOptions.map((opt) => {
                  const active = draft.sortBy === opt.id;
                  return (
                    <Pressable
                      key={opt.id}
                      onPress={() => setDraft((prev) => ({ ...prev, sortBy: opt.id }))}
                      style={[styles.pill, active && styles.pillActive]}
                    >
                      <Text style={[styles.pillText, active && styles.pillTextActive]}>{({price_asc:t('Price: Low to High','விலை: குறை முதல் அதிகம்','दर: कम से अधिक'),price_desc:t('Price: High to Low','விலை: அதிகம் முதல் குறை','दर: अधिक से कम'),stock_desc:t('Highest Stock','அதிக இருப்பு','अधिकतम स्टॉक')})[opt.id]}</Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>
          </ScrollView>

          <View style={styles.sheetFooterRow}>
            <Pressable
              style={[styles.secondaryBtn, styles.flex1]}
              onPress={() => {
                setDraft(defaultFilters);
                onApply(defaultFilters);
                onClose();
              }}
            >
              <Text style={styles.secondaryBtnText}>{t("Reset", "மீட்டமை", "रीसेट करें")}</Text>
            </Pressable>
            <Pressable
              style={[styles.primaryBtn, styles.flex1]}
              onPress={() => {
                onApply(draft);
                onClose();
              }}
            >
              <Text style={styles.primaryBtnText}>{t("Apply Filters", "வடிகட்டிகளைப் பயன்படுத்து", "फ़िल्टर लागू करें")}</Text>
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
  const price = rateValidation.ok ? rateValidation.value : 0;
  const qty = /^[0-9]+$/.test(qtyText.trim()) ? Number(qtyText.trim()) : 0;
  const total = price * qty;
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
    const next = Math.max(1, base + delta);
    updatePrice(String(next));
  };

  const stepQty = (delta: number) => {
    const snapped =
      lot.availableKg < unitStep
        ? lot.availableKg
        : Math.max(
            minQty,
            Math.min(lot.availableKg, (Math.round(qty / unitStep) * unitStep || minQty) + delta)
          );
    updateQty(String(snapped));
  };

  return (
    <Modal visible={Boolean(lot)} transparent animationType={reduceMotion ? 'none' : 'slide'} onRequestClose={onClose}>
      <KeyboardAvoidingView
        style={styles.backdrop}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <Pressable style={styles.dismissArea} onPress={onClose} />
        <View style={styles.sheet}>
          <View style={styles.handle} />
          <View style={styles.sheetHeader}>
            <Text style={styles.sheetTitle}>{t("Make an offer", "விலை முன்வை", "बोली लगाएँ")}</Text>
            <Pressable onPress={onClose} hitSlop={10} accessibilityLabel={t("Close offer drawer", "விலையை மூடு", "पेशकश बंद करें")}>
              <Text style={styles.closeText}>{t("Close", "மூடு", "बंद करें")}</Text>
            </Pressable>
          </View>

          <View style={styles.summaryPill}>
            <Text style={styles.summaryPillText}>
              {lot.title} · {t("Asking","கேட்கும் விலை","माँगी दर")} {formatPricePerKg(lot.askingRate, unit)} ·{' '}
              {formatWeight(lot.availableKg, unit)} {t("available","கிடைக்கும்","उपलब्ध")}
            </Text>
          </View>

          <View style={styles.fieldGroup}>
            <Text style={styles.label}>{t("Your offer (₹/", "உங்கள் விலை (₹/", "आपकी पेशकश (₹/")}{unit})</Text>
            <View style={styles.stepperRow}>
              <Pressable
                style={styles.stepBtn}
                onPress={() => stepPrice(-1)}
                accessibilityRole="button"
                accessibilityLabel={t("Decrease offer price by 1 rupee", "விலை ₹1 குறை", "दर ₹1 घटाएँ")}
              >
                <Text style={styles.stepBtnText}>-₹1</Text>
              </Pressable>
              <View style={[styles.priceInputWrap, styles.flex1]}>
                <Text style={styles.currencyPrefix}>₹</Text>
                <TextInput
                  style={styles.priceInput}
                  keyboardType="decimal-pad"
                  accessibilityLabel={`Offer price per ${unit} in rupees`}
                  value={priceText}
                  onChangeText={(v) => updatePrice(v.replace(/[^0-9.]/g, ''))}
                  placeholder="27"
                  placeholderTextColor={harvestTheme.muted}
                />
                <Text style={styles.unitSuffix}>/{unit}</Text>
              </View>
              <Pressable
                style={styles.stepBtn}
                onPress={() => stepPrice(1)}
                accessibilityRole="button"
                accessibilityLabel={t("Increase offer price by 1 rupee", "விலை ₹1 உயர்த்து", "दर ₹1 बढ़ाएँ")}
              >
                <Text style={styles.stepBtnText}>+₹1</Text>
              </Pressable>
            </View>
          </View>

          <View style={styles.fieldGroup}>
            <View style={styles.rowBetweenInline}>
              <Text style={styles.label}>
                {t("Quantity (", "அளவு (", "मात्रा (")}{lot.availableKg < unitStep ? `${minQty} ${unit} lot` : `${unit} · ${unitStep} ${unit} steps`})
              </Text>
              <Text style={styles.availHint}>{t("Avail:", "கிடைக்கும்:", "उपलब्ध:")} {formatWeight(lot.availableKg, unit)}</Text>
            </View>
            <View style={styles.stepperRow}>
              <Pressable
                style={styles.stepBtn}
                onPress={() => stepQty(-unitStep)}
                accessibilityRole="button"
                accessibilityLabel={`Decrease quantity by ${unitStep} ${unit}`}
              >
                <Text style={styles.stepBtnText}>-{unitStep}</Text>
              </Pressable>
              <TextInput
                style={[styles.input, styles.stepperInput]}
                keyboardType="numeric"
                accessibilityLabel={`Offer quantity in ${unit}`}
                value={qtyText}
                onChangeText={(v) => updateQty(v.replace(/[^0-9]/g, ''))}
                onBlur={() => {
                  if (lot.availableKg <= 0) return;
                  const parsed = Number(qtyText) || minQty;
                  const snapped =
                    lot.availableKg < unitStep
                      ? lot.availableKg
                      : Math.max(minQty, Math.min(lot.availableKg, Math.round(parsed / unitStep) * unitStep));
                  updateQty(String(snapped));
                }}
                placeholder={String(minQty || unitStep)}
                placeholderTextColor={harvestTheme.muted}
              />
              <Pressable
                style={styles.stepBtn}
                onPress={() => stepQty(unitStep)}
                accessibilityRole="button"
                accessibilityLabel={`Increase quantity by ${unitStep} ${unit}`}
              >
                <Text style={styles.stepBtnText}>+{unitStep}</Text>
              </Pressable>
            </View>
          </View>

          {(!validation.ok || submitError) && (
            <Text style={styles.errorText}>{localizeBuyerSystemText(submitError || (!validation.ok ? validation.error : ''),locale,unit==='box'?'box':'kg')}</Text>
          )}

          <View style={styles.totalBox}>
            <Text style={styles.totalLabel}>{t("Total", "மொத்தம்", "कुल")}</Text>
            <Text style={styles.totalValue}>{formatCurrency(total)}</Text>
          </View>

          <Pressable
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
            <Text style={styles.primaryBtnText}>{t("Send offer ·", "விலை அனுப்பு ·", "बोली भेजें ·")} {formatCurrency(total)}</Text>
          </Pressable>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

export function ReviewCounterofferSheet({
  bid,
  hasVoucher = false,
  reduceMotion = false,
  onClose,
  onAccept,
  onDecline,
}: {
  bid: BuyerBid | null;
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

  return (
    <Modal visible={Boolean(bid)} transparent animationType={reduceMotion ? 'none' : 'slide'} onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <Pressable style={styles.dismissArea} onPress={onClose} />
        <View style={styles.sheet}>
          <View style={styles.handle} />
          <View style={styles.sheetHeader}>
            <Text style={styles.sheetTitle}>{t("Price changed", "விலை மாறியது", "दर बदली")}</Text>
            <Pressable onPress={onClose} hitSlop={10}>
              <Text style={styles.closeText}>{t("Close", "மூடு", "बंद करें")}</Text>
            </Pressable>
          </View>

          <View style={styles.summaryPill}>
            <Text style={styles.summaryPillText}>
              {bid.title} · {formatWeight(bid.quantityKg, unit)} · {t("Your response needed","உங்கள் பதில் தேவை","आपका जवाब चाहिए")}
            </Text>
          </View>

          <View style={styles.compareRow}>
            <View style={styles.compareCard}>
              <Text style={styles.compareLabel}>{t("Your offer", "உங்கள் விலை", "आपकी पेशकश")}</Text>
              <Text style={styles.compareValue}>{formatPricePerKg(bid.offerPrice, unit)}</Text>
            </View>
            <View style={[styles.compareCard, styles.compareCardHighlight]}>
              <Text style={styles.compareLabel}>{t("Grower counter", "விவசாயி எதிர் விலை", "उत्पादक की नई दर")}</Text>
              <Text style={[styles.compareValue, { color: harvestTheme.primary }]}>
                {formatPricePerKg(bid.counterPrice, unit)}
              </Text>
            </View>
          </View>

          <View style={styles.totalBox}>
            <Text style={styles.totalLabel}>{t("Total", "மொத்தம்", "कुल")}</Text>
            <Text style={styles.totalValue}>{formatCurrency(newTotal)}</Text>
          </View>

          {hasVoucher && (
            <View style={styles.voucherHint}>
              <Text style={styles.voucherHintText}>
                {t("1 free contact unlock applies on acceptance", "ஏற்கும் போது இலவச தொடர்பு சலுகை பயன்படும்", "स्वीकारने पर 1 मुफ़्त संपर्क कूपन लगेगा")}
              </Text>
            </View>
          )}

          <View style={styles.sheetFooterRow}>
            <Pressable style={[styles.secondaryBtn, styles.flex1]} onPress={() => onDecline(bid)}>
              <Text style={styles.secondaryBtnText}>{t("Decline", "நிராகரி", "अस्वीकारें")}</Text>
            </Pressable>
            <Pressable style={[styles.primaryBtn, styles.flex1]} onPress={() => onAccept(bid)}>
              <Text style={styles.primaryBtnText}>
                {t("Accept offer ·", "விலையை ஏற்கவும் ·", "पेशकश स्वीकारें ·")} {formatPricePerKg(bid.counterPrice, unit)}
              </Text>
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
  useEffect(() => { setReason(''); }, [bid]);
  if (!bid) return null;
  const valid = reason.trim().length > 0;
  const label = t('Reason (required)', 'காரணம் (கட்டாயம்)', 'कारण (ज़रूरी)');
  return (
    <Modal visible={Boolean(bid)} transparent animationType={reduceMotion ? 'none' : 'fade'} onRequestClose={onCancel}>
      <KeyboardAvoidingView style={styles.dialogBackdrop} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onCancel} accessibilityRole="button" accessibilityLabel={t('Cancel', 'ரத்து', 'रद्द करें')} />
        <View style={styles.dialogCard} accessibilityViewIsModal>
          <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.withdrawContent}>
            <Text style={styles.dialogTitle}>{t('Withdraw bid?', 'ஏலத்தைத் திரும்பப் பெறவா?', 'बोली वापस लें?')}</Text>
            <Text style={styles.withdrawSummary}>{bid.title} · {formatWeight(bid.quantityKg, bid.unit ?? 'kg')} @ {formatPricePerKg(bid.counterPrice ?? bid.offerPrice, bid.unit ?? 'kg')}</Text>
            <Text style={styles.label}>{label}</Text>
            <TextInput testID="withdraw-reason" accessibilityLabel={label} style={[styles.input, styles.withdrawInput]} placeholder={t('Why are you withdrawing?', 'ஏன் திரும்பப் பெறுகிறீர்கள்?', 'आप बोली क्यों वापस ले रहे हैं?')} placeholderTextColor={harvestTheme.muted} value={reason} onChangeText={setReason} multiline maxLength={240} />
            <View style={styles.withdrawActions}>
              <Pressable testID="withdraw-cancel" accessibilityRole="button" style={styles.withdrawCancel} onPress={onCancel}>
                <Text style={styles.secondaryBtnText}>{t('Cancel', 'ரத்து', 'रद्द करें')}</Text>
              </Pressable>
              <Pressable testID="withdraw-confirm" accessibilityRole="button" accessibilityState={{ disabled: !valid }} disabled={!valid} style={[styles.dangerBtn, styles.withdrawConfirm, !valid && styles.btnDisabled]} onPress={() => { if (valid) onConfirm(bid, reason.trim()); }}>
                <Text style={styles.primaryBtnText}>{t('Withdraw', 'திரும்பப் பெறு', 'वापस लें')}</Text>
              </Pressable>
            </View>
          </ScrollView>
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
    maxHeight: '85%',
  },
  handle: {
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: '#cbd5e1',
    alignSelf: 'center',
  },
  sheetHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  sheetTitle: {
    fontFamily: 'Manrope700',
    fontSize: 18,
    color: harvestTheme.text,
  },
  closeText: {
    fontFamily: 'NotoSans600',
    fontSize: 14,
    color: harvestTheme.primary,
  },
  sheetBody: { maxHeight: 380 },
  sheetBodyContent: { gap: 16, paddingBottom: 8 },
  fieldGroup: { gap: 6 },
  label: {
    fontFamily: 'NotoSans600',
    fontSize: 13,
    color: harvestTheme.text,
  },
  pillRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  pill: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
    backgroundColor: '#f8fafc',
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
  rowBetweenInline: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  availHint: { fontFamily: 'NotoSans600', fontSize: 12, color: harvestTheme.primary },
  stepperRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  stepBtn: {
    height: 46,
    paddingHorizontal: 14,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: harvestTheme.border,
    backgroundColor: harvestTheme.surfaceLow,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepBtnText: { fontFamily: 'NotoSans600', fontSize: 13, color: harvestTheme.primary },
  stepperInput: { flex: 1, textAlign: 'center', fontFamily: 'Manrope700' },
  priceInputWrap: {
    height: 46,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: harvestTheme.border,
    backgroundColor: '#ffffff',
    paddingHorizontal: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  currencyPrefix: { fontFamily: 'Manrope700', fontSize: 16, color: harvestTheme.primary },
  priceInput: {
    flex: 1,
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
    height: 46,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: harvestTheme.border,
    backgroundColor: '#ffffff',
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
    backgroundColor: '#f8fafc',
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
    fontSize: 12,
    color: harvestTheme.coralText,
  },
  sheetFooterRow: { flexDirection: 'row', gap: 10 },
  flex1: { flex: 1 },
  primaryBtn: {
    height: 48,
    borderRadius: 12,
    backgroundColor: harvestTheme.primary,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
  },
  primaryBtnText: {
    fontFamily: 'NotoSans600',
    fontSize: 15,
    color: '#ffffff',
  },
  secondaryBtn: {
    height: 48,
    borderRadius: 12,
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: harvestTheme.border,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
  },
  secondaryBtnText: {
    fontFamily: 'NotoSans600',
    fontSize: 15,
    color: harvestTheme.text,
  },
  dangerBtn: {
    height: 48,
    borderRadius: 12,
    backgroundColor: harvestTheme.coralText,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
  },
  btnDisabled: { opacity: 0.5 },
  dialogBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(17, 30, 24, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  dialogCard: {
    width: '100%',
    maxWidth: 360,
    maxHeight: '90%',
    backgroundColor: harvestTheme.surface,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: harvestTheme.border,
    padding: 20,
    gap: 14,
  },
  withdrawContent: { gap: 12 },
  withdrawSummary: { color: harvestTheme.muted, fontSize: 14, lineHeight: 20 },
  withdrawInput: { minHeight: 76, textAlignVertical: 'top', paddingTop: 10 },
  withdrawActions: { flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end', flexWrap: 'wrap', gap: 8 },
  withdrawCancel: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 12 },
  withdrawConfirm: { minHeight: 44, height: 44, paddingHorizontal: 14 },
  dialogTitle: {
    fontFamily: 'Manrope700',
    fontSize: 18,
    color: harvestTheme.text,
  },
});
