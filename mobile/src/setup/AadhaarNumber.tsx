import { type ThemeColors, radius, space, type } from '../ui/tokens';
import { ThemedText as Text, useTheme, useThemedStyles } from '../ui/theme';
import { useLayoutEffect, useRef, useState } from 'react';
import { Platform, StyleSheet, TextInput, View } from 'react-native';
import { fresh } from '../onboarding/fresh-theme';
import { localDigits } from '../auth/format';
import { languageFonts, type Locale } from '../onboarding/copy';
import { aadhaarCopy } from './aadhaar-copy';

// Verhoeff multiplication and permutation tables. Include the check digit at position zero.
const product = ['0123456789','1234067895','2340178956','3401289567','4012395678',
  '5987604321','6598710432','7659821043','8765932104','9876543210'];
const permutation = ['0123456789','1576283094','5803796142','8916043527',
  '9453126870','4286573901','2793806415','7046913258'];

export function numberError(value: string) {
  if (/^[01]/.test(value)) return 'prefix';
  if (!/^\d{12}$/.test(value)) return 'length';
  let check = 0;
  for (let i = 0; i < 12; i++) {
    const digit = Number(permutation[i % 8][Number(value[11 - i])]);
    check = Number(product[check][digit]);
  }
  return check ? 'checksum' : undefined;
}

type Props = {
  locale: Locale; value: string; onChange: (value: string) => void;
  focused: boolean; onFocusChange: (focused: boolean) => void; onSubmit: () => void;
};

export function AadhaarNumber({ locale, value, onChange, focused, onFocusChange, onSubmit }: Props) {
  const { colors } = useTheme();
  const s = useThemedStyles(createS);
  const t = aadhaarCopy[locale];
  const fonts = languageFonts(locale, Platform.OS === 'web');
  const [touched, setTouched] = useState(false);
  const input = useRef<TextInput>(null);
  const [caret, setCaret] = useState<{ start: number; end: number }>();
  const display = value.replace(/(\d{4})(?=\d)/g, '$1 ');
  const error = value && (touched || value.length >= 12 || /^[01]/.test(value)) ? numberError(value) : undefined;
  const text = { fontFamily: fonts.regular };

  useLayoutEffect(() => {
    if (!caret) return;
    if (Platform.OS === 'web') {
      (input.current as unknown as HTMLInputElement | null)?.setSelectionRange(caret.start, caret.end);
    } else input.current?.setNativeProps({ selection: caret });
  }, [caret]);

  function edit(raw: string) {
    const web = Platform.OS === 'web' ? input.current as unknown as HTMLInputElement : null;
    let end = web?.selectionStart ?? raw.length;
    // A backspace that would only erase a grouping space also removes the preceding digit.
    for (const gap of [4, 9]) {
      if (display[gap] === ' ' && raw === display.slice(0, gap) + display.slice(gap + 1)) {
        raw = raw.slice(0, gap - 1) + raw.slice(gap);
        end = gap - 1;
      }
    }
    const digits = localDigits(raw).replace(/\D/g, '');
    const offset = localDigits(raw.slice(0, end)).replace(/\D/g, '').length;
    const position = offset + Math.max(0, Math.floor((offset - 1) / 4));
    setCaret({ start: position, end: position });
    onChange(digits);
  }

  return <View style={s.field}>
    <Text style={[s.label, { fontFamily: fonts.strong }]}>{t.number}</Text>
    <TextInput ref={input} testID="aadhaar-number" autoFocus keyboardType="number-pad" inputMode="numeric"
      accessibilityLabel={t.number} accessibilityLanguage={locale} accessibilityHint={error ? t[error] : t.numberHint}
      aria-invalid={!!error} autoComplete="off" importantForAutofill="no" autoCorrect={false}
      placeholder="XXXX XXXX XXXX" placeholderTextColor={colors.secondary}
      value={display} style={[s.input, text, focused && s.focus, !!error && s.invalid]}
      onFocus={() => onFocusChange(true)} onBlur={() => { setTouched(true); onFocusChange(false); }}
      onChangeText={edit} onSubmitEditing={() => { setTouched(true); onSubmit(); }}/>
    <Text style={[s.hint, text]}>{t.numberHint}</Text>
    {!!error && <Text accessibilityRole="alert" accessibilityLiveRegion="polite" style={[s.hint, text, s.error]}>{t[error]}</Text>}
  </View>;
}

const createS = (colors: ThemeColors) => StyleSheet.create({
  field: { gap: space.sm },
  label: { ...type.button, color: colors.text },
  input: { ...type.body, textAlign: 'center', fontSize: 19, letterSpacing: 1.5, color: colors.text, minHeight: 54, paddingHorizontal: space.md,
    paddingVertical: space.sm, borderWidth: 1, borderColor: fresh.fieldEdge, backgroundColor: fresh.surface,
    borderRadius: radius.control, fontVariant: ['tabular-nums'], outlineWidth: 0 },
  focus: { borderColor: fresh.forest, outlineColor: colors.focus, outlineStyle: 'solid', outlineWidth: 2, outlineOffset: 2 },
  invalid: { borderColor: colors.danger, outlineColor: colors.danger },
  hint: { ...type.caption, color: colors.secondary },
  error: { color: colors.danger },
});
