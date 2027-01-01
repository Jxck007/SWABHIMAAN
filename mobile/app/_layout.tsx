import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import { DarkTheme, DefaultTheme, ThemeProvider } from '@react-navigation/native';
import * as SystemUI from 'expo-system-ui';
import * as NavigationBar from 'expo-navigation-bar';
import { Platform, View } from 'react-native';
import { useEffect, useMemo } from 'react';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider, initialWindowMetrics } from 'react-native-safe-area-context';
import { OnboardingPreferences, useOnboardingPreferences } from '../src/onboarding/preferences';
import { MarketJourneyProvider } from '../src/market/state';
import { AuthDraftProvider, useAuthDraft } from '../src/auth/state';
import { StepProgressProvider } from '../src/onboarding/StepProgress';
import { AppearanceProvider, LightScope, useTheme } from '../src/ui/theme';
import { LaunchGate } from '../src/launch/LaunchGate';
import { useReducedMotion } from '../src/ui/useReducedMotion';
import { FreshSceneHost } from '../src/onboarding/FreshSceneHost';

const fonts = {
  Manrope700: require('../assets/Manrope700.ttf'),
  // Only for coin balances: the approved wallet card prints its number in a serif.
  SourceSerif700: require('../assets/SourceSerif700.ttf'),
  NotoSans400: require('../assets/NotoSans400.ttf'),
  NotoTamil400: require('../assets/NotoSansTamil-Regular.ttf'),
  NotoTamil700: require('../assets/NotoSansTamil-Bold.ttf'),
  NotoDevanagari400: require('../assets/NotoSansDevanagari-Regular.ttf'),
  NotoDevanagari700: require('../assets/NotoSansDevanagari-Bold.ttf'),
  NotoSans600: require('../assets/NotoSans600.ttf'),
};

function AppRoutes({reduced}:{reduced:boolean}){
  const {marketReady}=useAuthDraft();
  return <LightScope enabled={!marketReady}><Routes reduced={reduced}/></LightScope>;
}

function Routes({reduced}:{reduced:boolean}){
  const {marketReady,authReady}=useAuthDraft();
  const {preferencesReady}=useOnboardingPreferences();
  const { scheme, colors } = useTheme();
  const theme = useMemo(() => {
    const base = scheme === 'dark' ? DarkTheme : DefaultTheme;
    return { ...base, colors: {
      ...base.colors, background: colors.canvas, card: colors.surface,
      text: colors.text, border: colors.border, primary: colors.primary,
    } };
  }, [scheme, colors]);
  useEffect(() => {
    if (Platform.OS !== 'web') void SystemUI.setBackgroundColorAsync(colors.canvas).catch(() => {});
    if (Platform.OS === 'android') {
      NavigationBar.setStyle(scheme === 'dark' ? 'light' : 'dark');
      void NavigationBar.setBackgroundColorAsync(colors.canvas).catch(() => {});
    }
  }, [colors.canvas, scheme]);
  const freshTheme=useMemo(()=>({...theme,colors:{...theme.colors,background:'transparent'}}),[theme]);
  if(!authReady || (marketReady && !preferencesReady)) return null;
  return <ThemeProvider value={marketReady?theme:freshTheme}><View style={{ flex: 1, backgroundColor: marketReady ? colors.canvas : undefined }}><StatusBar style={scheme === 'dark' ? 'light' : 'dark'} /><FreshSceneHost enabled={!marketReady}><Stack screenOptions={{ headerShown:false, animation:reduced||!marketReady?'none':'default', contentStyle:{backgroundColor:marketReady?colors.canvas:'transparent'} }}>
    <Stack.Protected guard={!marketReady}>
      <Stack.Screen name="index" />
      <Stack.Screen name="onboarding/language" options={{animation:'none'}} />
      <Stack.Screen name="onboarding/trading-preference" options={{animation:'none'}} />
      <Stack.Screen name="auth/mobile" />
      <Stack.Screen name="auth/otp" />
    </Stack.Protected>
    <Stack.Protected guard={marketReady}>
      <Stack.Screen name="market/index" />
      <Stack.Screen name="grower/index" />
      <Stack.Screen name="setup/business" />
      <Stack.Screen name="setup/verify-business" />
      <Stack.Screen name="setup/aadhaar" />
    </Stack.Protected>
  </Stack></FreshSceneHost></View></ThemeProvider>;
}

export default function RootLayout() {
  // Render immediately with system fallbacks if local fonts are unavailable.
  useFonts(fonts);
  const reduced = useReducedMotion();
  return (
    <SafeAreaProvider initialMetrics={initialWindowMetrics}>
      <AppearanceProvider><OnboardingPreferences><AuthDraftProvider><MarketJourneyProvider><StepProgressProvider><LaunchGate>
        <AppRoutes reduced={reduced}/>
      </LaunchGate></StepProgressProvider></MarketJourneyProvider></AuthDraftProvider></OnboardingPreferences></AppearanceProvider>
    </SafeAreaProvider>
  );
}
