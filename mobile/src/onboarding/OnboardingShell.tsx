import { type ThemeColors, space } from '../ui/tokens';
import { useThemedStyles } from '../ui/theme';
import { type PropsWithChildren, type ReactNode } from 'react';
import { Platform, StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated from 'react-native-reanimated';
import type { MascotEvent } from '../brand/mascot-types';
import { useFreshArrival } from './FreshArrival';
import { OnboardingLayout } from '../ui/OnboardingLayout';
import { AppText } from '../ui/AppText';
import { fresh } from './fresh-theme';
import { type Locale } from './copy';
import { MascotDialogue } from './MascotDialogue';
import { onboardingDialogueSamples } from './dialogueCopy';
import { type ProgressFlow } from './StepProgress';
import { FreshChrome } from './FreshChrome';

export type ShellProps = PropsWithChildren<{
  locale: Locale; title: string; dialogue?: string; backLabel: string; onBack: () => void;
  footer: ReactNode; flow?: ProgressFlow; completed: number; event?: MascotEvent; revision?: number;
  webHeight?: number; compact?: boolean; auth?: boolean;
  /** Custom mascot pose for this step, drawn at the fixed step size beside the speech bubble. */
  hero?: (size: number) => ReactNode;
}>;

export function OnboardingShell({ children, locale, title, dialogue, backLabel, onBack, footer,
  flow = 'onboarding', completed, event, revision, webHeight, compact = false, auth = false, hero }: ShellProps) {
  const styles = useThemedStyles(createStyles);
  const { height } = useWindowDimensions();
  const short = height < 650;
  const arrive=useFreshArrival(completed+1);
  // Plain cream page: a small mascot with a speech bubble replaces the 220 px farm scene.
  return <OnboardingLayout freshTone footer={footer} webHeight={webHeight} compactKeyboard={compact}
    headerChrome={<FreshChrome locale={locale} backLabel={backLabel} onBack={onBack} flow={flow} completed={completed} compact={compact}/>}>
    <View style={[styles.content, (compact || short) && styles.compact, compact && styles.keyboardContent]} {...(Platform.OS === 'web' ? { lang: locale } : {})}>
      {dialogue && <MascotDialogue freshTone locale={locale} text={dialogue} auth={auth} event={event} compact={compact} dense={short}
        availableHeight={webHeight} revision={revision} samples={onboardingDialogueSamples} art={hero} />}
      <View style={styles.headingSlot}>
        <AppText variant="headline" accessibilityRole="header" locale={locale} style={styles.heading}>{title}</AppText>
      </View>
      <Animated.View testID="fresh-step-content" style={[styles.controls, short && styles.controlsCompact, arrive]}>{children}</Animated.View>
    </View>
  </OnboardingLayout>;
}
const createStyles = (colors: ThemeColors) => StyleSheet.create({
  content: { paddingTop: space.base, gap: space.lg },
  compact: { paddingTop: space.xs, gap: space.xs },
  keyboardContent: { paddingBottom: space.sm },
  headingSlot: { justifyContent: 'center' },
  heading: { color: fresh.ink },
  controls: { gap: space.base },
  controlsCompact: { gap: space.sm },
});
