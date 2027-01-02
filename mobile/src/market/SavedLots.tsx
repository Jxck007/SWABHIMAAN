import { useEffect, useMemo, useState } from 'react';
import { BackHandler, Modal, Platform, Pressable, ScrollView, View, type StyleProp, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { StateMascot } from '../brand/StateMascot';
import { languageFonts, type Locale } from '../onboarding/copy';
import { AppBottomSheet } from '../ui/AppBottomSheet';
import { hideToast, showToast, ToastHost } from '../ui/AppToast';
import { ThemedText as Text, useTheme, useThemedStyles } from '../ui/theme';
import { radius, type ThemeColors } from '../ui/tokens';
import { useReducedMotion } from '../ui/useReducedMotion';
import type { BuyerBid, ProduceLot } from './buyer-data';
import type { ProduceCategory } from './category';
import { categoryLabel, marketCopy } from './copy';
import { varietyOf } from './crops';
import { BookmarkIcon } from './BookmarkIcon';
import { FilterIcon } from './BuyerIcons';
import { LotPhoto } from './LotPhoto';
import { marketPrice, marketProduceName, marketQuantity } from './presentation';
import { canOfferAgain, defaultSavedFilter, filterSaved, savedItems, type OfferState, type SavedFilter, type SavedItem } from './saved-view';
import type { useSavedLots } from './useSavedLots';

const statusNames: Record<OfferState, [string, string, string]> = {
  awaiting: ['Awaiting response', 'பதிலுக்காகக் காத்திருக்கிறது', 'जवाब का इंतज़ार'],
  counteroffer: ['Counteroffer received', 'எதிர் சலுகை வந்தது', 'जवाबी प्रस्ताव मिला'],
  accepted: ['Accepted', 'ஏற்கப்பட்டது', 'स्वीकृत'],
  rejected: ['Rejected', 'நிராகரிக்கப்பட்டது', 'अस्वीकृत'],
  withdrawn: ['Withdrawn', 'திரும்பப் பெறப்பட்டது', 'वापस लिया'],
  expired: ['Expired', 'காலாவதியானது', 'समय समाप्त'],
};

/** The saved list: real offer status, what changed since saving, filters, and removing several at once. */
export function SavedLots({ locale, saved, lots, bids, onOpenLot, onOpenBid, onOffer, onExplore, contentStyle }: {
  locale: Locale; saved: ReturnType<typeof useSavedLots>; lots: ProduceLot[]; bids: BuyerBid[];
  onOpenLot: (lot: ProduceLot, among: ProduceLot[]) => void; onOpenBid: (bid: BuyerBid) => void; onOffer: (lot: ProduceLot) => void;
  onExplore: (category: ProduceCategory) => void; contentStyle?: StyleProp<ViewStyle>;
}) {
  const styles = useThemedStyles(createStyles, locale), { colors } = useTheme(), copy = marketCopy[locale];
  const fonts = languageFonts(locale, Platform.OS === 'web'), strong = { fontFamily: fonts.strong }, regular = { fontFamily: fonts.regular };
  const t = (en: string, ta: string, hi: string) => locale === 'ta' ? ta : locale === 'hi' ? hi : en;
  const [filter, setFilter] = useState<SavedFilter>(defaultSavedFilter);
  const [sheet, setSheet] = useState(false);
  const [selected, setSelected] = useState<string[] | null>(null);
  const [confirm, setConfirm] = useState(false);
  const [dontAsk, setDontAsk] = useState(false);
  const reduceMotion = useReducedMotion();

  const { ready, remember } = saved;
  useEffect(() => { if (ready) remember(lots); }, [ready, remember, lots, saved.entries]);

  const items = useMemo(() => savedItems(saved.entries, lots, bids), [saved.entries, lots, bids]);
  const shown = useMemo(() => filterSaved(items, filter), [items, filter]);
  const openLots = shown.flatMap(item => item.lot ?? []);
  const filtered = filter.category !== 'All' || filter.availability !== 'all' || filter.status !== 'all';
  // Selection only ever covers what is on screen, so nothing hidden by a filter can be removed.
  const picked = selected ? selected.filter(id => shown.some(item => item.entry.id === id)) : [];
  const countText = (n: number) => t(n === 1 ? '1 saved lot' : `${n} saved lots`, `${n} சேமித்த சரக்கு`, `${n} सहेजी खेप`);

  const remove = (ids: string[]) => {
    const removed = saved.remove(ids);
    if (!removed.length) return;
    setSelected(null);
    showToast({
      testID: 'saved-undo', message: t(removed.length === 1 ? 'Removed 1 saved lot.' : `Removed ${removed.length} saved lots.`, `${removed.length} சேமித்த சரக்கு நீக்கப்பட்டது.`, `${removed.length} सहेजी खेप हटाई गई।`),
      actionLabel: t('Undo', 'மீட்டெடு', 'वापस लाएँ'), onAction: () => saved.restore(removed), dismissLabel: t('Close', 'மூடு', 'बंद करें'),
    });
  };
  useEffect(() => () => hideToast(), []);
  const removePicked = () => {
    if (!saved.skipRemoveConfirm) { setDontAsk(false); setConfirm(true); } else remove(picked);
  };
  const selecting = selected !== null, everything = shown.length > 0 && picked.length === shown.length;
  const inset = useSafeAreaInsets();
  // Back leaves selection before it leaves the screen.
  useEffect(() => {
    if (!selecting) return;
    const back = BackHandler.addEventListener('hardwareBackPress', () => { setSelected(null); return true; });
    return () => back.remove();
  }, [selecting]);
  const toggleSelected = (id: string) => setSelected(old => old?.includes(id) ? old.filter(item => item !== id) : [...(old ?? []), id]);

  const button = (testID: string, label: string, press: () => void, kind: 'plain' | 'action' | 'danger' = 'plain', disabled = false) =>
    <Pressable testID={testID} accessibilityRole="button" accessibilityState={{ disabled }} disabled={disabled} onPress={press}
      style={[styles.button, kind === 'action' && styles.buttonAction, kind === 'danger' && styles.buttonDanger, disabled && styles.off]}>
      <Text style={[styles.buttonText, strong, kind === 'action' && styles.onAction, kind === 'danger' && styles.danger]}>{label}</Text>
    </Pressable>;

  const empty = (testID: string, title: string, body: string | null, actions: React.ReactNode) => <View testID={testID} style={styles.empty}>
    <StateMascot pose="basket" />
    <Text accessibilityRole="header" style={[styles.emptyTitle, strong]}>{title}</Text>
    {body && <Text style={[styles.meta, styles.center, regular]}>{body}</Text>}
    <View style={styles.actions}>{actions}</View>
  </View>;

  const card = (item: SavedItem) => {
    const { entry, lot, bid, state } = item, id = entry.id;
    const name = lot || entry.seen ? marketProduceName(id, lot?.title ?? entry.seen!.title, locale) : copy.savedUnavailable;
    const variety = lot ? varietyOf(lot) : '', unit = lot?.unit ?? bid?.unit ?? 'kg';
    const changes = lot && entry.seen ? [
      lot.askingRate !== entry.seen.price && (lot.askingRate > entry.seen.price
        ? t(`Price up from ${marketPrice(entry.seen.price, unit, locale)}`, `விலை உயர்ந்தது · முன்பு ${marketPrice(entry.seen.price, unit, locale)}`, `दर बढ़ी · पहले ${marketPrice(entry.seen.price, unit, locale)}`)
        : t(`Price down from ${marketPrice(entry.seen.price, unit, locale)}`, `விலை குறைந்தது · முன்பு ${marketPrice(entry.seen.price, unit, locale)}`, `दर घटी · पहले ${marketPrice(entry.seen.price, unit, locale)}`)),
      lot.availableKg !== entry.seen.qty && t(`Stock was ${marketQuantity(entry.seen.qty, unit, locale)}`, `முன்பு இருப்பு ${marketQuantity(entry.seen.qty, unit, locale)}`, `पहले स्टॉक ${marketQuantity(entry.seen.qty, unit, locale)}`),
    ].filter(Boolean) as string[] : [];
    const checked = picked.includes(id), open = bid ? () => onOpenBid(bid) : lot ? () => onOpenLot(lot, openLots) : undefined;
    return <View key={id} testID={`saved-item-${id}`} style={[styles.card, checked && styles.cardOn]}>
      <View style={styles.cardTop}>
        <Pressable testID={`saved-open-${id}`} style={styles.main} accessibilityRole={selected ? 'checkbox' : 'button'}
          {...(selected && { accessibilityState: { checked }, 'aria-checked': checked })}
          onPress={selected ? () => toggleSelected(id) : open} onLongPress={() => toggleSelected(id)} delayLongPress={350}
          accessibilityActions={[{ name: 'longpress', label: t('Select', 'தேர்ந்தெடு', 'चुनें') }]} onAccessibilityAction={() => toggleSelected(id)}>
          {selected && <View aria-hidden style={[styles.box, checked && styles.boxOn]}>{checked && <Text style={[styles.tick, strong]}>✓</Text>}</View>}
          {lot && <LotPhoto source={lot.image} style={styles.photo} resizeMode="cover" label="" missingLabel={copy.photoUnavailable} />}
          <View style={styles.copy}>
            <Text style={[styles.name, strong]}>{name}{variety && !name.toLowerCase().includes(variety.toLowerCase()) ? ` · ${variety}` : ''}</Text>
            {lot ? <>
              <Text style={[styles.price, strong]}>{marketPrice(lot.askingRate, unit, locale)}</Text>
              <Text style={[styles.meta, regular]}>{marketQuantity(lot.availableKg, unit, locale)} {t('available', 'உள்ளது', 'उपलब्ध')}</Text>
            </> : <Text testID={`saved-gone-${id}`} style={[styles.meta, regular]}>{copy.savedUnavailable}</Text>}
            {changes.map(change => <Text key={change} style={[styles.change, strong]}>{change}</Text>)}
            {state && <View testID={`saved-status-${id}`} style={styles.status}><Text style={[styles.statusText, strong]}>{statusNames[state][locale === 'ta' ? 1 : locale === 'hi' ? 2 : 0]}</Text></View>}
          </View>
        </Pressable>
        {!selected && <Pressable testID={`saved-remove-${id}`} accessibilityRole="button" accessibilityLabel={`${copy.removeSavedLot}: ${name}`} style={styles.icon} onPress={() => remove([id])}>
          <BookmarkIcon saved size={20} color={colors.primary} />
        </Pressable>}
      </View>
      {!selected && (lot ? canOfferAgain(state) && button(`saved-offer-${id}`, copy.makeOffer, () => onOffer(lot), 'action')
        : button(`saved-similar-${id}`, t('Explore similar lots', 'இதுபோன்ற சரக்குகளைப் பார்', 'ऐसी ही खेप देखें'), () => onExplore(item.category as ProduceCategory)))}
    </View>;
  };

  const group = <K extends keyof SavedFilter>(key: K, title: string, options: [SavedFilter[K], string][]) => <View style={styles.group}>
    <Text accessibilityRole="header" style={[styles.groupTitle, strong]}>{title}</Text>
    <View style={styles.chips} accessibilityRole="radiogroup">{options.map(([value, label]) => {
      const on = filter[key] === value;
      return <Pressable key={value} testID={`saved-${key}-${value}`} accessibilityRole="radio" accessibilityState={{ checked: on }} aria-checked={on}
        onPress={() => setFilter(old => ({ ...old, [key]: value }))} style={[styles.chip, on && styles.chipOn]}>
        <Text style={[styles.buttonText, strong, on && styles.chipTextOn]}>{label}</Text>
      </Pressable>;
    })}</View>
  </View>;
  const categories = [...new Set(items.map(item => item.category))] as Exclude<ProduceCategory, 'All'>[];
  const states = [...new Set(items.flatMap(item => item.state ?? []))];
  const done = t('Show saved lots', 'சேமித்தவற்றைக் காட்டு', 'सहेजी खेप देखें');

  if (!ready) return <View style={contentStyle}>{saved.storageError ? <Text accessibilityLiveRegion="polite" style={[styles.meta, regular]}>{t('Could not load saved lots.', 'சேமித்தவற்றை ஏற்ற முடியவில்லை.', 'सहेजी खेप नहीं खुलीं।')}</Text>
    : <Text style={[styles.meta, regular]}>{t('Loading…', 'ஏற்றப்படுகிறது…', 'लोड हो रहा है…')}</Text>}</View>;

  return <View style={styles.screen}>
    <ScrollView testID="buyer-scroll-content" style={styles.flex} contentContainerStyle={[contentStyle, styles.list]} keyboardShouldPersistTaps="handled">
    {saved.storageError && <Text accessibilityLiveRegion="polite" style={[styles.meta, regular]}>{t('Could not save changes', 'சேமிக்க முடியவில்லை', 'सहेज नहीं सके')}</Text>}
    {!items.length ? empty('saved-empty', copy.noSavedLots, t("Save produce you're interested in to find it here later.", 'உங்களுக்கு விருப்பமான சரக்குகளைச் சேமித்தால் பிறகு இங்கே காணலாம்.', 'पसंद की उपज सहेजें, बाद में यहीं मिलेगी।'),
      button('saved-explore', t('Explore market', 'சந்தையைப் பார்', 'बाज़ार देखें'), () => onExplore('All'), 'action')) : <>
      {selected ? <View testID="saved-selection" style={styles.selectHead}>
        <Pressable testID="saved-select-all" accessibilityRole="checkbox" accessibilityState={{ checked: everything }} aria-checked={everything} style={styles.selectAll}
          onPress={() => setSelected(everything ? [] : shown.map(item => item.entry.id))}>
          <View aria-hidden style={[styles.box, everything && styles.boxOn]}>{everything && <Text style={[styles.tick, strong]}>✓</Text>}</View>
          <Text style={[styles.barTitle, strong]}>{t(`Select all (${shown.length})`, `அனைத்தும் (${shown.length})`, `सभी चुनें (${shown.length})`)}</Text>
        </Pressable>
        <Pressable testID="saved-cancel" accessibilityRole="button" style={styles.cancel} onPress={() => setSelected(null)}>
          <Text style={[styles.buttonText, strong]}>{t('Cancel', 'ரத்து', 'रद्द करें')}</Text>
        </Pressable>
      </View> : <View style={styles.bar}>
        <Text style={[styles.barTitle, strong]}>{countText(shown.length)}</Text>
        <Pressable testID="saved-filter" accessibilityRole="button" style={styles.filter} onPress={() => setSheet(true)}
          accessibilityLabel={filtered ? t('Filter and sort, filters on', 'வடிகட்டு, வரிசைப்படுத்து · வடிகட்டி உள்ளது', 'फ़िल्टर और क्रम, फ़िल्टर लागू') : t('Filter and sort', 'வடிகட்டு, வரிசைப்படுத்து', 'फ़िल्टर और क्रम')}>
          <FilterIcon color={colors.primary} />{filtered && <View testID="saved-filter-active" pointerEvents="none" aria-hidden style={styles.filterDot} />}
        </Pressable>
      </View>}
      {shown.length ? shown.map(card) : empty('saved-no-match', t('No lots match your filters.', 'உங்கள் வடிகட்டிகளுக்கு எந்தச் சரக்கும் பொருந்தவில்லை.', 'आपके फ़िल्टर से कोई खेप नहीं मिली।'), null, <>
        {button('saved-adjust', t('Adjust filters', 'வடிகட்டிகளை மாற்று', 'फ़िल्टर बदलें'), () => setSheet(true), 'action')}
        {button('saved-clear', t('Clear filters', 'வடிகட்டிகளை அழி', 'फ़िल्टर हटाएँ'), () => setFilter(defaultSavedFilter))}
      </>)}
    </>}
    </ScrollView>
    <ToastHost locale={locale} />
    {/* Takes the place of the bottom navigation while lots are ticked. */}
    {selected && <View testID="saved-delete-bar" style={[styles.deleteBar, { paddingBottom: Math.max(inset.bottom, 12) }]}>
      <Text accessibilityLiveRegion="polite" style={[styles.meta, styles.deleteCount, regular]}>{t(`${picked.length} selected`, `${picked.length} தேர்ந்தெடுக்கப்பட்டது`, `${picked.length} चुनी गईं`)}</Text>
      <Pressable testID="saved-remove-selected" accessibilityRole="button" accessibilityState={{ disabled: !picked.length }} disabled={!picked.length} style={[styles.delete, !picked.length && styles.off]} onPress={removePicked}>
        <Text style={[styles.deleteText, strong]}>{t('Delete', 'நீக்கு', 'हटाएँ')}</Text>
      </Pressable>
    </View>}

    {sheet && <AppBottomSheet locale={locale} title={t('Filter and sort', 'வடிகட்டு, வரிசைப்படுத்து', 'फ़िल्टर और क्रम')} closeLabel={t('Close', 'மூடு', 'बंद करें')} onClose={() => setSheet(false)}
      footer={<View style={styles.actions}>{button('saved-filter-reset', t('Reset', 'மீட்டமை', 'रीसेट करें'), () => setFilter(defaultSavedFilter))}{button('saved-filter-done', done, () => setSheet(false), 'action')}</View>}>
      {group('sort', t('Sort by', 'வரிசைப்படுத்து', 'क्रम'), [['newest', t('Newly saved', 'புதிதாகச் சேமித்தவை', 'हाल में सहेजी')], ['oldest', t('Saved first', 'முதலில் சேமித்தவை', 'पहले सहेजी')],
        ['price_asc', t('Price: low to high', 'விலை: குறை முதல் அதிகம்', 'दर: कम से अधिक')], ['price_desc', t('Price: high to low', 'விலை: அதிகம் முதல் குறை', 'दर: अधिक से कम')]])}
      {group('category', t('Category', 'வகை', 'श्रेणी'), [['All', categoryLabel('All', locale)], ...categories.map(value => [value, categoryLabel(value, locale)] as [string, string])])}
      {group('availability', t('Availability', 'கிடைப்பு', 'उपलब्धता'), [['all', t('All', 'அனைத்தும்', 'सभी')], ['available', t('Available', 'உள்ளவை', 'उपलब्ध')], ['unavailable', t('No longer available', 'இனி இல்லை', 'अब उपलब्ध नहीं')]])}
      {group('status', t('Offer status', 'சலுகை நிலை', 'प्रस्ताव की स्थिति'), [['all', t('All', 'அனைத்தும்', 'सभी')], ['none', t('No offer yet', 'சலுகை இல்லை', 'कोई प्रस्ताव नहीं')],
        ...states.map(value => [value, statusNames[value][locale === 'ta' ? 1 : locale === 'hi' ? 2 : 0]] as [OfferState, string])])}
    </AppBottomSheet>}

    {confirm && <Modal transparent visible animationType={reduceMotion ? 'none' : 'fade'} onRequestClose={() => setConfirm(false)}>
      <View style={styles.scrim}>
        <View testID="saved-confirm" accessibilityViewIsModal style={styles.dialog}>
          <Text accessibilityRole="header" style={[styles.emptyTitle, strong]}>{t(picked.length === 1 ? 'Delete 1 saved lot?' : `Delete ${picked.length} saved lots?`, `${picked.length} சேமித்த சரக்கை நீக்கவா?`, `${picked.length} सहेजी खेप हटाएँ?`)}</Text>
          <Text style={[styles.meta, regular]}>{t('Your offers and deals are not affected.', 'உங்கள் சலுகைகளும் ஒப்பந்தங்களும் மாறாது.', 'आपके प्रस्ताव और सौदे नहीं बदलेंगे।')}</Text>
          <Pressable testID="saved-dont-ask" accessibilityRole="checkbox" accessibilityState={{ checked: dontAsk }} aria-checked={dontAsk} style={styles.check} onPress={() => setDontAsk(!dontAsk)}>
            <View aria-hidden style={[styles.box, dontAsk && styles.boxOn]}>{dontAsk && <Text style={[styles.tick, strong]}>✓</Text>}</View>
            <Text style={[styles.checkText, regular]}>{t("Don't ask me again", 'மீண்டும் கேட்க வேண்டாம்', 'दोबारा न पूछें')}</Text>
          </Pressable>
          <View style={styles.actions}>
            {button('saved-confirm-cancel', t('Cancel', 'ரத்து', 'रद्द करें'), () => setConfirm(false))}
            {button('saved-confirm-remove', t('Delete', 'நீக்கு', 'हटाएँ'), () => { setConfirm(false); if (dontAsk) saved.skipConfirmFromNow(); remove(picked); }, 'danger')}
          </View>
        </View>
      </View>
    </Modal>}
  </View>;
}

const createStyles = (colors: ThemeColors) => ({
  screen: { flex: 1 } as const,
  flex: { flex: 1 } as const,
  list: { gap: 12, padding: 16, width: '100%', maxWidth: 640, alignSelf: 'center' } as const,
  selectHead: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 8 } as const,
  selectAll: { minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: 12, flexShrink: 1 } as const,
  cancel: { minHeight: 48, minWidth: 48, justifyContent: 'center', paddingHorizontal: 8 } as const,
  deleteBar: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 24, paddingTop: 12, borderTopWidth: 1, borderTopColor: colors.border, backgroundColor: colors.surface } as const,
  deleteCount: { flex: 1 } as const,
  delete: { minHeight: 56, minWidth: 140, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 24, borderRadius: radius.control, backgroundColor: colors.danger } as const,
  deleteText: { fontSize: 15, lineHeight: 22, color: colors.surface } as const,
  bar: { marginTop: 8, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 } as const,
  filter: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center', borderRadius: radius.control, borderWidth: 1, borderColor: colors.controlBorder } as const,
  filterDot: { position: 'absolute', top: 8, right: 8, width: 8, height: 8, borderRadius: 4, backgroundColor: colors.primary } as const,
  barTitle: { flexShrink: 1, fontSize: 16, lineHeight: 24, color: colors.text } as const,
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 } as const,
  button: { minHeight: 48, flexGrow: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 16, paddingVertical: 8, borderRadius: radius.control, borderWidth: 1, borderColor: colors.controlBorder } as const,
  buttonAction: { backgroundColor: colors.action, borderColor: colors.action } as const,
  buttonDanger: { borderColor: colors.danger } as const,
  buttonText: { fontSize: 13, lineHeight: 20, color: colors.primary, textAlign: 'center' } as const,
  onAction: { color: colors.onAction } as const,
  danger: { color: colors.danger } as const,
  off: { opacity: 0.45 } as const,
  card: { gap: 12, padding: 12, borderRadius: radius.panel, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface } as const,
  cardOn: { borderColor: colors.primary, borderWidth: 2, padding: 11 } as const,
  cardTop: { flexDirection: 'row', alignItems: 'flex-start', gap: 4 } as const,
  main: { flex: 1, minWidth: 0, minHeight: 48, flexDirection: 'row', alignItems: 'flex-start', gap: 12 } as const,
  photo: { width: 80, height: 80, borderRadius: radius.control, overflow: 'hidden', backgroundColor: colors.primarySoft } as const,
  copy: { flex: 1, minWidth: 0, gap: 2 } as const,
  name: { fontSize: 15, lineHeight: 22, color: colors.text } as const,
  price: { fontSize: 16, lineHeight: 24, color: colors.primary } as const,
  meta: { fontSize: 13, lineHeight: 20, color: colors.secondary } as const,
  change: { fontSize: 12, lineHeight: 18, color: colors.text } as const,
  status: { alignSelf: 'flex-start', marginTop: 4, paddingHorizontal: 8, paddingVertical: 2, borderRadius: radius.pill, backgroundColor: colors.primarySoft } as const,
  statusText: { fontSize: 12, lineHeight: 18, color: colors.primary } as const,
  icon: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center' } as const,
  box: { width: 24, height: 24, borderRadius: 6, borderWidth: 2, borderColor: colors.controlBorder, alignItems: 'center', justifyContent: 'center' } as const,
  boxOn: { backgroundColor: colors.primary, borderColor: colors.primary } as const,
  tick: { fontSize: 14, lineHeight: 18, color: colors.onPrimary } as const,
  empty: { alignItems: 'center', gap: 8, paddingVertical: 32 } as const,
  emptyTitle: { fontSize: 17, lineHeight: 26, color: colors.text, textAlign: 'center' } as const,
  center: { textAlign: 'center' } as const,
  group: { gap: 8, marginBottom: 16 } as const,
  groupTitle: { fontSize: 14, lineHeight: 20, color: colors.text } as const,
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 } as const,
  chip: { minHeight: 48, justifyContent: 'center', paddingHorizontal: 14, paddingVertical: 8, borderRadius: radius.control, borderWidth: 1, borderColor: colors.controlBorder, backgroundColor: colors.surface } as const,
  chipOn: { backgroundColor: colors.primary, borderColor: colors.primary } as const,
  chipTextOn: { color: colors.onPrimary } as const,
  scrim: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24, backgroundColor: 'rgba(0,0,0,0.45)' } as const,
  dialog: { width: '100%', maxWidth: 400, gap: 12, padding: 24, borderRadius: radius.panel, backgroundColor: colors.surface } as const,
  check: { minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: 12 } as const,
  checkText: { flex: 1, fontSize: 14, lineHeight: 20, color: colors.text } as const,
});
