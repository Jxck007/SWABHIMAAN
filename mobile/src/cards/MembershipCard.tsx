import type { ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { billingLocale } from '../billing/copy';
import { checkoutCopy } from '../billing/checkout-copy';
import { formatInr, getBillingConfig, membershipPricePaise, type MembershipPeriod } from '../billing/domain';
import { languageFonts, type Locale } from '../onboarding/copy';
import type { Membership } from '../profile/benefits';
import { profileCopy } from '../profile/copy';
import { colors, radius } from '../ui/tokens';
import { CardPlate, Emblem, MeasuredCard } from './CardPlate';
import { ink } from './card-ink';

/** The date the plan really ends. Null for a missing or broken date, which is never shown as valid. */
export function membershipDate(locale: Locale, expires?: string) {
  const at = Date.parse(expires ?? '');
  return Number.isFinite(at) ? new Intl.DateTimeFormat(billingLocale[locale], { dateStyle: 'medium', timeZone: 'UTC' }).format(at) : null;
}
export const membershipName = (locale: Locale, period: MembershipPeriod = 'monthly') =>
  period === 'yearly' ? checkoutCopy[locale].yearlyPlan : profileCopy[locale].membership;
/** One line for the card, its tile and its spoken label. The plan has no automatic renewal, so it only says when it ends. */
export function membershipDetail(locale: Locale, status: Membership['status'], expires?: string, period: MembershipPeriod = 'monthly') {
  const c = profileCopy[locale], date = membershipDate(locale, expires), price = membershipPricePaise(getBillingConfig(), period);
  if (status === 'none') return price == null ? null : period === 'yearly'
    ? checkoutCopy[locale].billedYearly(formatInr(price, billingLocale[locale])) : `${formatInr(price, billingLocale[locale])} ${checkoutCopy[locale].perMonth}`;
  return date ? `${status === 'expired' ? c.ended : c.end} ${date}` : null;
}

export function MembershipCard({ locale, status, expires, period = 'monthly', width, compact = false, still = false, testID = 'membership-card', hidePrice = false, corner }: {
  locale: Locale; status: Membership['status']; expires?: string; period?: MembershipPeriod; width?: number; compact?: boolean; still?: boolean; testID?: string;
  /** For a screen that prints the price beside the card. */ hidePrice?: boolean; /** A mark at the top right, such as the plan's radio. */ corner?: ReactNode;
}) {
  const c = profileCopy[locale], f = languageFonts(locale), latin = locale === 'en';
  const muted = status === 'paused' || status === 'expired', detail = membershipDetail(locale, status, expires, period);
  const text = muted ? ink.pale : ink.cream, scale = still ? 1.1 : 1.5;
  // One artwork per tier, on every screen: the yearly plate is the same wherever a yearly plan appears.
  const plate = muted ? 'membership-muted' : period === 'yearly' ? 'membership-yearly' : 'membership';
  return <MeasuredCard width={width}>{w => {
    if (compact) return <CardPlate testID={testID} name={plate} width={w}>
      <View style={[styles.mini, { paddingTop: w * 0.07 }]}><View style={muted && styles.faded}><Emblem gold height={w * 0.27}/></View></View>
    </CardPlate>;
    const title = Math.max(17, w * (latin ? 0.074 : 0.058)), small = Math.max(13, w * 0.043);
    return <CardPlate testID={testID} name={plate} width={w}>
      <View style={{ paddingHorizontal: w * 0.065, paddingTop: w * 0.045, paddingBottom: w * 0.245, gap: w * 0.018 }}>
        <View aria-hidden importantForAccessibility="no-hide-descendants" style={[styles.brandRow, { gap: w * 0.035 }]}>
          <View style={muted && styles.faded}><Emblem gold height={w * 0.135}/></View>
          <View style={[styles.rule, { height: w * 0.085 }, muted && styles.mutedRule]}/>
          <Text maxFontSizeMultiplier={1.1} style={[styles.brand, { fontSize: w * 0.04, lineHeight: w * 0.055, letterSpacing: w * 0.009, color: text }]}>SWABHIMAAN</Text>
          {!!corner && <View style={styles.corner}>{corner}</View>}
        </View>
        <Text maxFontSizeMultiplier={scale} style={{ fontFamily: f.strong, fontSize: title, lineHeight: title * (latin ? 1.25 : 1.45), color: period === 'yearly' && !muted ? ink.gold : text }}>{membershipName(locale, period)}</Text>
        <View style={[styles.statusRow, { columnGap: w * 0.035 }]}>
          {status !== 'none' && <Text testID="membership-card-status" maxFontSizeMultiplier={scale}
            style={[styles.pill, status === 'active' ? styles.active : status === 'paused' ? styles.paused : styles.expired, { fontFamily: f.strong, fontSize: small, lineHeight: small * 1.5 }]}>{c[status]}</Text>}
          {!!detail && !(hidePrice && status === 'none') && <Text testID="membership-card-dates" maxFontSizeMultiplier={scale} style={[styles.shrink, { fontFamily: status === 'none' ? f.strong : f.regular, fontSize: small, lineHeight: small * 1.5, color: text }]}>{detail}</Text>}
        </View>
      </View>
    </CardPlate>;
  }}</MeasuredCard>;
}
const styles = StyleSheet.create({
  mini: { alignItems: 'center' },
  brandRow: { flexDirection: 'row', alignItems: 'center' },
  brand: { fontFamily: 'Manrope700' },
  rule: { width: 1.5, backgroundColor: ink.rule }, mutedRule: { backgroundColor: '#9A9F9B' },
  statusRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', rowGap: 4 },
  pill: { borderRadius: radius.control / 1.5, paddingHorizontal: 12, paddingVertical: 3, overflow: 'hidden' },
  active: { backgroundColor: colors.action, color: colors.onAction },
  paused: { backgroundColor: ink.pausedFill, color: ink.pausedText },
  expired: { backgroundColor: ink.pale, color: '#2B302D' },
  corner: { marginLeft: 'auto' },
  shrink: { flexShrink: 1 }, faded: { opacity: 0.6 },
});
