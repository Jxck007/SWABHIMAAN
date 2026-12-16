import { Redirect, useRouter } from 'expo-router';
import { useAuthDraft } from '../src/auth/state';
import { WelcomeScreen } from '../src/screens/WelcomeScreen';

export default function WelcomeRoute() {
  const router = useRouter();
  const { marketReady } = useAuthDraft();
  if (marketReady) return <Redirect href="/market" />;
  return <WelcomeScreen onStart={() => router.navigate('/onboarding/language')} onSignIn={() => router.navigate('/auth/mobile')} />;
}
