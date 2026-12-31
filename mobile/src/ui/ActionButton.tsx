import { useState } from 'react';
import { Platform, Pressable, StyleSheet, Text } from 'react-native';
import { colors, radius, size, space, type } from './tokens';
import { LoadingMotion } from './LoadingMotion';
import { RollingLabel } from './RollingLabel';
import { asLocale, maxScale, textStyle } from './typography';

export type ActionButtonProps = { label: string; onPress: () => void; variant?: 'primary' | 'secondary' | 'danger'; testID?: string; arrow?: boolean; disabled?: boolean; loading?: boolean; labelFontFamily?: string; accessibilityLanguage?: string; freshTone?: boolean };

export function ActionButton({ label, onPress, variant = 'primary', arrow, testID, disabled = false, loading = false, labelFontFamily, accessibilityLanguage, freshTone = false }: ActionButtonProps) {
  const [focused, setFocused] = useState(false);
  const filled = variant !== 'secondary';
  // Size and line height follow the label's language; the caller's family (usually the language's bold) still wins.
  const locale = asLocale(accessibilityLanguage);
  const labelMetrics = locale ? textStyle('label', locale) : null;
  // Tamil and Hindi labels use the script's bold with a web fallback for ₹ and digits.
  const family = locale && locale !== 'en' ? textStyle('label', locale, 'strong').fontFamily : labelFontFamily ?? labelMetrics?.fontFamily;
  return (
    <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={label} accessibilityLanguage={accessibilityLanguage} {...(Platform.OS === "web" && accessibilityLanguage ? { lang: accessibilityLanguage } : {})} accessibilityState={{ disabled, busy: loading }} disabled={disabled} onPress={onPress}
      onFocus={event => {
        const target = event.target as unknown as HTMLElement;
        setFocused(Platform.OS !== 'web' || !!target?.matches?.(':focus-visible'));
      }} onBlur={() => setFocused(false)}
      style={({ pressed }) => [
        styles.button, variant === 'danger' ? styles.danger : filled ? styles.primary : styles.secondary,
        freshTone && variant!=='danger' && (filled?styles.freshPrimary:styles.freshSecondary),
        pressed && (variant === 'danger' ? styles.pressed : filled ? styles.pressedPrimary : styles.pressedSecondary),
        focused && !disabled && styles.focused,
        disabled && styles.disabled,
      ]}>
      {loading && <LoadingMotion testID="action-loading-indicator" color={variant === 'danger' ? colors.onPrimary : filled ? colors.onAction : colors.primary} />}
      <RollingLabel text={label} maxFontSizeMultiplier={maxScale.label} style={[styles.label, labelMetrics, variant === 'danger' ? styles.onDanger : filled && styles.onPrimary, !!family && { fontFamily: family }]} />
      {arrow && <Text accessible={false} importantForAccessibility="no" aria-hidden style={[styles.arrow, variant === 'danger' ? styles.onDanger : filled && styles.onPrimary]}>→</Text>}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: { minHeight: size.action, paddingVertical: space.md, paddingHorizontal: space.xxl, borderRadius: radius.control, borderWidth: 2, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: space.sm, outlineWidth: 0, outlineColor: 'transparent', outlineStyle: 'solid' },
  freshPrimary:{borderRadius:24},
  freshSecondary:{borderRadius:24},
  primary: { backgroundColor: colors.action, borderColor: colors.action },
  danger: { backgroundColor: colors.danger, borderColor: colors.danger },
  secondary: { backgroundColor: colors.canvas, borderColor: colors.controlBorder },
  pressed: { opacity: 0.84 },
  pressedPrimary: { backgroundColor: colors.actionPressed, borderColor: colors.actionPressed },
  pressedSecondary: { backgroundColor: colors.primarySoft },
  focused: { borderColor: colors.focus, outlineColor: colors.focus, outlineWidth: 2, outlineStyle: 'solid', outlineOffset: 2 },
  disabled: { opacity: 0.65 },
  label: { ...type.button, flexShrink: 1, textAlign: 'center', color: colors.primary },
  arrow: { fontSize: 20, lineHeight: 24, color: colors.primary },
  onPrimary: { color: colors.onAction },
  onDanger: { color: colors.onPrimary },
});
