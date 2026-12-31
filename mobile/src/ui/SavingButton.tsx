import { type ThemeColors, motion, radius, size, space, type } from './tokens';
import { useThemedStyles } from './theme';
import { StyleSheet, View } from 'react-native';
import Animated, { FadeIn, ReduceMotion, ZoomIn } from 'react-native-reanimated';
import { PrimaryButton } from './PrimaryButton';
import { RollingLabel } from './RollingLabel';
import { asLocale, maxScale, textStyle } from './typography';

/** The primary action turns into a short, announced "Saved" check in the same place. */
export function SavingButton({ label, savedLabel, saved, onPress, disabled, testID, labelFontFamily, accessibilityLanguage }: {
  disabled?: boolean; testID?: string; label: string; savedLabel: string; saved: boolean; onPress: () => void; labelFontFamily?: string; accessibilityLanguage?: string;
}) {
  const styles = useThemedStyles(createStyles);
  const locale = asLocale(accessibilityLanguage);
  if (!saved) return <PrimaryButton testID={testID} disabled={disabled} label={label} onPress={onPress} labelFontFamily={labelFontFamily} accessibilityLanguage={accessibilityLanguage} />;
  return (
    <Animated.View testID="settings-saved" accessible accessibilityRole="alert" accessibilityLiveRegion="polite" accessibilityLabel={savedLabel}
      accessibilityLanguage={accessibilityLanguage} entering={FadeIn.duration(motion.press).reduceMotion(ReduceMotion.System)} style={styles.saved}>
      <Animated.View entering={ZoomIn.duration(180).reduceMotion(ReduceMotion.System)} style={styles.chip}><View style={styles.tick} /></Animated.View>
      <RollingLabel text={savedLabel} maxFontSizeMultiplier={maxScale.label} style={[styles.label, locale && textStyle('label', locale, 'strong'), !locale && !!labelFontFamily && { fontFamily: labelFontFamily }]} />
    </Animated.View>
  );
}

const createStyles = (colors: ThemeColors) => StyleSheet.create({
  saved: { minHeight: size.action, borderRadius: radius.control, backgroundColor: colors.primarySoft, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: space.sm, paddingHorizontal: space.base },
  chip: { width: 24, height: 24, borderRadius: 12, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' },
  tick: { width: 7, height: 12, borderRightWidth: 2, borderBottomWidth: 2, borderColor: colors.onPrimary, transform: [{ translateY: -1 }, { rotate: '45deg' }] },
  label: { ...type.button, color: colors.primary },
});
