import { Platform, type TextStyle } from 'react-native';
import type { Locale } from '../onboarding/copy';

/**
 * Language-aware type scale.
 *
 * Tamil letters are wider and taller than Latin ones at the same point size, and
 * their vowel signs hang below the line. Devanagari carries a headline bar and
 * marks both above and below. So each language gets its own size, weight and line
 * height for every role, instead of reusing the English numbers.
 *
 * Colour is not set here. A theme can add it later without touching these numbers.
 */
export type TextVariant =
  | 'display' | 'headline' | 'title' | 'body' | 'bodySmall'
  | 'label' | 'labelSmall' | 'caption' | 'tab';
export type TextWeight = 'regular' | 'medium' | 'strong';

type Metric = { fontSize: number; lineHeight: number; weight: TextWeight; letterSpacing?: number };

/** Registered font families (see app/_layout.tsx). Tamil and Hindi ship 400 and 700 only. */
const families: Record<Locale, Record<TextWeight, string>> = {
  en: { regular: 'NotoSans400', medium: 'NotoSans600', strong: 'Manrope700' },
  ta: { regular: 'NotoTamil400', medium: 'NotoTamil700', strong: 'NotoTamil700' },
  hi: { regular: 'NotoDevanagari400', medium: 'NotoDevanagari700', strong: 'NotoDevanagari700' },
};

export const typeScale: Record<Locale, Record<TextVariant, Metric>> = {
  en: {
    display: { fontSize: 36, lineHeight: 44, weight: 'strong', letterSpacing: -0.72 },
    headline: { fontSize: 28, lineHeight: 36, weight: 'strong' },
    title: { fontSize: 20, lineHeight: 28, weight: 'strong' },
    body: { fontSize: 16, lineHeight: 24, weight: 'regular' },
    bodySmall: { fontSize: 15, lineHeight: 22, weight: 'regular' },
    label: { fontSize: 16, lineHeight: 24, weight: 'medium' },
    labelSmall: { fontSize: 14, lineHeight: 20, weight: 'medium' },
    caption: { fontSize: 13, lineHeight: 20, weight: 'regular' },
    tab: { fontSize: 11, lineHeight: 14, weight: 'medium' },
  },
  // Smaller sizes, taller lines: the glyphs read as big as English at about 88%.
  ta: {
    display: { fontSize: 30, lineHeight: 44, weight: 'strong' },
    headline: { fontSize: 23, lineHeight: 34, weight: 'strong' },
    title: { fontSize: 17, lineHeight: 27, weight: 'strong' },
    body: { fontSize: 15, lineHeight: 25, weight: 'regular' },
    bodySmall: { fontSize: 14, lineHeight: 23, weight: 'regular' },
    label: { fontSize: 15, lineHeight: 24, weight: 'medium' },
    labelSmall: { fontSize: 13, lineHeight: 21, weight: 'medium' },
    caption: { fontSize: 12, lineHeight: 20, weight: 'regular' },
    tab: { fontSize: 11, lineHeight: 16, weight: 'medium' },
  },
  // Same reading size as English, with room above for the bar and matras and below for conjuncts.
  hi: {
    display: { fontSize: 32, lineHeight: 48, weight: 'strong' },
    headline: { fontSize: 26, lineHeight: 40, weight: 'strong' },
    title: { fontSize: 19, lineHeight: 30, weight: 'strong' },
    body: { fontSize: 16, lineHeight: 26, weight: 'regular' },
    bodySmall: { fontSize: 15, lineHeight: 24, weight: 'regular' },
    label: { fontSize: 16, lineHeight: 26, weight: 'medium' },
    labelSmall: { fontSize: 14, lineHeight: 22, weight: 'medium' },
    caption: { fontSize: 13, lineHeight: 21, weight: 'regular' },
    tab: { fontSize: 11, lineHeight: 16, weight: 'medium' },
  },
};

/** How far each role may grow with the phone's text size. Small chrome grows least. */
export const maxScale: Record<TextVariant, number> = {
  display: 1.3, headline: 1.4, title: 1.6, body: 2, bodySmall: 2, label: 1.6, labelSmall: 1.5, caption: 1.8, tab: 1.3,
};

/**
 * The font family for a language and weight. On web the Tamil and Hindi fonts fall
 * back to Noto Sans for Latin letters, digits and symbols such as ₹ and ·.
 */
export function fontFamilyFor(locale: Locale, weight: TextWeight = 'regular', web = Platform.OS === 'web'): string {
  const family = families[locale][weight];
  if (!web || locale === 'en') return family;
  return `${family}, ${weight === 'regular' ? 'NotoSans400' : 'NotoSans600'}, sans-serif`;
}

/** Size, line height, spacing and family for one role in one language. */
export function textStyle(variant: TextVariant, locale: Locale, weight?: TextWeight): TextStyle {
  const m = typeScale[locale][variant];
  return {
    fontFamily: fontFamilyFor(locale, weight ?? m.weight),
    fontSize: m.fontSize,
    lineHeight: m.lineHeight,
    // Negative tracking breaks Tamil and Devanagari clusters apart.
    letterSpacing: locale === 'en' ? m.letterSpacing ?? 0 : 0,
  };
}

/** Reads an accessibilityLanguage prop back into a supported locale. */
export function asLocale(value: string | undefined): Locale | undefined {
  return value === 'en' || value === 'ta' || value === 'hi' ? value : undefined;
}
