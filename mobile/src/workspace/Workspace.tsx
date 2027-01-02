import { useIsFocused } from '@react-navigation/native';
import { StatusBar } from 'expo-status-bar';
import { Redirect, useLocalSearchParams, useRouter } from 'expo-router';
import { type ComponentType, useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { Animated, BackHandler, Easing, Platform, ScrollView, StyleSheet, type TextInput, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { previewAuth } from '../auth/service';
import { useAuthDraft } from '../auth/state';
import { useKeyboardViewport } from '../auth/useKeyboardViewport';
import { useContactEntitlements } from '../billing/useContactEntitlements';
import { marketCopy } from '../market/copy';
import { greenTopColor } from '../market/GreenTop';
import { MarketBottomNav } from '../market/MarketBottomNav';
import { marketFixedMetrics } from '../market/MarketLotCard';
import { createMarketStyles } from '../market/market-styles';
import type { Workspace as Mode } from '../market/role-business';
import { useMarketJourney } from '../market/state';
import { useLocalBackHistory } from '../navigation/useLocalBackHistory';
import { OnboardingHeader } from '../onboarding/OnboardingHeader';
import { useOnboardingPreferences } from '../onboarding/preferences';
import { reviewVariant } from '../profile/benefits';
import { ProfileExperience } from '../profile/ProfileExperience';
import { FirstBidReward } from '../rewards/FirstBidReward';
import { rewardCopy } from '../rewards/reward-copy';
import { useRegistrationRewardGate } from '../rewards/useRegistrationRewardGate';
import { ToastHost } from '../ui/AppToast';
import { useTheme, useThemedStyles } from '../ui/theme';
import { useReducedMotion } from '../ui/useReducedMotion';
import { createChromeStore, emptyChrome, slideOffset, type GrowerBridge, type WorkspaceHost } from './chrome';
import { workspaceCopy } from './copy';
import { GrowerFrame } from './GrowerFrame';
import { BrandBar, SearchTop } from './WorkspaceTop';

/** The rounded edge of the search stays in view when the rest has slid away. */
const edge = 16;

/** One shell for every trading preference. Brand, notifications, profile, search and the bottom bar stay mounted; only the page inside changes with the role. */
export function Workspace({ Buyer }: { Buyer: ComponentType<{ host: WorkspaceHost }> }) {
  const { marketReady } = useAuthDraft();
  if (!previewAuth || !marketReady) return <Redirect href="/" />;
  return <Shell Buyer={Buyer} />;
}

function Shell({ Buyer }: { Buyer: ComponentType<{ host: WorkspaceHost }> }) {
  const { colors } = useTheme(), insets = useSafeAreaInsets(), { width } = useWindowDimensions(), router = useRouter(), focused = useIsFocused(), reduced = useReducedMotion();
  const { locale, role, activeMode, setActiveMode } = useOnboardingPreferences(), both = role === 'both';
  const styles = useThemedStyles(createMarketStyles, locale, marketFixedMetrics), copy = marketCopy[locale], own = workspaceCopy[locale];
  const { journey, dispatch } = useMarketJourney(), { decision } = useContactEntitlements(role, journey);
  const rawBenefits = useLocalSearchParams<{ benefits?: string }>().benefits;
  const benefits = reviewVariant(rawBenefits) ?? reviewVariant(process.env.EXPO_PUBLIC_SWABHIMAAN_BENEFITS_FIXTURE);
  useRegistrationRewardGate(true);

  const store = useRef(createChromeStore()).current;
  const chrome = useSyncExternalStore(store.subscribe, () => store.chrome(activeMode), () => emptyChrome), actions = () => store.actions(activeMode);
  const publishBuyer = useCallback<WorkspaceHost['publish']>((next, act) => store.publish('buyer', next, act), [store]);
  const publishGrower = useCallback<WorkspaceHost['publish']>((next, act) => store.publish('grower', next, act), [store]);

  // The bar with the brand is in every tab when both roles share the shell. With one role the Market keeps the room for lots.
  const brand = !chrome.hidden && (both || chrome.tab !== 'market'), tail = !chrome.hidden && (both || chrome.search !== 'none');
  const shape = `${both}-${chrome.search}-${!!chrome.categories}`;
  const guess = (both ? 62 : 0) + (chrome.search === 'none' ? 0 : chrome.categories ? 96 : 62) + 8;
  const [tailHeights, setTailHeights] = useState<Record<string, number>>({}), [brandHeight, setBrandHeight] = useState(56), [navHeight, setNavHeight] = useState(76);
  const tailHeight = tail ? tailHeights[shape] ?? guess : 0, room = chrome.search === 'field' ? 0 : Math.max(0, tailHeight - edge);

  const slide = useRef(new Animated.Value(0)).current, offset = useRef(0), lastY = useRef(0);
  const moveTail = useCallback((next: number) => { if (offset.current !== next) { offset.current = next; slide.setValue(-next); } }, [slide]);
  const onScroll = useCallback((y: number) => { moveTail(slideOffset(offset.current, lastY.current, y, room)); lastY.current = y; }, [moveTail, room]);
  useEffect(() => {
    // A change of tab or role always shows the choice and the search again.
    offset.current = 0;
    if (reduced) { slide.setValue(0); return; }
    const back = Animated.timing(slide, { toValue: 0, duration: 180, easing: Easing.out(Easing.cubic), useNativeDriver: false });
    back.start();
    return () => back.stop();
  }, [activeMode, chrome.tab, chrome.hidden, reduced, slide]);

  const [showProfile, setShowProfile] = useState(false), [profileOverlay, setProfileOverlay] = useState(false), [profileDepth, setProfileDepth] = useState(0);
  const [hubTitle, setHubTitle] = useState<string | null>(null), profileScroll = useRef<ScrollView>(null);
  // The wallet screen and Profile share one scroll, so each starts at its top.
  useEffect(() => { profileScroll.current?.scrollTo({ y: 0, animated: false }); }, [hubTitle]);
  const profileBack = useRef<(() => boolean) | null>(null), profileTarget = useRef<View>(null), input = useRef<TextInput>(null);
  const openProfile = useCallback(() => setShowProfile(true), []);
  const onProfileBack = useCallback((depth: number, back: () => boolean) => { profileBack.current = back; setProfileDepth(depth); }, []);
  // Profile stays open while its check runs on another route, so the check returns to where it began.
  const verifying = useRef<'starting' | 'away' | null>(null);
  useEffect(() => {
    if (!focused) { if (verifying.current === 'starting') verifying.current = 'away'; return; }
    if (verifying.current !== 'away') return;
    verifying.current = null;
    if (!journey.businessVerified && journey.verificationFromProfile) dispatch({ type: 'cancel' });
  }, [focused, journey.businessVerified, journey.verificationFromProfile, dispatch]);

  const closeLayer = () => {
    if (!showProfile) return actions().back();
    if (profileDepth > 0 && profileBack.current?.()) return true;
    if (profileOverlay) return false;
    setShowProfile(false);
    return true;
  };
  useLocalBackHistory(focused, chrome.depth + (showProfile ? 1 + profileDepth : 0), closeLayer);
  useEffect(() => {
    if (!focused) return;
    if (Platform.OS === 'android') { const back = BackHandler.addEventListener('hardwareBackPress', closeLayer); return () => back.remove(); }
    if (Platform.OS !== 'web') return;
    const key = (event: KeyboardEvent) => { if (event.key === 'Escape' && showProfile && !profileOverlay && !profileDepth) setShowProfile(false); };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  });

  // A waiting offer is reopened by the Market itself. Only a check started in Profile moves on, to Market or Stock.
  const dismissGift = (type: 'dismissReward' | 'dismissRewardPresentation') => {
    dispatch({ type });
    if (type === 'dismissReward' && showProfile) { setShowProfile(false); actions().tab('market'); }
  };
  const checked = journey.businessVerified && journey.aadhaarIdentityConfirmed === true;

  const buyerMounted = role !== 'grower', growerActive = activeMode === 'grower';
  // On the web the hidden Grower page also carries offers between the two sides. On a phone it starts when first needed, then stays.
  const [growerUsed, setGrowerUsed] = useState(growerActive);
  if (growerActive && !growerUsed) setGrowerUsed(true);
  const postToGrower = useRef<GrowerBridge['post'] | null>(null), listeners = useRef(new Set<Parameters<GrowerBridge['subscribe']>[0]>()).current;
  const growerBridge = useMemo<GrowerBridge>(() => ({
    post: message => postToGrower.current?.(message),
    subscribe(listener) { listeners.add(listener); return () => { listeners.delete(listener); }; },
  }), [listeners]);
  const host: WorkspaceHost = { active: !growerActive, topInset: tailHeight, publish: publishBuyer, onScroll, openProfile, profileOpen: showProfile, growerBridge };

  const [searchFocused, setSearchFocused] = useState(false), { keyboardOpen } = useKeyboardViewport(searchFocused);
  const focusSearch = useCallback(() => input.current?.focus(), []);
  const choose = (mode: Mode) => { input.current?.blur(); setActiveMode(mode); };
  const nav = !chrome.hidden && !keyboardOpen, green = greenTopColor(colors);
  const topOfGrower = insets.top + (brand ? brandHeight : 0) + tailHeight;

  return <View style={styles.root}>
    {(Platform.OS === 'web' || growerUsed) && <GrowerFrame postRef={postToGrower} onMessage={message => listeners.forEach(listener => listener(message))} active={growerActive} visible={growerActive && !showProfile} buyerMounted={buyerMounted} phoneConfirmed
      top={topOfGrower} bottom={nav ? navHeight + insets.bottom : insets.bottom} room={room} decision={decision}
      publish={publishGrower} onSlide={moveTail} onOpenProfile={openProfile} onFocusSearch={focusSearch} />}
    <View pointerEvents="box-none" style={[shell.page, { paddingLeft: insets.left, paddingRight: insets.right }, showProfile && shell.none]}
      aria-hidden={showProfile} accessibilityElementsHidden={showProfile} importantForAccessibility={showProfile ? 'no-hide-descendants' : 'auto'}>
      <View style={{ height: insets.top, backgroundColor: chrome.hidden ? colors.canvas : green }} />
      {!showProfile && !chrome.hidden && <StatusBar style="light" />}
      <View style={[shell.brand, !brand && shell.none]} onLayout={event => { const next = event.nativeEvent.layout.height; if (next) setBrandHeight(next); }}>
        <BrandBar locale={locale} role={role} active={activeMode} verified={checked} unread={chrome.unread} open={tail} profileTarget={profileTarget}
          onHome={() => actions().tab('dashboard')} onBell={() => actions().bell()} onProfile={openProfile} />
      </View>
      <View pointerEvents="box-none" style={shell.content}>
        {buyerMounted && <View testID="buyer-workspace" style={[shell.fill, growerActive && shell.none]}><Buyer host={host} /></View>}
        <Animated.View testID="workspace-search" pointerEvents="box-none" style={[shell.tail, { transform: [{ translateY: slide }] }, !tail && shell.none]}
          onLayout={event => { const next = Math.round(event.nativeEvent.layout.height); if (next && tailHeights[shape] !== next) setTailHeights(old => ({ ...old, [shape]: next })); }}>
          <SearchTop locale={locale} both={both} active={activeMode} chrome={chrome} input={input} onMode={choose} onFocus={setSearchFocused}
            onOpen={() => { actions().search(); focusSearch(); }} onQuery={text => actions().query(text)}
            onFilter={() => actions().filter?.()} onSaved={() => actions().saved?.()} onCategory={category => actions().category?.(category)} />
        </Animated.View>
      </View>
      <View style={[shell.nav, { paddingBottom: insets.bottom, backgroundColor: colors.canvas }, !nav && shell.none]}
        onLayout={event => { const next = event.nativeEvent.layout.height - insets.bottom; if (next > 0) setNavHeight(next); }}>
        <MarketBottomNav activeTab={chrome.tab} onSelect={tab => actions().tab(tab)} width={width} locale={locale} reduceMotion={reduced} middleIcon={growerActive ? 'package' : 'store'}
          dashboardLabel={growerActive ? own.home : copy.dashboardTab} marketLabel={growerActive ? own.stock : copy.marketTab}
          offersLabel={growerActive ? own.growerBids : copy.offersTab} offersText={growerActive ? own.growerBids : copy.offersTabShort}
          activeCount={chrome.bids} activeCountLabel={growerActive ? own.waiting : copy.activeCount} />
      </View>
    </View>
    {showProfile && <View style={[styles.profileSurface, { paddingTop: insets.top, paddingBottom: insets.bottom, paddingLeft: insets.left, paddingRight: insets.right }]}>
      <View style={styles.profileTopBar}><View style={styles.profileTopInner}>
        <OnboardingHeader locale={locale} backLabel={rewardCopy[locale].done} title={hubTitle ?? rewardCopy[locale].profile} onBack={() => { if (hubTitle) profileBack.current?.(); else { setShowProfile(false); } }} />
      </View></View>
      <ScrollView ref={profileScroll} style={shell.fill} contentContainerStyle={styles.profileScrollContent} keyboardShouldPersistTaps="handled">
        <View style={styles.profileContent} testID="workspace-profile">
          <ProfileExperience openAccountOnEntry={false} titleInParent fixture={benefits}
            onVerify={() => {
              if (verifying.current) return;
              if (journey.businessVerified) { if (!journey.aadhaarIdentityConfirmed) { dispatch({ type: 'clearOfferIntent' }); router.push('/setup/aadhaar'); } return; }
              verifying.current = 'starting';
              dispatch({ type: 'beginProfileVerification' });
              router.push('/setup/business');
            }}
            onOverlayChange={setProfileOverlay} onBackStateChange={onProfileBack}
            onPreviewReward={__DEV__ && checked ? () => dispatch({ type: 'replayRewardPresentation' }) : undefined}
            onHubChange={setHubTitle} onUseVoucher={() => { setShowProfile(false); actions().tab('market'); }} />
        </View>
      </ScrollView>
      <ToastHost locale={locale} />
    </View>}
    {/* The gift comes only after identity and one role are confirmed. */}
    <FirstBidReward key="earned-reward" visible={focused && checked && journey.showReward} locale={locale} onDismiss={() => dismissGift('dismissReward')} profileTarget={profileTarget} />
    <FirstBidReward key="review-reward" visible={focused && checked && !journey.showReward && journey.showRewardPresentation === true} locale={locale} presentationOnly
      onDismiss={() => dismissGift('dismissRewardPresentation')} profileTarget={profileTarget} />
  </View>;
}

const shell = StyleSheet.create({
  page: { flex: 1, minHeight: 0, zIndex: 1 }, fill: { flex: 1, minHeight: 0 }, none: { display: 'none' },
  brand: { zIndex: 3 }, content: { flex: 1, minHeight: 0, zIndex: 2 }, tail: { position: 'absolute', top: 0, left: 0, right: 0, zIndex: 2 }, nav: { zIndex: 3 },
});
