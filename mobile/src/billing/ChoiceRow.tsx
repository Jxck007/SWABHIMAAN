import { type ThemeColors, radius, size, space, type } from '../ui/tokens';
import { ThemedText as Text, useThemedStyles } from '../ui/theme';
import { useState, type ReactNode } from 'react';
import { Platform, Pressable, StyleSheet, View } from 'react-native';
import { languageFonts, type Locale } from '../onboarding/copy';

/** One option of a radio group: plans, coin packs and payment methods share it. */
export function ChoiceRow({ locale, testID, label, note, selected, onPress, leading, tag, trailing, spoken, style }: {
  locale: Locale; testID: string; label: string; note?: string; selected: boolean; onPress: () => void;
  leading?: ReactNode; tag?: string; trailing?: ReactNode; spoken: string; style?: object;
}) {
  const s = useThemedStyles(createS);
  const f = languageFonts(locale, Platform.OS === 'web'), [focused, setFocused] = useState(false);
  return <Pressable testID={testID} accessibilityRole="radio" accessibilityState={{ checked: selected }} aria-checked={selected}
    accessibilityLabel={spoken} accessibilityLanguage={locale} onPress={onPress} onBlur={() => setFocused(false)}
    onFocus={event => setFocused(Platform.OS !== 'web' || !!(event.target as unknown as HTMLElement)?.matches?.(':focus-visible'))}
    style={({ pressed }) => [s.row, selected && s.selected, pressed && s.pressed, focused && s.focus, style]}>
    <View style={[s.radio, selected && s.radioOn]}>{selected && <View style={s.dot}/>}</View>
    {leading}
    <View style={s.words}>
      <View style={s.titleRow}>
        <Text style={[s.label, { fontFamily: f.strong }]}>{label}</Text>
        {!!tag && <Text style={[s.tag, { fontFamily: f.strong }]}>{tag}</Text>}
      </View>
      {!!note && <Text style={[s.note, { fontFamily: f.regular }]}>{note}</Text>}
    </View>
    {trailing}
  </Pressable>;
}
const createS = (colors: ThemeColors) => StyleSheet.create({
  // The border keeps its width, so choosing never moves the text.
  row: { minHeight: size.action, flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: space.md, paddingHorizontal: space.md,
    borderRadius: radius.panel, borderWidth: 2, borderColor: colors.border, backgroundColor: colors.surface },
  selected: { borderColor: colors.primary, backgroundColor: colors.primarySoft },
  pressed: { opacity: 0.8 },
  focus: { outlineColor: colors.focus, outlineWidth: 2, outlineOffset: 2, outlineStyle: 'solid' },
  radio: { width: 22, height: 22, borderRadius: 11, borderWidth: 2, borderColor: colors.controlBorder, alignItems: 'center', justifyContent: 'center', flexShrink: 0 },
  radioOn: { borderColor: colors.primary }, dot: { width: 10, height: 10, borderRadius: 5, backgroundColor: colors.primary },
  words: { flex: 1, minWidth: 0, gap: 2 },
  titleRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: space.sm, rowGap: 2 },
  label: { fontSize: 16, lineHeight: 23, color: colors.text },
  tag: { fontSize: 12, lineHeight: 18, color: colors.onAction, backgroundColor: colors.action, borderRadius: 8, paddingHorizontal: 8, paddingVertical: 1, overflow: 'hidden' },
  note: { ...type.caption, color: colors.secondary },
});
