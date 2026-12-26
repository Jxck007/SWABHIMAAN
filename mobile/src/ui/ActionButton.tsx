import { useState } from 'react';
import { Platform, Pressable, StyleSheet, Text } from 'react-native';
import { colors, radius, size, space, type } from './tokens';
import { LoadingMotion } from './LoadingMotion';
import { fresh } from '../onboarding/fresh-theme';

export type ActionButtonProps = { label: string; onPress: () => void; variant?: 'primary' | 'secondary' | 'danger'; testID?: string; arrow?: boolean; disabled?: boolean; loading?: boolean; labelFontFamily?: string; accessibilityLanguage?: string; freshTone?: boolean };

export function ActionButton({ label, onPress, variant = 'primary', arrow, testID, disabled = false, loading = false, labelFontFamily, accessibilityLanguage, freshTone = false }: ActionButtonProps) {
  const [focused, setFocused] = useState(false);
  const filled = variant !== 'secondary';
  return (
    <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={label} accessibilityLanguage={accessibilityLanguage} {...(Platform.OS === "web" && accessibilityLanguage ? { lang: accessibilityLanguage } : {})} accessibilityState={{ disabled, busy: loading }} disabled={disabled} onPress={onPress}
      onFocus={event => {
        const target = event.target as unknown as HTMLElement;
        setFocused(Platform.OS !== 'web' || !!target?.matches?.(':focus-visible'));
      }} onBlur={() => setFocused(false)}
      style={({ pressed }) => [
        styles.button, variant === 'danger' ? styles.danger : filled ? styles.primary : styles.secondary,
        freshTone && variant!=='danger' && (filled?styles.freshPrimary:styles.freshSecondary),
        pressed && (filled ? styles.pressed : styles.pressedSecondary),
        freshTone&&pressed&&filled&&styles.freshPressed,
        focused && !disabled && styles.focused,
        disabled && styles.disabled,
      ]}>
      {loading && <LoadingMotion testID="action-loading-indicator" color={freshTone&&variant!=='danger'?fresh.ink:filled ? colors.onPrimary : colors.primary} />}
      <Text style={[styles.label, labelFontFamily && { fontFamily: labelFontFamily }, filled && styles.onPrimary, freshTone&&variant!=='danger'&&styles.freshLabel]}>{label}</Text>
      {arrow && <Text accessible={false} importantForAccessibility="no" aria-hidden style={[styles.arrow, filled && styles.onPrimary, freshTone&&variant!=='danger'&&styles.freshLabel]}>→</Text>}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: { minHeight: size.action, paddingVertical: space.md, paddingHorizontal: space.xxl, borderRadius: radius.control, borderWidth: 2, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: space.sm, outlineWidth: 0, outlineColor: 'transparent', outlineStyle: 'solid' },
  freshPrimary:{backgroundColor:fresh.lime,borderColor:fresh.lime,borderRadius:24},
  freshSecondary:{backgroundColor:fresh.cream,borderColor:fresh.fieldEdge,borderRadius:24},
  freshPressed:{backgroundColor:fresh.limePressed,borderColor:fresh.limePressed,opacity:1},
  freshLabel:{color:fresh.ink},
  primary: { backgroundColor: colors.primary, borderColor: colors.primary },
  danger: { backgroundColor: colors.danger, borderColor: colors.danger },
  secondary: { backgroundColor: colors.canvas, borderColor: colors.controlBorder },
  pressed: { opacity: 0.84 },
  pressedSecondary: { backgroundColor: colors.primarySoft },
  focused: { borderColor: colors.focus, outlineColor: colors.focus, outlineWidth: 2, outlineStyle: 'solid', outlineOffset: 2 },
  disabled: { opacity: 0.65 },
  label: { ...type.button, flexShrink: 1, textAlign: 'center', color: colors.primary },
  arrow: { fontSize: 20, lineHeight: 24, color: colors.primary },
  onPrimary: { color: colors.onPrimary },
});
