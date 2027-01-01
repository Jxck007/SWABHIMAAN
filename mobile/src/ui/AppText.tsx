import { forwardRef } from 'react';
import { Platform, StyleSheet, Text, type StyleProp, type TextProps, type TextStyle } from 'react-native';
import type { Locale } from '../onboarding/copy';
import { useOptionalLocale } from '../onboarding/preferences';
import { useTheme } from './theme';
import { maxScale, textSizeFactors, textMetricWasResized, textStyle, type TextVariant, type TextWeight } from './typography';

/** Named text colours from the active palette. */
export type TextTone = 'default' | 'secondary' | 'link' | 'onAction' | 'onPrimary' | 'danger' | 'inherit';
const toneToken = {
  default: 'text', secondary: 'secondary', link: 'primary',
  onAction: 'onAction', onPrimary: 'onPrimary', danger: 'danger',
} as const;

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
  { variant = 'body', locale, weight, tone = 'default', style, maxFontSizeMultiplier, accessibilityLanguage, allowFontScaling, ...rest },
  ref,
) {
  const chosen = useOptionalLocale();
  const lang = locale ?? chosen ?? 'en';
  const { colors, textSize } = useTheme();
  const metrics = textStyle(variant, lang, weight);
  const override = StyleSheet.flatten(style);
  const limit = maxFontSizeMultiplier && maxFontSizeMultiplier > 0
    ? Math.min(maxFontSizeMultiplier, maxScale[variant])
    : maxScale[variant];
  const factor = Math.min(textSizeFactors[textSize], limit);
  const scaled = factor === 1 ? undefined : {
    fontSize: (override?.fontSize ?? metrics.fontSize!) * (textMetricWasResized(style, 'fontSize') ? 1 : factor),
    lineHeight: (override?.lineHeight ?? metrics.lineHeight!) * (textMetricWasResized(style, 'lineHeight') ? 1 : factor),
  };
  return <Text
    ref={ref}
    accessibilityLanguage={accessibilityLanguage ?? lang}
    {...(Platform.OS === 'web' ? { lang } : null)}
    maxFontSizeMultiplier={limit}
    allowFontScaling={textSize === 'system' && allowFontScaling !== false}
    {...rest}
    style={[styles.base, metrics, tone !== 'inherit' && { color: colors[toneToken[tone]] }, style, scaled, { fontFamily: metrics.fontFamily }]}
  />;
});

const styles = StyleSheet.create({
  // Let a long word move to the next line instead of pushing out of its box.
  base: { flexShrink: 1 },
});
