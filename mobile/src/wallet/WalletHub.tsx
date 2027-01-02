import { useEffect, useState } from 'react';
import { Platform, Pressable, Share, StyleSheet, View } from 'react-native';
import { checkoutCopy } from '../billing/checkout-copy';
import { billingCopy, billingLocale } from '../billing/copy';
import { coinsForPaise, formatInr, getBillingConfig, membershipEnd, membershipPricePaise, yearlySaving, type MembershipPeriod } from '../billing/domain';
import { entitlementCopy } from '../billing/entitlement-copy';
import type { Entitlements, PassState } from '../billing/entitlements';
import { MembershipPlans } from '../billing/MembershipPlans';
import { reviewBillingCopy } from '../billing/review-copy';
import { coinBalance, CoinWalletCard } from '../cards/CoinWalletCard';
import { MembershipCard, membershipDate, membershipDetail, membershipName } from '../cards/MembershipCard';
import { MarketLineIcon } from '../market/MarketLineIcon';
import { languageFonts, type Locale } from '../onboarding/copy';
import { type Benefits, type Transaction } from '../profile/benefits';
import { profileCopy } from '../profile/copy';
import { ProfileRewards } from '../rewards/ProfileRewards';
import { rewardCopy } from '../rewards/reward-copy';
import { AppBottomSheet } from '../ui/AppBottomSheet';
import { PrimaryButton } from '../ui/PrimaryButton';
import { SecondaryButton } from '../ui/SecondaryButton';
import { SettingsItem, SettingsItemGroup } from '../ui/SettingsItem';
import { Bone } from '../ui/Skeleton';
import { ThemedText as Text, useTheme, useThemedStyles } from '../ui/theme';
import { radius, size, space, type, type ThemeColors } from '../ui/tokens';
import { useNarrow } from '../ui/useNarrow';
import { hubCopy } from './hub-copy';

export type HubTab = 'overview' | 'history' | 'plans';
type Filter = 'all' | 'coins' | 'passes';
type Sheet = 'methods' | 'renewal' | 'voucher' | Transaction;

/** One screen for coins, the pass, vouchers and billing: Overview, History and Plans. */
export function WalletHub({ locale, tab, onTab, account, decision, pass, passUsedAt, error, sample, onRetry, onRecharge, onPlans, onVerify, onUseVoucher, onSheetChange }: {
  locale: Locale; tab: HubTab; onTab: (tab: HubTab) => void; account: Benefits | null; decision: Entitlements; pass: PassState; passUsedAt?: string; error: boolean; sample?: boolean;
  onRetry: () => void; onRecharge: () => void; onPlans: (period: MembershipPeriod) => void; onVerify: () => void; onUseVoucher?: () => void; onSheetChange: (open: boolean) => void;
}) {
  const s = useThemedStyles(create, locale);
  const h = hubCopy[locale], c = profileCopy[locale], ec = entitlementCopy[locale], billing = billingCopy[locale], f = languageFonts(locale, Platform.OS === 'web');
  const strong = { fontFamily: f.strong }, regular = { fontFamily: f.regular };
  const [filter, setFilter] = useState<Filter>('all');
  const [sheet, setSheet] = useState<Sheet | null>(null);
  const [period, setPeriod] = useState<MembershipPeriod>(decision.status === 'none' ? 'yearly' : decision.period);
  const colors = useTheme().colors, narrow = useNarrow(), k = checkoutCopy[locale];
  useEffect(() => { onSheetChange(!!sheet); return () => onSheetChange(false); }, [sheet, onSheetChange]);
  const expires = decision.expires, date = membershipDate(locale, expires);
  const walletOn = !!account?.wallet.enabled || decision.walletPaise != null;
  const day = (value: string) => Number.isFinite(Date.parse(value))
    ? new Intl.DateTimeFormat(billingLocale[locale], { dateStyle: 'medium', timeZone: 'UTC' }).format(new Date(value)) : billing.unknownRenewal;
  const money = (paise: number) => Number.isSafeInteger(paise)
    ? new Intl.NumberFormat(billingLocale[locale], { style: 'currency', currency: 'INR' }).format(paise / 100) : billing.balanceMissing;
  const nameOf = (t: Transaction) => t.kind === 'recharge' ? c.walletTopUp : t.kind === 'subscription' && t.period ? membershipName(locale, t.period) : c[t.kind];
  const stateOf = (t: Transaction) => t.status === 'refunded' ? billing.refunded : c[t.status];
  const demo = getBillingConfig().source === 'development' ? reviewBillingCopy[locale].review : c.paymentsOff;

  const heading = (value: string) => <Text accessibilityRole="header" aria-level={2} style={[s.heading, strong]}>{value}</Text>;
  const line = (value: string, testID?: string) => <Text testID={testID} style={[s.caption, regular]}>{value}</Text>;
  const link = (label: string, onPress: () => void, testID: string) => <Pressable testID={testID} accessibilityRole="button" accessibilityLanguage={locale}
    onPress={onPress} style={({ pressed }) => [s.link, pressed && s.pressed]}>
    <Text style={[s.linkText, strong]}>{label + ' ›'}</Text>
  </Pressable>;

  const passTitle = decision.status === 'none' ? h.noPass : membershipName(locale, decision.period);
  const voucherState = decision.pass === 'ready' ? h.voucherReadyState : decision.pass === 'saved' ? h.voucherSaved
    : decision.pass === 'used' ? ec.usedVoucher + (passUsedAt ? ' · ' + day(passUsedAt) : '')
      : decision.way === 'verify' ? h.voucherLocked : h.noVouchers;
  const hasVoucher = decision.pass === 'ready' || decision.pass === 'saved' || decision.pass === 'used';
  const voucherWords = <View style={s.fill}>
    <Text style={[s.text, strong]}>{hasVoucher || decision.way === 'verify' ? h.voucherName : h.noVouchers}</Text>
    {(hasVoucher || decision.way === 'verify') && line(voucherState, 'hub-voucher-state')}
  </View>;

  const overview = () => <View testID="hub-overview" style={s.root}>
    <CoinWalletCard testID="hub-wallet-card" locale={locale} coins={decision.coins} enabled={walletOn} onAdd={onRecharge} />
    <View testID="hub-pass" style={s.card}>
      {heading(h.pass)}
      <Text style={[s.title, strong]}>{passTitle}</Text>
      {decision.status !== 'none' && line(membershipDetail(locale, decision.status, expires, decision.period) ?? billing.unknownRenewal)}
      {decision.status !== 'none' && line(h.autoRenewOff, 'hub-auto-renew')}
      {decision.queued && line(h.yearlyFrom(day(decision.queued.starts)), 'hub-queued')}
      {link(decision.status === 'none' ? h.seePlans : h.manage, () => onTab('plans'), 'hub-manage')}
    </View>
    <View testID="hub-vouchers" style={s.card}>
      {heading(h.vouchers)}
      <View style={s.voucherRow}>
        {hasVoucher ? <Pressable testID="hub-voucher" accessibilityRole="button" accessibilityLanguage={locale} accessibilityLabel={h.voucherName + ', ' + voucherState}
          onPress={() => setSheet('voucher')} style={({ pressed }) => [s.voucherOpen, pressed && s.pressed]}>{voucherWords}</Pressable> : voucherWords}
        {decision.pass === 'ready' && onUseVoucher && link(h.use, onUseVoucher, 'hub-voucher-use')}
        {!hasVoucher && decision.way === 'verify' && link(h.verify, onVerify, 'hub-voucher-verify')}
      </View>
    </View>
    <View style={s.group}>
      {heading(h.billing)}
      <SettingsItemGroup>
        <SettingsItem testID="hub-methods" locale={locale} icon="credit-card" title={h.methods} description={h.methodsNote} onPress={() => setSheet('methods')} />
        <SettingsItem testID="hub-renewal" locale={locale} icon="clock" title={h.renewal} description={h.autoRenewOff} onPress={() => setSheet('renewal')} />
        <SettingsItem testID="hub-receipts" locale={locale} icon="file-text" title={h.receipts} onPress={() => onTab('history')} />
      </SettingsItemGroup>
    </View>
    {line(demo, 'hub-demo-note')}
  </View>;

  type IconName = 'crown' | 'coin' | 'ticket';
  const badge = (name: IconName) => <View style={s.badge} aria-hidden importantForAccessibility="no-hide-descendants"><MarketLineIcon name={name} size={20} color={colors.primary} /></View>;
  const chevron = <View aria-hidden importantForAccessibility="no-hide-descendants"><MarketLineIcon name="chevron-right" size={16} color={colors.secondary} /></View>;
  const coins = (paise: number) => coinBalance(locale, coinsForPaise(Math.abs(paise)));
  // Coin movements read in coins; plan payments read in rupees.
  const value = (t: Transaction) => t.kind === 'recharge' ? '+' + coins(t.amountPaise) : t.kind === 'contact' ? (t.amountPaise < 0 ? '−' : '') + coins(t.amountPaise) : money(t.amountPaise);
  const statusWord = (t: Transaction) => t.status === 'successful' ? (t.kind === 'contact' ? h.completed : h.paid) : stateOf(t);
  const methodName = (t: Transaction) => t.method === 'upi' ? 'UPI' : t.method === 'card' ? h.card : '';
  const tone = (t: Transaction) => t.status === 'successful' ? s.good : t.status === 'failed' ? s.bad : s.waiting;

  const empty = () => <View testID="finance-empty-history" style={[s.card, s.empty]}>
    {badge(filter === 'coins' ? 'coin' : filter === 'passes' ? 'crown' : 'ticket')}
    <Text style={[s.text, s.centered, strong]}>{filter === 'coins' ? h.emptyCoins : filter === 'passes' ? h.emptyPasses : c.noTransactions}</Text>
    <Text style={[s.caption, s.centered, regular]}>{h.emptyHint}</Text>
    {filter === 'coins' ? walletOn && link(billing.recharge, onRecharge, 'history-add-coins') : link(h.seePlans, () => onTab('plans'), 'history-see-plans')}
  </View>;

  const history = () => {
    const rows: (Transaction | { id: string; at: string })[] = [
      ...(account?.transactions ?? []).filter(t => filter === 'all' || (filter === 'passes') === (t.kind === 'subscription')),
      ...(pass === 'used' && filter !== 'coins' ? [{ id: 'used-voucher', at: passUsedAt ?? '' }] : []),
    ].sort((a, b) => b.at.localeCompare(a.at));
    return <View testID="hub-history" style={s.root}>
      <View style={s.chips} accessibilityRole="radiogroup">
        {(['all', 'coins', 'passes'] as const).map(id => <Pressable key={id} testID={'hub-filter-' + id} accessibilityRole="radio" accessibilityState={{ checked: filter === id }}
          aria-checked={filter === id} accessibilityLanguage={locale} onPress={() => setFilter(id)} style={[s.chip, filter === id && s.chipOn]}>
          <Text style={[s.chipText, filter === id && s.chipTextOn, strong]}>{h[id]}</Text>
        </Pressable>)}
      </View>
      {!rows.length ? empty()
        : <View style={s.ledger}>{rows.map((t, i) => {
          if (!('kind' in t)) return <Pressable key={t.id} testID="used-pass-history" accessibilityRole="button" accessibilityLanguage={locale} onPress={() => setSheet('voucher')}
            accessibilityLabel={[h.redeemed, t.at ? day(t.at) : ''].filter(Boolean).join(', ')} style={({ pressed }) => [s.transaction, i > 0 && s.separator, pressed && s.pressed]}>
            {badge('ticket')}
            <View style={s.fill}><Text style={[s.text, strong]}>{h.redeemed}</Text>{!!t.at && line(day(t.at))}</View>
            {chevron}
          </Pressable>;
          const amount = <Text style={[s.value, t.kind === 'recharge' && s.good, strong]}>{value(t)}</Text>;
          return <Pressable key={t.id} testID="finance-transaction" accessibilityRole="button" accessibilityLanguage={locale} onPress={() => setSheet(t)}
            accessibilityLabel={[nameOf(t), value(t), day(t.at), statusWord(t), methodName(t), h.receipt].filter(Boolean).join(', ')}
            style={({ pressed }) => [s.transaction, i > 0 && s.separator, pressed && s.pressed]}>
            {!narrow && badge(t.kind === 'subscription' ? 'crown' : 'coin')}
            <View style={s.fill}>
              <Text style={[s.text, strong]}>{nameOf(t)}</Text>
              <Text style={[s.caption, regular]}>{day(t.at) + ' · '}<Text style={[tone(t), strong]}>{statusWord(t)}</Text></Text>
              {!!methodName(t) && line(methodName(t))}
              {!!t.coinsUsedPaise && line(coins(t.coinsUsedPaise))}
              {narrow && amount}
            </View>
            {!narrow && amount}
            {chevron}
          </Pressable>;
        })}</View>}
    </View>;
  };

  // A running pass cannot be bought over, so nothing is charged twice.
  const plans = () => {
    const config = getBillingConfig(), saving = yearlySaving(config), price = membershipPricePaise(config, period);
    const rupees = (paise: number) => formatInr(paise, billingLocale[locale]);
    const planName = period === 'yearly' ? k.yearly : k.monthly, until = date ?? billing.unknownRenewal;
    const saved = period === 'yearly' && saving && saving.savedPaise > 0 ? h.saveShort(rupees(saving.savedPaise)) : '';
    const pill = (value: string, on = false) => <Text style={[s.pill, on && s.pillOn, strong]}>{value}</Text>;
    // The card above always shows the plan that is selected below, with the days it would cover.
    const own = decision.status !== 'none' && period === decision.period;
    const span = (from: Date) => [day(from.toISOString()), day(membershipEnd(from, period).toISOString())] as const;
    const dates = own ? null : decision.queued && period === 'yearly' ? h.paidRange(day(decision.queued.starts), day(decision.queued.expires))
      : decision.canUpgrade && expires ? h.startsRange(...span(new Date(expires)))
        : decision.active ? h.availableAfter(until) : h.buyToday(...span(new Date()));
    const hero = <View testID="hub-plan-hero" style={s.group}>
      <MembershipCard locale={locale} status={own ? decision.status : 'none'} expires={own ? expires : undefined} period={period} />
      <View testID="hub-plan-dates" style={s.chips}>{dates ? pill(dates, true)
        : decision.active ? <>{pill(h.activeUntil(until), true)}{pill(decision.queued ? h.yearlyFrom(day(decision.queued.starts)) : decision.canUpgrade ? h.upgradeOpen : h.renewLater)}</> : pill(h.renew)}</View>
      {decision.status === 'none' && <View><Text accessibilityRole="header" aria-level={2} style={[s.heroTitle, strong]}>{h.heroTitle}</Text>{line(h.heroBody)}</View>}
    </View>;
    return <View testID="hub-plans" style={s.root}>
      <MembershipPlans locale={locale} config={config} period={period} onPeriod={setPeriod} hero={hero}
        current={decision.status === 'none' ? undefined : decision.period} />
      <View style={s.group}>
        {decision.canUpgrade && period === 'yearly' && price != null ? <>
          <PrimaryButton testID="billing-entry" label={h.switchYearly(saving && saving.savedPaise > 0 ? rupees(saving.savedPaise) : '')}
            onPress={() => onPlans('yearly')} accessibilityLanguage={locale} labelFontFamily={f.strong} />
          <Text testID="hub-cta-note" style={[s.caption, s.centered, regular]}>{h.startsNote(rupees(price), until)}</Text>
        </> : decision.active ? <View testID="hub-plan-locked" style={s.group}>
          <PrimaryButton label={h.currentUntil(until)} disabled onPress={() => {}} accessibilityLanguage={locale} labelFontFamily={f.strong} />
          <Text style={[s.caption, s.centered, regular]}>{decision.queued ? h.queued(day(decision.queued.starts), day(decision.queued.expires)) : decision.canUpgrade ? h.pickYearly : period === decision.period ? h.later(until) : h.switchNote(planName)}</Text>
        </View> : price != null && <>
          <PrimaryButton testID="billing-entry" label={(decision.status === 'none' ? h.getPlan : h.renewPlan)(planName, rupees(price))}
            onPress={() => onPlans(period)} accessibilityLanguage={locale} labelFontFamily={f.strong} />
          <Text testID="hub-cta-note" style={[s.caption, s.centered, regular]}>{[saved, h.oneTime].filter(Boolean).join(' · ')}</Text>
        </>}
        <Text style={[s.caption, s.centered, regular]}>{demo}</Text>
      </View>
      <Text style={[s.trust, regular]}>{h.trust}</Text>
    </View>;
  };

  const receiptRows = (t: Transaction): [string, string][] => {
    const until = t.expires ? day(t.expires) : '';
    const paidBy = !t.amountPaise && t.coinsUsedPaise ? h.byCoins : methodName(t) || (t.kind === 'contact' ? (t.amountPaise ? h.byCoins : h.byMembership) : sample ? h.demoMethod : '');
    const rows: [string, string][] = [[h.item, nameOf(t)], until ? [h.validity, day(t.starts ?? t.at) + ' – ' + until] : [h.date, day(t.at)],
      [h.method, paidBy], [k.coinsUsed, t.coinsUsedPaise ? coins(t.coinsUsedPaise) : ''], [h.status, statusWord(t)], [h.reference, t.reference ?? '']];
    return rows.filter(([, v]) => !!v);
  };
  const receiptTitle = (t: Transaction) => t.status === 'pending' ? h.payPending : t.status === 'failed' ? h.payFailed : t.status === 'refunded' ? billing.refunded : t.kind === 'contact' ? h.unlocked : h.paySuccess;
  const receiptText = (t: Transaction) => [h.title, receiptTitle(t), value(t), ...receiptRows(t).map(([key, v]) => key + ': ' + v), sample ? h.sampleReceipt : ''].filter(Boolean).join('\n');
  // Browsers without a share sheet download the same text instead.
  const canShare = Platform.OS !== 'web' || (typeof navigator !== 'undefined' && !!navigator.share);
  const sendReceipt = (t: Transaction) => {
    if (canShare) { void Share.share({ message: receiptText(t) }).catch(() => {}); return; }
    const url = URL.createObjectURL(new Blob([receiptText(t)], { type: 'text/plain;charset=utf-8' })), a = document.createElement('a');
    a.href = url; a.download = 'receipt-' + (t.reference ?? t.id) + '.txt'; a.click(); URL.revokeObjectURL(url);
  };
  const receipt = (t: Transaction) => <>
    <View style={s.receiptHead}>
      <View style={[s.seal, t.status === 'pending' && s.sealWaiting, t.status === 'failed' && s.sealBad]} aria-hidden importantForAccessibility="no-hide-descendants">
        <MarketLineIcon name={t.status === 'successful' ? 'circle-check' : t.status === 'pending' ? 'clock' : 'info'} size={28} color={t.status === 'successful' ? colors.onAction : t.status === 'failed' ? colors.danger : colors.pendingText} />
      </View>
      <Text testID="receipt-title" style={[s.text, s.centered, strong]}>{receiptTitle(t)}</Text>
      <Text style={[s.amount, s.centered, strong]}>{value(t)}</Text>
      <Text style={[s.caption, s.centered, regular]}>{nameOf(t)}</Text>
    </View>
    <View testID="receipt-table" style={s.ledger}>{receiptRows(t).map(([key, v], i) => <View key={key} accessible accessibilityLabel={key + ', ' + v} style={[s.pair, i > 0 && s.separator]}>
      <Text style={[s.caption, regular]}>{key}</Text>
      <Text testID={key === k.coinsUsed ? 'transaction-coins' : undefined} style={[s.pairValue, strong]}>{v}</Text>
    </View>)}</View>
    <SecondaryButton testID="receipt-share" label={canShare ? h.share : h.download} onPress={() => sendReceipt(t)} labelFontFamily={f.strong} accessibilityLanguage={locale} />
    {sample && <Text style={[s.fine, regular]}>{h.sampleReceipt}</Text>}
  </>;
  const transaction = typeof sheet === 'object' ? sheet : null;

  return <View testID="wallet-hub" accessibilityLanguage={locale} style={s.root}>
    <View style={s.tabs} accessibilityRole="tablist">
      {(['overview', 'history', 'plans'] as const).map(id => <Pressable key={id} testID={'hub-tab-' + id} accessibilityRole="tab" accessibilityState={{ selected: tab === id }}
        aria-selected={tab === id} accessibilityLanguage={locale} onPress={() => onTab(id)} style={[s.tab, tab === id && s.tabOn]}>
        <Text numberOfLines={1} adjustsFontSizeToFit style={[s.tabText, tab === id && s.tabTextOn, strong]}>{h[id]}</Text>
      </Pressable>)}
    </View>
    {error ? <View accessibilityLiveRegion="polite" style={s.card}>{line(c.failure)}<SecondaryButton label={c.retry} onPress={onRetry} labelFontFamily={f.strong} accessibilityLanguage={locale} /></View>
      : !account ? <View accessible accessibilityLabel={c.working} style={s.root}><Bone width="100%" height={190} round={radius.panel} /><Bone width="100%" height={88} round={radius.panel} order={1} /></View>
        : tab === 'overview' ? overview() : tab === 'history' ? history() : plans()}
    {sheet && <AppBottomSheet locale={locale} slide onClose={() => setSheet(null)} closeLabel={c.closeSheet}
      title={transaction ? h.receipt : sheet === 'methods' ? h.methods : sheet === 'renewal' ? h.renewal : ec.voucher}>
      <View testID={transaction ? 'finance-transaction-detail' : 'hub-sheet-' + sheet} style={s.sheet}>
        {transaction ? receipt(transaction) : sheet === 'voucher' ? <>
          <ProfileRewards locale={locale} state={decision.pass === 'used' ? 'used' : decision.pass === 'saved' ? 'saved' : 'ready'} />
          {line(decision.pass === 'used' ? voucherState : rewardCopy[locale].terms)}
        </> : <Text style={[s.text, regular]}>{sheet === 'methods' ? h.methodsBody : h.renewalBody}</Text>}
      </View>
    </AppBottomSheet>}
  </View>;
}

const create = (colors: ThemeColors) => StyleSheet.create({
  root: { gap: space.base }, group: { gap: space.sm }, sheet: { gap: space.sm, paddingBottom: space.sm }, fill: { flex: 1, minWidth: 0, gap: 2 },
  tabs: { flexDirection: 'row', padding: 4, gap: 4, borderRadius: radius.pill, backgroundColor: colors.primarySoft },
  tab: { flex: 1, minWidth: 0, minHeight: size.touch, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center', paddingHorizontal: space.xs },
  tabOn: { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border },
  tabText: { fontSize: 14, lineHeight: 22, color: colors.secondary }, tabTextOn: { color: colors.text },
  card: { backgroundColor: colors.surface, borderRadius: radius.panel, borderWidth: 1, borderColor: colors.border, padding: space.base, gap: space.xs },
  heading: { ...type.headline, fontSize: 16, lineHeight: 24, color: colors.text },
  title: { fontSize: 20, lineHeight: 30, color: colors.primary },
  text: { ...type.body, fontSize: 15, lineHeight: 23, color: colors.text, flexShrink: 1 },
  caption: { ...type.caption, color: colors.secondary, flexShrink: 1 },
  link: { minHeight: size.touch, minWidth: size.touch, alignSelf: 'flex-start', justifyContent: 'center' },
  linkText: { fontSize: 14, lineHeight: 22, color: colors.primary },
  voucherRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: space.md },
  voucherOpen: { flexGrow: 1, flexShrink: 1, flexBasis: 170, minHeight: size.touch, justifyContent: 'center', flexDirection: 'row', alignItems: 'center' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  chip: { minHeight: size.touch, minWidth: 72, paddingHorizontal: space.base, borderRadius: radius.pill, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center' },
  chipOn: { backgroundColor: colors.action, borderColor: colors.action },
  chipText: { fontSize: 14, lineHeight: 22, color: colors.text }, chipTextOn: { color: colors.onAction },
  ledger: { backgroundColor: colors.surface, borderRadius: radius.panel, borderWidth: 1, borderColor: colors.border, paddingHorizontal: space.base },
  transaction: { flexDirection: 'row', alignItems: 'center', gap: space.sm, minHeight: 56, paddingVertical: space.md },
  separator: { borderTopWidth: 1, borderColor: colors.border }, pressed: { opacity: .8 },
  amount: { ...type.headline, fontSize: 26, lineHeight: 36, color: colors.primary },
  badge: { width: 40, height: 40, borderRadius: radius.pill, backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center', flexShrink: 0 },
  value: { fontSize: 15, lineHeight: 23, color: colors.text, fontVariant: ['tabular-nums'] }, good: { color: colors.primary }, waiting: { color: colors.pendingText }, bad: { color: colors.danger },
  empty: { alignItems: 'center', paddingVertical: space.xl, gap: space.sm }, centered: { textAlign: 'center', alignSelf: 'center' },
  heroTitle: { fontSize: 17, lineHeight: 26, color: colors.text },
  pill: { fontSize: 13, lineHeight: 20, color: colors.text, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface, borderRadius: radius.pill, paddingHorizontal: space.md, paddingVertical: space.xs, overflow: 'hidden' },
  pillOn: { color: colors.onAction, backgroundColor: colors.action, borderColor: colors.action },
  trust: { ...type.caption, color: colors.secondary, textAlign: 'center' },
  receiptHead: { alignItems: 'center', gap: 2 },
  seal: { width: 56, height: 56, borderRadius: radius.pill, backgroundColor: colors.action, alignItems: 'center', justifyContent: 'center', marginBottom: space.xs },
  sealWaiting: { backgroundColor: colors.pendingSurface }, sealBad: { backgroundColor: colors.dangerSoft },
  pair: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', columnGap: space.md, paddingVertical: space.sm, minHeight: 44 },
  pairValue: { fontSize: 14, lineHeight: 22, color: colors.text, flexShrink: 1, textAlign: 'right', marginLeft: 'auto' },
  fine: { fontSize: 12, lineHeight: 18, color: colors.secondary, textAlign: 'center' },
});
