import { useThemedStyles } from '../ui/theme';
import type { ThemeColors } from '../ui/tokens';
import { useEffect, useState } from 'react';
import { useIsFocused } from '@react-navigation/native';
import { anchoredMascot } from '../onboarding/anchoredMascot';
import { Platform, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import Animated from 'react-native-reanimated';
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
import { freshOf } from '../onboarding/fresh-theme';
import { FreshHeroSlot,useFreshScene } from '../onboarding/FreshSceneHost';
import { FreshChrome } from '../onboarding/FreshChrome';

import { useFreshArrival } from '../onboarding/FreshArrival';

let greetedThisLaunch=false;
type Props = { onStart: () => void; onSignIn: () => void };

export function WelcomeScreen({ onStart, onSignIn }: Props) {
  const styles = useThemedStyles(createStyles);

  const {locale}=useOnboardingPreferences();
  const copy=locale==='ta'?{...welcomeCopy,heading:'ஒன்றாக வளர்வோம்.',description:'விவசாயிகளையும் வாங்குபவர்களையும் இணைக்கிறோம்.',start:'தொடங்குங்கள்',signIn:'உள்நுழைக'}:locale==='hi'?{...welcomeCopy,heading:'मिलकर आगे बढ़ें।',description:'उत्पादकों और खरीदारों को जोड़ते हैं।',start:'शुरू करें',signIn:'साइन इन'}:welcomeCopy;
  const fonts=languageFonts(locale);
  const visible = useWelcomeVisible();
  const focused=useIsFocused();
  const [cue,setCue]=useState<'helpTap'|'idle'>('idle');
  useEffect(()=>{if(visible&&focused){setCue(greetedThisLaunch?'idle':'helpTap');greetedThisLaunch=true;}},[visible,focused]);
  const arrive=useFreshArrival(0);
  const dimensions = useWindowDimensions();
  // Use identical dimensions on the static render and first hydration render.
  const [hydrated, setHydrated] = useState(Platform.OS !== 'web');
  useEffect(() => setHydrated(true), []);
  const { width, height, fontScale } = hydrated && dimensions.width
    ? dimensions
    : { width: 390, height: 844, fontScale: 1 };
  const compact = height < 740 || width < 355 || fontScale > 1.25;
  // The square stage keeps motion space reserved without an extra backdrop.
  const stage=useFreshScene().height;
  return (
    <OnboardingLayout freshTone headerChrome={<FreshChrome locale={locale}/>} heroChrome={<FreshHeroSlot><MascotGuide size={Math.floor(stage*.98)} source={visible&&focused?anchoredMascot:undefined} event={cue}/></FreshHeroSlot>} footer={
      <OnboardingFooter>
        <SecondaryButton freshTone label={copy.signIn} accessibilityLanguage={locale} labelFontFamily={fonts.strong} onPress={onSignIn} />
        <PrimaryButton freshTone label={copy.start} accessibilityLanguage={locale} labelFontFamily={fonts.strong} onPress={onStart} arrow />
      </OnboardingFooter>
    }>
      <View style={[styles.content, compact && styles.compact]}>
        <Animated.View testID="fresh-welcome-intro" style={[styles.intro,arrive]}>
          <Text accessibilityRole="header" style={[styles.title, compact && styles.titleCompact,{fontFamily:fonts.strong}]}>{copy.heading}</Text>
          <Text style={[styles.description,{fontFamily:fonts.regular}]}>{copy.description}</Text>
        </Animated.View>

      </View>
    </OnboardingLayout>
  );
}

const createStyles = (colors: ThemeColors) => {
  const fresh = freshOf(colors);
  return StyleSheet.create({
  content: { flexGrow:1,paddingTop: space.xl, gap: space.lg,justifyContent:'center' },
  compact: { paddingTop: space.lg, gap: space.md },
  intro: { alignItems: 'center', gap: space.sm },
  title: { ...type.display, color: fresh.ink, maxWidth: 360, textAlign: 'center' },
  titleCompact: { ...type.headline },
  description: { ...type.body, color: fresh.muted, textAlign: 'center' },
});
};
