import { Redirect, useRouter } from 'expo-router';
import { useAuthDraft } from '../src/auth/state';
import { useOnboardingPreferences } from '../src/onboarding/preferences';
import { WelcomeScreen } from '../src/screens/WelcomeScreen';

export default function WelcomeRoute() {
  const router = useRouter();
  const { marketReady } = useAuthDraft();
  const { activeMode } = useOnboardingPreferences();
  if (marketReady) return <Redirect href={activeMode === 'grower' ? '/grower' : '/market'} />;
  return <WelcomeScreen onStart={() => router.navigate('/onboarding/language')} onSignIn={() => router.navigate('/auth/mobile')} />;
}
