import { useState, type ReactNode } from 'react';
import { type ThemeColors, radius, size, space, type } from '../ui/tokens';
import { ThemedText as Text, useTheme, useThemedStyles } from '../ui/theme';
import { Platform, Pressable, StyleSheet, View } from 'react-native';
import { MembershipCard } from '../cards/MembershipCard';
import { ink } from '../cards/card-ink';
import type { Membership } from '../profile/benefits';
import { MarketLineIcon } from '../market/MarketLineIcon';
import { languageFonts, type Locale } from '../onboarding/copy';
import { checkoutCopy } from './checkout-copy';
import { hubCopy } from '../wallet/hub-copy';
import { billingCopy, billingLocale } from './copy';
import { formatInr, membershipPricePaise, yearlySaving, type BillingConfig, type MembershipPeriod } from './domain';

/** Yearly and monthly as two cards: the membership card carries the price and dates, what it includes sits below, then its own button. A plan without a price is not offered. */
export function MembershipPlans({ locale, config, period, onPeriod, onTerms, current, hero, action, card }: {
  locale: Locale; config: BillingConfig; period: MembershipPeriod; onPeriod: (period: MembershipPeriod) => void; onTerms?: () => void; /** The plan the account already has, marked in the list. */ current?: MembershipPeriod; /** What stands above the list. */ hero?: ReactNode; /** The account's standing and the dates to print on each plan's card. */ card?: (period: MembershipPeriod) => { status: Membership['status']; expires?: string; dates?: string }; /** The subscribe button under each plan. Left out where the screen has one button of its own. */ action?: (period: MembershipPeriod) => ReactNode;
}) {
  const s = useThemedStyles(createS), colors = useTheme().colors;
  const [focused, setFocused] = useState<MembershipPeriod | null>(null);
  const c = billingCopy[locale], k = checkoutCopy[locale], h = hubCopy[locale], f = languageFonts(locale, Platform.OS === 'web');
  const money = (paise: number) => formatInr(paise, billingLocale[locale]), saving = yearlySaving(config);
  const number = (value: number) => new Intl.NumberFormat(billingLocale[locale]).format(value);
  const monthly = membershipPricePaise(config, 'monthly');
  const plan = (id: MembershipPeriod) => {
    const price = membershipPricePaise(config, id);
    if (price == null) return null;
    const yearly = id === 'yearly' && saving && saving.savedPaise > 0 ? saving : null;
    const monthPrice = money(id === 'yearly' && saving ? saving.perMonthPaise : price), label = id === 'yearly' ? k.yearly : k.monthly;
    const note = id === 'yearly' ? k.billedYearly(money(price)) : k.billedMonthly;
    const tag = current === id ? h.current : yearly ? h.bestValue(number(yearly.percent)) : undefined;
    const save = yearly && monthly ? h.saveYear(money(yearly.savedPaise), number(Math.round(yearly.savedPaise / monthly))) : undefined;
    const points = [h.contactsIncluded, h.noCoins, id === 'yearly' ? h.coversYear : h.coversMonth];
    const selected = period === id;
    const own = card?.(id), status = own?.status ?? 'none';
    const strong = { fontFamily: f.strong }, regular = { fontFamily: f.regular };
    return <View key={id} testID={'plan-card-' + id} style={[s.card, selected && s.selected]}>
      {!!tag && <Text style={[s.tag, current === id && s.tagCurrent, { fontFamily: f.strong }]}>{tag}</Text>}
      <Pressable testID={'plan-' + id} accessibilityRole="radio" accessibilityState={{ checked: selected }} aria-checked={selected} accessibilityLanguage={locale}
        accessibilityLabel={[label, tag, monthPrice + ' ' + k.perMonth, note, save, own?.dates].filter(Boolean).join(', ')} onPress={() => onPeriod(id)} onBlur={() => setFocused(null)}
        onFocus={event => { if (Platform.OS !== 'web' || (event.target as unknown as HTMLElement)?.matches?.(':focus-visible')) setFocused(id); }}
        style={({ pressed }) => [s.face, pressed && s.pressed, focused === id && s.focus]}>
        <MembershipCard testID={'plan-art-' + id} locale={locale} status={status} expires={own?.expires} period={id} hidePrice
          corner={<View style={s.radio}>{selected && <View style={s.dot}/>}</View>}/>
        <View style={s.price}>
          <View style={s.priceRow}>
            <Text style={[s.amount, strong]}>{monthPrice}</Text>
            <Text style={[s.unit, regular]}>{k.perMonth}</Text>
            {!!yearly && monthly != null && <Text style={[s.was, regular]}>{money(monthly)}</Text>}
          </View>
          <Text style={[s.note, regular]}>{note}</Text>
          {!!save && <Text testID="plan-saving" style={[s.save, strong]}>{save}</Text>}
          {!!own?.dates && <Text testID={'plan-dates-' + id} style={[s.note, strong]}>{own.dates}</Text>}
        </View>
      </Pressable>
      <View style={s.points}>{points.map(point => <View key={point} style={s.point}>
        <View style={s.tick}><MarketLineIcon name="circle-check" size={16} color={colors.primary}/></View>
        <Text style={[s.pointText, { fontFamily: f.regular }]}>{point}</Text>
      </View>)}</View>
      {action?.(id)}
    </View>;
  };
  return <View testID="pricing-content" accessibilityLanguage={locale} style={s.root}>
    {hero}
    <Text accessibilityRole="header" aria-level={3} style={[s.heading, { fontFamily: f.strong }]}>{k.choosePlan}</Text>
    <View accessibilityRole="radiogroup" accessibilityLabel={k.choosePlan} style={s.plans}>{plan('yearly')}{plan('monthly')}</View>
    {onTerms && <Pressable testID="pricing-terms-monthly" accessibilityRole="button" accessibilityLanguage={locale} onPress={onTerms} style={s.terms}>
      <Text style={[s.link, { fontFamily: f.regular }]}>{c.terms}</Text>
    </Pressable>}
  </View>;
}
const createS = (colors: ThemeColors) => StyleSheet.create({
  root: { gap: space.md }, plans: { gap: space.md },
  heading: { fontSize: 17, lineHeight: 25, color: colors.text },
  // The border keeps its width, so choosing never moves the text.
  card: { borderWidth: 2, borderColor: colors.border, backgroundColor: colors.primarySoft, borderRadius: radius.panel + space.sm, padding: space.sm, gap: space.md },
  selected: { borderColor: colors.primary },
  face: { minHeight: size.touch, borderRadius: radius.panel }, pressed: { opacity: 0.85 },
  focus: { outlineColor: colors.focus, outlineWidth: 2, outlineOffset: 2, outlineStyle: 'solid' },
  // The radio sits on the emerald plate, so it takes the card's ink in both themes.
  radio: { width: 22, height: 22, borderRadius: 11, borderWidth: 2, borderColor: ink.cream, alignItems: 'center', justifyContent: 'center' },
  dot: { width: 10, height: 10, borderRadius: 5, backgroundColor: ink.cream },
  tag: { fontSize: 12, lineHeight: 18, color: colors.onAction, backgroundColor: colors.action, borderRadius: radius.pill, paddingHorizontal: 10, paddingVertical: 2, overflow: 'hidden', alignSelf: 'flex-start' },
  tagCurrent: { color: colors.onPrimary, backgroundColor: colors.primary },
  price: { gap: space.xs, paddingHorizontal: space.sm, paddingTop: space.sm },
  priceRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', columnGap: space.sm },
  amount: { fontSize: 28, lineHeight: 38, color: colors.primary, fontVariant: ['tabular-nums'] },
  unit: { fontSize: 13, lineHeight: 20, color: colors.secondary },
  was: { fontSize: 14, lineHeight: 20, color: colors.secondary, textDecorationLine: 'line-through' },
  note: { ...type.caption, color: colors.secondary },
  save: { alignSelf: 'flex-start', fontSize: 13, lineHeight: 20, color: colors.pendingText, backgroundColor: colors.pendingSurface, borderRadius: radius.control, paddingHorizontal: space.sm, paddingVertical: space.xs, overflow: 'hidden' },
  points: { gap: space.xs, paddingHorizontal: space.sm }, point: { flexDirection: 'row', alignItems: 'flex-start', gap: space.sm }, tick: { paddingTop: 2 },
  pointText: { flex: 1, minWidth: 0, fontSize: 14, lineHeight: 21, color: colors.text },
  terms: { minHeight: size.touch, alignSelf: 'flex-start', justifyContent: 'center' },
  link: { fontSize: 13, lineHeight: 20, color: colors.primary, textDecorationLine: 'underline' },
});
