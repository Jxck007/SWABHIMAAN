import { Platform, Text, View } from 'react-native';
import { languageFonts, type Locale } from '../onboarding/copy';
import { useTheme, useThemedStyles } from '../ui/theme';
import { radius, type ThemeColors } from '../ui/tokens';
import type { ProduceLot } from './buyer-data';

type Rated = Pick<ProduceLot, 'sellerRating'>;
const say = (locale: Locale, en: string, ta: string, hi: string) => locale === 'ta' ? ta : locale === 'hi' ? hi : en;

export function ratingLabel({ sellerRating: r }: Rated, locale: Locale) {
  return r ? say(locale, `Grower rating ${r.score} out of 5, ${r.deals} deals`, `விவசாயி மதிப்பீடு 5-க்கு ${r.score}, ${r.deals} ஒப்பந்தங்கள்`, `उत्पादक रेटिंग 5 में से ${r.score}, ${r.deals} सौदे`)
    : say(locale, 'Grower has no rating yet', 'விவசாயிக்கு மதிப்பீடு இல்லை', 'उत्पादक की अभी रेटिंग नहीं');
}

export function Rating({ lot, locale, large }: { lot: Rated; locale: Locale; large?: boolean }) {
  const styles = useThemedStyles(createStyles, locale), { textSize } = useTheme(), fonts = languageFonts(locale, Platform.OS === 'web'), r = lot.sellerRating;
  const scale = textSize === 'system';
  return <View accessible accessibilityLabel={ratingLabel(lot, locale)} style={styles.row}>
    {r && <Text allowFontScaling={scale} style={[styles.star, large && styles.large]}>★</Text>}
    {r && <Text allowFontScaling={scale} style={[styles.score, large && styles.large, { fontFamily: fonts.strong }]}>{r.score.toFixed(1)}</Text>}
    <Text allowFontScaling={scale} style={[styles.count, { fontFamily: fonts.regular }]}>{r ? `(${r.deals})` : say(locale, 'No rating yet', 'மதிப்பீடு இல்லை', 'रेटिंग नहीं')}</Text>
  </View>;
}

/** Before a deal the buyer sees that a grower exists and how they are rated, nothing else. The blurred words are
 * placeholders: the real name, address and phone never reach this screen, so there is nothing to uncover. */
export function GrowerCard({ lot, locale }: { lot: Rated; locale: Locale }) {
  const styles = useThemedStyles(createStyles, locale), { textSize } = useTheme(), fonts = languageFonts(locale, Platform.OS === 'web');
  return <View testID="grower-private" style={styles.card}>
    <View aria-hidden accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={styles.hidden}>
      <View style={styles.face} />
      <View style={styles.lines}>
        <Text allowFontScaling={false} numberOfLines={1} style={[styles.blur, styles.blurName]}>Hidden grower name</Text>
        <Text allowFontScaling={false} numberOfLines={1} style={styles.blur}>Hidden village and district</Text>
      </View>
    </View>
    <View style={styles.foot}>
      <Rating lot={lot} locale={locale} large />
      <Text allowFontScaling={textSize === 'system'} style={[styles.note, { fontFamily: fonts.regular }]}>{say(locale, 'Grower details stay private', 'விவசாயி விவரம் தனிப்பட்டது', 'उत्पादक का विवरण निजी है')}</Text>
    </View>
  </View>;
}

// A wide shadow of near-invisible text is a blur that looks the same on Android, iOS and web.
const createStyles = (colors: ThemeColors) => {
  const ghost = colors.text + 'A6';
  return {
    row: { flexDirection: 'row', alignItems: 'center', gap: 3 } as const,
    star: { fontSize: 12, lineHeight: 18, color: colors.primary } as const,
    score: { fontSize: 12, lineHeight: 18, color: colors.primary } as const,
    count: { fontSize: 12, lineHeight: 18, color: colors.secondary, flexShrink: 1 } as const,
    large: { fontSize: 16, lineHeight: 22 } as const,
    card: { borderRadius: radius.panel, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface, padding: 12, gap: 10 } as const,
    hidden: { flexDirection: 'row', alignItems: 'center', gap: 12, overflow: 'hidden' } as const,
    face: { width: 40, height: 40, borderRadius: 20, backgroundColor: colors.primarySoft } as const,
    lines: { flex: 1, minWidth: 0, gap: 2 } as const,
    blur: { fontFamily: 'NotoSans400', fontSize: 13, lineHeight: 20, color: 'rgba(0,0,0,0.01)', textShadowColor: ghost, textShadowOffset: { width: 0, height: 0 }, textShadowRadius: 9, userSelect: 'none' } as const,
    blurName: { fontFamily: 'Manrope700', fontSize: 15 } as const,
    foot: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', columnGap: 12, rowGap: 2 } as const,
    note: { fontSize: 13, lineHeight: 20, color: colors.secondary } as const,
  };
};
