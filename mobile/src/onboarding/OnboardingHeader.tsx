import { useThemedStyles } from '../ui/theme';
import type { ThemeColors } from '../ui/tokens';
import { useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { BrandWordmark } from '../brand/BrandWordmark';
import { radius } from '../ui/tokens';
import { languageFonts, type Locale } from './copy';

export function OnboardingHeader({ locale, backLabel, onBack, focusOnlyKeyboard=true,title }: {
  locale: Locale; backLabel: string; onBack: () => void; focusOnlyKeyboard?:boolean;title?:string;
}) {
  const [focused, setFocused] = useState(false);
  const styles = useThemedStyles(createStyles);
  return (
    <View style={styles.header} testID="onboarding-header">
      {title?<Text accessibilityRole="header" style={[styles.title,{fontFamily:languageFonts(locale).strong}]}>{title}</Text>:<BrandWordmark testID="onboarding-brand" />}
      <Pressable accessibilityRole="button" accessibilityLabel={backLabel} accessibilityLanguage={locale}
        testID="onboarding-back" onPress={onBack} onFocus={event => setFocused(!focusOnlyKeyboard || Platform.OS!=='web' || !!(event.target as unknown as HTMLElement)?.matches?.(':focus-visible'))} onBlur={() => setFocused(false)}
        style={[styles.back, focused && styles.focused]}>
        {/* The path is geometric, so there is no font baseline or glyph padding to offset. */}
        <View aria-hidden accessible={false} importantForAccessibility="no-hide-descendants" style={styles.arrow} testID="back-arrow-visible">
          <View style={styles.shaft} />
          <View style={[styles.diagonal, styles.up]} />
          <View style={[styles.diagonal, styles.down]} />
        </View>
      </Pressable>
    </View>
  );
}

const createStyles = (colors: ThemeColors) => {
  const stroke = { position: 'absolute', backgroundColor: colors.primary, height: 2, borderRadius: 1 } as const;
  return StyleSheet.create({
  title:{fontSize:18,lineHeight:25,color:colors.text,textAlign:"center",paddingHorizontal:52},
  header: { minHeight: 48, justifyContent: 'center', alignItems: 'center' },
  back: { position: 'absolute', left: 0, width: 48, height: 48, alignItems: 'center', justifyContent: 'center', borderRadius: radius.control },
  focused: { outlineColor: colors.focus, outlineWidth: 2, outlineStyle: 'solid', outlineOffset: 2 },
  arrow: { width: 20, height: 20 },
  shaft: { ...stroke, width: 15, left: 2.5, top: 9 },
  diagonal: { ...stroke, width: 8, left: 1.4 },
  up: { top: 6.3, transform: [{ rotate: '-45deg' }] },
  down: { top: 11.7, transform: [{ rotate: '45deg' }] },
});
};
