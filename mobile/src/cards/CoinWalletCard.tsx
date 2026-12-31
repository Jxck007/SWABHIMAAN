import { Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { WalletCoin } from '../billing/WalletCoin';
import { billingLocale } from '../billing/copy';
import { coinsForPaise, contactCoinPackPaise } from '../billing/domain';
import { entitlementCopy } from '../billing/entitlement-copy';
import { reviewBillingCopy } from '../billing/review-copy';
import { languageFonts, type Locale } from '../onboarding/copy';
import { profileCopy } from '../profile/copy';
import { colors, radius, size } from '../ui/tokens';
import { CardPlate, MeasuredCard } from './CardPlate';
import { ink } from './card-ink';

/** Coins as text, or why there is no number. An unknown balance is never written as zero. */
export function coinBalance(locale: Locale, coins: number | null, enabled = true) {
  return coins == null ? enabled ? entitlementCopy[locale].balanceUnavailable : profileCopy[locale].walletInactive
    : `${new Intl.NumberFormat(billingLocale[locale]).format(coins)} ${reviewBillingCopy[locale].coins}`;
}

export function CoinWalletCard({ locale, coins, enabled = true, onAdd, width, compact = false, testID = 'coin-wallet-card' }: {
  locale: Locale; coins: number | null; enabled?: boolean; onAdd?: () => void; width?: number; compact?: boolean; testID?: string;
}) {
  const c = profileCopy[locale], ec = entitlementCopy[locale], f = languageFonts(locale), latin = locale === 'en';
  // Large text takes room from the coin, never from the words.
  const large = useWindowDimensions().fontScale > 1.22;
  const number = (value: number) => new Intl.NumberFormat(billingLocale[locale]).format(value);
  return <MeasuredCard width={width}>{w => {
    if (compact) return <CardPlate testID={testID} name="wallet" width={w}>
      <View style={[styles.mini, { gap: w * 0.06 }]}>
        <WalletCoin size={w * 0.4}/>
        {coins != null && coins < 10_000 && <Text numberOfLines={1} maxFontSizeMultiplier={1} style={[styles.balance, { fontSize: w * 0.17, lineHeight: w * 0.22 }]}>{number(coins)}</Text>}
      </View>
    </CardPlate>;
    // A long balance steps down in size instead of being cut or broken.
    const value = coinBalance(locale, coins, enabled), big = coins == null && !latin ? Math.max(15, w * 0.05) : Math.max(18, w * (coins == null || value.length > 12 || (large && !latin) ? 0.058 : latin ? 0.092 : 0.066));
    const small = Math.max(12, w * 0.042), label = Math.max(14, w * 0.05);
    return <CardPlate testID={testID} name="wallet" width={w}>
      <View style={[styles.row, { paddingHorizontal: w * 0.045, paddingVertical: w * 0.05, gap: w * 0.04 }]}>
        <WalletCoin size={w * (large ? 0.17 : coins == null && !latin ? 0.24 : 0.3)} testID="wallet-coin-balance"/>
        <View style={styles.rule}/>
        <View style={styles.words}>
          <Text maxFontSizeMultiplier={1.5} style={{ fontFamily: f.strong, fontSize: label, lineHeight: label * 1.4, color: ink.green }}>{c.wallet}</Text>
          <Text testID="wallet-balance" maxFontSizeMultiplier={latin ? 1.5 : coins == null ? 1.1 : 1.3} style={[styles.balance, { fontFamily: f.strong, fontSize: big, lineHeight: big * (latin ? 1.25 : 1.45) }]}>{value}</Text>
          {coins != null && <Text maxFontSizeMultiplier={1.5} style={{ fontFamily: f.regular, fontSize: small, lineHeight: small * 1.5, color: ink.brown }}>{ec.perContact(number(coinsForPaise(contactCoinPackPaise)))}</Text>}
          {onAdd && <Pressable testID="wallet-add-coins" accessibilityRole="button" accessibilityLanguage={locale} onPress={onAdd}
            style={({ pressed }) => [styles.add, { marginTop: w * 0.022 }, pressed && styles.pressed]}>
            <Text maxFontSizeMultiplier={1.5} style={[styles.addText, { fontFamily: f.strong }]}>{ec.addCoins}</Text>
          </Pressable>}
        </View>
      </View>
    </CardPlate>;
  }}</MeasuredCard>;
}
const styles = StyleSheet.create({
  mini: { flexGrow: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center' },
  row: { flexGrow: 1, flexDirection: 'row', alignItems: 'center' },
  rule: { width: 1.5, alignSelf: 'stretch', marginVertical: 14, backgroundColor: ink.green },
  words: { flex: 1, minWidth: 0 },
  balance: { fontFamily: 'Manrope700', color: ink.green, fontVariant: ['tabular-nums'] },
  add: { minHeight: size.touch, alignSelf: 'stretch', maxWidth: 200, borderRadius: radius.control, backgroundColor: colors.action, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 10, paddingVertical: 6 },
  addText: { fontSize: 15, lineHeight: 22, color: colors.onAction, textAlign: 'center' },
  pressed: { backgroundColor: colors.actionPressed },
});
