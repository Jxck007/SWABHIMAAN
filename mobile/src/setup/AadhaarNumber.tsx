import { useState } from 'react';
import { StyleSheet, Text, TextInput, View, useWindowDimensions } from 'react-native';
import { localDigits } from '../auth/format';
import { languageFonts, type Locale } from '../onboarding/copy';
import { colors, size, space, type } from '../ui/tokens';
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
  const t = aadhaarCopy[locale];
  const fonts = languageFonts(locale);
  const [touched, setTouched] = useState(false);
  const [cursor, setCursor] = useState(0);
  const compact = useWindowDimensions().width < 360;
  const error = value && (touched || value.length >= 12 || /^[01]/.test(value)) ? numberError(value) : undefined;
  const text = { fontFamily: fonts.regular };
  return <View style={s.field}>
    <Text style={[s.label, { fontFamily: fonts.strong }]}>{t.number}</Text>
    <View style={[s.slots, compact && { marginHorizontal: -space.base, gap: 0 }]}>
      {[0, 4, 8].map(start => <View key={start} pointerEvents="none" aria-hidden style={s.group}>
        {[0, 1, 2, 3].map(i => {
          const index = start + i;
          const active = focused && index === Math.min(11, cursor);
          return <View key={i} style={[s.slot, i === 0 ? s.first : s.join, i === 3 && s.last, active && s.focus, error && s.invalid]}>
            <Text allowFontScaling={false} style={s.digit}>{value[index] || (active ? '│' : '')}</Text>
          </View>;
        })}
      </View>)}
      <TextInput testID="aadhaar-number" autoFocus keyboardType="number-pad" inputMode="numeric"
        accessibilityLabel={t.number} accessibilityLanguage={locale} accessibilityHint={error ? t[error] : t.numberHint}
        aria-invalid={!!error} autoComplete="off" importantForAutofill="no" autoCorrect={false}
        value={value} caretHidden style={s.input} onFocus={() => onFocusChange(true)}
        onBlur={() => { setTouched(true); onFocusChange(false); }}
        onSelectionChange={e => setCursor(e.nativeEvent.selection.start)}
        onChangeText={raw => {
          const digits = localDigits(raw).replace(/\D/g, '');
          if (digits.length <= 12) { onChange(digits); setCursor(digits.length); }
        }}
        onSubmitEditing={() => { setTouched(true); onSubmit(); }}/>
    </View>
    <Text style={[s.hint, text]}>{t.numberHint}</Text>
    {!!error && <Text accessibilityRole="alert" accessibilityLiveRegion="polite" style={[s.hint, text, s.error]}>{t[error]}</Text>}
  </View>;
}

const s = StyleSheet.create({
  field: { gap: space.sm },
  label: { ...type.button, color: colors.text },
  slots: { flexDirection: 'row', gap: space.sm, justifyContent: 'space-between' },
  group: { flexDirection: 'row', flex: 1, maxWidth: '32%', borderRadius: space.sm, overflow: 'hidden' },
  slot: { flex: 1, minWidth: 24, height: size.touch, alignItems: 'center', justifyContent: 'center',
    backgroundColor: colors.surface, borderColor: colors.controlBorder, borderWidth: 1 },
  first: { borderTopLeftRadius: space.sm, borderBottomLeftRadius: space.sm },
  last: { borderTopRightRadius: space.sm, borderBottomRightRadius: space.sm },
  join: { borderLeftWidth: 0 },
  focus: { borderWidth: 2, borderLeftWidth: 2, borderColor: colors.primary },
  invalid: { borderColor: colors.danger, backgroundColor: colors.dangerSoft },
  digit: { ...type.button, fontSize: 18, color: colors.text },
  input: { ...StyleSheet.absoluteFillObject, opacity: 0.01, letterSpacing: 14, color: 'transparent', fontSize: 18 },
  hint: { ...type.caption, color: colors.secondary },
  error: { color: colors.danger },
});
