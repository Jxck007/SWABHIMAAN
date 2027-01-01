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

/** Largest size, up to `max`, at which a number stays on one line in the room it has. */
function numberSize(text: string, room: number, max: number) {
  const ems = [...text].reduce((sum, char) => sum + (/[.,\s]/.test(char) ? 0.3 : 0.56), 0);
  return Math.min(max, room / ems);
}

/** The available balance: a large serif number with the word beside it. Reads as one text. */
export function CoinAmount({ locale, coins, fontSize, wordSize, maxScale = 1.3, color = ink.green, testID }: {
  locale: Locale; coins: number; fontSize: number; wordSize: number; maxScale?: number; color?: string; testID?: string;
}) {
  const latin = locale === 'en';
  // Two texts, so a long word that moves under the number does not take its tall line.
  return <View testID={testID} accessible accessibilityLabel={coinBalance(locale, coins)} style={[styles.amount, { columnGap: wordSize * 0.35 }]}>
    <Text maxFontSizeMultiplier={maxScale} style={[styles.balance, { fontSize, lineHeight: fontSize * 1.08, color }]}>{new Intl.NumberFormat(billingLocale[locale]).format(coins)}</Text>
    <Text maxFontSizeMultiplier={maxScale} style={{ fontFamily: latin ? 'SourceSerif700' : languageFonts(locale).strong, fontSize: wordSize, lineHeight: wordSize * 1.4, color }}>{reviewBillingCopy[locale].coins}</Text>
  </View>;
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
      <View style={[styles.mini, { gap: w * 0.05 }]}>
        <WalletCoin size={w * 0.4}/>
        {coins != null && coins < 10_000 && <Text numberOfLines={1} maxFontSizeMultiplier={1} style={[styles.balance, { fontSize: numberSize(number(coins), w * 0.41, w * 0.27), lineHeight: w * 0.34 }]}>{number(coins)}</Text>}
      </View>
    </CardPlate>;
    const coin = large ? 0.17 : coins == null && !latin ? 0.2 : 0.33, room = w * (1 - 0.09 - 0.08 - coin) - 2;
    // A long balance steps down in size instead of being cut or broken.
    const amount = coins == null ? 0 : numberSize(number(coins), room, w * 0.185);
    const missing = latin ? Math.max(18, w * 0.058) : Math.max(15, w * 0.05);
    const small = Math.max(12, w * 0.042), label = Math.max(14, w * 0.05);
    return <CardPlate testID={testID} name="wallet" width={w}>
      <View style={[styles.row, { paddingHorizontal: w * 0.045, paddingVertical: w * 0.05, gap: w * 0.04 }]}>
        <WalletCoin size={w * coin} testID="wallet-coin-balance"/>
        <View style={styles.rule}/>
        <View style={styles.words}>
          <Text maxFontSizeMultiplier={1.5} style={{ fontFamily: f.strong, fontSize: label, lineHeight: label * 1.4, color: ink.green }}>{c.wallet}</Text>
          {coins == null
            ? <Text testID="wallet-balance" maxFontSizeMultiplier={latin ? 1.5 : 1.1} style={{ fontFamily: f.strong, fontSize: missing, lineHeight: missing * (latin ? 1.25 : 1.45), color: ink.green }}>{coinBalance(locale, null, enabled)}</Text>
            : <CoinAmount testID="wallet-balance" locale={locale} coins={coins} fontSize={amount} wordSize={Math.max(15, w * (latin ? 0.06 : 0.052))} maxScale={Math.min(1.3, numberSize(number(coins), room, w) / amount)}/>}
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
  amount: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline' },
  balance: { fontFamily: 'SourceSerif700', color: ink.green, fontVariant: ['tabular-nums'] },
  add: { minHeight: size.touch, alignSelf: 'stretch', maxWidth: 200, borderRadius: radius.control, backgroundColor: colors.action, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 10, paddingVertical: 6 },
  addText: { fontSize: 15, lineHeight: 22, color: colors.onAction, textAlign: 'center' },
  pressed: { backgroundColor: colors.actionPressed },
});
