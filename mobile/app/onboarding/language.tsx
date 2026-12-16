import { useRouter } from 'expo-router';
import { LanguageScreen } from '../../src/screens/LanguageScreen';

export default function LanguageRoute() {
  const router = useRouter();
  return <LanguageScreen onBack={() => router.dismissTo('/')} onContinue={() => router.navigate('/onboarding/trading-preference')} />;
}
