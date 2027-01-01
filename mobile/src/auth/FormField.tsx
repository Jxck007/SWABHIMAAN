import { type ThemeColors, radius, space, type } from '../ui/tokens';
import { ThemedText as Text, useTheme, useTextStyle, useThemedStyles } from '../ui/theme';
import { forwardRef, useEffect } from 'react';
import { Image, Platform, StyleSheet, TextInput, type TextInputProps, View } from 'react-native';
import Animated, { interpolateColor, ReduceMotion, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { languageFonts, type Locale } from '../onboarding/copy';

const indiaFlag = require('../../assets/phone/india.png');

type Props = TextInputProps & { label: string; locale: Locale; focused: boolean; error?: string; help: string; prefix: string; fieldId: string };
export const FormField = forwardRef<TextInput, Props>(function FormField(
  { label, locale, focused, error, help, prefix, fieldId, ...props }, ref,
) {
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  const textStyle = useTextStyle();
  const fonts = languageFonts(locale, Platform.OS === 'web');
  const transition = useSharedValue(focused ? 1 : 0);
  useEffect(() => {
    transition.value = withTiming(focused ? 1 : 0, { duration: 175, reduceMotion: ReduceMotion.System });
  }, [focused, transition]);
  const focusStyle = useAnimatedStyle(() => ({
    borderColor: error ? colors.danger : interpolateColor(transition.value, [0, 1], [colors.controlBorder, colors.primary]),
  }), [colors, error]);
  return (
    <View style={styles.group}>
      <Text nativeID={fieldId + '-label'} style={[styles.label, textStyle('label', locale)]}>{label}</Text>
      <Animated.View style={[styles.box, focusStyle, focused && styles.focused]}>
        {!!prefix && <View aria-hidden importantForAccessibility="no-hide-descendants" style={styles.prefixSlot}>
          <Image testID="phone-india-flag" source={indiaFlag} style={styles.flag} accessible={false} />
          <Text maxFontSizeMultiplier={1.2} style={styles.prefix}>{prefix}</Text>
        </View>}
        <TextInput ref={ref} {...props} testID={fieldId} accessibilityLabel={label} accessibilityLanguage={locale}
          {...(Platform.OS === 'web' ? { 'aria-invalid': !!error, 'aria-describedby': fieldId + '-note' } : {})}
          placeholder="00000 00000" placeholderTextColor={colors.secondary}
          style={[styles.input, { fontFamily: fonts.regular }]}
          autoCapitalize="none" autoCorrect={false} selectTextOnFocus={false} underlineColorAndroid="transparent" />
      </Animated.View>
      <Text nativeID={fieldId + '-note'} accessibilityRole={error ? 'alert' : undefined} accessibilityLiveRegion={error ? 'polite' : undefined}
        style={[styles.note, textStyle('bodySmall', locale), !!error && styles.error]}>{error ?? help}</Text>
    </View>
  );
});
const createStyles = (colors: ThemeColors) => StyleSheet.create({
  group: { gap: space.sm },
  label: { color: colors.text },
  box: { minHeight: 54, borderWidth: 1, borderColor: colors.controlBorder, borderRadius: radius.control,
    backgroundColor: colors.surface, flexDirection: 'row', alignItems: 'stretch' },
  focused: { outlineColor: colors.focus, outlineStyle: 'solid', outlineWidth: 2, outlineOffset: 2 },
  prefixSlot: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 12, flexShrink: 0,
    backgroundColor: colors.primarySoft, borderRightWidth: 1, borderRightColor: colors.border,
    borderTopLeftRadius: radius.control - 1, borderBottomLeftRadius: radius.control - 1 },
  flag: { width: 20, height: 13.33, borderRadius: 2 },
  // eslint-disable-next-line no-restricted-syntax -- the +91 prefix is digits only
  prefix: { ...type.button, fontSize: 14, color: colors.primary },
  input: { ...type.body, color: colors.text, flex: 1, minHeight: 52, minWidth: 0, paddingHorizontal: space.md, paddingVertical: space.sm,
    outlineWidth: 0, outlineStyle: 'solid', outlineColor: 'transparent', fontVariant: ['tabular-nums'] },
  note: { color: colors.secondary },
  error: { color: colors.danger },
});
