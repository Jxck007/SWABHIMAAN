import { Redirect, useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AccessibilityInfo, Animated, BackHandler, Easing, findNodeHandle, Image, Keyboard, PanResponder, Platform, Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { localDigits } from '../../src/auth/format';
import { previewAuth } from '../../src/auth/service';
import { useAuthDraft } from '../../src/auth/state';
import { BrandWordmark } from '../../src/brand/BrandWordmark';
import { marketCopy } from '../../src/market/copy';
import {
  loadGrowerListings,
  queueBuyerBid,
  resolveGrowerImageUrl,
  type SyncedGrowerListing,
} from '../../src/market/grower-sync';
import type { LotId } from '../../src/market/journey';
import { useMarketJourney } from '../../src/market/state';
import { languageFonts } from '../../src/onboarding/copy';
import { OnboardingHeader } from '../../src/onboarding/OnboardingHeader';
import { useOnboardingPreferences } from '../../src/onboarding/preferences';
import { FirstBidReward } from '../../src/rewards/FirstBidReward';
import { useRegistrationRewardGate } from '../../src/rewards/useRegistrationRewardGate';
import { previewBenefitsService, reviewVariant } from '../../src/profile/benefits';
import { profileCopy } from '../../src/profile/copy';
import { ProfileExperience } from '../../src/profile/ProfileExperience';
import { rewardCopy } from '../../src/rewards/reward-copy';
import { SetupField } from '../../src/setup/SetupField';
import { PrimaryButton } from '../../src/ui/PrimaryButton';
import { Screen } from '../../src/ui/Screen';
import { SecondaryButton } from '../../src/ui/SecondaryButton';
import { colors, radius, space, type } from '../../src/ui/tokens';
import { useMotionPreference } from '../../src/ui/useReducedMotion';

const lots = {
  tomato: { price: 34, weight: 120, artwork: require('../../assets/market/tomato.webp') },
  banana: { price: 46, weight: 85, artwork: require('../../assets/market/banana.webp') },
  onion: { price: 31, weight: 200, artwork: require('../../assets/market/onion.webp') },
} as const;

export default function Marketplace() {
  const router = useRouter();
  const rawBenefits = useLocalSearchParams<{ benefits?: string }>().benefits;
  const benefits = reviewVariant(rawBenefits) ?? reviewVariant(process.env.EXPO_PUBLIC_SWABHIMAAN_BENEFITS_FIXTURE);
  const trial = useMemo(() => previewBenefitsService(benefits),[benefits]);
  const activePlan = benefits === 'both' || benefits === 'membership';
  const { marketReady } = useAuthDraft();
  const { locale, role } = useOnboardingPreferences();
  useRegistrationRewardGate(previewAuth && marketReady && role !== 'grower');
  const { journey, dispatch } = useMarketJourney();
  const [showProfile, setShowProfile] = useState(false);
  const [openAccountOnEntry,setOpenAccountOnEntry]=useState(false);
  const [profileOverlay,setProfileOverlay]=useState(false);
  const profileVerification=useRef(false);
  const [intent, setIntent] = useState<'none' | 'verify' | 'bid'>('none');
  const [drafts, setDrafts] = useState<Partial<Record<LotId, string>>>({});
  const [sheetOpen, setSheetOpen] = useState(false);
  const [returnToSheet, setReturnToSheet] = useState(false);
  const [touched, setTouched] = useState(false);
  const [focusedLot, setFocusedLot] = useState<string | null>(null);
  const [growerListings, setGrowerListings] = useState<SyncedGrowerListing[]>([]);
  const [selectedGrowerLot, setSelectedGrowerLot] = useState<SyncedGrowerListing | null>(null);
  const [growerDrafts, setGrowerDrafts] = useState<Record<string, string>>({});
  const [growerBids, setGrowerBids] = useState<Record<string, number>>({});
  const scroll = useRef<ScrollView>(null);
  const profileTarget = useRef<View>(null);
  const sheetCloseRef = useRef<View>(null);
  const gateRef = useRef<View>(null);
  const lotButtons = useRef<Partial<Record<LotId, View | null>>>({});
  const hadOverlay = useRef(false);
  const sheetProgress = useRef(new Animated.Value(1)).current;
  const [keyboardOpen, setKeyboardOpen] = useState(false);
  const reduced = useMotionPreference();
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const closeSheet = useCallback(() => { Keyboard.dismiss(); setSheetOpen(false); setIntent('none'); }, []);
  const dragHandle = useRef(PanResponder.create({
    onMoveShouldSetPanResponder: (_, gesture) => gesture.dy > 9 && gesture.dy > Math.abs(gesture.dx),
    onPanResponderRelease: (_, gesture) => { if (gesture.dy > 42 || gesture.vy > 0.75) closeSheet(); },
  })).current;
  const copy = marketCopy[locale];
  const reward = rewardCopy[locale];
  const dismissReward = useCallback(() => dispatch({ type: 'dismissReward' }), [dispatch]);
  const fonts = languageFonts(locale);
  const strong = { fontFamily: fonts.strong };
  const regular = { fontFamily: fonts.regular };
  const localeButton = { accessibilityLanguage: locale, labelFontFamily: fonts.strong };
  const lot = journey.lot ? lots[journey.lot] : null;
  const labels = journey.lot ? copy.lots[journey.lot] : null;
  const bid = journey.lot ? journey.bids[journey.lot] : null;
  const subscriptionContact = !!(journey.lot && journey.subscriptionContacts?.[journey.lot]);
  const amount = selectedGrowerLot
    ? (growerDrafts[selectedGrowerLot.id] ?? '')
    : (journey.lot ? drafts[journey.lot] ?? '' : '');
  const showSheet = sheetOpen && (Boolean(lot) || Boolean(selectedGrowerLot)) && !showProfile && !journey.showReward && intent !== 'verify';
  const showGate = intent === 'verify' && !showProfile && !journey.showReward;
  const modalOpen = showSheet || showGate || journey.showReward;
  const validAmount = /^\d{1,6}$/.test(amount) && Number(amount) >= 1;

  useEffect(() => {
    if (journey.step === 'browse' && returnToSheet) { setReturnToSheet(false); setSheetOpen(true); }
  }, [journey.step, returnToSheet]);

  useEffect(() => {
    if (profileOverlay || journey.showReward || (!showProfile && !showSheet && !showGate)) return;
    const close = () => {
      Keyboard.dismiss();
      if (showProfile) setShowProfile(false);
      else if (showGate) setIntent('none');
      else { setSheetOpen(false); setIntent('none'); }
    };
    const back = BackHandler.addEventListener('hardwareBackPress', () => { close(); return true; });
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.preventDefault(); close(); } };
    if (Platform.OS === 'web') window.addEventListener('keydown', key);
    return () => { back.remove(); if (Platform.OS === 'web') window.removeEventListener('keydown', key); };
  }, [showProfile, showSheet, showGate, journey.showReward, profileOverlay]);

  useEffect(() => {
    const show = Keyboard.addListener('keyboardDidShow', () => setKeyboardOpen(true));
    const hide = Keyboard.addListener('keyboardDidHide', () => setKeyboardOpen(false));
    return () => { show.remove(); hide.remove(); };
  }, []);

  useEffect(() => {
    if (!showSheet || reduced !== false) { sheetProgress.setValue(1); return; }
    sheetProgress.setValue(0);
    const animation = Animated.timing(sheetProgress, { toValue: 1, duration: 260,
      easing: Easing.out(Easing.cubic), useNativeDriver: Platform.OS !== 'web' });
    animation.start();
    return () => animation.stop();
  }, [showSheet, sheetProgress, reduced]);

  useEffect(() => {
    if (journey.showReward || showProfile) return;
    const target = showGate ? gateRef.current : showSheet ? sheetCloseRef.current
      : hadOverlay.current && journey.lot ? lotButtons.current[journey.lot] : null;
    hadOverlay.current = showGate || showSheet;
    if (!target) return;
    const frame = requestAnimationFrame(() => {
      if (Platform.OS === 'web') (target as unknown as HTMLElement).focus?.({ preventScroll: true });
      else {
        const handle = findNodeHandle(target);
        if (handle) AccessibilityInfo.setAccessibilityFocus(handle);
      }
    });
    return () => cancelAnimationFrame(frame);
  }, [showGate, showSheet, showProfile, journey.lot, journey.showReward]);

  useFocusEffect(useCallback(() => {
    // Native/system Back may leave setup without pressing the visible back button.
    dispatch({ type: 'cancel' });
    void loadGrowerListings().then(setGrowerListings);
  }, [dispatch]));

  useEffect(()=>{
    if(profileVerification.current && journey.step==='browse' && !journey.showReward){
      profileVerification.current=false;setOpenAccountOnEntry(true);setShowProfile(true);
    }
  },[journey.step,journey.showReward]);

  if (!previewAuth || !marketReady) return <Redirect href="/" />;
  if (role === 'grower') return <Redirect href="/grower" />;

  function pick(id: LotId) {
    Keyboard.dismiss(); setIntent('none'); setTouched(false);
    setSelectedGrowerLot(null);
    dispatch({ type: 'pick', lot: id }); setSheetOpen(true);
  }
  function pickGrowerLot(item: SyncedGrowerListing) {
    Keyboard.dismiss(); setIntent('none'); setTouched(false);
    setSelectedGrowerLot(item);
    setSheetOpen(true);
  }
  function begin() {
    if (!journey.lot && !selectedGrowerLot) return;
    setIntent('none'); setReturnToSheet(true);
    dispatch({ type: 'begin' });
    router.push('/setup/business');
  }

  function verifyFromProfile(){
    if(journey.businessVerified || journey.step!=='browse')return;
    profileVerification.current=true;
    setShowProfile(false);setSheetOpen(false);setIntent('none');setReturnToSheet(false);
    dispatch({type:'beginProfileVerification'});
    router.push('/setup/business');
  }
  return <>
    <View style={styles.marketSurface} pointerEvents={modalOpen ? 'none' : 'auto'}
      accessibilityElementsHidden={modalOpen || profileOverlay} importantForAccessibility={modalOpen || profileOverlay ? 'no-hide-descendants' : 'auto'}
      aria-hidden={modalOpen || profileOverlay}>
      <Screen horizontalPadding={space.xl} scrollRef={scroll}>
        <View style={styles.top}>
          {showProfile
            ? <OnboardingHeader locale={locale} backLabel={copy.back} onBack={() => setShowProfile(false)} />
            : <BrandWordmark testID="market-wordmark" />}
          {!showProfile && <Pressable ref={profileTarget} testID="market-profile" accessibilityRole="button" accessibilityLabel={reward.profile}
            onPress={() => { setOpenAccountOnEntry(false);setShowProfile(true); scroll.current?.scrollTo({ y: 0, animated: false }); }}
            style={({pressed}) => [styles.profileButton, pressed && styles.pressed]}>
            <View aria-hidden style={styles.profileIcon}><View style={styles.profileHead} /><View style={styles.profileShoulders} /></View>
          </Pressable>}
        </View>
      {showProfile ? <View style={styles.feed} testID="market-profile-content">
        <ProfileExperience openAccountOnEntry={openAccountOnEntry} fixture={benefits} onVerify={verifyFromProfile} onOverlayChange={setProfileOverlay} />
      </View> : <View style={styles.feed} testID="market-home">
        <View style={styles.lead}>
          <Text accessibilityRole="header" style={[styles.title, strong]}>{copy.market}</Text>
          <Text style={[styles.body, regular]}>{copy.marketIntro}</Text>
          {journey.reward === 'available' && <View style={styles.badge}><Text style={[styles.eyebrow, strong]}>{copy.rewardAvailable}</Text></View>}
        </View>
        <Text accessibilityRole="header" style={[styles.groupHeading, strong]}>{copy.inventory}</Text>
        <View style={styles.rows}>
          {growerListings.map(item => (
            <Pressable key={item.id} accessibilityRole="button" accessibilityLanguage={locale} onPress={() => pickGrowerLot(item)}
              testID={'market-grower-' + item.id} onFocus={() => setFocusedLot(item.id)} onBlur={() => setFocusedLot(null)}
              style={({ pressed }) => [styles.row, pressed && styles.pressed, focusedLot === item.id && styles.focus]}>
              <Image source={{ uri: resolveGrowerImageUrl(item.imageUrl) }} style={styles.thumb} accessible={false} />
              <View style={styles.lotCopy}>
                <Text style={[styles.lotTitle, strong]}>{item.name}</Text>
                <Text style={[styles.muted, regular]}>{item.sellerName} · {item.sellerLocation} · {item.availableStockKg} {item.unit}</Text>
              </View>
              <Text style={[styles.rowPrice, strong]}>₹{item.pricePerUnit}</Text>
            </Pressable>
          ))}
          {(Object.keys(lots) as LotId[]).map(id => {
          const item = lots[id];
          const [title, district] = copy.lots[id];
          return <Pressable key={id} ref={node => { lotButtons.current[id] = node; }} accessibilityRole="button" accessibilityLanguage={locale} onPress={() => pick(id)}
            testID={'market-lot-' + id} onFocus={() => setFocusedLot(id)} onBlur={() => setFocusedLot(null)}
            style={({ pressed }) => [styles.row, pressed && styles.pressed, focusedLot === id && styles.focus]}>
            <Image source={item.artwork} style={styles.thumb} accessible={false} />
            <View style={styles.lotCopy}>
              <Text style={[styles.lotTitle, strong]}>{title}</Text>
              <Text style={[styles.muted, regular]}>{district} · {item.weight} {copy.unit}</Text>
            </View>
            <Text style={[styles.rowPrice, strong]}>₹{item.price}</Text>
          </Pressable>;
        })}</View>
      </View>}
      </Screen>
    </View>
    {showSheet && (selectedGrowerLot || (lot && labels)) && <View style={styles.modal} accessibilityViewIsModal role="dialog" aria-modal accessibilityLabel={selectedGrowerLot ? selectedGrowerLot.name : labels![0]}>
      <Pressable style={styles.shade} onPress={closeSheet} accessible={false} focusable={false} />
      <Animated.View style={[styles.sheet, { height: (keyboardOpen && intent === 'bid' ? '88%' : '60%') },
        { transform: [{ translateY: sheetProgress.interpolate({ inputRange: [0, 1], outputRange: [height * 0.6, 0] }) }] }]}>
        <View style={styles.sheetTop}>
          <View style={styles.handleTouch} {...dragHandle.panHandlers} aria-hidden><View style={styles.handle} /></View>
          <Pressable ref={sheetCloseRef} testID="market-close-lot" accessibilityRole="button" accessibilityLabel={copy.back}
            onPress={closeSheet} style={styles.sheetClose}><Text style={[styles.price, strong]}>×</Text></Pressable>
        </View>
        {selectedGrowerLot ? (
          <>
            <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{paddingBottom:insets.bottom}}>
              <View style={styles.detail} testID="market-grower-detail">
                <View style={styles.detailHead}>
                  <Image source={{ uri: resolveGrowerImageUrl(selectedGrowerLot.imageUrl) }} resizeMode="cover" style={styles.detailArt} accessible={false} />
                  <View style={styles.lotCopy}>
                    <Text style={[styles.eyebrow, strong]}>{selectedGrowerLot.sellerName} · {selectedGrowerLot.sellerLocation}</Text>
                    <Text accessibilityRole="header" style={[styles.title, strong]}>{selectedGrowerLot.name}</Text>
                  </View>
                </View>
                <View style={styles.facts}>
                  <View style={styles.fact}><Text style={[styles.muted, regular]}>{copy.ask}</Text><Text style={[styles.price, strong]}>₹{selectedGrowerLot.pricePerUnit}/{selectedGrowerLot.unit}</Text></View>
                  <View style={styles.fact}><Text style={[styles.muted, regular]}>{copy.quantity}</Text><Text style={[styles.price, strong]}>{selectedGrowerLot.availableStockKg} {selectedGrowerLot.unit}</Text></View>
                </View>
                <Text style={[styles.body, regular]}>{selectedGrowerLot.grade}{selectedGrowerLot.storageNote ? ` · ${selectedGrowerLot.storageNote}` : ''}</Text>
                {growerBids[selectedGrowerLot.id] ? (
                  <View style={[styles.end, styles.panel]} testID="market-grower-bid-confirmed" accessibilityLiveRegion="polite">
                    <Text style={[styles.panelTitle, strong]}>{copy.bidDone}</Text>
                    <Text style={[styles.body, regular]}>{copy.bidRecorded}: ₹{growerBids[selectedGrowerLot.id]}/{selectedGrowerLot.unit}</Text>
                  </View>
                ) : (
                  intent === 'bid' && journey.businessVerified && (
                    <View style={styles.panel} testID="market-bid-form">
                      <SetupField id="bid-price" label={copy.rate} locale={locale} inputMode="numeric" keyboardType="number-pad"
                        value={amount} maxLength={6} onChangeText={value => setGrowerDrafts(current => ({ ...current, [selectedGrowerLot.id]: localDigits(value).replace(/[^0-9]/g, '') }))}
                        onBlur={() => setTouched(true)} error={touched && !validAmount ? copy.badBid : undefined} />
                      <PrimaryButton {...localeButton} label={copy.submit} disabled={!validAmount}
                        onPress={() => {
                          Keyboard.dismiss();
                          const price = Number(amount);
                          setGrowerBids(current => ({ ...current, [selectedGrowerLot.id]: price }));
                          void queueBuyerBid({
                            id: `bid-buyer-${Date.now()}`,
                            listingId: selectedGrowerLot.id,
                            offeredPricePerKg: price,
                            requestedQtyKg: Math.min(50, selectedGrowerLot.availableStockKg),
                            buyerName: journey.businessProfile?.name || 'SWABHIMAAN Buyer',
                            buyerLocation: journey.businessProfile?.market || 'Local Market',
                          });
                          setIntent('none');
                        }} />
                      <SecondaryButton {...localeButton} label={copy.close} onPress={() => setIntent('none')} />
                    </View>
                  )
                )}
              </View>
            </ScrollView>
            {intent === 'none' && !growerBids[selectedGrowerLot.id] && <View style={[styles.sheetFooter, {paddingBottom:Math.max(insets.bottom, space.sm)}]}>
              <PrimaryButton {...localeButton} label={copy.bid}
                onPress={() => { if (journey.businessVerified) setIntent('bid'); else setIntent('verify'); }} />
            </View>}
          </>
        ) : (
          <>
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{paddingBottom:insets.bottom}}>
          <View style={styles.detail} testID="market-lot-detail">
              <View style={styles.detailHead}>
                <Image source={lot!.artwork} resizeMode="cover" style={styles.detailArt} accessible={false} />
                <View style={styles.lotCopy}>
                  <Text style={[styles.eyebrow, strong]}>{labels![1]}</Text>
                  <Text accessibilityRole="header" style={[styles.title, strong]}>{labels![0]}</Text>
                </View>
              </View>
              <View style={styles.facts}>
                <View style={styles.fact}><Text style={[styles.muted, regular]}>{copy.ask}</Text><Text style={[styles.price, strong]}>₹{lot!.price}/{copy.unit}</Text></View>
                <View style={styles.fact}><Text style={[styles.muted, regular]}>{copy.quantity}</Text><Text style={[styles.price, strong]}>{lot!.weight} {copy.unit}</Text></View>
              </View>
              <Text style={[styles.body, regular]}>{labels![2]}</Text>
              {bid ? <View style={[styles.end, styles.panel]} testID="market-bid-confirmed" accessibilityLiveRegion="polite">
                <Text style={[styles.panelTitle, strong]}>{copy.bidDone}</Text>
                <Text style={[styles.body, regular]}>{copy.bidRecorded}: ₹{bid.amount}/{copy.unit}</Text>
                {(subscriptionContact || journey.unlockedLot === journey.lot) ? <View style={styles.unlocked} testID="market-contact-unlocked" accessibilityLiveRegion="polite">
                  <Text style={[styles.lotTitle, strong]}>{copy.unlocked}</Text>
                  <Text style={[styles.muted, regular]}>{subscriptionContact ? profileCopy[locale].covered : copy.unlockedHelp}</Text>
                </View> : activePlan ? <PrimaryButton {...localeButton} label={profileCopy[locale].planUnlock}
                    onPress={() => { void trial.unlock({hasVoucher:journey.reward==='available'}).then(r=>{if(r.kind==='subscription')dispatch({type:'subscriptionContact'});}); }} /> : journey.reward === 'available' && <PrimaryButton {...localeButton} label={copy.unlock} onPress={() => dispatch({ type: 'redeem' })} />}
              </View> : <>
                {intent === 'bid' && journey.businessVerified && <View style={styles.panel} testID="market-bid-form">
                  <SetupField id="bid-price" label={copy.rate} locale={locale} inputMode="numeric" keyboardType="number-pad"
                    value={amount} maxLength={6} onChangeText={value => { if (journey.lot) { const id = journey.lot; setDrafts(current => ({ ...current, [id]: localDigits(value).replace(/[^0-9]/g, '') })); } }}
                    onBlur={() => setTouched(true)} error={touched && !validAmount ? copy.badBid : undefined} />
                  <PrimaryButton {...localeButton} label={copy.submit} disabled={!validAmount}
                    onPress={() => { Keyboard.dismiss(); dispatch({ type: 'bid', amount: Number(amount) }); setIntent('none'); }} />
                  <SecondaryButton {...localeButton} label={copy.close} onPress={() => setIntent('none')} />
                </View>}
              </>}
            </View>
        </ScrollView>
        {intent === 'none' && !bid && <View style={[styles.sheetFooter, {paddingBottom:Math.max(insets.bottom, space.sm)}]}>
          <PrimaryButton {...localeButton} label={copy.bid}
            onPress={() => { if (journey.businessVerified) setIntent('bid'); else setIntent('verify'); }} />
        </View>}
          </>
        )}
      </Animated.View>
    </View>}
    {showGate && <View style={[styles.modal, styles.gate]} accessibilityViewIsModal role="alertdialog" aria-modal accessibilityLabel={copy.verifyTitle}>
      <Pressable style={styles.shade} accessible={false} focusable={false} onPress={() => setIntent('none')} />
      <View style={[styles.panel, styles.gatePanel]} testID="market-verification-gate">
        <View ref={gateRef} tabIndex={-1}><Text accessibilityRole="header" style={[styles.panelTitle, strong]}>{copy.verifyTitle}</Text></View>
        <Text style={[styles.body, regular]}>{copy.verifyBody}</Text>
        <PrimaryButton {...localeButton} label={copy.start} onPress={begin} />
        <SecondaryButton {...localeButton} label={copy.close} onPress={() => setIntent('none')} />
      </View>
    </View>}
    <FirstBidReward visible={marketReady && journey.aadhaarIdentityConfirmed === true && journey.businessVerified && journey.showReward} locale={locale} onDismiss={dismissReward} profileTarget={profileTarget} />
  </>;
}

const styles = StyleSheet.create({
  marketSurface: { flex: 1 },
  modal: { ...StyleSheet.absoluteFillObject, zIndex: 10, justifyContent: 'flex-end', alignItems: 'center' },
  shade: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(18,34,25,0.40)' },
  sheet: { width:'100%', maxWidth:520, height:'60%', backgroundColor:colors.canvas,
    borderTopLeftRadius:24, borderTopRightRadius:24, overflow:'hidden' },
  sheetTop: { height:40, justifyContent:'center', alignItems:'center' },
  handleTouch: { width:105, height:40, justifyContent:'center', alignItems:'center' },
  handle: { width:32, height:4, borderRadius:2, backgroundColor:colors.border },
  sheetClose: { position:'absolute', right:10, top:0, width:44, height:44, alignItems:'center', justifyContent:'center', zIndex:2 },
  sheetFooter: { borderTopWidth:1, borderColor:colors.border, paddingTop:space.sm, paddingHorizontal:space.xl, backgroundColor:colors.canvas },
  gate: { justifyContent:'center', paddingHorizontal:24 },
  gatePanel: { width:'100%', maxWidth:390 },

  profileButton: { position:'absolute', top:0, right:0, width:44, height:44, alignItems:'center', justifyContent:'center', borderRadius:22, borderWidth:1, borderColor:colors.border, backgroundColor:colors.canvas },
  profileIcon: { width:18, height:20, alignItems:'center', gap:2, justifyContent:'center' },
  profileHead: { width:7, height:7, borderRadius:4, borderWidth:1.4, borderColor:colors.primary },
  profileShoulders: { width:14, height:7, borderTopLeftRadius:6, borderTopRightRadius:6, borderBottomLeftRadius:2, borderBottomRightRadius:2, borderWidth:1.4, borderColor:colors.primary },
  top: { marginTop: 22, paddingBottom: 16, borderBottomWidth: 1, borderColor: colors.border, justifyContent: 'center', minHeight: 56 },
  feed: { paddingTop: 28, paddingBottom: 30 }, lead: { gap: space.sm, marginBottom: 32 },
  title: { ...type.display, color: colors.text, flexShrink: 1 },
  body: { ...type.body, color: colors.secondary },
  groupHeading: { ...type.button, color: colors.text, marginBottom: 12 },
  rows: { gap: 10 },
  row: { minHeight: 88, padding: space.md, borderColor: colors.border, borderWidth: 1, borderRadius: radius.panel,
    backgroundColor: colors.surface, flexDirection: 'row', alignItems: 'center', gap: space.md },
  thumb: { width: 60, height: 60, borderRadius: radius.control },
  lotCopy: { flex: 1, minWidth: 0, gap: 3 },
  lotTitle: { ...type.button, color: colors.text },
  muted: { ...type.caption, color: colors.secondary },
  rowPrice: { ...type.button, color: colors.primary, flexShrink: 0 },
  focus: { outlineWidth: 2, outlineColor: colors.focus, outlineOffset: 2, outlineStyle: 'solid' },
  pressed: { backgroundColor: colors.primarySoft },
  detail: { gap: space.md, paddingTop: 4, paddingHorizontal: space.xl, paddingBottom: 32 },
  detailHead: { flexDirection: 'row', alignItems: 'center', gap: space.base, flexWrap: 'wrap' },
  detailArt: { width: 92, height: 92, borderRadius: radius.panel },
  eyebrow: { ...type.caption, color: colors.primary },
  facts: { flexDirection: 'row', gap: space.base },
  fact: { flex: 1, minWidth: 0, backgroundColor: colors.surface, padding: space.md, borderWidth: 1, borderColor: colors.border, borderRadius: radius.control },
  price: { ...type.button, color: colors.primary },
  panel: { padding: space.base, gap: space.md, backgroundColor: colors.surface, borderColor: colors.border, borderWidth: 1, borderRadius: radius.panel },
  panelTitle: { ...type.headline, fontSize: 21, lineHeight: 29, color: colors.text },
  end: { backgroundColor: colors.primarySoft },
  unlocked: { gap: space.xs, borderTopWidth: 1, borderColor: colors.border, paddingTop: space.md },
  badge: { alignSelf: 'flex-start', backgroundColor: colors.primarySoft, paddingHorizontal: space.md, paddingVertical: space.xs, borderRadius: radius.pill },
});
