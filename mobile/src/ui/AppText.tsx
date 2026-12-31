import { forwardRef } from 'react';
import { Platform, StyleSheet, Text, type StyleProp, type TextProps, type TextStyle } from 'react-native';
import type { Locale } from '../onboarding/copy';
import { useOptionalLocale } from '../onboarding/preferences';
import { colors } from './tokens';
import { maxScale, textStyle, type TextVariant, type TextWeight } from './typography';

/** Named text colours. A theme can remap these in one place later. */
export type TextTone = 'default' | 'secondary' | 'link' | 'onAction' | 'onPrimary' | 'danger' | 'inherit';
const toneColor: Record<Exclude<TextTone, 'inherit'>, string> = {
  default: colors.text, secondary: colors.secondary, link: colors.primary,
  onAction: colors.onAction, onPrimary: colors.onPrimary, danger: colors.danger,
};
export function textToneColor(tone: Exclude<TextTone, 'inherit'>) { return toneColor[tone]; }

export type AppTextProps = Omit<TextProps, 'adjustsFontSizeToFit' | 'minimumFontScale'> & {
  /** The role of the text: picks the size, line height and default weight for the language. */
  variant?: TextVariant;
  /** Defaults to the app's chosen language. */
  locale?: Locale;
  weight?: TextWeight;
  tone?: TextTone;
  style?: StyleProp<TextStyle>;
};

/**
 * Text that follows the language's type scale.
 *
 * - The script's font always wins: a style passed in can change size or colour, but
 *   not swap a Tamil or Hindi font for a Latin one (which shows empty boxes).
 * - Text never shrinks to fit. It wraps onto the next line; pass numberOfLines only
 *   for text that can safely be cut, such as a long lot name in a list.
 */
export const AppText = forwardRef<Text, AppTextProps>(function AppText(
  { variant = 'body', locale, weight, tone = 'default', style, maxFontSizeMultiplier, accessibilityLanguage, ...rest },
  ref,
) {
  const chosen = useOptionalLocale();
  const lang = locale ?? chosen ?? 'en';
  const metrics = textStyle(variant, lang, weight);
  return <Text
    ref={ref}
    accessibilityLanguage={accessibilityLanguage ?? lang}
    {...(Platform.OS === 'web' ? { lang } : null)}
    maxFontSizeMultiplier={maxFontSizeMultiplier ?? maxScale[variant]}
    {...rest}
    style={[styles.base, metrics, tone !== 'inherit' && { color: toneColor[tone] }, style, { fontFamily: metrics.fontFamily }]}
  />;
});

const styles = StyleSheet.create({
  // Let a long word move to the next line instead of pushing out of its box.
  base: { flexShrink: 1 },
});
