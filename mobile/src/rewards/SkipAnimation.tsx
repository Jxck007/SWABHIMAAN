import type { Ref } from 'react';
import { Pressable, StyleSheet, type View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { Locale } from '../onboarding/copy';
import { AppText } from '../ui/AppText';
import { colors, space } from '../ui/tokens';
import { rewardCopy } from './reward-copy';

/** The intro's Skip text, in the same bottom right place, on a blurred reward scene. */
export function SkipAnimation({ locale, onPress, label, testID, ref }: {
  locale: Locale; onPress: () => void; label?: string; testID: string; ref?: Ref<View>;
}) {
  const { bottom } = useSafeAreaInsets();
  return <Pressable ref={ref} testID={testID} accessibilityRole="button" accessibilityLanguage={locale} accessibilityLabel={label ?? rewardCopy[locale].skipAnimation} onPress={onPress}
    style={({ pressed }) => [styles.skip, { bottom: bottom + space.sm }, pressed && styles.pressed]}>
    {/* Short word on screen; the full "Skip animation" is read out. */}
    <AppText variant="caption" weight="strong" tone="inherit" style={styles.text} locale={locale}>{label ?? rewardCopy[locale].skip}</AppText>
  </Pressable>;
}
const styles = StyleSheet.create({
  skip: { position: 'absolute', right: space.md, zIndex: 6, minWidth: 48, minHeight: 48, paddingHorizontal: space.base, alignItems: 'center', justifyContent: 'center' },
  text: { color: colors.onPrimary }, // White in dark mode too: the scene behind is always dark.
  pressed: { opacity: 0.7 },
});
