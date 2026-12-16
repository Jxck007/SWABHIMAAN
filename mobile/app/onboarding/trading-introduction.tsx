import { useRouter } from 'expo-router';
import { DevelopmentScreen } from '../../src/screens/DevelopmentScreen';
import { languageFonts, onboardingCopy } from '../../src/onboarding/copy';
import { useOnboardingPreferences } from '../../src/onboarding/preferences';

export default function TradingIntroductionRoute() {
  const router = useRouter();
  const { locale } = useOnboardingPreferences();
  const copy = onboardingCopy[locale];
  return <DevelopmentScreen title={copy.introduction} message={copy.next} badge={copy.placeholder}
    headingFont={languageFonts(locale).strong} bodyFont={languageFonts(locale).regular}
    backLabel={copy.backTrading} onBack={() => router.dismissTo('/onboarding/trading-preference')} />;
}
