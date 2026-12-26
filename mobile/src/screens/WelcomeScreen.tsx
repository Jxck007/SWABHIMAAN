import { useIsFocused } from '@react-navigation/native';
import { useEffect, useState } from 'react';
import { Platform, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { BrandWordmark } from '../brand/BrandWordmark';
import { useWelcomeVisible } from '../launch/visibility';
import { MascotGuide } from '../brand/MascotGuide';
import { useOnboardingPreferences } from '../onboarding/preferences';
import { languageFonts } from '../onboarding/copy';
import { welcomeCopy } from '../brand/copy';
import { OnboardingFooter } from '../ui/OnboardingFooter';
import { OnboardingLayout } from '../ui/OnboardingLayout';
import { PrimaryButton } from '../ui/PrimaryButton';
import { SecondaryButton } from '../ui/SecondaryButton';
import { space, type } from '../ui/tokens';
import { fresh } from '../onboarding/fresh-theme';
import { HarvestLandscape } from '../onboarding/FreshScene';

const welcomeMotion = require('../../assets/mascot/onboarding-player.json');
let playedThisLaunch = false;

type Props = { onStart: () => void; onSignIn: () => void };

export function WelcomeScreen({ onStart, onSignIn }: Props) {
  const {locale}=useOnboardingPreferences();
  const copy=locale==='ta'?{...welcomeCopy,heading:'ஒன்றாக வளர்வோம்.',description:'விவசாயிகளையும் வாங்குபவர்களையும் இணைக்கிறோம்.',start:'தொடங்குங்கள்',signIn:'உள்நுழைக'}:locale==='hi'?{...welcomeCopy,heading:'मिलकर आगे बढ़ें।',description:'उत्पादकों और खरीदारों को जोड़ते हैं।',start:'शुरू करें',signIn:'साइन इन'}:welcomeCopy;
  const fonts=languageFonts(locale);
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
    <OnboardingLayout freshTone footer={
      <OnboardingFooter>
        <PrimaryButton freshTone label={copy.start} accessibilityLanguage={locale} labelFontFamily={fonts.strong} onPress={onStart} arrow />
        <SecondaryButton freshTone label={copy.signIn} accessibilityLanguage={locale} labelFontFamily={fonts.strong} onPress={onSignIn} />
      </OnboardingFooter>
    }>
      <View style={[styles.content, compact && styles.compact]}>
        <BrandWordmark testID="welcome-brand" />

        <View style={[styles.scene,{height:stage}]}>
          <HarvestLandscape height={Math.round(stage*.62)}/>
          <View style={styles.figure}><MascotGuide size={stage} source={visible&&focused&&cue?welcomeMotion:undefined} event={cue} /></View>
        </View>

        <View style={styles.intro}>
          <Text accessibilityRole="header" style={[styles.title, compact && styles.titleCompact,{fontFamily:fonts.strong}]}>{copy.heading}</Text>
          <Text style={[styles.description,{fontFamily:fonts.regular}]}>{copy.description}</Text>
        </View>

      </View>
    </OnboardingLayout>
  );
}

const styles = StyleSheet.create({
  content: { flexGrow:1,paddingTop: space.xl, gap: space.lg },
  compact: { paddingTop: space.lg, gap: space.md },
  scene:{position:'relative',marginHorizontal:-space.xl,marginTop:'auto',overflow:'hidden',borderBottomLeftRadius:26,borderBottomRightRadius:26,justifyContent:'center'},
  figure: { alignItems: 'center' },
  intro: { alignItems: 'center', gap: space.sm,marginBottom:'auto' },
  title: { ...type.display, color: fresh.ink, maxWidth: 360, textAlign: 'center' },
  titleCompact: { ...type.headline },
  description: { ...type.body, color: fresh.muted, textAlign: 'center' },
});
