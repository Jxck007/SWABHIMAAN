import { StyleSheet, Text, View } from 'react-native';
import { checkoutCopy } from '../billing/checkout-copy';
import { entitlementCopy } from '../billing/entitlement-copy';
import { languageFonts, type Locale } from '../onboarding/copy';
import { CardPlate, Emblem, MeasuredCard, plateRatio } from './CardPlate';
import { ink } from './card-ink';

export type VoucherState = 'ready' | 'saved' | 'used';
export const VOUCHER_RATIO = plateRatio('voucher');
/** Where the paper ends and the green stub begins, as a fraction of the width. */
export const VOUCHER_PERFORATION = 400.5 / 536;

/** One free contact as a paper ticket. `still` keeps the printed size for scenes that move it. */
export function VoucherCard({ locale, state, width, compact = false, still = false, testID = 'voucher-card', back, minHeight, onHeight }: {
  locale: Locale; state: VoucherState | 'locked'; width?: number; compact?: boolean; still?: boolean; testID?: string;
  /** The other side of the same ticket: same paper and stub, with the terms printed on it. */
  back?: { title: string; terms: string }; minHeight?: number; onHeight?: (height: number) => void;
}) {
  const c = entitlementCopy[locale], f = languageFonts(locale), latin = locale === 'en';
  // A locked voucher is greyed out like a used one; only its words differ.
  const used = state === 'used' || state === 'locked';
  const status = { ready: c.readyToUse, saved: c.savedForLater, used: c.used, locked: checkoutCopy[locale].locked }[state];
  return <MeasuredCard width={width}>{w => {
    const scale = still || compact ? 1 : 1.5, tint = used ? ink.grey : ink.green;
    const head = w * (latin ? 0.082 : locale === 'hi' ? 0.07 : 0.058);
    const label = Math.max(compact ? 0 : 11, w * (latin ? 0.036 : 0.04)), small = Math.max(compact ? 0 : 12, w * 0.044);
    return <CardPlate testID={testID} name={used ? 'voucher-muted' : 'voucher'} width={w} minHeight={minHeight} onHeight={onHeight}>
      <View style={styles.row}>
        <View style={[styles.body, { width: w * VOUCHER_PERFORATION, paddingLeft: w * 0.065, paddingRight: w * 0.05, paddingVertical: w * 0.045, gap: w * 0.008 }]}>
          {back ? <>
            <Text maxFontSizeMultiplier={scale} style={[styles.center, { fontFamily: f.strong, fontSize: head, lineHeight: head * (latin ? 1.25 : 1.45), color: tint }]}>{back.title}</Text>
            <Text testID="voucher-card-terms" maxFontSizeMultiplier={scale} style={[styles.center, { fontFamily: f.regular, fontSize: small, lineHeight: small * 1.5, color: used ? ink.grey : ink.brown }]}>{back.terms}</Text>
            <Text maxFontSizeMultiplier={scale} style={[styles.center, { fontFamily: f.strong, fontSize: label, lineHeight: label * 1.6, color: tint }]}>{status}</Text>
          </> : <>
          <View style={used && styles.faded}><Emblem height={w * (compact ? 0.17 : latin ? 0.135 : 0.11)}/></View>
          {!compact && <Text maxFontSizeMultiplier={scale} style={[styles.center, { fontFamily: f.strong, fontSize: label, lineHeight: label * 1.5, letterSpacing: latin ? label * 0.12 : 0, color: tint }]}>
            {latin ? c.voucher.toUpperCase() : c.voucher}</Text>}
          <Text maxFontSizeMultiplier={scale} numberOfLines={compact ? 2 : undefined} style={[styles.center, { fontFamily: f.strong, fontSize: head, lineHeight: head * (latin ? 1.25 : 1.45), color: tint }]}>{c.oneContact}</Text>
          {!compact && <View style={styles.state}>
            <View style={[styles.rule, { width: w * 0.07 }]}/>
            <Text testID="voucher-card-state" maxFontSizeMultiplier={scale} style={[styles.center, styles.shrink, { fontFamily: f.regular, fontSize: small, lineHeight: small * 1.5, color: used ? ink.grey : ink.brown }]}>{status}</Text>
            <View style={[styles.rule, { width: w * 0.07 }]}/>
          </View>}
          </>}
        </View>
        <View aria-hidden importantForAccessibility="no-hide-descendants" style={[styles.stub, { paddingRight: w * 0.022, gap: w * 0.02 }]}>
          <View style={used && styles.faded}><Emblem gold height={w * 0.13}/></View>
          {w >= 260 && <Text numberOfLines={1} maxFontSizeMultiplier={1} style={[styles.brand, { fontSize: w * 0.027 }]}>SWABHIMAAN</Text>}
        </View>
      </View>
    </CardPlate>;
  }}</MeasuredCard>;
}
const styles = StyleSheet.create({
  row: { flexGrow: 1, flexDirection: 'row' },
  body: { alignItems: 'center', justifyContent: 'center' },
  stub: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  center: { textAlign: 'center' }, shrink: { flexShrink: 1 },
  state: { flexDirection: 'row', alignItems: 'center', gap: 8, maxWidth: '100%' },
  rule: { flexShrink: 20, height: 1.5, backgroundColor: ink.keyline },
  brand: { fontFamily: 'Manrope700', color: ink.gold, letterSpacing: 0.3 },
  faded: { opacity: 0.55 },
});
