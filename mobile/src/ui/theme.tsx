import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, forwardRef, type PropsWithChildren, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet, Text, useColorScheme, useWindowDimensions, type TextProps, type ViewStyle, type TextStyle, type ImageStyle } from 'react-native';
import type { Locale } from '../onboarding/copy';
import { darkColors, lightColors, type ThemeColors } from './tokens';
import { fitTextStyles, textSizeFactors, textStyle, type TextSize } from './typography';

export type ThemePreference = 'system' | 'light' | 'dark';
const storageKey = 'swabhimaan.appearance.v1';
const defaults = { theme: 'system', textSize: 'system' } as const;
type Preferences = { theme: ThemePreference; textSize: TextSize };

function decode(value: string | null): Preferences {
  try {
    const saved = JSON.parse(value ?? 'null');
    const theme = saved?.theme;
    const textSize = saved?.textSize;
    return {
      theme: theme === 'light' || theme === 'dark' ? theme : defaults.theme,
      textSize: textSize === 'standard' || textSize === 'large' || textSize === 'extraLarge' ? textSize : defaults.textSize,
    };
  } catch {
    return defaults;
  }
}

type Appearance = {
  scheme: 'light' | 'dark';
  colors: ThemeColors;
  preference: ThemePreference;
  textSize: TextSize;
  setPreference: (theme: ThemePreference) => void;
  setTextSize: (textSize: TextSize) => void;
  reset: () => void;
};

const Context = createContext<Appearance>({
  scheme: 'light', colors: lightColors, preference: defaults.theme, textSize: defaults.textSize,
  setPreference() {}, setTextSize() {}, reset() {},
});

export function AppearanceProvider({ children }: PropsWithChildren) {
  const system = useColorScheme();
  const [preferences, setPreferences] = useState<Preferences>();
  const draft = useRef<Preferences>(defaults);
  const writes = useRef(Promise.resolve());

  useEffect(() => {
    let active = true;
    void AsyncStorage.getItem(storageKey).catch(() => null).then(value => {
      if (!active) return;
      draft.current = decode(value);
      setPreferences(draft.current);
    });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (!preferences || typeof document === 'undefined') return;
    if (preferences.theme === 'system') delete document.documentElement.dataset.appearance;
    else document.documentElement.dataset.appearance = preferences.theme;
  }, [preferences]);

  function update(changes: Partial<Preferences>) {
    const next = { ...draft.current, ...changes };
    draft.current = next;
    setPreferences(next);
    writes.current = writes.current.then(() => AsyncStorage.setItem(storageKey, JSON.stringify(next))).catch(() => {});
  }

  if (!preferences) return null;
  const { theme: preference, textSize } = preferences;
  const scheme = preference === 'system' ? system === 'dark' ? 'dark' : 'light' : preference;

  return <Context.Provider value={{
    scheme, colors: scheme === 'dark' ? darkColors : lightColors, preference, textSize,
    setPreference: theme => update({ theme }),
    setTextSize: textSize => update({ textSize }),
    reset: () => update(defaults),
  }}>{children}</Context.Provider>;
}

/** Sign-in and onboarding sit on the light launch scene, so they keep the light palette in every theme. */
export function LightScope({ enabled, children }: PropsWithChildren<{ enabled: boolean }>) {
  const appearance = useTheme();
  const value = useMemo<Appearance>(() => enabled ? { ...appearance, scheme: 'light', colors: lightColors } : appearance, [appearance, enabled]);
  return <Context.Provider value={value}>{children}</Context.Provider>;
}

export function useTheme() {
  return useContext(Context);
}

/** How much larger text is drawn, from the phone or from the size chosen in Appearance. Use it for layout decisions. */
export function useTextScale() {
  const { fontScale } = useWindowDimensions(), { textSize } = useTheme();
  return textSize === 'system' ? fontScale : textSizeFactors[textSize];
}

/** textStyle() at the size chosen in Appearance, for ThemedText. AppText already does this itself. */
export function useTextStyle() {
  const factor = textSizeFactors[useTheme().textSize];
  return (...args: Parameters<typeof textStyle>): TextStyle => {
    const style = textStyle(...args);
    return factor === 1 ? style : { ...style, fontSize: style.fontSize! * factor, lineHeight: style.lineHeight! * factor };
  };
}

type NamedStyles<T> = { [Key in keyof T]: ViewStyle | TextStyle | ImageStyle };

export function useThemedStyles<T extends NamedStyles<T>>(
  factory: (colors: ThemeColors) => T, locale: Locale = 'en', keepSize?: RegExp,
): T {
  const { colors, textSize } = useTheme();
  return useMemo(() => fitTextStyles(StyleSheet.create(factory(colors)), locale, keepSize, textSize), [colors, factory, locale, keepSize, textSize]);
}

/** Keep a pre-existing light accent while using a shared semantic colour in dark mode. */
export function appearanceColor(colors: ThemeColors, light: string, dark: keyof ThemeColors) {
  return colors === lightColors ? light : colors[dark];
}

/** A legacy text style already sized by useThemedStyles. */
export const ThemedText = forwardRef<Text, TextProps>(function ThemedText({ allowFontScaling, ...props }, ref) {
  const { textSize } = useTheme();
  return <Text {...props} ref={ref} allowFontScaling={textSize === 'system' && allowFontScaling !== false} />;
});
