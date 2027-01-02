import { type ThemeColors, size, space, type } from '../ui/tokens';
import { ThemedText as Text, useThemedStyles } from '../ui/theme';
import { Platform, Pressable, StyleSheet, View } from 'react-native';
import { MembershipCard } from '../cards/MembershipCard';
import { languageFonts, type Locale } from '../onboarding/copy';
import { checkoutCopy } from './checkout-copy';
import { hubCopy } from '../wallet/hub-copy';
import { ChoiceRow } from './ChoiceRow';
import { billingCopy, billingLocale } from './copy';
import { formatInr, membershipPricePaise, yearlySaving, type BillingConfig, type MembershipPeriod } from './domain';

/** Monthly and yearly side by side, compared by what a month costs. A plan without a price is not offered. */
export function MembershipPlans({ locale, config, period, onPeriod, onTerms, current }: {
  locale: Locale; config: BillingConfig; period: MembershipPeriod; onPeriod: (period: MembershipPeriod) => void; onTerms?: () => void; /** The plan the account already has, marked in the list. */ current?: MembershipPeriod;
}) {
  const s = useThemedStyles(createS);
  const c = billingCopy[locale], k = checkoutCopy[locale], f = languageFonts(locale, Platform.OS === 'web');
  const money = (paise: number) => formatInr(paise, billingLocale[locale]), saving = yearlySaving(config);
  const caption = (value: string, testID?: string) => <Text testID={testID} style={[s.caption, { fontFamily: f.regular }]}>{value}</Text>;
  const plan = (id: MembershipPeriod) => {
    const price = membershipPricePaise(config, id);
    if (price == null) return null;
    const yearly = id === 'yearly' ? saving : null, monthPrice = money(yearly ? yearly.perMonthPaise : price);
    const label = yearly ? k.yearly : k.monthly, note = yearly ? k.billedYearly(money(price)) : k.billedMonthly;
    const tag = current === id ? hubCopy[locale].current : yearly && yearly.percent > 0 ? k.save(new Intl.NumberFormat(billingLocale[locale]).format(yearly.percent)) : undefined;
    return <ChoiceRow key={id} testID={'plan-' + id} locale={locale} label={label} note={note} tag={tag} selected={period === id} onPress={() => onPeriod(id)}
      spoken={[label, monthPrice + ' ' + k.perMonth, note, tag].filter(Boolean).join(', ')}
      trailing={<View style={s.price}>
        <Text style={[s.amount, { fontFamily: f.strong }]}>{monthPrice}</Text>
        <Text style={[s.unit, { fontFamily: f.regular }]}>{k.perMonth}</Text>
      </View>}/>;
  };
  return <View testID="pricing-content" accessibilityLanguage={locale} style={s.root}>
    {!current && <MembershipCard locale={locale} status="none" period={period}/>}
    <Text accessibilityRole="header" aria-level={3} style={[s.heading, { fontFamily: f.strong }]}>{k.choosePlan}</Text>
    <View accessibilityRole="radiogroup" accessibilityLabel={k.choosePlan} style={s.plans}>{plan('monthly')}{plan('yearly')}</View>
    {!!saving?.savedPaise && caption(k.savedYear(money(saving.savedPaise)), 'plan-saving')}
    {caption(c.monthlyCopy + '. ' + k.noRenewal)}
    {onTerms && <Pressable testID="pricing-terms-monthly" accessibilityRole="button" accessibilityLanguage={locale} onPress={onTerms} style={s.terms}>
      <Text style={[s.link, { fontFamily: f.regular }]}>{c.terms}</Text>
    </Pressable>}
  </View>;
}
const createS = (colors: ThemeColors) => StyleSheet.create({
  root: { gap: space.md }, plans: { gap: space.md },
  heading: { fontSize: 17, lineHeight: 25, color: colors.text },
  price: { alignItems: 'flex-end', flexShrink: 0, maxWidth: '40%' },
  amount: { fontSize: 20, lineHeight: 28, color: colors.primary, fontVariant: ['tabular-nums'] },
  unit: { fontSize: 12, lineHeight: 17, color: colors.secondary, textAlign: 'right' },
  caption: { ...type.caption, color: colors.secondary },
  terms: { minHeight: size.touch, alignSelf: 'flex-start', justifyContent: 'center' },
  link: { fontSize: 13, lineHeight: 20, color: colors.primary, textDecorationLine: 'underline' },
});
