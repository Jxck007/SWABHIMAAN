import { useEffect, useState } from 'react';
import { Platform, Pressable, Share, StyleSheet, View } from 'react-native';
import { checkoutCopy } from '../billing/checkout-copy';
import { billingCopy, billingLocale } from '../billing/copy';
import { coinsForPaise, getBillingConfig, type MembershipPeriod } from '../billing/domain';
import { entitlementCopy } from '../billing/entitlement-copy';
import type { Entitlements, PassState } from '../billing/entitlements';
import { MembershipPlans } from '../billing/MembershipPlans';
import { reviewBillingCopy } from '../billing/review-copy';
import { coinBalance, CoinWalletCard } from '../cards/CoinWalletCard';
import { membershipDate, membershipDetail, membershipName } from '../cards/MembershipCard';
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
import { ThemedText as Text, useThemedStyles } from '../ui/theme';
import { radius, size, space, type, type ThemeColors } from '../ui/tokens';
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
  const [period, setPeriod] = useState<MembershipPeriod>(decision.status === 'none' ? 'monthly' : decision.period);
  useEffect(() => { onSheetChange(!!sheet); return () => onSheetChange(false); }, [sheet, onSheetChange]);
  const expires = account?.membership.expires, date = membershipDate(locale, expires);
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
      {!rows.length ? <View testID="finance-empty-history" style={s.card}>{line(c.noTransactions)}</View>
        : <View style={s.ledger}>{rows.map((t, i) => {
          if (!('kind' in t)) return <View key={t.id} testID="used-pass-history" style={[s.transaction, i > 0 && s.separator]}>
            <View style={s.fill}><Text style={[s.text, strong]}>{h.redeemed}</Text>{!!t.at && line(day(t.at))}</View>
          </View>;
          return <Pressable key={t.id} testID="finance-transaction" accessibilityRole="button" accessibilityLanguage={locale} onPress={() => setSheet(t)}
            accessibilityLabel={[nameOf(t), money(t.amountPaise), day(t.at), stateOf(t), h.receipt].join(', ')}
            style={({ pressed }) => [s.transaction, i > 0 && s.separator, pressed && s.pressed]}>
            <View style={s.fill}>
              <Text style={[s.text, strong]}>{nameOf(t)}</Text>
              {line([day(t.at), stateOf(t), t.coinsUsedPaise ? coinBalance(locale, coinsForPaise(t.coinsUsedPaise)) : ''].filter(Boolean).join(' · '))}
              <Text style={[s.linkText, strong]}>{h.receipt + ' ›'}</Text>
            </View>
            <Text style={[s.text, strong]}>{t.amountPaise > 0 && t.kind === 'recharge' ? '+' : ''}{money(t.amountPaise)}</Text>
          </Pressable>;
        })}</View>}
    </View>;
  };

  // A running pass cannot be bought over, so nothing is charged twice.
  const plans = () => <View testID="hub-plans" style={s.root}>
    <MembershipPlans locale={locale} config={getBillingConfig()} period={period} onPeriod={setPeriod}
      current={decision.status === 'none' ? undefined : decision.period} />
    {decision.active ? line(h.later(date ?? billing.unknownRenewal), 'hub-plan-locked')
      : <PrimaryButton testID="billing-entry" label={decision.status === 'none' ? h.get : h.renew}
        onPress={() => onPlans(period)} accessibilityLanguage={locale} labelFontFamily={f.strong} />}
    {line(demo)}
  </View>;

  const receiptText = (t: Transaction) => [h.title, nameOf(t), money(t.amountPaise), stateOf(t) + ' · ' + day(t.at),
    t.reference ? billing.reference + ': ' + t.reference : '', sample ? h.sampleReceipt : ''].filter(Boolean).join('\n');
  // Browsers without a share sheet get no button that would do nothing.
  const canShare = Platform.OS !== 'web' || (typeof navigator !== 'undefined' && !!navigator.share);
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
        {transaction ? <>
          <Text style={[s.amount, strong]}>{money(transaction.amountPaise)}</Text>
          <Text style={[s.text, strong]}>{nameOf(transaction)}</Text>
          {line(stateOf(transaction) + ' · ' + day(transaction.at))}
          {!!transaction.coinsUsedPaise && line(checkoutCopy[locale].coinsUsed + ': ' + coinBalance(locale, coinsForPaise(transaction.coinsUsedPaise)), 'transaction-coins')}
          {!!transaction.reference && line(billing.reference + ': ' + transaction.reference)}
          {sample && line(h.sampleReceipt)}
          {canShare && <SecondaryButton testID="receipt-share" label={h.share} onPress={() => { void Share.share({ message: receiptText(transaction) }).catch(() => {}); }} labelFontFamily={f.strong} accessibilityLanguage={locale} />}
        </> : sheet === 'voucher' ? <>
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
});
