import { type ThemeColors, space, type } from '../ui/tokens';
import { ThemedText as Text, useThemedStyles } from '../ui/theme';
import type { PropsWithChildren, ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { useKeyboardViewport } from '../auth/useKeyboardViewport';
import { languageFonts, type Locale } from '../onboarding/copy';
import { OnboardingHeader } from '../onboarding/OnboardingHeader';
import { OnboardingLayout } from '../ui/OnboardingLayout';
import { setupCopy } from './copy';

type Props = PropsWithChildren<{
  locale: Locale; step: 1 | 2; title: string; help?: string; backLabel: string; onBack: () => void;
  footer: ReactNode; inputFocused?: boolean; showProgress?: boolean; revealEnd?: number;
}>;

export function SetupLayout({ children, locale, step, title, help, backLabel, onBack, footer, inputFocused = false, showProgress = true, revealEnd = 0 }: Props) {
  const styles = useThemedStyles(createStyles);
  const { keyboardOpen, webHeight } = useKeyboardViewport(inputFocused);
  const fonts = languageFonts(locale);
  const copy = setupCopy[locale];
  return <OnboardingLayout footer={footer} compactKeyboard={keyboardOpen} dockFooter revealEnd={revealEnd} webHeight={webHeight}
    headerChrome={<View style={styles.header}>
      <OnboardingHeader locale={locale} backLabel={backLabel} onBack={onBack} />
      {showProgress && <View accessibilityRole="progressbar" accessibilityLabel={copy.progress} accessibilityLanguage={locale}
        accessibilityValue={{ min: 1, max: 2, now: step }} aria-valuemin={1} aria-valuemax={2} aria-valuenow={step} style={styles.progress}>
        <View style={[styles.bar, styles.active]} />
        <View style={[styles.bar, step === 2 && styles.active]} />
      </View>}
    </View>}>
    <View style={[styles.content, keyboardOpen && styles.compact]}>
      <View style={styles.heading}>
        <Text accessibilityRole="header" accessibilityLanguage={locale} style={[styles.title, { fontFamily: fonts.strong }]}>{title}</Text>
        {!!help && <Text style={[styles.help, { fontFamily: fonts.regular }]}>{help}</Text>}
      </View>
      {children}
    </View>
  </OnboardingLayout>;
}

const createStyles = (colors: ThemeColors) => StyleSheet.create({
  header: { gap: space.sm },
  progress: { flexDirection: 'row', gap: space.sm, marginVertical: space.sm },
  bar: { flex: 1, borderRadius: 2, height: 4, backgroundColor: colors.border },
  active: { backgroundColor: colors.primary },
  content: { paddingTop: space.xl, gap: space.lg, paddingBottom: space.md },
  compact: { paddingTop: space.md, gap: space.base },
  heading: { gap: space.sm },
  title: { ...type.headline, color: colors.text },
  help: { ...type.body, color: colors.secondary },
});
