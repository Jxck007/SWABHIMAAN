import { useIsFocused } from '@react-navigation/native';
import { useEffect, useState } from 'react';
import { Platform, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { BrandWordmark } from '../brand/BrandWordmark';
import { useWelcomeVisible } from '../launch/visibility';
import { MascotGuide } from '../brand/MascotGuide';
import { welcomeCopy as copy } from '../brand/copy';
import { OnboardingFooter } from '../ui/OnboardingFooter';
import { OnboardingLayout } from '../ui/OnboardingLayout';
import { PrimaryButton } from '../ui/PrimaryButton';
import { SecondaryButton } from '../ui/SecondaryButton';
import { colors, space, type } from '../ui/tokens';

const welcomeMotion = require('../../assets/mascot/onboarding-player.json');
let playedThisLaunch = false;

type Props = { onStart: () => void; onSignIn: () => void };

export function WelcomeScreen({ onStart, onSignIn }: Props) {
  const visible = useWelcomeVisible();
  const focused = useIsFocused();
  const [cue, setCue] = useState<'welcomeMount' | 'idle' | undefined>();
  useEffect(() => {
    if (!visible || !focused) { setCue(undefined); return; }
    setCue(playedThisLaunch ? 'idle' : 'welcomeMount');
    playedThisLaunch = true;
  }, [visible, focused]);
  const dimensions = useWindowDimensions();
  // Use identical dimensions on the static render and first hydration render.
  const [hydrated, setHydrated] = useState(Platform.OS !== 'web');
  useEffect(() => setHydrated(true), []);
  const { width, height, fontScale } = hydrated && dimensions.width
    ? dimensions
    : { width: 390, height: 844, fontScale: 1 };
  const compact = height < 740 || width < 355 || fontScale > 1.25;
  // The square stage keeps motion space reserved without an extra backdrop.
  const stage = Math.floor(Math.min(width - 2 * space.xl, width * 0.8, height * (height < 620 ? 0.305 : compact ? 0.38 : 0.42), compact ? 260 : 328));
  return (
    <OnboardingLayout footer={
      <OnboardingFooter>
        <PrimaryButton label={copy.start} onPress={onStart} arrow />
        <SecondaryButton label={copy.signIn} onPress={onSignIn} />
      </OnboardingFooter>
    }>
      <View style={[styles.content, compact && styles.compact]}>
        <BrandWordmark testID="welcome-brand" />

        <View style={styles.figure}>
          <MascotGuide size={stage} source={visible&&focused&&cue?welcomeMotion:undefined} event={cue} />
        </View>

        <View style={styles.intro}>
          <Text accessibilityRole="header" style={[styles.title, compact && styles.titleCompact]}>{copy.heading}</Text>
          <Text style={styles.description}>{copy.description}</Text>
        </View>

      </View>
    </OnboardingLayout>
  );
}

const styles = StyleSheet.create({
  content: { paddingTop: space.xxl, gap: space.lg },
  compact: { paddingTop: space.xl, gap: space.md },
  figure: { alignItems: 'center' },
  intro: { alignItems: 'center', gap: space.sm },
  title: { ...type.display, color: colors.text, maxWidth: 360, textAlign: 'center' },
  titleCompact: { ...type.headline },
  description: { ...type.body, color: colors.secondary, textAlign: 'center' },
});
