import { type PropsWithChildren, type ReactNode, useEffect } from 'react';
import { Platform, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import Animated, { Easing, ReduceMotion, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import type { MascotEvent } from '../brand/mascot-types';
import { useReducedMotion } from '../ui/useReducedMotion';
import { OnboardingLayout } from '../ui/OnboardingLayout';
import { space, type } from '../ui/tokens';
import { fresh } from './fresh-theme';
import { languageFonts, type Locale } from './copy';
import { MascotDialogue } from './MascotDialogue';
import { onboardingDialogueSamples } from './dialogueCopy';
import { OnboardingHeader } from './OnboardingHeader';
import { StepProgress, type ProgressFlow } from './StepProgress';

export type ShellProps = PropsWithChildren<{
  locale: Locale; title: string; dialogue?: string; backLabel: string; onBack: () => void;
  footer: ReactNode; flow?: ProgressFlow; completed: number; event?: MascotEvent; revision?: number;
  webHeight?: number; compact?: boolean; auth?: boolean;
}>;

export function OnboardingShell({ children, locale, title, dialogue, backLabel, onBack, footer,
  flow = 'onboarding', completed, event, revision, webHeight, compact = false, auth = false }: ShellProps) {
  const { fontScale, height } = useWindowDimensions();
  const fonts = languageFonts(locale);
  const reduced = useReducedMotion();
  const entrance = useSharedValue(1);
  useEffect(() => {
    if (reduced) { entrance.value = 1; return; }
    entrance.value = 0;
    entrance.value = withTiming(1, { duration: 180, easing: Easing.out(Easing.cubic), reduceMotion: ReduceMotion.System });
  }, [reduced, entrance]);
  const arrive = useAnimatedStyle(() => ({
    opacity: 0.88 + entrance.value * 0.12,
    transform: [{ translateY: 5 * (1 - entrance.value) }],
  }));
  const header = <View style={styles.header}>
    <OnboardingHeader locale={locale} backLabel={backLabel} onBack={onBack} />
    {flow !== 'returning' && <StepProgress freshTone locale={locale} flow={flow} completed={completed} />}
  </View>;
  return <OnboardingLayout freshTone footer={footer} webHeight={webHeight} compactKeyboard={compact}
    headerChrome={auth ? header : undefined}>
    <View style={[styles.content, (compact || height < 650) && styles.compact, compact && styles.keyboardContent]} {...(Platform.OS === 'web' ? { lang: locale } : {})}>
      {!auth && header}
      <View style={[styles.headingSlot, !compact && { minHeight: (height < 650 ? 36 : 60) * fontScale }]}>
        <Text accessibilityRole="header" accessibilityLanguage={locale} style={[styles.heading, { fontFamily: fonts.strong }]}>{title}</Text>
      </View>
      {dialogue && <MascotDialogue freshTone locale={locale} text={dialogue} auth={auth} event={event} compact={compact} dense={height < 650}
        availableHeight={webHeight} revision={revision} samples={onboardingDialogueSamples} />}
      <Animated.View style={[styles.controls, arrive]}>{children}</Animated.View>
    </View>
  </OnboardingLayout>;
}
const styles = StyleSheet.create({
  content: { paddingTop: space.lg, gap: space.base },
  compact: { paddingTop: space.sm, gap: space.md },
  keyboardContent: { paddingBottom: space.sm },
  header: { gap: space.sm },
  headingSlot: { justifyContent: 'center' },
  heading: { ...type.headline, fontSize: 27, lineHeight: 34, color: fresh.ink, textAlign: 'center' },
  controls: { gap: space.base },
});
