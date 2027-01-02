import { useThemedStyles } from '../ui/theme';
import type { ThemeColors } from '../ui/tokens';
import { useEffect, useRef, useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import Animated, { FadeIn, FadeOut, LinearTransition, ReduceMotion } from 'react-native-reanimated';
import { radius, size, space, type } from '../ui/tokens';
import { languageFonts, type Locale } from './copy';
import { ChoiceArtwork, type Artwork } from './ChoiceArtwork';
import { freshOf } from './fresh-theme';

type Choice<K> = { id: K; label: string; locale: Locale; artwork: Artwork };
export function ChoiceGroup<K extends string>({ label, options, selected, onSelect, freshTone=false }: {
  label: string; options: readonly Choice<K>[]; selected: K | null; onSelect: (id: K) => void; freshTone?:boolean;
}) {
  const styles = useThemedStyles(createStyles);

  const group = useRef<View>(null);
  const {height}=useWindowDimensions();
  const compactFresh=freshTone&&height<650;
  const [focused, setFocused] = useState<K | null>(null);
  useEffect(() => {
    if (Platform.OS !== 'web') return;
    const el = group.current as unknown as HTMLElement | null;
    const navigate = (event: KeyboardEvent) => {
      const radios = Array.from(el?.querySelectorAll<HTMLElement>('[role="radio"]') ?? []);
      const index = radios.indexOf(event.target as HTMLElement);
      if (index < 0) return;
      const delta = ({ ArrowLeft: -1, ArrowUp: -1, ArrowRight: 1, ArrowDown: 1 } as Record<string, number>)[event.key];
      if (delta === undefined && event.key !== 'Home' && event.key !== 'End') return;
      event.preventDefault();
      const next = event.key === 'Home' ? 0 : event.key === 'End' ? radios.length - 1 : (index + delta + radios.length) % radios.length;
      if (options[next]) onSelect(options[next].id);
      radios[next]?.focus();
    };
    el?.addEventListener('keydown', navigate);
    return () => el?.removeEventListener('keydown', navigate);
  }, [onSelect, options]);
  return (
    <View ref={group} accessibilityRole="radiogroup" accessibilityLabel={label} style={[styles.choices,compactFresh&&styles.compactChoices]}>
      {options.map(option => {
        const checked = option.id === selected;
        const word = option.locale === 'en' ? type.button.fontFamily : languageFonts(option.locale).strong;
        return (
          <Pressable key={option.id} accessibilityRole="radio" accessibilityLabel={option.label}
            accessibilityLanguage={option.locale} {...(Platform.OS === "web" ? { lang: option.locale } : {})} accessibilityState={{ checked }} aria-checked={checked}
            tabIndex={checked ? 0 : -1} onPress={() => onSelect(option.id)}
            onFocus={event => {
              // Touch should show selection without also drawing the keyboard ring.
              const target = event.target as unknown as HTMLElement;
              if (Platform.OS !== 'web' || !target?.matches || target.matches(':focus-visible')) setFocused(option.id);
            }} onBlur={() => setFocused(null)}
            style={({ pressed }) => [styles.choice,freshTone&&styles.freshChoice, option.artwork.kind === 'icon' && styles.trade, compactFresh&&(option.artwork.kind==='icon'?styles.compactTrade:styles.compactChoice), pressed && styles.pressed, focused === option.id && styles.focused]}>
            {checked && <Animated.View pointerEvents="none" aria-hidden testID="choice-selection" entering={fadeIn} exiting={fadeOut} style={[styles.selection,freshTone&&styles.freshSelection]} />}
            <ChoiceArtwork artwork={option.artwork} locale={option.locale} selected={checked} />
            <Text style={[styles.label,freshTone&&styles.freshLabel, { fontFamily: word }]}>{option.label}</Text>
            <View aria-hidden importantForAccessibility="no-hide-descendants" style={styles.checkSlot}>
              {checked && <Animated.View entering={fadeIn} exiting={fadeOut} layout={LinearTransition.duration(180).reduceMotion(ReduceMotion.System)} style={[styles.checkChip,freshTone&&styles.freshCheck]}>
                <View style={styles.checkMark} />
              </Animated.View>}
            </View>
          </Pressable>
        );
      })}
    </View>
  );
}

const fadeIn = FadeIn.duration(180).reduceMotion(ReduceMotion.System);
const fadeOut = FadeOut.duration(130).reduceMotion(ReduceMotion.System);
const createStyles = (colors: ThemeColors) => {
  const fresh = freshOf(colors);
  return StyleSheet.create({
  choices: { gap: space.md },compactChoices:{gap:space.sm},compactTrade:{minHeight:52,paddingVertical:1},compactChoice:{minHeight:52,paddingVertical:space.sm},
  freshChoice:{backgroundColor:fresh.surface,borderColor:fresh.edge,borderRadius:18},freshSelection:{backgroundColor:fresh.limeSoft,borderColor:fresh.forest,borderRadius:18},freshCheck:{backgroundColor:fresh.forest},freshLabel:{color:fresh.ink},
  choice: { minHeight: size.action, paddingVertical: space.md - 1, paddingHorizontal: space.base - 1, borderWidth: 1,
    borderColor: colors.controlBorder, borderRadius: radius.control, flexDirection: 'row',
    alignItems: 'center', gap: space.md },
  selection: { ...StyleSheet.absoluteFillObject, borderColor: colors.primary, borderWidth: 2,
    backgroundColor: colors.primarySoft, borderRadius: radius.control, margin: -1 },
  trade: { paddingVertical: 3, paddingHorizontal: space.base - 1 },
  checkSlot: { width: 24, height: 24, alignItems: 'center', justifyContent: 'center', marginLeft: 'auto', marginRight: 4 },
  checkChip: { backgroundColor: colors.primary, width: 20, height: 20, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  checkMark: { width: 6, height: 10, borderColor: colors.onPrimary, borderRightWidth: 2, borderBottomWidth: 2,
    transform: [{ translateY: -1 }, { rotate: '45deg' }] },
  pressed: { backgroundColor: colors.primarySoft },
  focused: { outlineColor: colors.focus, outlineWidth: 2, outlineStyle: 'solid', outlineOffset: 2 },
  label: { ...type.button, flexShrink: 1, color: colors.text },
});
};
