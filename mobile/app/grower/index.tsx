import { type ThemeColors, colors, lightColors, radius, size, space, type } from '../../src/ui/tokens';
import { useThemedStyles, appearanceColor } from '../../src/ui/theme';
import { Redirect, useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  BackHandler,
  Platform,
  Pressable,
  ScrollView,
  Text,
  StyleSheet,
  View,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { WebView } from 'react-native-webview';
import { authEnabled, previewAuth } from '../../src/auth/service';
import { useAuthDraft } from '../../src/auth/state';
import { useMarketJourney } from '../../src/market/state';
import {
  clearPendingBuyerBidActions,
  clearPendingBuyerBids,
  getGrowerOrigin,
  GROWER_ORIGIN,
  resolveGrowerEntryUrl,
  isTrustedGrowerMessage,
  loadPendingBuyerBidActions,
  loadPendingBuyerBids,
  loadBuyerBidsSnapshot,
  saveBuyerBidsSnapshot,
  saveGrowerBidStatuses,
  saveGrowerListings,
  type SyncedGrowerBidStatus,
  type SyncedGrowerListing,
} from '../../src/market/grower-sync';
import type { BuyerBid } from '../../src/market/buyer-data';
import { applyBridgeAcknowledgement, validAckIds } from '../../src/market/bridge-ack';
import { OnboardingHeader } from '../../src/onboarding/OnboardingHeader';
import { useOnboardingPreferences } from '../../src/onboarding/preferences';
import { languageFonts } from '../../src/onboarding/copy';
import { rewardCopy } from '../../src/rewards/reward-copy';
import { reviewVariant } from '../../src/profile/benefits';
import { ProfileExperience } from '../../src/profile/ProfileExperience';
import { ToastHost } from '../../src/ui/AppToast';
import { FirstBidReward } from '../../src/rewards/FirstBidReward';
import { useRegistrationRewardGate } from '../../src/rewards/useRegistrationRewardGate';
import { useIsFocused } from '@react-navigation/native';
import { useLocalBackHistory } from '../../src/navigation/useLocalBackHistory';
import { DashboardSkeleton } from '../../src/ui/Skeleton';
import { useReducedMotion } from '../../src/ui/useReducedMotion';

const nativeGrowerOrigin = GROWER_ORIGIN;
const loadCopy={
  en:{loading:'Loading your grower workspace…',failure:'Unable to load the grower workspace.',retry:'Try again',frame:'Grower workspace',back:'Back to grower workspace'},
  ta:{loading:'விவசாயிப் பகுதி திறக்கப்படுகிறது…',failure:'விவசாயிப் பகுதியைத் திறக்க முடியவில்லை.',retry:'மீண்டும் முயலவும்',frame:'விவசாயிப் பகுதி',back:'விவசாயிப் பகுதிக்குத் திரும்பு'},
  hi:{loading:'उत्पादक का कार्यक्षेत्र खुल रहा है…',failure:'उत्पादक का कार्यक्षेत्र नहीं खुल सका।',retry:'फिर कोशिश करें',frame:'उत्पादक कार्यक्षेत्र',back:'उत्पादक कार्यक्षेत्र पर लौटें'},
};
function growerEntry(locale:string){
  return resolveGrowerEntryUrl(locale);
}

export default function GrowerDashboardRoute() {
  const styles = useThemedStyles(createStyles);
  const router = useRouter();
  const rawBenefits = useLocalSearchParams<{ benefits?: string }>().benefits;
  const benefits = reviewVariant(rawBenefits) ?? reviewVariant(process.env.EXPO_PUBLIC_SWABHIMAAN_BENEFITS_FIXTURE);
  const { marketReady } = useAuthDraft();
  const { locale, role, activeMode, setRole, setActiveMode, setLocale } = useOnboardingPreferences();
  const { journey, dispatch } = useMarketJourney();
  const rewardRouteFocused = useIsFocused();
  useRegistrationRewardGate(previewAuth && marketReady && activeMode === 'grower');
  const [loaded, setLoaded] = useState(false);
  const [loadFailed,setLoadFailed]=useState(false);
  const [attempt,setAttempt]=useState(0);
  const frameSource=useRef(growerEntry(locale));
  const flushOnReady=useRef<()=>void>(()=>{});
  const reduced=useReducedMotion();
  const language=languageFonts(locale), statusCopy=loadCopy[locale];
  const retryFrame=()=>{
    frameSource.current=growerEntry(locale);
    setLoaded(false);setLoadFailed(false);setAttempt(n=>n+1);
  };
  useEffect(()=>{
    if(loaded||loadFailed||!marketReady||activeMode!=='grower')return;
    const timer=setTimeout(()=>setLoadFailed(true),10000);
    return ()=>clearTimeout(timer);
  },[attempt,loaded,loadFailed,marketReady,activeMode]);
  const [showProfile, setShowProfile] = useState(false);
  // Keep the originating sheet/history intact until Expo actually navigates.
  // Clearing local layers before router.push races their asynchronous history.go
  // against the new route. Profile stays open, so a check returns to where it began.
  const profileVerificationNavigation=useRef<'starting'|'away'|null>(null);
  useEffect(()=>{
    if(!rewardRouteFocused){
      if(profileVerificationNavigation.current==='starting')profileVerificationNavigation.current='away';
      return;
    }
    if(profileVerificationNavigation.current!=='away')return;
    profileVerificationNavigation.current=null;
    if(!journey.businessVerified&&journey.verificationFromProfile)dispatch({type:'cancel'});
  },[rewardRouteFocused,journey.businessVerified,journey.verificationFromProfile,dispatch]);
  const [profileOverlay, setProfileOverlay] = useState(false);
  const [profileBackDepth,setProfileBackDepth]=useState(0);
  const profileBack=useRef<(()=>boolean)|null>(null);
  const onProfileBackState=useCallback((depth:number,back:()=>boolean)=>{profileBack.current=back;setProfileBackDepth(depth);},[]);
  const [growerBackDepth,setGrowerBackDepth]=useState(0);
  const { top } = useSafeAreaInsets();
  const profileTarget = useRef<View>(null);
  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  const webViewRef = useRef<WebView | null>(null);
  const closeProfile=useCallback(()=>{
    setShowProfile(false);
    if(Platform.OS==='web')requestAnimationFrame(()=>iframeRef.current?.focus({preventScroll:true}));
  },[]);

  const closeWorkspaceLayer=()=>{
    if(showProfile){
      if(profileBackDepth>0&&profileBack.current?.())return true;
      if(profileOverlay)return false;
      closeProfile();return true;
    }
    if(growerBackDepth>0){
      const message={type:'agriconnect:back'};
      const origin=getGrowerOrigin();
      if(Platform.OS==='web'&&iframeRef.current?.contentWindow&&origin){
        iframeRef.current.contentWindow.postMessage(message,origin);return true;
      }
      if(webViewRef.current){
        webViewRef.current.injectJavaScript(`window.postMessage(${JSON.stringify(message)},window.location.origin);true;`);return true;
      }
    }
    return false;
  };
  useLocalBackHistory(rewardRouteFocused && marketReady && activeMode === 'grower',growerBackDepth+(showProfile?1+profileBackDepth:0),closeWorkspaceLayer);
  useEffect(()=>{
    if(Platform.OS!=='android'||!rewardRouteFocused)return;
    const sub=BackHandler.addEventListener('hardwareBackPress',closeWorkspaceLayer);
    return()=>sub.remove();
  });

  // After the gift flies into Profile, Profile opens by itself and the voucher's chains break there.
  const [celebrateVoucher, setCelebrateVoucher] = useState(false);
  const dismissReward = useCallback(() => {
    dispatch({ type: 'dismissReward' });
    setCelebrateVoucher(true); setShowProfile(true);
  }, [dispatch]);
  const dismissRewardPreview = useCallback(() => { dispatch({ type: 'dismissRewardPresentation' }); setCelebrateVoucher(true); setShowProfile(true); }, [dispatch]);

  // Seed the selected language once, then update via the trusted bridge without reloading the Grower workspace.

  const sendGrowerLocale = useCallback(() => {
    const payload = { type: 'agriconnect:locale', locale };
    if (Platform.OS === 'web') {
      const origin = getGrowerOrigin();
      if (iframeRef.current?.contentWindow && origin) {
        iframeRef.current.contentWindow.postMessage(payload, origin);
      }
    } else {
      webViewRef.current?.injectJavaScript(`window.postMessage(${JSON.stringify(payload)}, window.location.origin);true;`);
    }
  }, [locale]);

  const handleGrowerBridgePayload = useCallback(
    (data: Record<string, unknown> | null | undefined) => {
      if (!data || typeof data !== 'object') return;
      if(data.type==='agriconnect:back-depth'&&typeof data.depth==='number'&&Number.isInteger(data.depth)&&data.depth>=0&&data.depth<=8)setGrowerBackDepth(data.depth);
      if (data.type === 'agriconnect:locale-ready') { setLoaded(true);setLoadFailed(false);sendGrowerLocale();flushOnReady.current(); }
      if (data.type === 'agriconnect:locale-change' && (data.locale === 'en' || data.locale === 'ta' || data.locale === 'hi')) setLocale(data.locale);
      if (data.type === 'open-profile') setShowProfile(true);
      if (data.type === 'agriconnect:continue-profile' && marketReady && activeMode === 'grower' && journey.step === 'browse') {
        if (!journey.businessVerified) {
          dispatch({type:'beginProfileVerification'});
          router.push('/setup/business');
        } else if (journey.aadhaarIdentityConfirmed !== true) {
          dispatch({type:'beginIdentityVerification',flow:'combined'});
          router.push('/setup/aadhaar');
        }
      }
      if (data.type === 'agriconnect:workspace-buyer' && role === 'both' && activeMode === 'grower' && marketReady) setActiveMode('buyer');
      if (data.type === 'switch-role' && data.role === 'buyer') {
        if (role === 'both') setActiveMode('buyer');
        else setRole('buyer');
      }
      if (data.type === 'agriconnect:sync' && Array.isArray(data.listings)) {
        void saveGrowerListings(data.listings as SyncedGrowerListing[]);
        if (Array.isArray(data.bids)) {
          void saveGrowerBidStatuses(data.bids as SyncedGrowerBidStatus[]);
        }
      }
      if (data.type === 'agriconnect:buyer-bids-ack' || data.type === 'agriconnect:buyer-bid-actions-ack') {
        // The buyer may not be mounted in the Both workspace. Reconcile its
        // local cache before removing queued IDs; status snapshots remain the
        // only evidence of a completed trade.
        const kind=data.type === 'agriconnect:buyer-bids-ack'?'submission':'action';
        const accepted=validAckIds(data.ids), rejected=validAckIds(data.rejectedIds);
        void (async()=>{
          const prior=await loadBuyerBidsSnapshot<BuyerBid>();
          const next=applyBridgeAcknowledgement(prior,kind,accepted,rejected);
          if(next.some((item,i)=>item!==prior[i])) await saveBuyerBidsSnapshot(next);
          const done=[...accepted,...rejected];
          if(kind==='submission') await clearPendingBuyerBids(done);
          else await clearPendingBuyerBidActions(done);
        })();
      }
    },
    [role, setRole, setActiveMode, setLocale, sendGrowerLocale, marketReady, activeMode, journey.step, journey.businessVerified, journey.aadhaarIdentityConfirmed, dispatch, router]
  );

  const flushBuyerBids = useCallback(async () => {
    const progress = { type:'agriconnect:profile-progress', phoneConfirmed:marketReady, businessVerified:journey.businessVerified===true, identityVerified:journey.aadhaarIdentityConfirmed===true, bothWorkspaces:role==='both' };
    const savedName = journey.accountName?.trim() || journey.businessProfile?.name?.trim();
    const savedCity = journey.businessProfile?.location.address.city?.trim();
    const [pending, pendingActions] = await Promise.all([
      loadPendingBuyerBids(),
      loadPendingBuyerBidActions(),
    ]);

    if (Platform.OS === 'web') {
      const targetOrigin = getGrowerOrigin();
      if (!iframeRef.current?.contentWindow || !targetOrigin) return;
      iframeRef.current.contentWindow.postMessage({ type: 'agriconnect:locale', locale }, targetOrigin);
      iframeRef.current.contentWindow.postMessage(progress,targetOrigin);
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
      const messages: Record<string, unknown>[] = [{ type: 'agriconnect:locale', locale },progress];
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
  }, [journey.accountName, journey.businessProfile, locale, marketReady, journey.businessVerified, journey.aadhaarIdentityConfirmed, role]);

  flushOnReady.current=()=>{void flushBuyerBids();};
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

  if (!authEnabled || !marketReady) return <Redirect href="/" />;
  if (activeMode !== 'grower') return <Redirect href="/market" />;

  return (
    <View style={styles.container} testID="grower-dashboard">
      {showProfile && (
        <SafeAreaView style={styles.profileSurface}>
          <View style={styles.profileTopBar}>
            <View style={styles.profileTopInner}>
              <OnboardingHeader locale={locale} backLabel={statusCopy.back} title={rewardCopy[locale].profile} onBack={closeProfile} />
            </View>
          </View>
          <ScrollView style={styles.profileScroll} contentContainerStyle={styles.profileScrollContent} keyboardShouldPersistTaps="handled">
            <View style={styles.profileContent} testID="grower-profile-content">
              <ProfileExperience
                openAccountOnEntry={false}
                titleInParent
                fixture={benefits}
                onVerify={() => {
                  if(profileVerificationNavigation.current)return;
                  if(journey.businessVerified){if(!journey.aadhaarIdentityConfirmed)router.push('/setup/aadhaar');return;}
                  profileVerificationNavigation.current='starting';
                  dispatch({ type: 'beginProfileVerification' });
                  router.push('/setup/business');
                }}
                onOverlayChange={setProfileOverlay} onBackStateChange={onProfileBackState}
                onPreviewReward={previewAuth && journey.businessVerified && journey.aadhaarIdentityConfirmed === true ? () => dispatch({ type:'replayRewardPresentation' }) : undefined}
                celebrateVoucher={celebrateVoucher} onVoucherCelebrated={() => setCelebrateVoucher(false)}
              />
            </View>
          </ScrollView>
          <ToastHost locale={locale}/>
        </SafeAreaView>
      )}
      {!showProfile&&loaded&&<StatusBar style="light"/>}
      <View style={[styles.workspace,loaded&&{paddingTop:top,backgroundColor:lightColors.primary},showProfile&&styles.hiddenWorkspace]} aria-hidden={showProfile} accessibilityElementsHidden={showProfile} importantForAccessibility={showProfile?'no-hide-descendants':'auto'} pointerEvents={showProfile?'none':'auto'}>
          <View style={styles.dashboardFrame}>
          {!loaded && (
            <View style={styles.loader} testID="grower-load-state" accessibilityLiveRegion="polite">
              {loadFailed?<><Text accessibilityRole="alert" style={[styles.loadMessage,{fontFamily:language.regular}]}>{statusCopy.failure}</Text>
                <Pressable accessibilityRole="button" testID="grower-retry" onPress={retryFrame} style={({pressed})=>[styles.retry,pressed&&{opacity:.82}]}><Text style={[styles.retryLabel,{fontFamily:language.strong}]}>{statusCopy.retry}</Text></Pressable></>:
                <View testID="grower-skeleton" accessible accessibilityLabel={statusCopy.loading} accessibilityState={{busy:true}} style={styles.skeleton}><DashboardSkeleton/></View>}
            </View>
          )}
          {Platform.OS === 'web' ? (
            <iframe
              key={attempt}
              ref={iframeRef}
              src={frameSource.current}
              title="SWABHIMAAN Grower Dashboard"
              aria-label={statusCopy.frame}
              tabIndex={loaded?0:-1}
              onLoad={() => { void flushBuyerBids(); }}
              style={{
                ...iframeStyle,
                opacity: loaded ? 1 : 0,
                transition: reduced?'none':'opacity 180ms ease-out',
              }}
            />
          ) : (
            <WebView
              key={attempt}
              ref={webViewRef}
              source={{ uri: frameSource.current }}
              onShouldStartLoadWithRequest={request=>{
                try{return new URL(request.url).origin===nativeGrowerOrigin;}catch{return false;}
              }}
              onError={()=>setLoadFailed(true)}
              onHttpError={()=>setLoadFailed(true)}
              style={styles.webview}
              onLoadEnd={() => { void flushBuyerBids(); }}
              onMessage={(event) => {
                try {
                  // A navigated/unrelated WebView document cannot mutate host state.
                  if (!nativeGrowerOrigin || new URL(event.nativeEvent.url).origin !== nativeGrowerOrigin) return;
                  const parsed = JSON.parse(event.nativeEvent.data) as Record<string, unknown>;
                  handleGrowerBridgePayload(parsed);
                } catch {
                  // Ignore non-JSON WebView messages.
                }
              }}
            />
          )}
          {!profileOverlay && (
            <View ref={profileTarget} testID="grower-profile" aria-hidden accessible={false}
              importantForAccessibility="no-hide-descendants" pointerEvents="none" style={styles.voucherPill}/>
          )}
          </View>
      </View>
      <FirstBidReward
        key="earned-reward"
        visible={rewardRouteFocused && marketReady && journey.businessVerified && journey.aadhaarIdentityConfirmed === true && journey.showReward}
        locale={locale}
        onDismiss={dismissReward}
        profileTarget={profileTarget}
      />
      <FirstBidReward
        key="review-reward"
        visible={previewAuth && rewardRouteFocused && marketReady && journey.businessVerified && journey.aadhaarIdentityConfirmed === true && !journey.showReward && journey.showRewardPresentation === true}
        locale={locale}
        presentationOnly
        onDismiss={dismissRewardPreview}
        profileTarget={profileTarget}
      />
    </View>
  );
}

const iframeStyle: React.CSSProperties = {
  position: 'absolute',
  inset: 0,
  width: '100%',
  height: '100%',
  minHeight: 0,
  border: 'none',
  display: 'block',
  backgroundColor: colors.canvas,
};

const createStyles = (colors: ThemeColors) => StyleSheet.create({
  container: { flex: 1, width: '100%', height: '100%', backgroundColor: colors.canvas },
  workspace: {flex:1,minHeight:0}, hiddenWorkspace:{display:'none'},
  dashboardFrame: { flex:1, minHeight:0, position:'relative', overflow:'hidden' },
  webview: { flex: 1, backgroundColor: colors.canvas },
  loader: {
    ...StyleSheet.absoluteFillObject,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.canvas,
    zIndex: 1,gap:space.md,padding:space.xl,
  },
  skeleton:{flex:1,alignSelf:'stretch',justifyContent:'flex-start',overflow:'hidden'},
  loadMessage:{...type.body,color:colors.text,textAlign:'center',maxWidth:320},
  retry:{minHeight:size.touch,paddingHorizontal:space.xl,paddingVertical:space.sm,borderRadius:radius.control,backgroundColor:colors.primary,justifyContent:'center',alignItems:'center'},
  retryLabel:{...type.button,color:colors.onPrimary},
  voucherPill: {
    position: 'absolute',
    top: 10,
    right: 16,
    width: 48,
    height: 48,
    borderRadius: radius.pill,
    zIndex: 5,
  },
  profileSurface: { flex: 1, backgroundColor: colors.canvas },
  profileTopBar: {
    width: '100%',
    backgroundColor: appearanceColor(colors, 'rgba(255,255,255,0.95)', 'canvas'),
    borderBottomWidth: 1,
    borderColor: colors.border,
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
