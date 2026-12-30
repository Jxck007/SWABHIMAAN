import type { Ref } from 'react';
import { Pressable, StyleSheet, Text, type View } from 'react-native';
import { languageFonts, type Locale } from '../onboarding/copy';
import { space, type } from '../ui/tokens';
import { rewardCopy } from './reward-copy';

/** The intro's Skip text, at the top right of a blurred reward scene. */
export function SkipAnimation({ locale, onPress, top = space.sm, label, testID, ref }: {
  locale: Locale; onPress: () => void; top?: number; label?: string; testID: string; ref?: Ref<View>;
}) {
  return <Pressable ref={ref} testID={testID} accessibilityRole="button" accessibilityLanguage={locale} onPress={onPress}
    style={({ pressed }) => [styles.skip, { top }, pressed && styles.pressed]}>
    <Text style={[styles.text, { fontFamily: languageFonts(locale).strong }]}>{label ?? rewardCopy[locale].skipAnimation}</Text>
  </Pressable>;
}
const styles = StyleSheet.create({
  skip: { position: 'absolute', right: space.sm, zIndex: 6, minWidth: 48, minHeight: 48, paddingHorizontal: space.base, alignItems: 'center', justifyContent: 'center' },
  text: { ...type.caption, color: '#FFFFFF' },
  pressed: { opacity: 0.7 },
});
