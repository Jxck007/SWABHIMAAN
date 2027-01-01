import { type ThemeColors, radius, size, space, type } from '../ui/tokens';
import { useTheme, useThemedStyles, appearanceColor } from '../ui/theme';
import { useEffect, useMemo, useState } from 'react';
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
import { categoryLabel } from './copy';
import { getHarvestTheme, type BuyerBid, type ProduceCategory, type ProduceLot } from './buyer-data';
import { FilterIcon, SearchIcon } from './BuyerIcons';
import { LotPhoto } from './LotPhoto';
import { marketGrowerCode, marketProduceName } from './presentation';
import { languageFonts, type Locale } from '../onboarding/copy';
import { useNarrow } from '../ui/useNarrow';

export type BuyerBidsSortOption = 'priority' | 'rate_asc' | 'total_desc' | 'qty_desc' | 'ending_soon';
export type BuyerOfferStage = 'all' | 'counteroffer' | 'awaiting' | 'accepted' | 'closed';

export interface BuyerBidsFilterState {
  query: string;
  items: string[];
  category: ProduceCategory;
  stage: BuyerOfferStage;
  sortBy: BuyerBidsSortOption;
}

export const DEFAULT_BUYER_BIDS_FILTER: BuyerBidsFilterState = {
  query: '',
  items: [],
  category: 'All',
  stage: 'all',
  sortBy: 'priority',
};

export function countActiveBuyerBidsFilters(state: BuyerBidsFilterState): number {
  let n = 0;
  if (state.query.trim()) n += 1;
  n += state.items.length;
  if (state.category !== 'All') n += 1;
  if (state.stage !== 'all') n += 1;
  if (state.sortBy !== 'priority') n += 1;
  return n;
}

export function buyerBidItemKey(bid: BuyerBid): string {
  return `${bid.title.trim().toLowerCase()}|${bid.unit ?? 'kg'}`;
}

export function buyerBidStageOrder(status: BuyerBid['status']): number {
  if (status === 'counteroffer') return 0;
  if (status === 'awaiting' || status === 'top_bidder') return 1;
  if (status === 'accepted') return 2;
  return 3;
}

function matchesStage(bid: BuyerBid, stage: BuyerOfferStage): boolean {
  if (stage === 'all') return true;
  if (stage === 'counteroffer') return bid.status === 'counteroffer';
  if (stage === 'awaiting') return bid.status === 'awaiting' || bid.status === 'top_bidder';
  if (stage === 'accepted') return bid.status === 'accepted';
  return bid.status === 'withdrawn' || bid.status === 'declined' || bid.status === 'expired';
}

export function filterAndSortBuyerBids(
  bids: BuyerBid[],
  lotsById: Map<string, ProduceLot>,
  filter: BuyerBidsFilterState,
  locale: Locale,
): BuyerBid[] {
  const q = filter.query.trim().toLowerCase();
  const filtered = bids.filter((bid) => {
    if (filter.items.length > 0 && !filter.items.includes(buyerBidItemKey(bid))) return false;
    if (!matchesStage(bid, filter.stage)) return false;
    const lot = lotsById.get(bid.lotId);
    if (filter.category !== 'All' && lot?.category !== filter.category) return false;
    if (q) {
      const displayName = marketProduceName(bid.lotId, bid.title, locale).toLowerCase();
      const grower = marketGrowerCode(bid.growerCode, locale).toLowerCase();
      const rawGrower = bid.growerCode.toLowerCase();
      const hay = `${displayName} ${bid.title.toLowerCase()} ${grower} ${rawGrower} ${bid.status}`;
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  return [...filtered].sort((a, b) => {
    const rateA = a.counterPrice ?? a.offerPrice;
    const rateB = b.counterPrice ?? b.offerPrice;
    switch (filter.sortBy) {
      case 'rate_asc':
        return rateA - rateB;
      case 'total_desc':
        return rateB * b.quantityKg - rateA * a.quantityKg;
      case 'qty_desc':
        return b.quantityKg - a.quantityKg;
      case 'ending_soon':
        return (a.expiresAtMs ?? Number.MAX_SAFE_INTEGER) - (b.expiresAtMs ?? Number.MAX_SAFE_INTEGER);
      case 'priority':
      default:
        return buyerBidStageOrder(a.status) - buyerBidStageOrder(b.status);
    }
  });
}

export function BuyerBidsFilterButton({
  activeCount,
  label,
  onPress,
  locale,
}: {
  activeCount: number;
  label: string;
  onPress: () => void;
  locale: Locale;
}) {
  const { colors } = useTheme();
  const s = useThemedStyles(createS);
  const strong = { fontFamily: languageFonts(locale).strong };
  const active = activeCount > 0;
  return (
    <Pressable
      testID="buyer-bids-filter-open"
      accessibilityRole="button"
      accessibilityLabel={active ? `${label} (${activeCount})` : label}
      onPress={onPress}
      style={({ pressed }) => [
        s.triggerBtn,
        active && s.triggerBtnActive,
        pressed && s.pressed,
      ]}
    >
      <FilterIcon color={active ? colors.onPrimary : colors.primary} />
      <Text style={[s.triggerText, strong, active && s.triggerTextActive]}>{label}</Text>
      {active && (
        <View style={s.triggerBadge}>
          <Text style={[s.triggerBadgeText, strong]}>{activeCount}</Text>
        </View>
      )}
    </Pressable>
  );
}

export function BuyerBidsFilterSheet({
  visible,
  locale,
  initial,
  bids,
  lotsById,
  reduceMotion = false,
  onClose,
  onApply,
}: {
  visible: boolean;
  locale: Locale;
  initial: BuyerBidsFilterState;
  bids: BuyerBid[];
  lotsById: Map<string, ProduceLot>;
  reduceMotion?: boolean;
  onClose: () => void;
  onApply: (next: BuyerBidsFilterState) => void;
}) {
  const { colors } = useTheme();
  const harvestTheme = getHarvestTheme(colors);
  const s = useThemedStyles(createS);
  const t = (en: string, ta: string, hi: string) => (locale === 'ta' ? ta : locale === 'hi' ? hi : en);
  const fonts = languageFonts(locale);
  const strong = { fontFamily: fonts.strong };
  const regular = { fontFamily: fonts.regular };

  const narrow = useNarrow();
  const [draft, setDraft] = useState<BuyerBidsFilterState>(initial);
  useEffect(() => {
    if (visible) setDraft(initial);
  }, [initial, visible]);

  const itemOptions = useMemo(() => {
    const map = new Map<string, { key: string; bid: BuyerBid; count: number; category?: ProduceCategory }>();
    for (const bid of bids) {
      const key = buyerBidItemKey(bid);
      const existing = map.get(key);
      if (existing) existing.count += 1;
      else map.set(key, { key, bid, count: 1, category: lotsById.get(bid.lotId)?.category });
    }
    return [...map.values()].sort((a, b) => b.count - a.count);
  }, [bids, lotsById]);

  const categoryOptions = useMemo(() => {
    const counts = new Map<ProduceCategory, number>();
    for (const bid of bids) {
      const cat = lotsById.get(bid.lotId)?.category;
      if (cat) counts.set(cat, (counts.get(cat) ?? 0) + 1);
    }
    return [...counts.entries()].map(([key, count]) => ({ key, count }));
  }, [bids, lotsById]);

  const previewCount = useMemo(
    () => filterAndSortBuyerBids(bids, lotsById, draft, locale).length,
    [bids, draft, locale, lotsById],
  );

  const stageOptions: { id: BuyerOfferStage; label: string }[] = [
    { id: 'all', label: t('All', 'அனைத்தும்', 'सभी') },
    { id: 'counteroffer', label: t('Needs reply', 'பதில் தேவை', 'जवाब ज़रूरी') },
    { id: 'awaiting', label: t('Awaiting grower', 'விவசாயிக்காக காத்திருப்பு', 'उत्पादक का इंतज़ार') },
    { id: 'accepted', label: t('Accepted', 'ஏற்கப்பட்டவை', 'स्वीकृत') },
    { id: 'closed', label: t('Closed', 'முடிந்தவை', 'बंद') },
  ];

  const sortOptions: { id: BuyerBidsSortOption; label: string; sub: string }[] = [
    {
      id: 'priority',
      label: t('Action priority', 'முன்னுரிமை', 'प्राथमिकता'),
      sub: t('Needs your reply first', 'உங்கள் பதில் தேவைப்படுபவை முதலில்', 'आपके जवाब वाली पहले'),
    },
    {
      id: 'rate_asc',
      label: t('Lowest rate', 'குறைந்த விலை', 'सबसे कम दर'),
      sub: t('Best buying price per unit first', 'சிறந்த வாங்கும் விலை முதலில்', 'बेहतर खरीद दर पहले'),
    },
    {
      id: 'total_desc',
      label: t('Highest total', 'அதிக மொத்த மதிப்பு', 'सबसे अधिक कुल मूल्य'),
      sub: t('Largest order value first', 'பெரிய ஆர்டர் மதிப்பு முதலில்', 'बड़ा ऑर्डर पहले'),
    },
    {
      id: 'qty_desc',
      label: t('Largest quantity', 'அதிக அளவு', 'सबसे अधिक मात्रा'),
      sub: t('Biggest lot quantity first', 'பெரிய அளவு முதலில்', 'बड़ी मात्रा पहले'),
    },
    {
      id: 'ending_soon',
      label: t('Ending soonest', 'விரைவில் முடிவடையும்', 'जल्द समाप्त होने वाली'),
      sub: t('Earliest expiry first', 'முதலில் முடிவடையும் ஏலங்கள்', 'जल्द समाप्त पहले'),
    },
  ];

  const toggleItem = (key: string) => {
    setDraft((prev) => ({
      ...prev,
      items: prev.items.includes(key) ? prev.items.filter((k) => k !== key) : [...prev.items, key],
    }));
  };

  return (
    <Modal visible={visible} transparent animationType={reduceMotion ? 'none' : 'fade'} onRequestClose={onClose}>
      <KeyboardAvoidingView style={s.backdrop} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <Pressable style={s.dismiss} onPress={onClose} />
        <View testID="buyer-bids-filter-sheet" style={s.sheet} accessibilityViewIsModal>
          <View style={s.handle} />
          <View style={s.header}>
            <Text accessibilityRole="header" aria-level={2} style={[s.title, narrow && { fontSize: 18, lineHeight: 25 }, strong]}>
              {t('Filter & Sort Bids', 'ஏலங்களை வடிகட்டு மற்றும் வரிசைப்படுத்து', 'बोलियाँ छाँटें और क्रमबद्ध करें')}
            </Text>
            <Pressable
              testID="buyer-bids-filter-close"
              accessibilityRole="button"
              onPress={onClose}
              style={({ pressed }) => [s.closeBtn, pressed && s.pressed]}
            >
              <Text style={[s.closeText, strong]}>{t('Close', 'மூடு', 'बंद करें')}</Text>
            </Pressable>
          </View>

          <ScrollView style={s.body} contentContainerStyle={s.bodyContent} keyboardShouldPersistTaps="handled">
            {/* Quick search */}
            <View style={s.searchBox}>
              <SearchIcon color={harvestTheme.muted} />
              <TextInput
                testID="buyer-bids-filter-search"
                accessibilityLabel={t('Search produce or grower code', 'பொருள் அல்லது விவசாயி குறியீடு தேடு', 'उपज या उत्पादक कोड खोजें')}
                value={draft.query}
                onChangeText={(query) => setDraft((prev) => ({ ...prev, query }))}
                placeholder={t('Search produce or grower code…', 'பொருள் அல்லது குறியீடு…', 'उपज या उत्पादक कोड खोजें…')}
                placeholderTextColor={harvestTheme.muted}
                style={[s.searchInput, regular]}
              />
            </View>

            {/* Produce item multi-select cards */}
            {itemOptions.length > 0 && (
              <View style={s.card}>
                <View style={s.cardHeader}>
                  <Text accessibilityRole="header" aria-level={3} style={[s.sectionLabel, strong]}>
                    {t('Produce item', 'விளைபொருள்', 'उपज')}
                  </Text>
                  {draft.items.length > 0 && (
                    <Text style={[s.countHint, strong]}>
                      {draft.items.length} {t('selected', 'தேர்ந்தது', 'चयनित')}
                    </Text>
                  )}
                </View>
                <View style={s.itemList}>
                  {itemOptions.map(({ key, bid, count, category }) => {
                    const checked = draft.items.includes(key);
                    const name = marketProduceName(bid.lotId, bid.title, locale);
                    const code = marketGrowerCode(bid.growerCode, locale);
                    return (
                      <Pressable
                        key={key}
                        testID={`buyer-bids-filter-item-${bid.id}`}
                        accessibilityRole="checkbox"
                        accessibilityState={{ checked }}
                        aria-checked={checked}
                        onPress={() => toggleItem(key)}
                        style={({ pressed }) => [
                          s.itemRow,
                          checked && s.itemRowActive,
                          pressed && s.pressed,
                        ]}
                      >
                        <LotPhoto source={bid.image} style={s.itemThumb} resizeMode="cover" label={name} missingLabel="" />
                        <View style={s.itemCopy}>
                          <Text style={[s.itemTitle, strong]} numberOfLines={2}>{name}</Text>
                          <Text style={[s.itemSub, regular]} numberOfLines={2}>
                            {category ? `${categoryLabel(category, locale)} · ` : ''}{code}
                          </Text>
                        </View>
                        <View style={s.itemCount}>
                          <Text style={[s.itemCountText, strong]}>{count}</Text>
                        </View>
                        <View style={[s.checkbox, checked && s.checkboxActive]}>
                          {checked && <Text aria-hidden style={s.checkMark}>✓</Text>}
                        </View>
                      </Pressable>
                    );
                  })}
                </View>
              </View>
            )}

            {/* Category chips */}
            {categoryOptions.length > 0 && (
              <View style={s.card}>
                <Text accessibilityRole="header" aria-level={3} style={[s.sectionLabel, strong]}>
                  {t('Category', 'வகை', 'श्रेणी')}
                </Text>
                <View style={s.chipRow} accessibilityRole="radiogroup">
                  <Pressable
                    accessibilityRole="radio"
                    accessibilityState={{ checked: draft.category === 'All' }}
                    onPress={() => setDraft((prev) => ({ ...prev, category: 'All' }))}
                    style={[s.chip, draft.category === 'All' && s.chipActive]}
                  >
                    <Text style={[s.chipText, strong, draft.category === 'All' && s.chipTextActive]}>
                      {t('All', 'அனைத்தும்', 'सभी')}
                    </Text>
                  </Pressable>
                  {categoryOptions.map(({ key, count }) => {
                    const active = draft.category === key;
                    return (
                      <Pressable
                        key={key}
                        testID={`buyer-bids-filter-cat-${key.toLowerCase()}`}
                        accessibilityRole="radio"
                        accessibilityState={{ checked: active }}
                        onPress={() => setDraft((prev) => ({ ...prev, category: key }))}
                        style={[s.chip, active && s.chipActive]}
                      >
                        <Text style={[s.chipText, strong, active && s.chipTextActive]}>
                          {categoryLabel(key, locale)} ({count})
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              </View>
            )}

            {/* Offer stage chips */}
            <View style={s.card}>
              <Text accessibilityRole="header" aria-level={3} style={[s.sectionLabel, strong]}>
                {t('Offer status', 'ஏல நிலை', 'बोली की स्थिति')}
              </Text>
              <View style={s.chipRow} accessibilityRole="radiogroup">
                {stageOptions.map((opt) => {
                  const active = draft.stage === opt.id;
                  return (
                    <Pressable
                      key={opt.id}
                      testID={`buyer-bids-filter-stage-${opt.id}`}
                      accessibilityRole="radio"
                      accessibilityState={{ checked: active }}
                      onPress={() => setDraft((prev) => ({ ...prev, stage: opt.id }))}
                      style={[s.chip, active && s.chipActive]}
                    >
                      <Text style={[s.chipText, strong, active && s.chipTextActive]}>{opt.label}</Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>

            {/* Sort by radios */}
            <View style={s.card}>
              <Text accessibilityRole="header" aria-level={3} style={[s.sectionLabel, strong]}>
                {t('Sort by', 'வரிசைப்படுத்து', 'क्रमबद्ध करें')}
              </Text>
              <View style={s.sortList} accessibilityRole="radiogroup">
                {sortOptions.map((opt) => {
                  const active = draft.sortBy === opt.id;
                  return (
                    <Pressable
                      key={opt.id}
                      testID={`buyer-bids-sort-${opt.id}`}
                      accessibilityRole="radio"
                      accessibilityState={{ checked: active }}
                      onPress={() => setDraft((prev) => ({ ...prev, sortBy: opt.id }))}
                      style={({ pressed }) => [s.sortRow, active && s.sortRowActive, pressed && s.pressed]}
                    >
                      <View style={s.itemCopy}>
                        <Text style={[s.itemTitle, strong]}>{opt.label}</Text>
                        <Text style={[s.itemSub, regular]}>{opt.sub}</Text>
                      </View>
                      <View style={[s.radio, active && s.radioActive]}>
                        {active && <View style={s.radioDot} />}
                      </View>
                    </Pressable>
                  );
                })}
              </View>
            </View>
          </ScrollView>

          {/* Sticky footer */}
          <View style={s.footer}>
            <Pressable
              testID="buyer-bids-filter-reset"
              accessibilityRole="button"
              onPress={() => setDraft(DEFAULT_BUYER_BIDS_FILTER)}
              style={({ pressed }) => [s.resetBtn, pressed && s.pressed]}
            >
              <Text style={[s.resetText, strong]}>{t('Reset', 'மீட்டமை', 'रीसेट')}</Text>
            </Pressable>
            <Pressable
              testID="buyer-bids-filter-apply"
              accessibilityRole="button"
              onPress={() => {
                onApply(draft);
                onClose();
              }}
              style={({ pressed }) => [s.applyBtn, pressed && s.pressed]}
            >
              <Text style={[s.applyText, strong]}>
                {t('Apply Filters', 'வடிகட்டு', 'फ़िल्टर लागू करें')} ({previewCount})
              </Text>
            </Pressable>
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const createS = (colors: ThemeColors) => StyleSheet.create({
  triggerBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: size.touch,
    paddingHorizontal: space.md,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.controlBorder,
    backgroundColor: colors.surface,
  },
  triggerBtnActive: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  triggerText: { fontSize: 13, lineHeight: 18, color: colors.text },
  triggerTextActive: { color: colors.onPrimary },
  triggerBadge: {
    minWidth: 20,
    height: 20,
    paddingHorizontal: 5,
    borderRadius: 10,
    backgroundColor: colors.action,
    alignItems: 'center',
    justifyContent: 'center',
  },
  triggerBadgeText: { fontSize: 11, lineHeight: 14, color: colors.onAction },
  pressed: { opacity: 0.78 },
  backdrop: {
    flex: 1,
    backgroundColor: appearanceColor(colors, 'rgba(20, 54, 36, 0.5)', 'scrim'),
    justifyContent: 'flex-end',
  },
  dismiss: { flex: 1 },
  sheet: {
    maxHeight: '88%',
    backgroundColor: colors.canvas,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    borderWidth: 1,
    borderColor: colors.border,
    overflow: 'hidden',
  },
  handle: {
    alignSelf: 'center',
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: colors.controlBorder,
    marginTop: 10,
    marginBottom: 4,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: space.sm,
    paddingHorizontal: space.lg,
    paddingVertical: space.md,
    borderBottomWidth: 1,
    borderColor: colors.border,
  },
  title: { ...type.headline, fontSize: 20, lineHeight: 26, color: colors.text, flexShrink: 1 },
  closeBtn: {
    minHeight: 48,
    paddingHorizontal: space.base,
    borderRadius: radius.pill,
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  closeText: { fontSize: 13, lineHeight: 18, color: colors.primary },
  body: { flexGrow: 0 },
  bodyContent: { padding: space.base, gap: space.md },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    minHeight: 48,
    paddingHorizontal: space.md,
    borderRadius: radius.panel,
    borderWidth: 1,
    borderColor: colors.controlBorder,
    backgroundColor: colors.surface,
  },
  searchInput: {
    flex: 1,
    minWidth: 0,
    minHeight: 44,
    fontSize: 14,
    color: colors.text,
    paddingVertical: space.xs,
  },
  card: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.panel,
    padding: space.md,
    gap: space.sm,
  },
  cardHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space.sm },
  sectionLabel: { fontSize: 15, lineHeight: 20, color: colors.text },
  countHint: { fontSize: 12, lineHeight: 16, color: colors.primary },
  itemList: { gap: space.sm },
  itemRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    minHeight: 56,
    padding: space.sm,
    borderRadius: radius.control,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.canvas,
  },
  itemRowActive: {
    borderColor: colors.primary,
    backgroundColor: colors.primarySoft,
  },
  itemThumb: { width: 42, height: 42, borderRadius: 10, backgroundColor: colors.primarySoft },
  itemCopy: { flex: 1, minWidth: 0, gap: 1 },
  itemTitle: { fontSize: 14, lineHeight: 19, color: colors.text },
  itemSub: { fontSize: 12, lineHeight: 16, color: colors.secondary },
  itemCount: {
    minWidth: 24,
    height: 24,
    borderRadius: 12,
    paddingHorizontal: 6,
    backgroundColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  itemCountText: { fontSize: 12, lineHeight: 16, color: colors.text },
  checkbox: {
    width: 22,
    height: 22,
    borderRadius: 6,
    borderWidth: 1.5,
    borderColor: colors.controlBorder,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkboxActive: { borderColor: colors.primary, backgroundColor: colors.primary },
  checkMark: { color: colors.onPrimary, fontSize: 13, lineHeight: 16, fontWeight: '700' },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  chip: {
    minHeight: size.touch,
    paddingHorizontal: space.md,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.controlBorder,
    backgroundColor: colors.canvas,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chipActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  chipText: { fontSize: 13, lineHeight: 18, color: colors.text },
  chipTextActive: { color: colors.onPrimary },
  sortList: { gap: space.xs },
  sortRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    minHeight: 52,
    paddingHorizontal: space.md,
    paddingVertical: space.sm,
    borderRadius: radius.control,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.canvas,
  },
  sortRowActive: { borderColor: colors.primary, backgroundColor: colors.primarySoft },
  radio: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 1.5,
    borderColor: colors.controlBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioActive: { borderColor: colors.primary },
  radioDot: { width: 10, height: 10, borderRadius: 5, backgroundColor: colors.primary },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    paddingHorizontal: space.base,
    paddingVertical: space.md,
    borderTopWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  resetBtn: {
    minHeight: 48,
    paddingHorizontal: space.lg,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.controlBorder,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  resetText: { fontSize: 14, lineHeight: 20, color: colors.primary },
  applyBtn: {
    flex: 1,
    minHeight: 48,
    paddingHorizontal: space.lg,
    borderRadius: radius.pill,
    backgroundColor: colors.action,
    alignItems: 'center',
    justifyContent: 'center',
  },
  applyText: { fontSize: 14, lineHeight: 20, color: colors.onAction },
});
