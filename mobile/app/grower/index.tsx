import { Redirect, useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  BackHandler,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { WebView } from 'react-native-webview';
import { previewAuth } from '../../src/auth/service';
import { useAuthDraft } from '../../src/auth/state';
import { useMarketJourney } from '../../src/market/state';
import {
  clearPendingBuyerBidActions,
  clearPendingBuyerBids,
  GROWER_ORIGIN,
  GROWER_URL,
  isTrustedGrowerMessage,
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
  const { locale, role, setRole, setLocale } = useOnboardingPreferences();
  const { journey, dispatch } = useMarketJourney();
  const rewardRouteFocused = useIsFocused();
  useRegistrationRewardGate(previewAuth && marketReady && role === 'grower');
  const [loaded, setLoaded] = useState(false);
  const [showProfile, setShowProfile] = useState(false);
  const [profileOverlay, setProfileOverlay] = useState(false);
  const profileTarget = useRef<View>(null);
  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  const webViewRef = useRef<WebView | null>(null);
  const webViewCanGoBack = useRef(false);
  const webViewNotificationsOpen = useRef(false);
  const reward = rewardCopy[locale];

  useEffect(() => {
    if (Platform.OS !== 'android') return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (showProfile) {
        if (profileOverlay) return false;
        setShowProfile(false);
        return true;
      }
      if (webViewNotificationsOpen.current && webViewRef.current) {
        webViewRef.current.injectJavaScript("window.postMessage({type:'agriconnect:close-notification-sheet'},window.location.origin);true;");
        return true;
      }
      if (webViewCanGoBack.current && webViewRef.current) {
        webViewRef.current.goBack();
        return true;
      }
      return false;
    });
    return () => sub.remove();
  }, [showProfile, profileOverlay]);

  const dismissReward = useCallback(() => {
    dispatch({ type: 'dismissReward' });
  }, [dispatch]);

  // Seed locale in the iframe URL and replay it once the embedded React app announces readiness.
  // This display-only message carries no profile or account information.
  const localizedFrameUrl = (() => {
    try {
      const url = new URL(GROWER_URL);
      url.searchParams.set('locale', locale);
      return url.toString();
    } catch { return GROWER_URL; }
  })();

  const sendGrowerLocale = useCallback(() => {
    const payload = { type: 'agriconnect:locale', locale };
    if (Platform.OS === 'web') {
      if (iframeRef.current?.contentWindow && GROWER_ORIGIN) {
        iframeRef.current.contentWindow.postMessage(payload, GROWER_ORIGIN);
      }
    } else {
      webViewRef.current?.injectJavaScript(`window.postMessage(${JSON.stringify(payload)}, window.location.origin);true;`);
    }
  }, [locale]);

  const handleGrowerBridgePayload = useCallback(
    (data: Record<string, unknown> | null | undefined) => {
      if (!data || typeof data !== 'object') return;
      if (data.type === 'agriconnect:locale-ready') sendGrowerLocale();
      if (data.type === 'agriconnect:locale-change' && (data.locale === 'en' || data.locale === 'ta' || data.locale === 'hi')) setLocale(data.locale);
      if (data.type === 'open-profile') setShowProfile(true);
      if (data.type === 'switch-role' && data.role === 'buyer') {
        setRole('buyer');
      }
      if (data.type === 'agriconnect:sync' && Array.isArray(data.listings)) {
        void saveGrowerListings(data.listings as SyncedGrowerListing[]);
        if (Array.isArray(data.bids)) {
          void saveGrowerBidStatuses(data.bids as SyncedGrowerBidStatus[]);
        }
      }
      if (data.type === 'agriconnect:buyer-bids-ack' && Array.isArray(data.ids)) {
        void clearPendingBuyerBids(data.ids as string[]);
      }
      if (data.type === 'agriconnect:buyer-bid-actions-ack' && Array.isArray(data.ids)) {
        void clearPendingBuyerBidActions(data.ids as string[]);
      }
    },
    [setRole, setLocale, sendGrowerLocale]
  );

  const flushBuyerBids = useCallback(async () => {
    const savedName = journey.accountName?.trim() || journey.businessProfile?.name?.trim();
    const savedCity = journey.businessProfile?.location.address.city?.trim();
    const [pending, pendingActions] = await Promise.all([
      loadPendingBuyerBids(),
      loadPendingBuyerBidActions(),
    ]);

    if (Platform.OS === 'web') {
      if (!iframeRef.current?.contentWindow) return;
      const targetOrigin = GROWER_ORIGIN || '*';
      iframeRef.current.contentWindow.postMessage({ type: 'agriconnect:locale', locale }, targetOrigin);
      if (savedName || savedCity) {
        iframeRef.current.contentWindow.postMessage(
          { type: 'agriconnect:profile-sync', farmName: savedName, location: savedCity },
          targetOrigin
        );
      }
      if (pending.length > 0) {
        iframeRef.current.contentWindow.postMessage(
          { type: 'agriconnect:buyer-bids', bids: pending },
          targetOrigin
        );
      }
      if (pendingActions.length > 0) {
        iframeRef.current.contentWindow.postMessage(
          { type: 'agriconnect:buyer-bid-actions', actions: pendingActions },
          targetOrigin
        );
      }
      return;
    }

    if (webViewRef.current) {
      const messages: Record<string, unknown>[] = [{ type: 'agriconnect:locale', locale }];
      if (savedName || savedCity) {
        messages.push({ type: 'agriconnect:profile-sync', farmName: savedName, location: savedCity });
      }
      if (pending.length > 0) {
        messages.push({ type: 'agriconnect:buyer-bids', bids: pending });
      }
      if (pendingActions.length > 0) {
        messages.push({ type: 'agriconnect:buyer-bid-actions', actions: pendingActions });
      }
      if (messages.length > 0) {
        const script = messages
          .map((m) => `window.postMessage(${JSON.stringify(m)}, window.location.origin);`)
          .join('');
        webViewRef.current.injectJavaScript(`(function(){${script}})();true;`);
      }
    }
  }, [journey.accountName, journey.businessProfile, locale]);

  useEffect(() => {
    void flushBuyerBids();
  }, [flushBuyerBids]);

  useEffect(() => {
    if (Platform.OS !== 'web') return;
    const onMessage = (event: MessageEvent) => {
      if (!isTrustedGrowerMessage(event, iframeRef.current?.contentWindow ?? null)) return;
      handleGrowerBridgePayload(event.data as Record<string, unknown>);
    };
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, [handleGrowerBridgePayload]);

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
              src={localizedFrameUrl}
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
              ref={webViewRef}
              source={{ uri: GROWER_URL }}
              style={styles.webview}
              onNavigationStateChange={(nav) => {
                webViewCanGoBack.current = nav.canGoBack;
              }}
              onLoadStart={() => { webViewNotificationsOpen.current = false; }}
              onLoadEnd={() => {
                setLoaded(true);
                void flushBuyerBids();
              }}
              onMessage={(event) => {
                try {
                  const parsed = JSON.parse(event.nativeEvent.data) as Record<string, unknown>;
                  if (parsed.type === 'agriconnect:notification-sheet') {
                    // Only the configured Grower document can report its modal state.
                    if (new URL(event.nativeEvent.url).origin === GROWER_ORIGIN && typeof parsed.open === 'boolean') {
                      webViewNotificationsOpen.current = parsed.open;
                    }
                    return;
                  }
                  handleGrowerBridgePayload(parsed);
                } catch {
                  // Ignore non-JSON WebView messages.
                }
              }}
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
