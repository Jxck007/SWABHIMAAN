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
            <Text style={styles.sheetTitle}>Search & Filters</Text>
            <Pressable onPress={onClose} hitSlop={10}>
              <Text style={styles.closeText}>Close</Text>
            </Pressable>
          </View>

          <ScrollView style={styles.sheetBody} contentContainerStyle={styles.sheetBodyContent} keyboardShouldPersistTaps="handled">
            <View style={styles.fieldGroup}>
              <Text style={styles.label}>Category</Text>
              <View style={styles.pillRow}>
                {categories.map((cat) => {
                  const active = draft.category === cat;
                  return (
                    <Pressable
                      key={cat}
                      onPress={() => setDraft((prev) => ({ ...prev, category: cat }))}
                      style={[styles.pill, active && styles.pillActive]}
                    >
                      <Text style={[styles.pillText, active && styles.pillTextActive]}>{cat}</Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>

            <View style={styles.fieldGroup}>
              <Text style={styles.label}>Price Range (₹/kg)</Text>
              <View style={styles.rowGap}>
                <TextInput
                  style={[styles.input, styles.flexInput]}
                  placeholder="₹ min"
                  placeholderTextColor={harvestTheme.muted}
                  keyboardType="numeric"
                  value={draft.minPrice}
                  onChangeText={(v) => setDraft((prev) => ({ ...prev, minPrice: v.replace(/[^0-9]/g, '') }))}
                />
                <Text style={styles.dash}>–</Text>
                <TextInput
                  style={[styles.input, styles.flexInput]}
                  placeholder="₹ max"
                  placeholderTextColor={harvestTheme.muted}
                  keyboardType="numeric"
                  value={draft.maxPrice}
                  onChangeText={(v) => setDraft((prev) => ({ ...prev, maxPrice: v.replace(/[^0-9]/g, '') }))}
                />
              </View>
            </View>

            <View style={styles.fieldGroup}>
              <Text style={styles.label}>Min Quantity (Kg)</Text>
              <TextInput
                style={styles.input}
                placeholder="e.g. 500"
                placeholderTextColor={harvestTheme.muted}
                keyboardType="numeric"
                value={draft.minQuantity}
                onChangeText={(v) => setDraft((prev) => ({ ...prev, minQuantity: v.replace(/[^0-9]/g, '') }))}
              />
            </View>

            <View style={styles.fieldGroup}>
              <Text style={styles.label}>Sort By</Text>
              <View style={styles.pillRow}>
                {sortOptions.map((opt) => {
                  const active = draft.sortBy === opt.id;
                  return (
                    <Pressable
                      key={opt.id}
                      onPress={() => setDraft((prev) => ({ ...prev, sortBy: opt.id }))}
                      style={[styles.pill, active && styles.pillActive]}
                    >
                      <Text style={[styles.pillText, active && styles.pillTextActive]}>{opt.label}</Text>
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
              <Text style={styles.secondaryBtnText}>Reset</Text>
            </Pressable>
            <Pressable
              style={[styles.primaryBtn, styles.flex1]}
              onPress={() => {
                onApply(draft);
                onClose();
              }}
            >
              <Text style={styles.primaryBtnText}>Apply Filters</Text>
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
            <Text style={styles.sheetTitle}>Make an offer</Text>
            <Pressable onPress={onClose} hitSlop={10} accessibilityLabel="Close offer drawer">
              <Text style={styles.closeText}>Close</Text>
            </Pressable>
          </View>

          <View style={styles.summaryPill}>
            <Text style={styles.summaryPillText}>
              {lot.title} · Asking {formatPricePerKg(lot.askingRate, unit)} ·{' '}
              {formatWeight(lot.availableKg, unit)} available
            </Text>
          </View>

          <View style={styles.fieldGroup}>
            <Text style={styles.label}>Your offer (₹/{unit})</Text>
            <View style={styles.stepperRow}>
              <Pressable
                style={styles.stepBtn}
                onPress={() => stepPrice(-1)}
                accessibilityRole="button"
                accessibilityLabel="Decrease offer price by 1 rupee"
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
                accessibilityLabel="Increase offer price by 1 rupee"
              >
                <Text style={styles.stepBtnText}>+₹1</Text>
              </Pressable>
            </View>
          </View>

          <View style={styles.fieldGroup}>
            <View style={styles.rowBetweenInline}>
              <Text style={styles.label}>
                Quantity ({lot.availableKg < unitStep ? `${minQty} ${unit} lot` : `${unit} · ${unitStep} ${unit} steps`})
              </Text>
              <Text style={styles.availHint}>Avail: {formatWeight(lot.availableKg, unit)}</Text>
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
            <Text style={styles.errorText}>{submitError || (!validation.ok ? validation.error : '')}</Text>
          )}

          <View style={styles.totalBox}>
            <Text style={styles.totalLabel}>Total</Text>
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
            <Text style={styles.primaryBtnText}>Send offer · {formatCurrency(total)}</Text>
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
            <Text style={styles.sheetTitle}>Price changed</Text>
            <Pressable onPress={onClose} hitSlop={10}>
              <Text style={styles.closeText}>Close</Text>
            </Pressable>
          </View>

          <View style={styles.summaryPill}>
            <Text style={styles.summaryPillText}>
              {bid.title} · {formatWeight(bid.quantityKg, unit)} · Your response needed
            </Text>
          </View>

          <View style={styles.compareRow}>
            <View style={styles.compareCard}>
              <Text style={styles.compareLabel}>Your offer</Text>
              <Text style={styles.compareValue}>{formatPricePerKg(bid.offerPrice, unit)}</Text>
            </View>
            <View style={[styles.compareCard, styles.compareCardHighlight]}>
              <Text style={styles.compareLabel}>Grower counter</Text>
              <Text style={[styles.compareValue, { color: harvestTheme.primary }]}>
                {formatPricePerKg(bid.counterPrice, unit)}
              </Text>
            </View>
          </View>

          <View style={styles.totalBox}>
            <Text style={styles.totalLabel}>Total</Text>
            <Text style={styles.totalValue}>{formatCurrency(newTotal)}</Text>
          </View>

          {hasVoucher && (
            <View style={styles.voucherHint}>
              <Text style={styles.voucherHintText}>
                1 free contact unlock applies on acceptance
              </Text>
            </View>
          )}

          <View style={styles.sheetFooterRow}>
            <Pressable style={[styles.secondaryBtn, styles.flex1]} onPress={() => onDecline(bid)}>
              <Text style={styles.secondaryBtnText}>Decline</Text>
            </Pressable>
            <Pressable style={[styles.primaryBtn, styles.flex1]} onPress={() => onAccept(bid)}>
              <Text style={styles.primaryBtnText}>
                Accept offer · {formatPricePerKg(bid.counterPrice, unit)}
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
  const [reason, setReason] = useState('');
  useEffect(() => {
    if (bid) setReason('');
  }, [bid]);

  if (!bid) return null;

  return (
    <Modal visible={Boolean(bid)} transparent animationType={reduceMotion ? 'none' : 'fade'} onRequestClose={onCancel}>
      <KeyboardAvoidingView
        style={styles.dialogBackdrop}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <View style={styles.dialogCard}>
          <Text style={styles.dialogTitle}>Withdraw Bid?</Text>
          <View style={styles.summaryPill}>
            <Text style={styles.summaryPillText}>
              {bid.title} · {formatWeight(bid.quantityKg, bid.unit ?? 'kg')} @ {formatPricePerKg(bid.counterPrice ?? bid.offerPrice, bid.unit ?? 'kg')}
            </Text>
          </View>
          <TextInput
            style={styles.input}
            placeholder="Reason (optional)"
            placeholderTextColor={harvestTheme.muted}
            value={reason}
            onChangeText={setReason}
          />
          <View style={styles.sheetFooterRow}>
            <Pressable style={[styles.secondaryBtn, styles.flex1]} onPress={onCancel}>
              <Text style={styles.secondaryBtnText}>Cancel</Text>
            </Pressable>
            <Pressable style={[styles.dangerBtn, styles.flex1]} onPress={() => onConfirm(bid, reason)}>
              <Text style={styles.primaryBtnText}>Confirm Withdraw</Text>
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
    backgroundColor: harvestTheme.surface,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: harvestTheme.border,
    padding: 20,
    gap: 14,
  },
  dialogTitle: {
    fontFamily: 'Manrope700',
    fontSize: 18,
    color: harvestTheme.text,
  },
});
