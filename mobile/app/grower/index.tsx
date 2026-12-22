import { Redirect, useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { WebView } from 'react-native-webview';
import { previewAuth } from '../../src/auth/service';
import { useAuthDraft } from '../../src/auth/state';
import { useMarketJourney } from '../../src/market/state';
import {
  clearPendingBuyerBidActions,
  clearPendingBuyerBids,
  GROWER_URL,
  loadPendingBuyerBidActions,
  loadPendingBuyerBids,
  saveGrowerBidStatuses,
  saveGrowerListings,
  type SyncedGrowerBidStatus,
  type SyncedGrowerListing,
} from '../../src/market/grower-sync';
import { OnboardingHeader } from '../../src/onboarding/OnboardingHeader';
import { useOnboardingPreferences } from '../../src/onboarding/preferences';
import { reviewVariant } from '../../src/profile/benefits';
import { ProfileExperience } from '../../src/profile/ProfileExperience';
import { FirstBidReward } from '../../src/rewards/FirstBidReward';
import { useRegistrationRewardGate } from '../../src/rewards/useRegistrationRewardGate';
import { useIsFocused } from '@react-navigation/native';
import { rewardCopy } from '../../src/rewards/reward-copy';
import { colors, radius, space } from '../../src/ui/tokens';

export default function GrowerDashboardRoute() {
  const router = useRouter();
  const rawBenefits = useLocalSearchParams<{ benefits?: string }>().benefits;
  const benefits = reviewVariant(rawBenefits) ?? reviewVariant(process.env.EXPO_PUBLIC_SWABHIMAAN_BENEFITS_FIXTURE);
  const { marketReady } = useAuthDraft();
  const { locale, role, setRole } = useOnboardingPreferences();
  const { journey, dispatch } = useMarketJourney();
  const rewardRouteFocused = useIsFocused();
  useRegistrationRewardGate(previewAuth && marketReady && role === 'grower');
  const [loaded, setLoaded] = useState(false);
  const [showProfile, setShowProfile] = useState(false);
  const [profileOverlay, setProfileOverlay] = useState(false);
  const profileTarget = useRef<View>(null);
  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  const reward = rewardCopy[locale];

  const dismissReward = useCallback(() => {
    dispatch({ type: 'dismissReward' });
  }, [dispatch]);

  const flushBuyerBids = useCallback(async () => {
    if (Platform.OS !== 'web' || !iframeRef.current?.contentWindow) return;
    const savedName = journey.accountName?.trim() || journey.businessProfile?.name?.trim();
    const savedCity = journey.businessProfile?.location.address.city?.trim();
    if (savedName || savedCity) {
      iframeRef.current.contentWindow.postMessage(
        {
          type: 'agriconnect:profile-sync',
          farmName: savedName,
          location: savedCity,
        },
        '*'
      );
    }
    const [pending, pendingActions] = await Promise.all([
      loadPendingBuyerBids(),
      loadPendingBuyerBidActions(),
    ]);
    if (pending.length > 0) {
      iframeRef.current.contentWindow.postMessage(
        { type: 'agriconnect:buyer-bids', bids: pending },
        '*'
      );
    }
    if (pendingActions.length > 0) {
      iframeRef.current.contentWindow.postMessage(
        { type: 'agriconnect:buyer-bid-actions', actions: pendingActions },
        '*'
      );
    }
  }, [journey.accountName, journey.businessProfile]);

  useEffect(() => {
    void flushBuyerBids();
  }, [flushBuyerBids]);

  useEffect(() => {
    if (Platform.OS !== 'web') return;
    const onMessage = (event: MessageEvent) => {
      if (event.data?.type === 'open-profile') setShowProfile(true);
      if (event.data?.type === 'switch-role' && event.data?.role === 'buyer') {
        setRole('buyer');
      }
      if (event.data?.type === 'agriconnect:sync' && Array.isArray(event.data.listings)) {
        void saveGrowerListings(event.data.listings as SyncedGrowerListing[]);
        if (Array.isArray(event.data.bids)) {
          void saveGrowerBidStatuses(event.data.bids as SyncedGrowerBidStatus[]);
        }
      }
      if (event.data?.type === 'agriconnect:buyer-bids-ack' && Array.isArray(event.data.ids)) {
        void clearPendingBuyerBids(event.data.ids as string[]);
      }
      if (event.data?.type === 'agriconnect:buyer-bid-actions-ack' && Array.isArray(event.data.ids)) {
        void clearPendingBuyerBidActions(event.data.ids as string[]);
      }
    };
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, [setRole]);

  if (!previewAuth || !marketReady) return <Redirect href="/" />;
  if (role !== 'grower') return <Redirect href="/market" />;

  return (
    <View style={styles.container} testID="grower-dashboard">
      {showProfile ? (
        <SafeAreaView style={styles.profileSurface}>
          <View style={styles.profileTopBar}>
            <View style={styles.profileTopInner}>
              <OnboardingHeader locale={locale} backLabel={reward.done} onBack={() => setShowProfile(false)} />
            </View>
          </View>
          <ScrollView style={styles.profileScroll} contentContainerStyle={styles.profileScrollContent} keyboardShouldPersistTaps="handled">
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
          </ScrollView>
        </SafeAreaView>
      ) : (
        <>
          {!loaded && (
            <View style={styles.loader} pointerEvents="none">
              <ActivityIndicator size="large" color={colors.primary} />
            </View>
          )}
          {Platform.OS === 'web' ? (
            <iframe
              ref={iframeRef}
              src={GROWER_URL}
              title="SWABHIMAAN Grower Dashboard"
              onLoad={() => {
                setLoaded(true);
                void flushBuyerBids();
              }}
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
              style={styles.voucherPill}
            />
          )}
        </>
      )}
      <FirstBidReward
        visible={rewardRouteFocused && marketReady && journey.businessVerified && journey.aadhaarIdentityConfirmed === true && journey.showReward}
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
    top: 10,
    right: 16,
    width: 36,
    height: 36,
    borderRadius: radius.pill,
    zIndex: 5,
  },
  profileSurface: { flex: 1, backgroundColor: '#edfdf3' },
  profileTopBar: {
    width: '100%',
    backgroundColor: 'rgba(255,255,255,0.95)',
    borderBottomWidth: 1,
    borderColor: '#dcece2',
    paddingVertical: 10,
    paddingHorizontal: space.base,
  },
  profileTopInner: {
    width: '100%',
    maxWidth: 1152,
    alignSelf: 'center',
  },
  profileScroll: { flex: 1 },
  profileScrollContent: { flexGrow: 1, paddingBottom: 48 },
  profileContent: {
    width: '100%',
    maxWidth: 1152,
    alignSelf: 'center',
    paddingHorizontal: space.base,
    paddingTop: space.lg,
  },
});
