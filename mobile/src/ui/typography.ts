import { Platform, StyleSheet, type StyleProp, type TextStyle } from 'react-native';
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
export type TextSize = 'system' | 'standard' | 'large' | 'extraLarge';

export const textSizeFactors = { system: 1, standard: 1, large: 1.15, extraLarge: 1.3 } as const;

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

type AnyStyle = Record<string, unknown>;
/** How an existing English-sized style sheet is refitted for each script. */
const scriptFit: Record<Exclude<Locale, 'en'>, { body: number; heading: number; minLine: number; remapLatin: boolean }> = {
  // Tamil runs wide and tall: a little smaller, headings more so, with room under the line.
  ta: { body: 0.9, heading: 0.85, minLine: 1.5, remapLatin: true },
  // Devanagari reads at the English size; it needs room above and below. Noto Sans already covers it.
  hi: { body: 1, heading: 0.95, minLine: 1.45, remapLatin: false },
};
const latinWeight: Record<string, TextWeight> = { NotoSans400: 'regular', NotoSans600: 'medium' };
/** Style names for tab labels and count badges, the only text allowed under 12 px. */
const SMALL_CHROME = /(tab|nav|badge)/i;

const resizedStyles = new WeakSet<object>();

export function textMetricWasResized(style: StyleProp<TextStyle>, metric: 'fontSize' | 'lineHeight'): boolean {
  if (Array.isArray(style)) {
    for (let index = style.length - 1; index >= 0; index -= 1) {
      const entry = style[index] as StyleProp<TextStyle>;
      if (StyleSheet.flatten<TextStyle>(entry)?.[metric] !== undefined) return textMetricWasResized(entry, metric);
    }
  }
  return !!style && typeof style === 'object' && resizedStyles.has(style);
}

/**
 * Refits a screen's existing text styles for Tamil or Hindi without rewriting them:
 * sizes scale per script (never below 12 px, except tab labels and badges), line height gets the room the script
 * needs, letter spacing goes to 0, and Tamil swaps Noto Sans body text for Noto Sans
 * Tamil so the letters never fall back to empty boxes. Styles with no fontSize are
 * left alone. English comes back unchanged. Styles whose name matches keepSize
 * (money, counts) keep their size, since digits look the same in every language.
 */
export function fitTextStyles<T extends object>(sheet: T, locale: Locale, keepSize?: RegExp, textSize: TextSize = 'system'): T {
  const factor = textSizeFactors[textSize];
  if (locale === 'en' && factor === 1) return sheet;
  const fit = locale === 'en' ? undefined : scriptFit[locale];
  const out: Record<string, AnyStyle> = {};
  for (const [key, style] of Object.entries(sheet as Record<string, AnyStyle>)) {
    const size = style.fontSize;
    if (typeof size !== 'number') { out[key] = style; continue; }
    const line = typeof style.lineHeight === 'number' ? style.lineHeight : undefined;
    if (!fit || keepSize?.test(key)) {
      out[key] = factor === 1 ? style : { ...style, fontSize: size * factor, ...(line === undefined ? {} : { lineHeight: line * factor }) };
      if (factor !== 1) resizedStyles.add(out[key]);
      continue;
    }
    const scaled = Math.round(size * (size >= 22 ? fit.heading : fit.body) * 2) / 2;
    // 12 px floor for reading text; only tab labels and badges may stay smaller.
    const floor = SMALL_CHROME.test(key) ? Math.min(size, 11) : Math.min(size, 12);
    const fontSize = Math.max(floor, scaled);
    const next: AnyStyle = { ...style, fontSize: fontSize * factor, lineHeight: Math.max(line ?? 0, Math.ceil(fontSize * fit.minLine)) * factor };
    if (typeof style.letterSpacing === 'number') next.letterSpacing = 0;
    const family = typeof style.fontFamily === 'string' ? latinWeight[style.fontFamily] : undefined;
    if (fit.remapLatin && family) next.fontFamily = fontFamilyFor(locale, family);
    if (factor !== 1) resizedStyles.add(next);
    out[key] = next;
  }
  return out as unknown as T;
}
