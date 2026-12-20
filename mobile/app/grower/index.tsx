import { Redirect, useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { WebView } from 'react-native-webview';
import { previewAuth } from '../../src/auth/service';
import { useAuthDraft } from '../../src/auth/state';
import { useMarketJourney } from '../../src/market/state';
import { OnboardingHeader } from '../../src/onboarding/OnboardingHeader';
import { useOnboardingPreferences } from '../../src/onboarding/preferences';
import { reviewVariant } from '../../src/profile/benefits';
import { ProfileExperience } from '../../src/profile/ProfileExperience';
import { FirstBidReward } from '../../src/rewards/FirstBidReward';
import { rewardCopy } from '../../src/rewards/reward-copy';
import { Screen } from '../../src/ui/Screen';
import { colors, radius, space } from '../../src/ui/tokens';

const GROWER_URL = process.env.EXPO_PUBLIC_GROWER_URL ?? 'http://localhost:3000/';

export default function GrowerDashboardRoute() {
  const router = useRouter();
  const rawBenefits = useLocalSearchParams<{ benefits?: string }>().benefits;
  const benefits = reviewVariant(rawBenefits) ?? reviewVariant(process.env.EXPO_PUBLIC_SWABHIMAAN_BENEFITS_FIXTURE);
  const { marketReady } = useAuthDraft();
  const { locale, role } = useOnboardingPreferences();
  const { journey, dispatch } = useMarketJourney();
  const [loaded, setLoaded] = useState(false);
  const [showProfile, setShowProfile] = useState(false);
  const [profileOverlay, setProfileOverlay] = useState(false);
  const profileTarget = useRef<View>(null);
  const reward = rewardCopy[locale];

  const dismissReward = useCallback(() => {
    dispatch({ type: 'dismissReward' });
  }, [dispatch]);

  useEffect(() => {
    if (Platform.OS !== 'web') return;
    const onMessage = (event: MessageEvent) => {
      if (event.data?.type === 'open-profile') setShowProfile(true);
    };
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, []);

  if (!previewAuth || !marketReady) return <Redirect href="/" />;
  if (role !== 'grower') return <Redirect href="/market" />;

  return (
    <View style={styles.container} testID="grower-dashboard">
      {showProfile ? (
        <View style={styles.profileSurface}>
          <Screen horizontalPadding={space.xl}>
            <View style={styles.top}>
              <OnboardingHeader locale={locale} backLabel={reward.done} onBack={() => setShowProfile(false)} />
            </View>
            <View style={styles.profileContent} testID="grower-profile-content">
              <ProfileExperience
                openAccountOnEntry={false}
                fixture={benefits}
                onVerify={() => {
                  setShowProfile(false);
                  dispatch({ type: 'beginProfileVerification' });
                  router.push('/setup/business');
                }}
                onOverlayChange={setProfileOverlay}
              />
            </View>
          </Screen>
        </View>
      ) : (
        <>
          {!loaded && (
            <View style={styles.loader} pointerEvents="none">
              <ActivityIndicator size="large" color={colors.primary} />
            </View>
          )}
          {Platform.OS === 'web' ? (
            <iframe
              src={GROWER_URL}
              title="AgriConnect Grower Dashboard"
              onLoad={() => setLoaded(true)}
              style={{
                ...iframeStyle,
                opacity: loaded ? 1 : 0,
                transition: 'opacity 180ms ease-out',
              }}
            />
          ) : (
            <WebView
              source={{ uri: GROWER_URL }}
              style={styles.webview}
              onLoadEnd={() => setLoaded(true)}
            />
          )}
          {!profileOverlay && (
            <Pressable
              ref={profileTarget}
              testID="grower-profile"
              accessibilityRole="button"
              accessibilityLabel={reward.profile}
              onPress={() => setShowProfile(true)}
              style={({ pressed }) => [styles.voucherPill, pressed && styles.pressed]}
            >
              <Text style={styles.voucherEmoji} aria-hidden>👤</Text>
            </Pressable>
          )}
        </>
      )}
      <FirstBidReward
        visible={journey.showReward}
        locale={locale}
        onDismiss={dismissReward}
        profileTarget={profileTarget}
      />
    </View>
  );
}

const iframeStyle: React.CSSProperties = {
  width: '100%',
  height: '100%',
  border: 'none',
  display: 'block',
  backgroundColor: colors.canvas,
};

const styles = StyleSheet.create({
  container: { flex: 1, width: '100%', height: '100%', backgroundColor: colors.canvas },
  webview: { flex: 1, backgroundColor: colors.canvas },
  loader: {
    ...StyleSheet.absoluteFillObject,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.canvas,
    zIndex: 1,
  },
  voucherPill: {
    position: 'absolute',
    top: 9,
    right: 112,
    width: 34,
    height: 34,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.canvas,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 5,
  },
  voucherEmoji: { fontSize: 16, lineHeight: 20 },
  pressed: { backgroundColor: colors.primarySoft },
  profileSurface: { flex: 1, backgroundColor: colors.canvas },
  top: { marginTop: 22, paddingBottom: 16, borderBottomWidth: 1, borderColor: colors.border, justifyContent: 'center', minHeight: 56 },
  profileContent: { paddingTop: 28, paddingBottom: 30 },
});
