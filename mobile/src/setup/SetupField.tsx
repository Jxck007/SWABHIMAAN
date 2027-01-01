import { type ThemeColors, radius, space, type } from '../ui/tokens';
import { ThemedText as Text, useTheme, useThemedStyles } from '../ui/theme';
import { forwardRef, useState } from 'react';
import { Platform, StyleSheet, TextInput, type TextInputProps, View } from 'react-native';
import { languageFonts, type Locale } from '../onboarding/copy';

type Props = TextInputProps & { id: string; label: string; locale: Locale; error?: string };

export const SetupField = forwardRef<TextInput, Props>(function SetupField({ id, label, locale, error, maxLength, autoComplete, autoCorrect, onFocus, onBlur, ...props }, ref) {
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  const font = languageFonts(locale, Platform.OS === 'web');
  const [focused, setFocused] = useState(false);
  return <View style={styles.group}>
    <Text nativeID={id + '-label'} style={[styles.label, { fontFamily: font.strong }]}>{label}</Text>
    <TextInput {...props} ref={ref} testID={id} accessibilityLabel={label} accessibilityLanguage={locale}
      {...(Platform.OS === 'web' && error ? { 'aria-invalid': true, 'aria-describedby': id + '-error' } : {})}
      maxLength={maxLength ?? 100} autoComplete={autoComplete ?? "off"} autoCorrect={autoCorrect ?? false} underlineColorAndroid="transparent" placeholderTextColor={colors.secondary}
      onFocus={event => { setFocused(true); onFocus?.(event); }}
      onBlur={event => { setFocused(false); onBlur?.(event); }}
      style={[styles.input, { fontFamily: font.regular }, focused && styles.focus, !!error && styles.invalid]} />
    {!!error && <Text nativeID={id + '-error'} accessibilityRole="alert" accessibilityLiveRegion="polite"
      style={[styles.error, { fontFamily: font.regular }]}>{error}</Text>}
  </View>;
});

const createStyles = (colors: ThemeColors) => StyleSheet.create({
  group: { gap: space.sm },
  label: { ...type.button, color: colors.text },
  input: { ...type.body, color: colors.text, backgroundColor: colors.surface,
    minHeight: 54, borderWidth: 1, borderColor: colors.controlBorder, borderRadius: radius.control,
    paddingHorizontal: space.md, paddingVertical: space.sm, outlineStyle: 'solid', outlineColor: 'transparent', outlineWidth: 0 },
  focus: { borderColor: colors.focus, outlineWidth: 2, outlineColor: colors.focus, outlineOffset: 2 },
  invalid: { borderColor: colors.danger },
  error: { ...type.caption, color: colors.danger },
});
