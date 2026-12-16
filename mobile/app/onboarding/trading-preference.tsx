import { useRouter } from 'expo-router';
import { TradingPreferenceScreen } from '../../src/screens/TradingPreferenceScreen';

export default function TradingPreferenceRoute() {
  const router = useRouter();
  return <TradingPreferenceScreen onBack={() => router.dismissTo('/onboarding/language')}
    onContinue={() => router.navigate({ pathname: '/auth/mobile', params: { entry: 'trade' } })} />;
}
