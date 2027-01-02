import { useThemedStyles } from '../ui/theme';
import type { ThemeColors } from '../ui/tokens';
import { type PropsWithChildren, type ReactNode } from 'react';
import { Platform, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import Animated from 'react-native-reanimated';
import type { MascotEvent } from '../brand/mascot-types';
import { useFreshArrival } from './FreshArrival';
import { OnboardingLayout } from '../ui/OnboardingLayout';
import { space, type } from '../ui/tokens';
import { freshOf } from './fresh-theme';
import { languageFonts, type Locale } from './copy';
import { MascotDialogue } from './MascotDialogue';
import { onboardingDialogueSamples } from './dialogueCopy';
import { type ProgressFlow } from './StepProgress';
import { FreshChrome } from './FreshChrome';
import { FreshHeroSlot,useFreshScene } from './FreshSceneHost';
import { MascotGuide } from '../brand/MascotGuide';
import { anchoredMascot } from './anchoredMascot';
import { useIsFocused } from '@react-navigation/native';

export type ShellProps = PropsWithChildren<{
  locale: Locale; title: string; dialogue?: string; backLabel: string; onBack: () => void;
  footer: ReactNode; flow?: ProgressFlow; completed: number; event?: MascotEvent; revision?: number;
  webHeight?: number; compact?: boolean; auth?: boolean; hero?: ReactNode;
}>;

export function OnboardingShell({ children, locale, title, dialogue, backLabel, onBack, footer,
  flow = 'onboarding', completed, event, revision, webHeight, compact = false, auth = false, hero }: ShellProps) {
  const styles = useThemedStyles(createStyles);

  const { fontScale, height } = useWindowDimensions();
  const short = height < 650;
  const fonts = languageFonts(locale);
  const arrive=useFreshArrival(completed+1);
  const focused=useIsFocused(),stage=useFreshScene().height;
  return <OnboardingLayout freshTone footer={footer} webHeight={webHeight} compactKeyboard={compact}
    headerChrome={<FreshChrome locale={locale} backLabel={backLabel} onBack={onBack} flow={flow} completed={completed} compact={compact}/>}
    heroChrome={!compact&&<FreshHeroSlot>{hero ?? <MascotGuide size={Math.floor(stage*.86)} source={focused?anchoredMascot:undefined} event={event} eventRevision={revision}/>}</FreshHeroSlot>}>
    <View style={[styles.content, (compact || short) && styles.compact, compact && styles.keyboardContent]} {...(Platform.OS === 'web' ? { lang: locale } : {})}>
      <View style={[styles.headingSlot, !compact && !short && { minHeight: 36 * fontScale }]}>
        <Text accessibilityRole="header" accessibilityLanguage={locale} style={[styles.heading, short && styles.headingCompact, { fontFamily: fonts.strong }]}>{title}</Text>
      </View>
      {dialogue && <MascotDialogue freshTone textOnly locale={locale} text={dialogue} auth={auth} event={event} compact={compact} dense={short}
        availableHeight={webHeight} revision={revision} samples={onboardingDialogueSamples} />}
      <Animated.View testID="fresh-step-content" style={[styles.controls, short && styles.controlsCompact, arrive]}>{children}</Animated.View>
    </View>
  </OnboardingLayout>;
}
const createStyles = (colors: ThemeColors) => {
  const fresh = freshOf(colors);
  return StyleSheet.create({
  content: { paddingTop: space.lg, gap: space.base },
  compact: { paddingTop: space.xs, gap: space.xs },
  keyboardContent: { paddingBottom: space.sm },
  headingSlot: { justifyContent: 'center' },
  heading: { ...type.headline, fontSize: 27, lineHeight: 34, color: fresh.ink, textAlign: 'center' },
  headingCompact: { fontSize: 23, lineHeight: 29 },
  controls: { gap: space.base },
  controlsCompact: { gap: space.sm },
});
};
