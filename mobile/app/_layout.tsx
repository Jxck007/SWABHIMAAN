import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider, initialWindowMetrics } from 'react-native-safe-area-context';
import { OnboardingPreferences } from '../src/onboarding/preferences';
import { MarketJourneyProvider } from '../src/market/state';
import { AuthDraftProvider } from '../src/auth/state';
import { StepProgressProvider } from '../src/onboarding/StepProgress';
import { colors } from '../src/ui/tokens';
import { LaunchGate } from '../src/launch/LaunchGate';
import { useReducedMotion } from '../src/ui/useReducedMotion';

const fonts = {
  Manrope700: require('../assets/Manrope700.ttf'),
  NotoSans400: require('../assets/NotoSans400.ttf'),
  NotoTamil400: require('../assets/NotoSansTamil-Regular.ttf'),
  NotoTamil700: require('../assets/NotoSansTamil-Bold.ttf'),
  NotoDevanagari400: require('../assets/NotoSansDevanagari-Regular.ttf'),
  NotoDevanagari700: require('../assets/NotoSansDevanagari-Bold.ttf'),
  NotoSans600: require('../assets/NotoSans600.ttf'),
};

export default function RootLayout() {
  // Render immediately with system fallbacks if local fonts are unavailable.
  useFonts(fonts);
  const reduced = useReducedMotion();
  return (
    <SafeAreaProvider initialMetrics={initialWindowMetrics}>
      <StatusBar style="dark" />
      <OnboardingPreferences><AuthDraftProvider><MarketJourneyProvider><StepProgressProvider><LaunchGate>
        <Stack screenOptions={{ headerShown: false, animation: reduced ? 'none' : 'default', contentStyle: { backgroundColor: colors.canvas } }}>
          <Stack.Screen name="onboarding/language" options={{ animation: reduced ? 'none' : 'fade' }} />
          <Stack.Screen name="onboarding/trading-preference" options={{ animation: reduced ? 'none' : 'fade' }} />
        </Stack>
      </LaunchGate></StepProgressProvider></MarketJourneyProvider></AuthDraftProvider></OnboardingPreferences>
    </SafeAreaProvider>
  );
}
