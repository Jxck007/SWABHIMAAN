import { Redirect, useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { createElement, useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import {
  AccessibilityInfo,
  Animated,
  BackHandler,
  Easing,
  KeyboardAvoidingView,
  Linking,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  useWindowDimensions,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { MarketBottomNav } from '../../src/market/MarketBottomNav';
import { RoleBadge } from '../../src/ui/RoleBadge';
import { previewAuth } from '../../src/auth/service';
import { useAuthDraft } from '../../src/auth/state';
import { BillingFlow, makeBillingController } from '../../src/billing/BillingFlow';
import { getReviewLedger, spendReviewContact, recordReviewCoveredContact, subscribeReviewLedger } from '../../src/billing/review-ledger';
import { coinsForPaise } from '../../src/billing/domain';
import {
  canTransitionBuyerStatus,
  filterLotsByUnit,
  isBidExpired,
  isTerminalBuyerStatus,
  TWELVE_HOURS_MS,
  validateBidSubmission,
} from '../../src/market/bid-domain';
import {
  type BidFilterTab,
  type BuyerBid,
  type BuyerTab,
  defaultFilters,
  type FilterState,
  formatCurrency,
  formatWeight as formatStoredWeight,
  formatPricePerKg as formatStoredPrice,
  harvestTheme,
  initialBuyerBids,
  initialProduceLots,
  type ProduceLot,
} from '../../src/market/buyer-data';
import {
  AccountIcon,
  BackArrowIcon,
  BellIcon,
  FilterIcon,
  MapPinIcon,
  SearchIcon,
} from '../../src/market/BuyerIcons';
import {
  PlaceBidSheet,
  ReviewCounterofferSheet,
  SearchFiltersSheet,
  WithdrawBidDialog,
} from '../../src/market/BuyerModals';
import {
  clearPendingBuyerBidActions,
  clearPendingBuyerBids,
  fetchAuthoritativeSync,
  getGrowerOrigin,
  GROWER_URL,
  isAuthoritativeSyncConfigured,
  isTrustedGrowerMessage,
  loadBuyerBidsSnapshot,
  loadGrowerBidStatuses,
  loadGrowerListings,
  loadPendingBuyerBidActions,
  loadPendingBuyerBids,
  queueBuyerBid,
  queueBuyerBidAction,
  resolveGrowerImageUrl,
  publicListingProjection,
  publicBidStatusProjection,
  readyStock,
  saveBuyerBidsSnapshot,
  saveGrowerBidStatuses,
  saveGrowerListings,
  submitBidActionToServer,
  submitBidToServer,
  type SyncedGrowerBidStatus,
  type SyncedGrowerListing,
} from '../../src/market/grower-sync';
import { reconcileBuyerBid } from '../../src/market/bid-reconciliation';
import { availableProduceCategories, normalizeProduceCategory } from '../../src/market/category';
import { categoryLabel, marketCopy } from '../../src/market/copy';
import { marketGrowerCode, marketPrice, marketProduceName, marketQuantity, marketUnitLabel } from '../../src/market/presentation';
import { narrowWidth } from '../../src/ui/useNarrow';
import { NotificationBadge } from '../../src/ui/NotificationBadge';
import { BuyerNotificationsSheet } from '../../src/market/BuyerNotificationsSheet';
import { useMarketJourney } from '../../src/market/state';
import { languageFonts, onboardingCopy } from '../../src/onboarding/copy';
import { useKeyboardViewport } from '../../src/auth/useKeyboardViewport';
import { OnboardingHeader } from '../../src/onboarding/OnboardingHeader';
import { StepProgress } from '../../src/onboarding/StepProgress';
import { identityReviewCopy } from '../../src/setup/identity-review-copy';
import { useOnboardingPreferences } from '../../src/onboarding/preferences';
import { TradingModeSwitch } from '../../src/onboarding/TradingModeSwitch';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { reviewVariant } from '../../src/profile/benefits';
import { ProfileExperience } from '../../src/profile/ProfileExperience';
import { FirstBidReward } from '../../src/rewards/FirstBidReward';
import { useRegistrationRewardGate } from '../../src/rewards/useRegistrationRewardGate';
import { useIsFocused } from '@react-navigation/native';
import { useSavedLots } from '../../src/market/useSavedLots';
import { useLocalBackHistory } from '../../src/navigation/useLocalBackHistory';
import { rewardCopy } from '../../src/rewards/reward-copy';
import { samplePhone, tearCopy } from '../../src/rewards/tear-copy';
import { TearTicketSheet } from '../../src/rewards/TearTicketSheet';
import { CoinUnlock } from '../../src/rewards/CoinUnlock';
import { UnlockContactBar } from '../../src/market/UnlockContact';
import { entitlements } from '../../src/billing/entitlements';
import { useEntitlementNow } from '../../src/billing/useEntitlementNow';
import { colors } from '../../src/ui/tokens';

import { LotPhoto } from '../../src/market/LotPhoto';
import { LotGallery } from '../../src/market/LotGallery';
import {
  BuyerBidsFilterButton,
  BuyerBidsFilterSheet,
  DEFAULT_BUYER_BIDS_FILTER,
  countActiveBuyerBidsFilters,
  filterAndSortBuyerBids,
  type BuyerBidsFilterState,
} from '../../src/market/BuyerBidsFilterSheet';
import { marketStyles } from '../../src/market/market-styles';
import { fitTextStyles } from '../../src/ui/typography';
import { FadeEdgeScroll } from '../../src/ui/FadeEdgeScroll';
import { StateMascot } from '../../src/brand/StateMascot';
import { currentOfferDrafts, loadOfferDrafts, offerDraftsLoaded, saveOfferDrafts } from '../../src/market/offer-drafts';
import { BrandWordmark } from '../../src/brand/BrandWordmark';
import { MarketLineIcon } from '../../src/market/MarketLineIcon';

type NotificationKind = 'accepted' | 'rejected' | 'counteroffer' | 'withdrawn' | 'expired';

function productNameFont(value: string) {
  return { fontFamily: /[\u0B80-\u0BFF]/.test(value) ? 'NotoTamil700' : /[\u0900-\u097F]/.test(value) ? 'NotoDevanagari700' : 'Manrope700' };
}

interface BuyerNotification {
  id: string;
  kind: NotificationKind;
  title: string;
  detail: string;
  time: string;
  read: boolean;
}

function formatCountdown(expiresAtMs: number | undefined, nowMs: number): string | null {
  if (!expiresAtMs) return null;
  const rem = Math.max(0, expiresAtMs - nowMs);
  if (rem <= 0) return '00h 00m 00s';
  const totalSec = Math.floor(rem / 1000);
  const h = Math.floor(totalSec / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const s = totalSec % 60;
  return `${String(h).padStart(2, '0')}h ${String(m).padStart(2, '0')}m ${String(s).padStart(2, '0')}s`;
}

function mapSyncedListingToLot(item: SyncedGrowerListing, index: number): ProduceLot {
  const category=normalizeProduceCategory(item.category);
  const gallery = [...new Set([item.imageUrl,...(Array.isArray(item.imageUrls)?item.imageUrls:[])])]
    .map(resolveGrowerImageUrl).filter(Boolean).slice(0,3).map(uri=>({uri}));
  const primaryImg = gallery[0] ?? {uri:''};
  return {
    id: `synced-${item.id}`,
    title: item.name,
    category,
    grade: item.grade?.trim() || undefined,
    harvestDate: item.harvestDate,
    askingRate: item.pricePerUnit,
    availableKg: readyStock(item),
    unit: item.unit?.toLowerCase() === 'box' ? 'box' : 'kg',
    growerCode: `Grower #${item.lotCode || `G-${700 + index}`}`,
    sellerVerified: false,
    image: primaryImg,
    images: gallery.length > 0 ? gallery : [primaryImg],
    syncedListingId: item.id,
  };
}

function getBadgeProps(
  bid: BuyerBid,
  copy: (typeof marketCopy)['en'],
  locale: keyof typeof marketCopy
): { label: string; bg: string; text: string } {
  if (bid.pendingOperation) return { label: copy.confirmationPending, bg: harvestTheme.amberBg, text: harvestTheme.amberText };
  switch (bid.status) {
    case 'counteroffer':
      return {
        label: `${copy.statusCounter}: ${marketPrice(bid.counterPrice ?? bid.offerPrice, bid.unit ?? 'kg', locale)}`,
        bg: harvestTheme.amberBg,
        text: harvestTheme.amberText,
      };
    case 'top_bidder':
      return { label: copy.statusAwaiting, bg: harvestTheme.softMint, text: harvestTheme.onSoftMint };
    case 'accepted':
      return { label: bid.confirmationSource === 'server' ? copy.statusAccepted : '', bg: harvestTheme.softMint, text: harvestTheme.onSoftMint };
    case 'withdrawn':
      return { label: copy.statusWithdrawn, bg: harvestTheme.neutralBg, text: harvestTheme.neutralText };
    case 'declined':
      return { label: copy.statusDeclined, bg: harvestTheme.coralBg, text: harvestTheme.coralText };
    case 'expired':
      return { label: copy.statusExpired, bg: harvestTheme.neutralBg, text: harvestTheme.neutralText };
    case 'awaiting':
    default:
      return { label: copy.statusAwaiting, bg: harvestTheme.neutralBg, text: harvestTheme.neutralText };
  }
}

export default function Marketplace() {
  const router = useRouter();
  const rawBenefits = useLocalSearchParams<{ benefits?: string }>().benefits;
  const benefits =
    reviewVariant(rawBenefits) ?? reviewVariant(process.env.EXPO_PUBLIC_SWABHIMAAN_BENEFITS_FIXTURE);
  const { marketReady } = useAuthDraft();
  const { locale, role, activeMode, setActiveMode } = useOnboardingPreferences();
  // One sheet of English sizes, refitted for Tamil and Hindi letters.
  const styles = useMemo(() => fitTextStyles(marketStyles, locale, /(money|count|price|amount|total|value|bigstat)(primary|dark)?$/i), [locale]);
  const { journey, dispatch } = useMarketJourney();
  const rewardRouteFocused = useIsFocused();
  useRegistrationRewardGate(previewAuth && marketReady && activeMode === 'buyer');
  const copy = marketCopy[locale];
  const formatPricePerKg = (price: number, unit: 'kg' | 'box' = 'kg') => marketPrice(price, unit, locale);
  const formatWeight = (qty: number, unit: 'kg' | 'box' = 'kg') => marketQuantity(qty, unit, locale);
  const lotName = (lot: ProduceLot) => marketProduceName(lot.id, lot.title, locale);
  const bidName = (bid: BuyerBid) => marketProduceName(bid.lotId, bid.title, locale);
  const growerCode = (code: string) => marketGrowerCode(code, locale);
  const reward = rewardCopy[locale];
  const fonts = languageFonts(locale);
  const strongFont = { fontFamily: fonts.strong };
  const regularFont = { fontFamily: fonts.regular };

  const [activeTab, setActiveTab] = useState<BuyerTab>('dashboard');
  const [workspaceCompact,setWorkspaceCompact]=useState(false);
  const mainScroll=useRef<ScrollView>(null);
  const saved=useSavedLots();
  const {width}=useWindowDimensions();
  const compactMarket=width<narrowWidth;
  // Tamil status words are longer than the badge column on every phone.
  const pillBelow=compactMarket||locale==='ta';
  const [searchFocused,setSearchFocused]=useState(false);
  const {keyboardOpen}=useKeyboardViewport(searchFocused);
  const t=(en:string,ta:string,hi:string)=>locale==='ta'?ta:locale==='hi'?hi:en;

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
  const [profileBackDepth,setProfileBackDepth]=useState(0);
  const profileBack=useRef<(()=>boolean)|null>(null);
  const billingBack=useRef<(()=>void)|null>(null);
  const onProfileBackState=useCallback((depth:number,back:()=>boolean)=>{profileBack.current=back;setProfileBackDepth(depth);},[]);
  const onBillingBackRequest=useCallback((back:()=>void)=>{billingBack.current=back;},[]);

  const [selectedLot, setSelectedLot] = useState<ProduceLot | null>(null);
  const [previewLot, setPreviewLot] = useState<ProduceLot | null>(null);
  const previewReturnLot = useRef<ProduceLot | null>(null);
  const [selectedDeal, setSelectedDeal] = useState<BuyerBid | null>(null);
  useEffect(()=>{if(!selectedLot&&!selectedDeal&&!showProfile){mainScroll.current?.scrollTo({y:0,animated:false});setWorkspaceCompact(false);}},[activeTab,selectedLot,selectedDeal,showProfile]);
  const [bidTargetLot, setBidTargetLot] = useState<ProduceLot | null>(null);
  const [gateLot, setGateLot] = useState<ProduceLot | null>(null);
  const [subscribePromptLot, setSubscribePromptLot] = useState<ProduceLot | null>(null);
  const [billingOpen, setBillingOpen] = useState(false);
  const billingController = useMemo(() => makeBillingController(role), [role]);
  const getScopedLedger = useCallback(() => getReviewLedger(role), [role]);
  const billingReviewLedger = useSyncExternalStore(subscribeReviewLedger, getScopedLedger, getScopedLedger);
  const [billingWithCoins, setBillingWithCoins] = useState(false);
  const [coinBid, setCoinBid] = useState<{ bid: BuyerBid; left: number } | null>(null);
  const [tearBid, setTearBid] = useState<BuyerBid | null>(null);
  const [reduceMotion, setReduceMotion] = useState(false);
  const tabEnter = useRef(new Animated.Value(1)).current;
  useEffect(() => {
    if (reduceMotion) {
      tabEnter.setValue(1);
      return;
    }
    tabEnter.setValue(0);
    const anim = Animated.timing(tabEnter, {
      toValue: 1,
      duration: 200,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: Platform.OS !== 'web',
    });
    anim.start();
    return () => anim.stop();
  }, [activeTab, reduceMotion, tabEnter]);
  const [preservedLotForBilling, setPreservedLotForBilling] = useState<ProduceLot | null>(null);
  // Typed offers are kept on the phone, so an offer started before verification comes back ready to send.
  const [draftsByLot, setDraftsByLot] = useState<
    Record<string, { priceText: string; qtyText: string }>
  >(() => currentOfferDrafts());
  const [resumedOfferLotId, setResumedOfferLotId] = useState<string | null>(null);
  // A short happy moment with the small mascot when an offer goes out or a deal is accepted.
  const [win, setWin] = useState<{ kind: 'sent' | 'accepted'; at: number } | null>(null);
  useEffect(() => {
    if (!win) return;
    const timer = setTimeout(() => setWin(null), 3200);
    return () => clearTimeout(timer);
  }, [win]);
  useEffect(() => {
    let live = true;
    void loadOfferDrafts().then(saved => { if (live) setDraftsByLot(prev => ({ ...saved, ...prev })); });
    return () => { live = false; };
  }, []);
  useEffect(() => { if (offerDraftsLoaded()) saveOfferDrafts(draftsByLot); }, [draftsByLot]);
  const pendingVerificationLotRef = useRef<ProduceLot | null>(null);
  const verificationNavigationRef = useRef(false);
  const [counterTargetBid, setCounterTargetBid] = useState<BuyerBid | null>(null);
  const [withdrawTargetBid, setWithdrawTargetBid] = useState<BuyerBid | null>(null);
  const pendingBidActions = useRef(new Set<string>());
  const pendingLots = useRef(new Set<string>());
  const [selectedBidDetail, setSelectedBidDetail] = useState<BuyerBid | null>(null);
  const [filtersVisible, setFiltersVisible] = useState(false);

  const [searchQuery, setSearchQuery] = useState('');
  const [filters, setFilters] = useState<FilterState>(defaultFilters);
  const sortLabel=({price_asc:t('Price: low to high','விலை: குறை முதல் அதிகம்','दर: कम से अधिक'),price_desc:t('Price: high to low','விலை: அதிகம் முதல் குறை','दर: अधिक से कम'),stock_desc:t('Highest stock','அதிக இருப்பு','अधिकतम स्टॉक')})[filters.sortBy];
  const [bidFilter, setBidFilter] = useState<BidFilterTab>('All');
  const [bidsSheetFilter, setBidsSheetFilter] = useState<BuyerBidsFilterState>(DEFAULT_BUYER_BIDS_FILTER);
  const [bidsFilterOpen, setBidsFilterOpen] = useState(false);
  const [bids, setBids] = useState<BuyerBid[]>(initialBuyerBids);
  const [bidsHydrated, setBidsHydrated] = useState(false);
  const [notificationsHydrated, setNotificationsHydrated] = useState(false);
  const [syncedLots, setSyncedLots] = useState<ProduceLot[]>([]);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [notificationsClosing, setNotificationsClosing] = useState(false);
  const requestCloseNotifications = useCallback(() => setNotificationsClosing(true), []);
  const finishCloseNotifications = useCallback(() => {
    setNotificationsOpen(false);
    setNotificationsClosing(false);
  }, []);
  const [notifications, setNotifications] = useState<BuyerNotification[]>([
    {
      id: 'notif-init-1',
      kind: 'counteroffer',
      title: 'Counteroffer Received',
      detail: 'Fresh Nashik Tomatoes · ₹28/kg',
      time: '10m ago',
      read: false,
    },
    {
      id: 'notif-init-2',
      kind: 'accepted',
      title: 'Deal Accepted',
      detail: 'Fresh Nashik Tomatoes · 1,000 Kg @ ₹28/kg',
      time: '1d ago',
      read: true,
    },
  ]);
  const [profileOverlay, setProfileOverlay] = useState(false);

  const profileTarget = useRef<View>(null);
  const bridgeIframeRef = useRef<HTMLIFrameElement | null>(null);
  const dismissReward = useCallback(() => dispatch({ type: 'dismissReward' }), [dispatch]);

  useEffect(() => {
    void AccessibilityInfo.isReduceMotionEnabled().then(setReduceMotion).catch(() => {});
  }, []);

  const closeTopLayer = (): boolean => {
    if (billingOpen) {
      if(billingBack.current)billingBack.current();else setBillingOpen(false);
      return true;
    }
    if (tearBid) {setTearBid(null);return true;}
    if (coinBid) {setCoinBid(null);return true;}
    if (selectedBidDetail) {setSelectedBidDetail(null);return true;}
    if (notificationsOpen) {requestCloseNotifications();return true;}
    if (subscribePromptLot) {setSubscribePromptLot(null);restorePreview();return true;}
    if (gateLot) {dismissVerificationGate();return true;}
    if (withdrawTargetBid) {setWithdrawTargetBid(null);return true;}
    if (counterTargetBid) {setCounterTargetBid(null);return true;}
    if (bidTargetLot) {setBidTargetLot(null);restorePreview();return true;}
    if (previewLot) {setPreviewLot(null);return true;}
    if (filtersVisible) {setFiltersVisible(false);return true;}
    return false;
  };
  const closeWorkspaceLayer=()=>{
    if(closeTopLayer())return true;
    if(showProfile){
      if(profileBackDepth>0&&profileBack.current?.())return true;
      setShowProfile(false);return true;
    }
    if(selectedDeal){setSelectedDeal(null);return true;}
    if(selectedLot){setPreviewLot(selectedLot);setSelectedLot(null);return true;}
    if(activeTab==='saved'){setActiveTab('market');return true;}
    if(activeTab!=='dashboard'){setActiveTab('dashboard');return true;}
    return false;
  };
  const localDepth=(activeTab==='dashboard'?0:activeTab==='saved'?2:1)
    +(selectedLot?2:selectedDeal?1:previewLot||previewReturnLot.current?1:0)
    +(showProfile?1+profileBackDepth:0)
    +[billingOpen,tearBid,coinBid,selectedBidDetail,notificationsOpen,subscribePromptLot,gateLot,withdrawTargetBid,counterTargetBid,bidTargetLot,filtersVisible].filter(Boolean).length;
  useLocalBackHistory(rewardRouteFocused && marketReady && activeMode === 'buyer',localDepth,closeWorkspaceLayer);
  useEffect(() => {
    if(!rewardRouteFocused)return;
    if (Platform.OS === 'web') {
      const onKeyDown = (event: KeyboardEvent) => {
        // RN Web Modal owns Escape. Only handle non-modal workspace pages.
        if (event.key!=='Escape'||profileOverlay||notificationsOpen||billingOpen||selectedBidDetail||subscribePromptLot||gateLot||withdrawTargetBid||counterTargetBid||bidTargetLot||previewLot||filtersVisible)return;
        if(showProfile)setShowProfile(false);
        else if(selectedDeal)setSelectedDeal(null);
        else if(selectedLot){setPreviewLot(selectedLot);setSelectedLot(null);}
        else if(activeTab==='saved')setActiveTab('market');
      };
      window.addEventListener('keydown',onKeyDown);
      return()=>window.removeEventListener('keydown',onKeyDown);
    }
    if(Platform.OS==='android'){
      const sub=BackHandler.addEventListener('hardwareBackPress',closeWorkspaceLayer);
      return()=>sub.remove();
    }
    return undefined;
  });

  const pushNotification = useCallback(
    (kind: NotificationKind, title: string, detail: string) => {
      if (kind === 'accepted' && title === 'Deal Accepted') setWin({ kind: 'accepted', at: Date.now() });
      setNotifications((prev) => {
        const duplicate = prev.some(
          (n) => n.kind === kind && n.title === title && n.detail === detail && !n.read
        );
        if (duplicate) return prev;
        return [
          {
            id: `notif-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            kind,
            title,
            detail,
            time: 'Just now',
            read: false,
          },
          ...prev,
        ];
      });
    },
    []
  );

  const unreadNotificationCount = useMemo(
    () => notifications.filter((n) => !n.read).length,
    [notifications]
  );

  const markAllNotificationsRead = useCallback(() => {
    setNotifications((prev) => prev.map((n) => (n.read ? n : { ...n, read: true })));
  }, []);

  const applyGrowerStatuses = useCallback(
    (growerStatuses: SyncedGrowerBidStatus[], source: 'bridge' | 'server') => {
      if (growerStatuses.length === 0) return;
      const statusMap = new Map(growerStatuses.map((status) => [status.id, status]));
      setBids(prev => prev.map(bid => {
        const match = statusMap.get(bid.id);
        if (!match) return bid;
        const next = reconcileBuyerBid(bid, match, source);
        if (next !== bid && next.status !== bid.status) {
          const title = next.status === 'accepted' ? 'Deal Accepted' : next.status === 'counteroffer' ? 'Counteroffer Received' : next.status === 'expired' ? 'Bid Expired' : next.status === 'withdrawn' ? 'Bid Withdrawn' : 'Bid Rejected';
          const kind = next.status === 'accepted' ? 'accepted' : next.status === 'counteroffer' ? 'counteroffer' : next.status === 'expired' ? 'expired' : next.status === 'withdrawn' ? 'withdrawn' : 'rejected';
          pushNotification(kind, title, `${bid.title} · ${formatStoredWeight(bid.quantityKg, bid.unit ?? 'kg')}`);
        }
        return next;
      }));
    }, [pushNotification]
  );

  const flushToGrowerBridge = useCallback(async () => {
    if (isAuthoritativeSyncConfigured || Platform.OS !== 'web' || !bridgeIframeRef.current?.contentWindow) return;
    const targetOrigin = getGrowerOrigin();
    if (!targetOrigin) return;
    const [pendingBids, pendingActions] = await Promise.all([
      loadPendingBuyerBids(),
      loadPendingBuyerBidActions(),
    ]);
    if (pendingBids.length > 0) {
      bridgeIframeRef.current.contentWindow.postMessage(
        { type: 'agriconnect:buyer-bids', bids: pendingBids },
        targetOrigin
      );
    }
    if (pendingActions.length > 0) {
      bridgeIframeRef.current.contentWindow.postMessage(
        { type: 'agriconnect:buyer-bid-actions', actions: pendingActions },
        targetOrigin
      );
    }
  }, []);

  useEffect(() => {
    if (Platform.OS !== 'web' || isAuthoritativeSyncConfigured) return;
    const onMessage = (event: MessageEvent) => {
      if (!isTrustedGrowerMessage(event, bridgeIframeRef.current?.contentWindow ?? null)) return;
      if (event.data?.type === 'agriconnect:sync' && Array.isArray(event.data.listings)) {
        const syncedListings = publicListingProjection(event.data.listings as SyncedGrowerListing[]);
        void saveGrowerListings(syncedListings);
        setSyncedLots(syncedListings.map(mapSyncedListingToLot));
        if (Array.isArray(event.data.bids)) {
          const syncedBids = publicBidStatusProjection(event.data.bids as SyncedGrowerBidStatus[]);
          void saveGrowerBidStatuses(syncedBids);
          applyGrowerStatuses(syncedBids, 'bridge');
        }
      }
      if (event.data?.type === 'agriconnect:buyer-bids-ack') {
        if (Array.isArray(event.data.ids) && event.data.ids.length > 0) {
          const ackIds = new Set(event.data.ids as string[]);
          void clearPendingBuyerBids(event.data.ids as string[]);
          setBids(prev => prev.map(b => ackIds.has(b.id) && b.pendingOperation === 'submission' ? {...b, pendingOperation: undefined, confirmationSource: 'bridge'} : b));
        }
        if (Array.isArray(event.data.rejectedIds) && event.data.rejectedIds.length > 0) {
          const rejectedSet = new Set(event.data.rejectedIds as string[]);
          void clearPendingBuyerBids(event.data.rejectedIds as string[]);
          setBids((prev) =>
            prev.map((b) =>
              rejectedSet.has(b.id) && !isTerminalBuyerStatus(b.status)
                ? { ...b, status: 'declined', pendingOperation: undefined, updatedAt: 'Rejected' }
                : b
            )
          );
          pushNotification(
            'rejected',
            'Bid Not Accepted',
            'Lot stock or rate changed before submission.'
          );
        }
      }
      if (event.data?.type === 'agriconnect:buyer-bid-actions-ack') {
        if (Array.isArray(event.data.ids)) void clearPendingBuyerBidActions(event.data.ids as string[]);
        if (Array.isArray(event.data.rejectedIds) && event.data.rejectedIds.length) {
          const rejected = new Set<string>(event.data.rejectedIds);
          void clearPendingBuyerBidActions([...rejected]);
          setBids(prev => prev.map(bid => rejected.has(bid.id) && bid.pendingOperation && bid.pendingOperation !== 'submission' ? {...bid, pendingOperation:undefined} : bid));
          pushNotification('rejected','Action Not Accepted','Lot stock or rate changed before submission.');
        }
      }
    };
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, [applyGrowerStatuses, pushNotification]);

  useEffect(() => {
    if (!isAuthoritativeSyncConfigured) return;
    let active = true;
    const syncOnce = async () => {
      const snap = await fetchAuthoritativeSync();
      if (!active || !snap) return;
      void saveGrowerListings(snap.listings);
      setSyncedLots(snap.listings.map(mapSyncedListingToLot));
      if (snap.bids.length > 0) {
        void saveGrowerBidStatuses(snap.bids);
        applyGrowerStatuses(snap.bids, 'server');
      }
    };
    void syncOnce();
    const timer = setInterval(() => {
      void syncOnce();
    }, 8000);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [applyGrowerStatuses]);

  useEffect(() => {
    const id = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    setBids((prev) => {
      const expiredNow: BuyerBid[] = [];
      let changed = false;
      const next = prev.map((b) => {
        const isActive =
          b.status === 'counteroffer' || b.status === 'awaiting' || b.status === 'top_bidder';
        if (isActive && !b.pendingOperation && b.expiresAtMs && b.expiresAtMs <= nowMs) {
          changed = true;
          expiredNow.push(b);
          return { ...b, status: 'expired' as const, updatedAt: 'Expired' };
        }
        return b;
      });
      if (!changed) return prev;
      expiredNow.forEach((b) => {
        pushNotification(
          'expired',
          'Bid Expired',
          `${b.title} · ${formatStoredWeight(b.quantityKg, b.unit ?? 'kg')} @ ${formatStoredPrice(b.offerPrice, b.unit ?? 'kg')}`
        );
      });
      return next;
    });
  }, [nowMs, pushNotification]);

  useFocusEffect(
    useCallback(() => {
      dispatch({ type: 'cancel' });
      void Promise.all([
        loadGrowerListings(),
        loadGrowerBidStatuses(),
        loadBuyerBidsSnapshot<BuyerBid>(),
      ]).then(([items, growerStatuses, savedBids]) => {
        setSyncedLots(items.map(mapSyncedListingToLot));
        const statusMap = new Map(growerStatuses.map(status => [status.id, status]));
        setBids(prev => (savedBids.length > 0 ? savedBids : prev).map(bid => {
          const match = statusMap.get(bid.id);
          // Persistent state is local cache, never proof of server-side contact release.
          return match && !isAuthoritativeSyncConfigured ? reconcileBuyerBid(bid, match, 'bridge') : bid;
        }));
        setBidsHydrated(true);
      });
    }, [dispatch])
  );

  useEffect(() => {
    if(bidsHydrated) void saveBuyerBidsSnapshot(bids);
  }, [bids,bidsHydrated]);

  // Preserve read state when switching between Buyer and Grower without copying
  // grower notifications into the buyer workspace.
  useEffect(()=>{
    let alive=true;
    void AsyncStorage.getItem('swabhimaan.buyer.notifications.v1').then(raw=>{
      if(!alive)return;
      try {
        const data=JSON.parse(raw??'null');
        if(Array.isArray(data)) setNotifications(data.filter(item=>typeof item?.id==='string'&&typeof item?.read==='boolean').slice(0,100));
      }catch{/* malformed local cache: retain initial state */}
    }).catch(()=>{}).finally(()=>{if(alive)setNotificationsHydrated(true);});
    return ()=>{alive=false;};
  },[]);
  useEffect(()=>{
    if(notificationsHydrated) void AsyncStorage.setItem('swabhimaan.buyer.notifications.v1',JSON.stringify(notifications.slice(0,100))).catch(()=>{});
  },[notifications,notificationsHydrated]);

  // Keep the originating gate and preview in same-route history while Expo
  // owns the separate verification route. Hide the modal on blur; when Back
  // returns, the same gate can resume or be cancelled one layer at a time.
  useEffect(() => {
    if (!rewardRouteFocused) verificationNavigationRef.current=false;
  },[rewardRouteFocused]);

  const allLots = useMemo(() => [...syncedLots, ...initialProduceLots], [syncedLots]);
  useEffect(() => {
    // Verification may remount this route and Expo may still be reconciling
    // its local history when the earned gift presentation exits. Re-resolve
    // the existing navigation intent against current stock once the route
    // and modal queue are settled; this action does not place a bid.
    if(!rewardRouteFocused || journey.showReward || journey.showRewardPresentation || journey.step!=='browse' ||
      !journey.businessVerified || journey.aadhaarIdentityConfirmed!==true || !journey.pendingOfferLotId)return;
    const lot=allLots.find(item=>item.id===journey.pendingOfferLotId&&item.availableKg>0);
    const timer=setTimeout(()=>{
      pendingVerificationLotRef.current=null;
      dispatch({type:'clearOfferIntent'});setGateLot(null);
      if(lot){setActiveTab('market');setResumedOfferLotId(lot.id);requestPlaceBid(lot);}
    },250);
    return ()=>clearTimeout(timer);
  // requestPlaceBid reads the current render's buyer/entitlement guards.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  },[rewardRouteFocused,journey.showReward,journey.showRewardPresentation,journey.step,journey.businessVerified,journey.aadhaarIdentityConfirmed,journey.pendingOfferLotId,allLots]);

  const savedLots = useMemo(() => saved.ids.map(id=>({id,lot:allLots.find(lot=>lot.id===id&&lot.availableKg>0)})),[allLots,saved.ids]);
  const categoryIds=useMemo(()=>availableProduceCategories(allLots),[allLots]);
  const filtersActive = filters.category!==defaultFilters.category || filters.unit!==defaultFilters.unit || !!filters.minPrice.trim() || !!filters.maxPrice.trim() || !!filters.minQuantity.trim() || filters.sortBy!==defaultFilters.sortBy;
  const filteredLots = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const matching = allLots.filter(lot => {
      if (filters.category !== 'All' && lot.category !== filters.category) return false;
      return !q || lot.title.toLowerCase().includes(q) || marketProduceName(lot.id, lot.title, locale).toLowerCase().includes(q) || lot.growerCode.toLowerCase().includes(q) || marketGrowerCode(lot.growerCode, locale).toLowerCase().includes(q);
    });
    return filterLotsByUnit(matching, filters);
  }, [allLots, searchQuery, filters, locale]);

  const activeBids = useMemo(
    () =>
      bids.filter(
        (b) => b.status === 'counteroffer' || b.status === 'awaiting' || b.status === 'top_bidder'
      ),
    [bids]
  );
  const acceptedDeals = useMemo(() => bids.filter((b) => b.status === 'accepted'), [bids]);
  const counterofferCount = useMemo(
    () => bids.filter((b) => b.status === 'counteroffer').length,
    [bids]
  );
  const awaitingCount = useMemo(
    () => bids.filter((b) => b.status === 'awaiting' || b.status === 'top_bidder').length,
    [bids]
  );

  const dealValue=useMemo(()=>acceptedDeals.reduce((sum,b)=>sum+b.offerPrice*b.quantityKg,0),[acceptedDeals]);

  const lotsById = useMemo(() => new Map(allLots.map((l) => [l.id, l])), [allLots]);
  const bidsFilterCount = useMemo(() => countActiveBuyerBidsFilters(bidsSheetFilter), [bidsSheetFilter]);
  const bidsAfterSheet = useMemo(
    () => filterAndSortBuyerBids(bids, lotsById, bidsSheetFilter, locale),
    [bids, lotsById, bidsSheetFilter, locale],
  );
  const bidTabCounts = useMemo<Record<BidFilterTab, number>>(() => {
    let active = 0;
    let accepted = 0;
    let withdrawn = 0;
    for (const b of bidsAfterSheet) {
      if (b.status === 'counteroffer' || b.status === 'awaiting' || b.status === 'top_bidder') {
        active += 1;
      } else if (b.status === 'accepted') {
        accepted += 1;
      } else if (b.status === 'withdrawn' || b.status === 'declined' || b.status === 'expired') {
        withdrawn += 1;
      }
    }
    return {
      All: bidsAfterSheet.length,
      Active: active,
      Accepted: accepted,
      Withdrawn: withdrawn,
    };
  }, [bidsAfterSheet]);

  const visibleBids = useMemo(() => {
    if (bidFilter === 'All') return bidsAfterSheet;
    if (bidFilter === 'Active') {
      return bidsAfterSheet.filter(
        (b) => b.status === 'counteroffer' || b.status === 'awaiting' || b.status === 'top_bidder'
      );
    }
    if (bidFilter === 'Accepted') return bidsAfterSheet.filter((b) => b.status === 'accepted');
    return bidsAfterSheet.filter((b) => b.status === 'withdrawn' || b.status === 'declined' || b.status === 'expired');
  }, [bidsAfterSheet, bidFilter]);

  const entitlementNow=useEntitlementNow(billingReviewLedger.membership?.expires);
  const contactEntitlements = entitlements({
    now:entitlementNow,
    membership:billingReviewLedger.membership,
    pass:journey.reward,
    wallet:billingReviewLedger.transactions.some(t=>t.kind==='recharge')
      ?{state:'confirmed',balancePaise:billingReviewLedger.walletPaise}:{state:'notEnabled'},
    verified:journey.businessVerified && journey.aadhaarIdentityConfirmed === true,
  });
  const contactWay = contactEntitlements.way;
  const contactSettlement=useRef(new Set<string>());

  if (!previewAuth || !marketReady) return <Redirect href="/" />;
  if (activeMode === 'grower') return <Redirect href="/grower" />;

  function restorePreview() {
    if (previewReturnLot.current) { setPreviewLot(previewReturnLot.current); previewReturnLot.current = null; }
  }
  function requestPlaceBid(lot: ProduceLot) {
    if (previewLot?.id === lot.id) { previewReturnLot.current = lot; setPreviewLot(null); }
    if (pendingLots.current.has(lot.id) || bids.some(bid => bid.lotId === lot.id && bid.pendingOperation === 'submission')) return;
    if (!journey.businessVerified || journey.aadhaarIdentityConfirmed !== true) {
      // Let the buyer type the offer first; the sheet's main button then keeps it and starts verification.
      setBidTargetLot(lot);
      return;
    }
    if (!contactEntitlements.canBid) {
      setSubscribePromptLot(lot);
      return;
    }
    setBidTargetLot(lot);
  }

  const contactOpened = (bid: BuyerBid) => Boolean(journey.openedContacts?.[bid.id]);
  function requestContact(bid: BuyerBid) {
    if (contactOpened(bid) || contactSettlement.current.has(bid.id)) return;
    if (contactWay === 'ticket') setTearBid(bid);
    else if (contactWay === 'membership') {contactSettlement.current.add(bid.id);recordReviewCoveredContact(role,bid.id);dispatch({ type: 'openContact', bidId: bid.id, with: 'membership' });}
    else if (contactWay === 'coins') {
      contactSettlement.current.add(bid.id);
      if (spendReviewContact(role) === 'spent') {
        dispatch({ type: 'openContact', bidId: bid.id, with: 'coins' });
        setCoinBid({ bid, left: coinsForPaise(getReviewLedger(role).walletPaise) });
      } else contactSettlement.current.delete(bid.id);
    } else if (contactWay === 'verify') setShowProfile(true);
    else { setBillingWithCoins(true); setBillingOpen(true); }
  }

  function dismissVerificationGate(){
    // A modal can close during Expo navigation. Only a deliberate cancellation
    // before verification begins clears the pending navigation intent. The
    // business screen's Cancel reducer handles cancelling that workflow.
    const navigating=verificationNavigationRef.current||journey.step==='business'||(journey.businessVerified&&journey.aadhaarIdentityConfirmed===true&&!!journey.pendingOfferLotId);
    if(!navigating){pendingVerificationLotRef.current=null;dispatch({type:'clearOfferIntent'});restorePreview();}
    setGateLot(null);
  }

  function startBusinessVerification(target: ProduceLot | null = gateLot) {
    if (!target || verificationNavigationRef.current) return;
    verificationNavigationRef.current=true;
    pendingVerificationLotRef.current = target;
    dispatch({type:'rememberOfferIntent',lotId:target.id});
    if (journey.businessVerified) {
      dispatch({ type: 'beginIdentityVerification', flow: 'combined' });
      router.push('/setup/aadhaar');
      return;
    }
    dispatch({ type: 'pick', lot: 'tomato' });
    dispatch({ type: 'begin' });
    router.push('/setup/business');
  }

  function handlePlaceBid(lot: ProduceLot, offerPrice: number, quantityKg: number) {
    if (pendingLots.current.has(lot.id) || bids.some(bid => bid.lotId === lot.id && bid.pendingOperation === 'submission')) return;
    const currentLot = allLots.find(item => item.id === lot.id);
    const unit = lot.unit ?? 'kg';
    const check = validateBidSubmission({
      availableKg: currentLot?.availableKg ?? 0,
      quantityRaw: String(quantityKg), rateRaw: String(offerPrice), step: unit === 'box' ? 5 : 50,
    });
    if (!check.ok || !currentLot || (currentLot?.unit ?? 'kg') !== unit || currentLot.askingRate !== lot.askingRate) {
      pushNotification('rejected', 'Offer Invalid', check.ok ? 'Lot stock or rate changed before submission.' : check.error);
      return;
    }
    const buyerName = journey.accountName?.trim() || journey.businessProfile?.name?.trim() || 'SWABHIMAAN';
    const buyerLocation = journey.businessProfile?.location.address.city || journey.businessProfile?.market || '';
    const expiresAtMs = Date.now() + TWELVE_HOURS_MS;
    const synced = !!lot.syncedListingId;
    pendingLots.current.add(lot.id);
    const newBid: BuyerBid = {
      id: `bid-${Date.now()}-${Math.random().toString(36).slice(2,8)}`,
      lotId: lot.id, title: lot.title, location: lot.location, growerCode: lot.growerCode,
      image: lot.image, images: lot.images, status: 'awaiting', offerPrice: check.price,
      quantityKg: check.quantityKg, unit, updatedAt: 'Just now', expiresAtMs,
      confirmationSource: 'local', pendingOperation: synced ? 'submission' : undefined,
    };
    setBids(prev => [newBid, ...prev]);
    // Keep the user's draft if transport confirmation is unavailable.
    const clearDraft = () => setDraftsByLot(prev => {
      const next = {...prev}; delete next[lot.id]; return next;
    });
    if (lot.syncedListingId) {
      const payload = {
        id: newBid.id, listingId: lot.syncedListingId,
        offeredPricePerKg: check.price, requestedQtyKg: check.quantityKg, unit,
        buyerName, buyerLocation, expiresAtMs,
      };
      if (isAuthoritativeSyncConfigured) {
        void submitBidToServer(payload).then(res => {
          if (res.ok) {
            setBids(prev => prev.map(b => b.id === newBid.id && b.pendingOperation === 'submission' ? {...b, pendingOperation: undefined, confirmationSource: 'server'} : b));
            clearDraft();
          } else {
            // Ambiguous response is not an explicit rejection: hold the original
            // id for snapshot reconciliation rather than sending a duplicate.
            if (res.status >= 400 && res.status < 500) {
              setBids(prev => prev.map(b => b.id === newBid.id ? {...b, status:'declined', pendingOperation: undefined, updatedAt:'Rejected'} : b));
            }
            pushNotification('rejected', res.status >= 400 && res.status < 500 ? 'Bid Not Accepted' : 'Confirmation Pending', res.error);
          }
        }).finally(() => pendingLots.current.delete(lot.id));
      } else {
        void queueBuyerBid(payload).then(queued => {
          if (queued) return flushToGrowerBridge();
          setBids(prev => prev.map(b => b.id === newBid.id ? {...b, pendingOperation: undefined, status:'declined'} : b));
          pushNotification('rejected', 'Bid Not Accepted', 'Local submission could not be saved.');
        }).finally(() => pendingLots.current.delete(lot.id));
      }
    } else {
      // Bundled fixtures are device-only and must not consume an entitlement.
      clearDraft();
      pendingLots.current.delete(lot.id);
    }
    previewReturnLot.current = null;
    setBidTargetLot(null);
    setSelectedLot(null);
    setBidFilter('Active');
    setActiveTab('bids');
    setWin({ kind: 'sent', at: Date.now() });
  }

  function performBidAction(bid: BuyerBid, action: 'accept' | 'decline' | 'withdraw', reason?: string) {
    const current = bids.find(item => item.id === bid.id);
    const target = action === 'accept' ? 'accepted' : action === 'decline' ? 'declined' : 'withdrawn';
    if (!current || current.pendingOperation || pendingBidActions.current.has(current.id) || !canTransitionBuyerStatus(current.status, target, current.expiresAtMs)) return;
    if (action === 'withdraw' && (!reason?.trim() || reason.trim().length > 240)) return;
    if (action === 'accept' && (current.counterPrice !== bid.counterPrice || current.quantityKg !== bid.quantityKg || current.unit !== bid.unit)) {
      pushNotification('rejected', 'Action Not Accepted', 'Lot stock or rate changed before submission.');
      setCounterTargetBid(null); return;
    }
    const actionPayload = {id: current.id, action, reason, expectedRate: current.counterPrice ?? current.offerPrice, requestedQtyKg: current.quantityKg, unit: current.unit ?? 'kg'} as const;
    pendingBidActions.current.add(current.id);
    const isSynced = current.lotId.startsWith('synced-');
    const complete = (source: 'local' | 'server', acceptedRate?: number) => {
      setBids(prev => prev.map(item => item.id === current.id ? {
        ...item, status: target, pendingOperation: undefined, confirmationSource: source,
        offerPrice: action === 'accept' ? acceptedRate ?? current.counterPrice ?? current.offerPrice : current.offerPrice,
        counterPrice: action === 'accept' ? undefined : current.counterPrice,
        withdrawalReason: reason ?? item.withdrawalReason, updatedAt: 'Just now',
        // The action endpoint has no verified contact-access or entitlement receipt.
        contactConfirmed: false, sellerContact: undefined,
      } : item));
      if (action === 'accept') setBidFilter('Accepted');
      pushNotification(action === 'accept' ? 'accepted' : action === 'withdraw' ? 'withdrawn' : 'rejected',
        action === 'accept' ? (source === 'server' ? 'Deal Accepted' : 'Offer Recorded Locally') : action === 'withdraw' ? 'Bid Withdrawn' : 'Counteroffer Declined', current.title);
    };
    if (!isSynced) {
      complete('local');
      pendingBidActions.current.delete(current.id);
    } else {
      setBids(prev => prev.map(item => item.id === current.id ? {...item, pendingOperation: action, withdrawalReason: reason ?? item.withdrawalReason} : item));
      if (isAuthoritativeSyncConfigured) {
        void submitBidActionToServer(actionPayload).then(res => {
          if (res.ok) complete('server', res.acceptedRate);
          else {
            if (res.status >= 400 && res.status < 500) {
              setBids(prev => prev.map(item => item.id === current.id && item.pendingOperation === action ? {...item, pendingOperation: undefined} : item));
            }
            pushNotification('rejected', res.status >= 400 && res.status < 500 ? 'Action Not Accepted' : 'Confirmation Pending', res.error);
          }
        }).finally(() => pendingBidActions.current.delete(current.id));
      } else {
        void queueBuyerBidAction(actionPayload).then(queued => {
          if (queued) return flushToGrowerBridge();
          setBids(prev => prev.map(item => item.id === current.id && item.pendingOperation === action ? {...item, pendingOperation: undefined} : item));
          pushNotification('rejected', 'Action Not Accepted', 'Local submission could not be saved.');
        }).finally(() => pendingBidActions.current.delete(current.id));
      }
    }
    setCounterTargetBid(null);
    setWithdrawTargetBid(null);
  }
  function handleAcceptCounteroffer(bid: BuyerBid) {
    if (isBidExpired(bid.expiresAtMs)) {
      pushNotification('expired', 'Cannot Accept Bid', bid.title); setCounterTargetBid(null); return;
    }
    performBidAction(bid, 'accept');
  }
  function handleDeclineCounteroffer(bid: BuyerBid) { performBidAction(bid, 'decline'); }
  function handleConfirmWithdraw(bid: BuyerBid, reason: string) { performBidAction(bid, 'withdraw', reason.trim()); }

  const recentDeals = acceptedDeals.slice(0, 3);
  const priorityBid = activeBids.find(b=>b.status==='counteroffer'&&!b.pendingOperation&&!isBidExpired(b.expiresAtMs,nowMs));
  const saveLabel=(lotId:string)=>saved.ids.includes(lotId)?copy.removeSavedLot:copy.saveLot;

  return (
    <View style={styles.root}>
      {showProfile ? (
        <SafeAreaView style={styles.profileSurface} edges={['top', 'right', 'bottom', 'left']}>
          <View style={styles.profileTopBar}>
            <View style={styles.profileTopInner}>
              <OnboardingHeader
                locale={locale}
                backLabel={reward.done}
                title={reward.profile}
                onBack={() => setShowProfile(false)}
              />
            </View>
          </View>
          <ScrollView
            style={styles.flex1}
            contentContainerStyle={styles.profileScrollContent}
            keyboardShouldPersistTaps="handled"
          >
            <View style={styles.profileContent}>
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
              />
            </View>
          </ScrollView>
        </SafeAreaView>
      ) : (
        <SafeAreaView style={styles.root} edges={['top', 'right', 'bottom', 'left']}>
          {selectedDeal ? (
            /* Stack Screen: Deal Confirmed & Contact Unlocked */
            <>
              <View testID="buyer-recorded-deal-detail" style={styles.topBar}>
                <View style={[styles.topInner, styles.stackInner]}>
                  <Pressable testID="buyer-recorded-deal-back" onPress={() => setSelectedDeal(null)} style={styles.backBtn} accessibilityRole="button" accessibilityLabel={copy.back}>
                    <BackArrowIcon color={harvestTheme.text} />
                  </Pressable>
                  <Text style={[styles.stackTitle, strongFont]}>{selectedDeal.confirmationSource === 'server' ? copy.dealConfirmed : copy.dealDetails}</Text>
                  <View style={styles.stackRightSpacer} />
                </View>
              </View>
              <ScrollView style={styles.flex1} contentContainerStyle={styles.stackScrollContent}>
                <View style={styles.narrowContainer}>
                  <View style={styles.unlockedBanner}>
                    <Text style={[styles.unlockedBannerText, regularFont]}>
                      {(selectedDeal.contactConfirmed && selectedDeal.confirmationSource === 'server') ? copy.dealBanner : contactOpened(selectedDeal) ? copy.unlocked : copy.contactPending}
                    </Text>
                  </View>

                  <View style={styles.card}>
                    <View style={styles.rowBetween}>
                      <Text style={[styles.cardSectionTitle, strongFont]}>{copy.dealSummary}</Text>
                      <View style={[styles.badge, { backgroundColor: harvestTheme.softMint }]}>
                        <Text style={[styles.badgeText, strongFont, { color: harvestTheme.onSoftMint }]}>
                          {selectedDeal.confirmationSource === 'server' ? copy.confirmed : copy.confirmationPending}
                        </Text>
                      </View>
                    </View>
                    <View style={styles.divider} />
                    <View style={styles.recentDealRow}>
                      <LotPhoto source={selectedDeal.image} style={styles.recentDealThumb} resizeMode="cover" label={bidName(selectedDeal)} missingLabel={copy.photoUnavailable} />
                      <View style={styles.flex1}>
                        <Text style={[styles.dealProduceTitle, productNameFont(bidName(selectedDeal))]}>{bidName(selectedDeal)}</Text>
                        <Text style={styles.mutedLine}>{selectedDeal.location}</Text>
                      </View>
                    </View>
                    <View style={styles.dealHighlightGrid}>
                      <View style={[styles.dealHighlightBox, compactMarket&&styles.dealHighlightNarrow]}>
                        <Text style={[styles.dealHighlightLabel, regularFont]}>{copy.totalQty}</Text>
                        <Text style={[styles.dealHighlightValue, compactMarket&&styles.statValueNarrow, strongFont]}>
                          {formatWeight(selectedDeal.quantityKg, selectedDeal.unit ?? 'kg')}
                        </Text>
                      </View>
                      <View style={[styles.dealHighlightBox, compactMarket&&styles.dealHighlightNarrow]}>
                        <Text style={[styles.dealHighlightLabel, regularFont]}>{copy.agreedRate}</Text>
                        <Text style={[styles.dealHighlightValuePrimary, compactMarket&&styles.statValueNarrow, strongFont]}>
                          {formatPricePerKg(selectedDeal.offerPrice, selectedDeal.unit ?? 'kg')}
                        </Text>
                      </View>
                    </View>
                    <View style={[styles.dealHighlightBox, compactMarket&&styles.dealHighlightNarrow]}>
                      <Text style={[styles.dealHighlightLabel, regularFont]}>{copy.totalDealValue}</Text>
                      <Text style={styles.dealTotalBigValue}>
                        {formatCurrency(selectedDeal.offerPrice * selectedDeal.quantityKg)}
                      </Text>
                    </View>
                  </View>

                  <View style={styles.card}>
                    <View style={styles.rowBetween}>
                      <Text style={[styles.cardSectionTitle, strongFont]}>{(selectedDeal.contactConfirmed && selectedDeal.confirmationSource === 'server') ? copy.unlockedSeller : copy.growerLot}</Text>
                      {selectedDeal.sellerVerified === true && selectedDeal.confirmationSource === 'server' && (
                        <View style={[styles.badge, { backgroundColor: harvestTheme.softMint }]}>
                          <Text style={[styles.badgeText, strongFont, { color: harvestTheme.onSoftMint }]}>{copy.verified}</Text>
                        </View>
                      )}
                    </View>
                    <View style={styles.divider} />
                    <Text style={[styles.sellerName, strongFont]}>
                      {(selectedDeal.contactConfirmed && selectedDeal.confirmationSource === 'server' && selectedDeal.sellerContact?.name) || growerCode(selectedDeal.growerCode)}
                    </Text>
                    {selectedDeal.contactConfirmed && selectedDeal.confirmationSource === 'server' && selectedDeal.sellerContact?.address ? (
                      <Pressable
                        testID="deal-open-maps"
                        accessibilityRole="button"
                        accessibilityLabel="Open address in Google Maps"
                        onPress={() => {
                          const query = encodeURIComponent(selectedDeal.sellerContact!.address);
                          void Linking.openURL(`https://www.google.com/maps/search/?api=1&query=${query}`);
                        }}
                        style={styles.addressMapRow}
                      >
                        <Text style={[styles.mutedLine, styles.flex1]}>
                          {selectedDeal.sellerContact.address}
                        </Text>
                        <View style={styles.mapPinBtn}>
                          <MapPinIcon color={harvestTheme.primary} />
                        </View>
                      </Pressable>
                    ) : (
                      <Text style={[styles.mutedLine, regularFont]}>
                        {selectedDeal.location || copy.addressPending}
                      </Text>
                    )}
                    {selectedDeal.contactConfirmed && selectedDeal.confirmationSource === 'server' && selectedDeal.sellerContact?.phone ? (
                      <Pressable
                        testID="deal-call-phone"
                        accessibilityRole="button"
                        accessibilityLabel={copy.callSeller}
                        onPress={() => {
                          const tel = selectedDeal.sellerContact!.phone!.replace(/\s+/g, '');
                          void Linking.openURL(`tel:${tel}`);
                        }}
                      >
                        <Text style={styles.phoneText}>{selectedDeal.sellerContact.phone}</Text>
                      </Pressable>
                    ) : contactOpened(selectedDeal) ? (
                      <View testID="deal-sample-contact" accessibilityLiveRegion="polite" style={styles.sampleContact}>
                        <Text style={[styles.sellerName, strongFont]}>{tearCopy[locale].sampleName}</Text>
                        <Text style={styles.phoneText}>{samplePhone}</Text>
                        <Text style={[styles.mutedLine, regularFont]}>{tearCopy[locale].sampleNote}</Text>
                      </View>
                    ) : (
                      <Text style={[styles.mutedLine, regularFont]}>{copy.phoneUnavailable}</Text>
                    )}
                  </View>
                </View>
              </ScrollView>

              {!(selectedDeal.contactConfirmed && selectedDeal.confirmationSource === 'server') && !contactOpened(selectedDeal) && !selectedDeal.pendingOperation && (
                <View style={styles.stickyBar}><View style={styles.stickyInner}>
                  <UnlockContactBar locale={locale} way={contactWay} onPress={() => requestContact(selectedDeal)} />
                </View></View>
              )}
              {selectedDeal.contactConfirmed && selectedDeal.confirmationSource === 'server' && selectedDeal.sellerContact?.phone && (
                <View style={styles.stickyBar}>
                  <View style={styles.stickyInner}>
                    <Pressable
                      style={[styles.primaryCta, styles.flex1]}
                      onPress={() => {
                        const tel = selectedDeal.sellerContact!.phone!.replace(/\s+/g, '');
                        void Linking.openURL(`tel:${tel}`);
                      }}
                    >
                      <Text style={[styles.primaryCtaText, strongFont]}>{copy.callSeller}</Text>
                    </Pressable>
                    <Pressable
                      style={[styles.secondaryCta, styles.flex1]}
                      onPress={() => {
                        const digits = selectedDeal.sellerContact!.phone!.replace(/\D/g, '');
                        void Linking.openURL(`https://wa.me/${digits}`);
                      }}
                    >
                      <Text style={[styles.secondaryCtaText, strongFont]}>{copy.whatsapp}</Text>
                    </Pressable>
                  </View>
                </View>
              )}
            </>
          ) : selectedLot ? (
            /* Stack Screen: Lot Details with Multi-Photo Gallery */
            <>
              <View style={styles.topBar}>
                <View style={[styles.topInner, styles.stackInner]}>
                  <Pressable onPress={() => {setPreviewLot(selectedLot); setSelectedLot(null);}} style={styles.backBtn} accessibilityRole="button" accessibilityLabel={copy.back}>
                    <BackArrowIcon color={harvestTheme.text} />
                  </Pressable>
                  <Text style={[styles.stackTitle, strongFont]}>{copy.lotDetails}</Text>
                  <Pressable accessibilityRole="button" accessibilityLabel={saveLabel(selectedLot.id)} accessibilityState={{selected:saved.ids.includes(selectedLot.id),disabled:!saved.ready}} disabled={!saved.ready} onPress={()=>saved.toggle(selectedLot.id)} style={styles.saveButton}><MarketLineIcon name={saved.ids.includes(selectedLot.id)?'bookmark-check':'bookmark'} size={20} color={harvestTheme.primary}/></Pressable>
                </View>
              </View>
              <ScrollView style={styles.flex1} contentContainerStyle={styles.stackScrollContent}>
                <View style={styles.narrowContainer}>
                  <LotGallery key={selectedLot.id} images={selectedLot.images} fallback={selectedLot.image}
                    height={compactMarket?172:214} resizeMode="cover" style={styles.detailGallery} label={lotName(selectedLot)} missingLabel={copy.photoUnavailable}
                    previousLabel={copy.previousPhoto} nextLabel={copy.nextPhoto} photoTestID="buyer-lot-detail-photo"
                    galleryTestID="buyer-lot-detail-gallery" previousTestID="buyer-photo-prev" nextTestID="buyer-photo-next" />

                  <View style={styles.lotHeader}>
                    <Text style={[styles.lotHeroTitle, productNameFont(lotName(selectedLot))]}>{lotName(selectedLot)}</Text>
                    <Text style={[styles.lotHeroLocation, regularFont]}>
                      {growerCode(selectedLot.growerCode)} · {copy.minLabel}{' '}
                      {selectedLot.availableKg < (selectedLot.unit === 'box' ? 5 : 50)
                        ? selectedLot.availableKg
                        : selectedLot.unit === 'box'
                          ? 5
                          : 50}{' '}
                      {marketUnitLabel(selectedLot.unit ?? 'kg', locale)}
                    </Text>
                  </View>

                  <View style={styles.statGridRow}>
                    <View style={[styles.card, styles.flex1, styles.statCard]}>
                      <Text style={[styles.statLabel, regularFont]}>{copy.askingRate}</Text>
                      <Text style={[styles.statValuePrimary, compactMarket&&styles.statValueNarrow, strongFont]}>
                        {formatPricePerKg(selectedLot.askingRate, selectedLot.unit ?? 'kg')}
                      </Text>
                    </View>
                    <View style={[styles.card, styles.flex1, styles.statCard]}>
                      <Text style={[styles.statLabel, regularFont]}>{copy.availableStock}</Text>
                      <Text style={[styles.statValue, compactMarket&&styles.statValueNarrow, strongFont]}>
                        {formatWeight(selectedLot.availableKg, selectedLot.unit ?? 'kg')}
                      </Text>
                    </View>
                  </View>

                  <View style={styles.card} testID="buyer-lot-attributes">
                    <Text style={[styles.cardSectionTitle, strongFont]}>{copy.produceDetails}</Text>
                    {([
                      [copy.categoryLabel, categoryLabel(selectedLot.category,locale)],
                      [copy.gradeLabel, selectedLot.grade || copy.gradeUnspecified],
                      [copy.varietyLabel, selectedLot.variety],
                      [copy.harvestDateLabel, selectedLot.harvestDate],
                      [copy.originLabel, selectedLot.location],
                      [copy.qualityLabel, selectedLot.quality],
                    ] as const).filter(([, value]) => Boolean(value?.trim())).map(([label, value]) => (
                      <View key={label} style={styles.attributeRow}>
                        <Text style={[styles.attributeLabel, regularFont]}>{label}</Text>
                        <Text style={[styles.attributeValue, strongFont]}>{value}</Text>
                      </View>
                    ))}
                  </View>

                  <View style={styles.card}>
                    <View style={styles.rowBetween}>
                      <Text style={[styles.sellerName, strongFont]}>{growerCode(selectedLot.growerCode)}</Text>
                      <View style={[styles.badge, { backgroundColor: harvestTheme.softMint }]}>
                        <Text style={[styles.badgeText, strongFont, { color: harvestTheme.onSoftMint }]}>
                          {selectedLot.sellerVerified ? copy.verifiedGrower : copy.growerLot}
                        </Text>
                      </View>
                    </View>
                    <Text style={[styles.privacyNote, regularFont]}>
                      {copy.privacyNote}
                    </Text>
                  </View>
                </View>
              </ScrollView>

              <View style={styles.stickyBar}>
                <View style={styles.stickyInner}>
                  <View style={styles.stickyPriceWrap}>
                    <Text style={[styles.stickyPriceLabel, regularFont]}>{copy.askingRate}</Text>
                    <Text style={[styles.stickyPriceValue, strongFont]}>
                      {formatPricePerKg(selectedLot.askingRate, selectedLot.unit ?? 'kg')}
                    </Text>
                  </View>
                  <Pressable
                    style={[styles.primaryCta, styles.stickyBtn]} accessibilityRole="button"
                    onPress={() => requestPlaceBid(selectedLot)}
                  >
                    <Text style={[styles.primaryCtaText, strongFont]}>{copy.makeOffer}</Text>
                  </Pressable>
                </View>
              </View>
            </>
          ) : (
            /* Main Tabbed Shell */
            <>
              {/* Top App Bar: Brand + Buyer pill on Left, Profile icon on Right */}
              {activeTab==='saved'?<View style={styles.topBar}><View style={[styles.topInner,styles.stackInner]}>
                <Pressable testID="saved-back" accessibilityRole="button" accessibilityLabel={copy.back} style={styles.backBtn} onPress={()=>setActiveTab('market')}><BackArrowIcon color={harvestTheme.text}/></Pressable>
                <Text style={[styles.stackTitle,strongFont]}>{copy.savedLots}</Text><View style={styles.stackRightSpacer}/>
              </View></View>:<View style={styles.topBar}>
                <View style={styles.topInner}>
                  <Pressable accessibilityRole="button" accessibilityLabel={`SWABHIMAAN ${onboardingCopy[locale].roleLabels[role==='both'&&!workspaceCompact?'both':'buyer']}`} accessibilityHint={copy.dashboardTab} style={styles.brandRow} onPress={() => setActiveTab('dashboard')}>
                    <RoleBadge testID="workspace-role-art" role={role==='both'&&!workspaceCompact?'both':'buyer'} size={36} active />
                    <View style={styles.brandTextColumn}>
                      <BrandWordmark testID="market-brand-wordmark" compact />
                      <Text testID="buyer-active-role" style={[styles.rolePillText, regularFont]}>{onboardingCopy[locale].roleLabels[role==='both'&&!workspaceCompact?'both':'buyer']}</Text>
                    </View>
                  </Pressable>

                  <View style={styles.topRightRow}>
                    <Pressable
                      testID="market-notifications"
                      accessibilityRole="button"
                      accessibilityLabel={unreadNotificationCount > 0 ? `${copy.notifications} ${unreadNotificationCount > 9 ? '9+' : unreadNotificationCount}` : copy.notifications}
                      onPress={() => { setNotificationsClosing(false); setNotificationsOpen(true); }}
                      style={styles.bellIconBtn}
                    >
                      <NotificationBadge testID="market-notification-badge" count={notificationsHydrated ? unreadNotificationCount : 0}>
                        <View testID="market-notification-surface" pointerEvents="none" aria-hidden style={[styles.topActionSurface,styles.notificationSurface]}><BellIcon color={harvestTheme.primary} /></View>
                      </NotificationBadge>
                    </Pressable>

                    <Pressable
                      ref={profileTarget}
                      testID="market-profile"
                      accessibilityRole="button"
                      accessibilityLabel={reward.profile}
                      onPress={() => setShowProfile(true)}
                      style={styles.profileIconBtn}
                    >
                      <View testID="market-profile-surface" pointerEvents="none" aria-hidden style={styles.topActionSurface}><AccountIcon color={harvestTheme.primary} /></View>
                    </Pressable>
                  </View>
                </View>
              </View>}

              {/* Main Content */}
              <KeyboardAvoidingView
                style={styles.flex1}
                behavior={Platform.OS === 'ios' ? 'padding' : undefined}
              >
              <ScrollView
                ref={mainScroll}
                testID="buyer-scroll-content"
                onScroll={event=>{const y=Math.max(0,event.nativeEvent.contentOffset.y);setWorkspaceCompact(old=>old?y>8:y>=48);}}
                scrollEventThrottle={16}
                style={styles.flex1}
                contentContainerStyle={styles.mainScrollContent}
                keyboardShouldPersistTaps="handled"
              >
              {role === 'both' && activeTab!=='saved' && <View style={styles.modeSwitchInset}><TradingModeSwitch locale={locale} mode={activeMode} onChange={setActiveMode} compact /></View>}
                <Animated.View
                  testID="market-home"
                  style={[
                    styles.mainContainer,
                    activeTab==='market'&&styles.marketContainer,
                    !reduceMotion && {
                      opacity: tabEnter,
                      transform: [{
                        translateY: tabEnter.interpolate({
                          inputRange: [0, 1],
                          outputRange: [6, 0],
                        }),
                      }],
                    },
                  ]}
                >
                  {activeTab === 'dashboard' && (
                    <>
                      <Text testID="dashboard-trading-title" accessibilityRole="header" aria-level={1} style={[styles.pageTitle,styles.dashboardPageTitle,strongFont]}>{copy.tradingDesk}</Text>
                      {(!journey.businessVerified || journey.aadhaarIdentityConfirmed !== true) && (
                        <View testID="dashboard-profile-progress" style={styles.dashboardProgressCard}>
                          <Pressable testID="dashboard-profile-next" accessibilityRole="button"
                            onPress={() => {
                              if (journey.businessVerified) { dispatch({type:'beginIdentityVerification',flow:'combined'}); router.push('/setup/aadhaar'); }
                              else { dispatch({type:'beginProfileVerification'}); router.push('/setup/business'); }
                            }}
                            style={({pressed}) => [styles.dashboardProgressAction, pressed && {opacity:0.75}]}>
                            <View style={styles.dashboardProgressCopy}>
                              <Text style={[styles.dashboardProgressTitle, strongFont]}>{copy.completeProfile}</Text>
                              <Text style={[styles.dashboardProgressActionText, strongFont]}>
                                {journey.businessVerified ? identityReviewCopy[locale].open : copy.start}
                              </Text>
                            </View>
                          </Pressable>
                          <View style={styles.compactProgressMeter}><StepProgress flow="profile" locale={locale} completed={journey.businessVerified ? 2 : 1} compact /></View>
                        </View>
                      )}
                      {priorityBid && <Pressable testID="dashboard-priority-counter" style={styles.priorityCard} accessibilityRole="button" onPress={()=>setCounterTargetBid(priorityBid)}>
                        <View style={styles.priorityIcon}><MarketLineIcon name="reply" size={19} color={harvestTheme.amberText}/></View>
                        <View style={styles.flex1}><Text testID="dashboard-priority-label" style={[styles.priorityLabel,strongFont]}>{copy.priorityReply}</Text>
                        <Text testID="dashboard-priority-title" style={[styles.priorityTitle,productNameFont(bidName(priorityBid))]}>{bidName(priorityBid)}</Text>
                        <Text style={[styles.dashboardStatusText,regularFont]}>{t('Grower asks','விவசாயி கேட்கும் விலை','उत्पादक की दर')} {formatPricePerKg(priorityBid.counterPrice ?? priorityBid.offerPrice, priorityBid.unit ?? 'kg')} · {formatWeight(priorityBid.quantityKg,priorityBid.unit ?? 'kg')}</Text></View>
                        <MarketLineIcon name="chevron-right" size={20} color={harvestTheme.amberText}/>
                      </Pressable>}
                      <Pressable testID="dashboard-browse" accessibilityRole="button" accessibilityLabel={copy.browseMarket} style={({pressed})=>[styles.dashboardPrimary,pressed&&styles.dashboardPrimaryPressed]} onPress={()=>setActiveTab('market')}>
                        <MarketLineIcon name="shopping-bag" size={22} color={colors.onAction}/><Text style={[styles.dashboardPrimaryText,strongFont]}>{copy.browseMarket}</Text><MarketLineIcon name="chevron-right" size={20} color={colors.onAction}/>
                      </Pressable>
                      <View testID="dashboard-deal-summary" style={styles.dashboardRow}>
                        <Pressable
                          testID="dashboard-active-bids"
                          accessibilityRole="button"
                          accessibilityLabel={Platform.OS === 'web' ? undefined : `${copy.activeBids} ${activeBids.length}, ${counterofferCount} ${copy.mixCounter}, ${awaitingCount} ${copy.mixAwaiting}`}
                          accessibilityHint={copy.myBids}
                          style={({ pressed }) => [styles.dashboardTile, pressed && { opacity: 0.85 }]}
                          onPress={() => { setBidFilter('Active'); setActiveTab('bids'); }}
                        >
                          <View style={styles.dashboardTileHeader}><Text style={[styles.dashboardLabel, strongFont,styles.flex1]}>{copy.activeBids}</Text><MarketLineIcon name="file-text" size={18} color={harvestTheme.primary}/></View>
                          <Text style={styles.dashboardCount}>{activeBids.length}</Text>
                          {activeBids.length > 0 && (
                            <View style={styles.dashboardStatusTrack} accessible={false}>
                              {!!counterofferCount && <View style={[styles.dashboardCounterSegment, { flex: counterofferCount }]} />}
                              {!!awaitingCount && <View style={[styles.dashboardAwaitingSegment, { flex: awaitingCount }]} />}
                            </View>
                          )}
                          <Text style={[styles.dashboardStatusText, regularFont]}>{counterofferCount} {copy.mixCounter} · {awaitingCount} {copy.mixAwaiting}</Text>
                        </Pressable>
                        <Pressable
                          testID="dashboard-accepted-deals"
                          accessibilityRole="button"
                          accessibilityLabel={Platform.OS === 'web' ? undefined : `${copy.acceptedDeals} ${acceptedDeals.length}`}
                          accessibilityHint={copy.viewDealBtn}
                          style={({ pressed }) => [styles.dashboardTile, pressed && { opacity: 0.85 }]}
                          onPress={() => { setBidFilter('Accepted'); setActiveTab('bids'); }}
                        >
                          <View style={styles.dashboardTileHeader}><Text style={[styles.dashboardLabel,strongFont,styles.flex1]}>{copy.recordedDeals}</Text><MarketLineIcon name="circle-check" size={18} color={harvestTheme.primary}/></View>
                          <Text style={styles.dashboardCount}>{acceptedDeals.length}</Text>
                          <Text style={[styles.dashboardStatusText,regularFont]}>{copy.dealValue}</Text>
                          <Text testID="dashboard-deal-value" style={styles.dashboardTileMoney}>{formatCurrency(dealValue)}</Text>
                        </Pressable>
                      </View>
                      {/* Recent Deals (2x2 Compact Grid) */}
                      {recentDeals.length > 0 && (
                        <View style={styles.recentSection}>
                          <View style={styles.rowBetween}><Text style={[styles.sectionHeading, strongFont]}>{copy.recentActivity}</Text><Text style={[styles.compactMeta,regularFont]}>{acceptedDeals.length} {copy.recordedDeals}</Text></View>
                          <View style={styles.dashboardDeals}>
                            {recentDeals.map((deal) => (
                              <Pressable
                                key={deal.id}
                                accessibilityRole="button"
                                accessibilityLabel={Platform.OS === 'web' ? undefined : `${bidName(deal)}, ${formatWeight(deal.quantityKg, deal.unit ?? 'kg')}, ${formatPricePerKg(deal.offerPrice, deal.unit ?? 'kg')}, ${formatCurrency(deal.offerPrice * deal.quantityKg)}`}
                                accessibilityHint={copy.viewDealBtn}
                                style={({ pressed }) => [styles.dashboardDealRow, pressed && { opacity: 0.85 }]}
                                onPress={() => setSelectedDeal(deal)}
                              >
                                <LotPhoto source={deal.image} style={styles.dashboardDealImage} resizeMode="cover" label={bidName(deal)} missingLabel={copy.photoUnavailable} />
                                <View style={styles.dashboardDealInfo}>
                                  <Text style={[styles.dashboardDealTitle, productNameFont(bidName(deal))]}>{bidName(deal)}</Text>
                                  <Text style={[styles.dashboardStatusText, regularFont]}>
                                    {formatWeight(deal.quantityKg, deal.unit ?? 'kg')} · {formatPricePerKg(deal.offerPrice, deal.unit ?? 'kg')}
                                  </Text>
                                </View>
                                <Text style={styles.dashboardDealTotal}>{formatCurrency(deal.offerPrice * deal.quantityKg)}</Text>
                              </Pressable>
                            ))}
                          </View>
                        </View>
                      )}
                    </>
                  )}

                  {activeTab === 'market' && (
                    <>
                      <View style={styles.rowBetween}><Text accessibilityRole="header" aria-level={1} style={[styles.pageTitle,strongFont, styles.flex1]}>{copy.marketTab}</Text>
                        <Pressable testID="market-open-saved" style={styles.savedLink} accessibilityRole="button" accessibilityLabel={copy.savedLots+' '+saved.ids.length} onPress={()=>setActiveTab('saved')}><MarketLineIcon name="bookmark" size={20} color={harvestTheme.primary}/><Text style={[styles.categoryText,strongFont]}>{copy.savedLots} ({saved.ids.length})</Text></Pressable>
                      </View>
                      {/* Search & Filter Row */}
                      <View style={styles.searchRow}>
                        <View style={styles.searchInputWrap}>
                          <SearchIcon color={harvestTheme.muted} />
                          <TextInput
                            style={[styles.searchInput, regularFont]}
                            placeholder={copy.searchPlaceholder}
                            placeholderTextColor={harvestTheme.muted}
                            accessibilityLabel={copy.searchA11y}
                            value={searchQuery}
                            onChangeText={setSearchQuery}
                            onFocus={()=>setSearchFocused(true)} onBlur={()=>setSearchFocused(false)}
                          />
                        </View>
                        <Pressable
                          testID="market-filter-button" style={[styles.filterBtn,filtersActive&&styles.filterBtnActive]} accessibilityRole="button"
                          onPress={() => setFiltersVisible(true)}
                          accessibilityLabel={filtersActive?`${copy.searchFilters}, ${t('Filters applied','வடிகட்டிகள் பயன்படுத்தப்பட்டன','फ़िल्टर लागू हैं')}${filters.category!=='All'?', '+categoryLabel(filters.category,locale):''}`:copy.searchFilters}
                          accessibilityState={{expanded:filtersVisible}}
                        >
                          <FilterIcon color={harvestTheme.primary} />
                          {filtersActive&&<View testID="market-filter-active" pointerEvents="none" aria-hidden style={styles.filterActiveDot}/>}
                        </Pressable>
                      </View>

                      <View style={[styles.rowBetween,styles.marketInventoryHeader]}>
                        <Text style={[styles.sectionHeading,strongFont]}>{copy.inventory}</Text>
                        <Text style={[styles.compactMeta,regularFont]}>{sortLabel}</Text>
                      </View>
                      {saved.storageError&&<Text accessibilityLiveRegion="polite" style={[styles.mutedLine,regularFont]}>{locale==='ta'?'சேமிக்க முடியவில்லை':locale==='hi'?'सहेज नहीं सके':'Could not save changes'}</Text>}
                      {/* Produce Feed (2x2 Grid) */}
                      {filteredLots.length === 0 ? (
                        <View style={styles.emptyCard}>
                          <Text style={[styles.emptyTitle, strongFont]}>{copy.noProduce}</Text>
                          <Pressable
                            style={styles.smallPrimaryBtn} accessibilityRole="button"
                            onPress={() => {
                              setSearchQuery('');
                              setFilters(defaultFilters);
                            }}
                          >
                            <Text style={[styles.smallPrimaryBtnText, strongFont]}>{copy.resetFilters}</Text>
                          </Pressable>
                        </View>
                      ) : (
                        <View style={styles.feedGrid}>
                          {filteredLots.map((lot) => {
                            const footer=<View style={[styles.marketLotFooter,compactMarket&&styles.marketLotFooterNarrow]}>
                                  <Text style={[styles.marketPrice,strongFont]}>{formatPricePerKg(lot.askingRate, lot.unit ?? 'kg')}</Text>
                                  <Pressable style={[styles.marketOfferBtn,compactMarket&&styles.marketOfferNarrow]} accessibilityRole="button" testID={`lot-offer-${lot.id}`} onPress={()=>requestPlaceBid(lot)}><Text style={[styles.marketOfferText,compactMarket&&styles.marketOfferTextNarrow,strongFont]}>{copy.makeOffer}</Text></Pressable>
                                </View>;
                            return <View key={lot.id} style={compactMarket?styles.marketLotNarrow:undefined}>
                            <View style={[styles.marketLotRow,compactMarket&&styles.marketLotRowNarrow]}>
                              <View style={[styles.marketLotPhoto,compactMarket && styles.marketLotPhotoCompact]}>
                                <LotGallery key={lot.id} images={lot.images} fallback={lot.image}
                                  height={compactMarket?88:104} compact arrows={!compactMarket} resizeMode="cover" label={lotName(lot)} missingLabel={copy.photoUnavailable}
                                  previousLabel={copy.previousPhoto} nextLabel={copy.nextPhoto}
                                  photoTestID="buyer-lot-cover-photo" galleryTestID={`lot-gallery-${lot.id}`}
                                  onOpen={() => setPreviewLot(lot)} openLabel={`${lotName(lot)} · ${copy.lotDetails}`} />
                              </View>
                              <View style={styles.marketLotBody}>
                                <View style={styles.marketLotTop}>
                                  <Pressable accessibilityRole="button" accessibilityLabel={Platform.OS === 'web' ? undefined : `${lotName(lot)}, ${growerCode(lot.growerCode)}, ${formatPricePerKg(lot.askingRate, lot.unit ?? 'kg')}, ${formatWeight(lot.availableKg, lot.unit ?? 'kg')}`} accessibilityHint={copy.lotDetails} testID={`lot-card-${lot.id}`}
                                    style={styles.marketLotTitleArea} onPress={() => setPreviewLot(lot)}>
                                    <Text style={[styles.marketLotTitle,productNameFont(lotName(lot))]}>{lotName(lot)}</Text>
                                    <Text style={[styles.compactMeta,regularFont]}>{lot.location || growerCode(lot.growerCode)}{compactMarket?'\n':' · '}{formatWeight(lot.availableKg, lot.unit ?? 'kg')}</Text>
                                  </Pressable>
                                  <Pressable testID={`lot-save-${lot.id}`} accessibilityRole="button" accessibilityLabel={saveLabel(lot.id)} accessibilityState={{selected:saved.ids.includes(lot.id),disabled:!saved.ready}} disabled={!saved.ready} onPress={()=>saved.toggle(lot.id)} style={[styles.marketSaveButton,saved.ids.includes(lot.id)&&styles.saveButtonSelected]}><MarketLineIcon name={saved.ids.includes(lot.id)?'bookmark-check':'bookmark'} size={18} color={harvestTheme.primary}/></Pressable>
                                </View>
                                {!compactMarket&&footer}
                              </View>
                            </View>
                            {compactMarket&&footer}
                            </View>;
                          })}
                        </View>
                      )}
                    </>
                  )}

                  {activeTab === 'saved' && <>
                    {saved.storageError&&<Text accessibilityLiveRegion="polite" style={[styles.mutedLine,regularFont]}>{locale==='ta'?'சேமிக்க முடியவில்லை':locale==='hi'?'सहेज नहीं सके':'Could not save changes'}</Text>}
                    {!savedLots.length?<View style={styles.savedEmpty}><StateMascot pose="basket" /><Text style={[styles.emptyTitle,strongFont]}>{copy.noSavedLots}</Text><Text style={[styles.emptyDescription,regularFont]}>{t('Save produce to compare rates and quantities before making an offer.','விலை மற்றும் அளவை ஒப்பிட சரக்குகளைச் சேமியுங்கள்.','प्रस्ताव देने से पहले दर और मात्रा की तुलना के लिए खेप सहेजें।')}</Text><Pressable accessibilityRole="button" style={styles.smallPrimaryBtn} onPress={()=>setActiveTab('market')}><Text style={[styles.smallPrimaryBtnText,strongFont]}>{copy.browseMarket}</Text></Pressable></View>:savedLots.map(({id,lot})=><View key={id} style={styles.savedCard} testID={'saved-item-'+id}>
                      <View style={styles.savedCardTop}>
                        {lot&&<LotPhoto source={lot.image} style={styles.savedPhoto} resizeMode="cover" label={lotName(lot)} missingLabel={copy.photoUnavailable}/>}
                        <View style={styles.flex1}>
                          <Text style={[styles.sectionHeading,lot?productNameFont(lotName(lot)):strongFont]}>{lot?lotName(lot):copy.savedUnavailable}</Text>
                          {lot&&<><Text style={[styles.marketPrice,strongFont]}>{formatPricePerKg(lot.askingRate,lot.unit??'kg')}</Text><Text style={[styles.compactMeta,regularFont]}>{formatWeight(lot.availableKg,lot.unit??'kg')}</Text></>}
                        </View>
                        <Pressable testID={'saved-remove-'+id} accessibilityRole="button" accessibilityLabel={copy.removeSavedLot} style={styles.saveButton} onPress={()=>saved.toggle(id)}><MarketLineIcon name="close" size={20} color={harvestTheme.primary}/></Pressable>
                      </View>
                      {lot&&<View style={styles.lotActions}><Pressable testID={'saved-view-'+id} accessibilityRole="button" style={styles.viewLotBtn} onPress={()=>setPreviewLot(lot)}><Text style={[styles.categoryText,strongFont]}>{copy.viewLot}</Text></Pressable><Pressable testID={'saved-offer-'+id} accessibilityRole="button" style={[styles.compactBidBtn,styles.flex1]} onPress={()=>requestPlaceBid(lot)}><Text style={[styles.smallPrimaryBtnText,strongFont]}>{copy.makeOffer}</Text></Pressable></View>}
                    </View>)}
                  </>}
                  {activeTab === 'bids' && (
                    <>
                      <View style={styles.rowBetween}>
                        <Text accessibilityRole="header" aria-level={1} style={[styles.pageTitle, strongFont]}>{copy.offersTab}</Text>
                        <BuyerBidsFilterButton
                          locale={locale}
                          activeCount={bidsFilterCount}
                          label={t('Filters', 'வடிகட்டி', 'फ़िल्टर')}
                          onPress={() => setBidsFilterOpen(true)}
                        />
                      </View>
                      {bidsFilterCount > 0 && (
                        <FadeEdgeScroll color={harvestTheme.bg} contentContainerStyle={styles.filterTabRow} testID="buyer-bids-active-chips">
                          {bidsSheetFilter.query.trim().length > 0 && (
                            <Pressable accessibilityRole="button" onPress={() => setBidsSheetFilter((f) => ({ ...f, query: '' }))} style={[styles.filterTab, styles.filterTabActive]}>
                              <Text style={[styles.filterTabText, strongFont, styles.filterTabTextActive]}>“{bidsSheetFilter.query.trim()}” ×</Text>
                            </Pressable>
                          )}
                          {bidsSheetFilter.items.length > 0 && (
                            <Pressable accessibilityRole="button" onPress={() => setBidsSheetFilter((f) => ({ ...f, items: [] }))} style={[styles.filterTab, styles.filterTabActive]}>
                              <Text style={[styles.filterTabText, strongFont, styles.filterTabTextActive]}>{bidsSheetFilter.items.length} {t('items', 'பொருட்கள்', 'उपज')} ×</Text>
                            </Pressable>
                          )}
                          {bidsSheetFilter.category !== 'All' && (
                            <Pressable accessibilityRole="button" onPress={() => setBidsSheetFilter((f) => ({ ...f, category: 'All' }))} style={[styles.filterTab, styles.filterTabActive]}>
                              <Text style={[styles.filterTabText, strongFont, styles.filterTabTextActive]}>{categoryLabel(bidsSheetFilter.category, locale)} ×</Text>
                            </Pressable>
                          )}
                          {bidsSheetFilter.stage !== 'all' && (
                            <Pressable accessibilityRole="button" onPress={() => setBidsSheetFilter((f) => ({ ...f, stage: 'all' }))} style={[styles.filterTab, styles.filterTabActive]}>
                              <Text style={[styles.filterTabText, strongFont, styles.filterTabTextActive]}>
                                {bidsSheetFilter.stage === 'counteroffer' ? t('Needs reply', 'பதில் தேவை', 'जवाब ज़रूरी') : bidsSheetFilter.stage === 'awaiting' ? t('Awaiting grower', 'காத்திருப்பு', 'इंतज़ार') : bidsSheetFilter.stage === 'accepted' ? t('Accepted', 'ஏற்றது', 'स्वीकृत') : t('Closed', 'முடிந்தது', 'बंद')} ×
                              </Text>
                            </Pressable>
                          )}
                          {bidsSheetFilter.sortBy !== 'priority' && (
                            <Pressable accessibilityRole="button" onPress={() => setBidsSheetFilter((f) => ({ ...f, sortBy: 'priority' }))} style={[styles.filterTab, styles.filterTabActive]}>
                              <Text style={[styles.filterTabText, strongFont, styles.filterTabTextActive]}>
                                {bidsSheetFilter.sortBy === 'rate_asc' ? t('Lowest rate', 'குறைந்த விலை', 'सबसे कम दर') : bidsSheetFilter.sortBy === 'total_desc' ? t('Highest total', 'அதிக மதிப்பு', 'अधिक मूल्य') : bidsSheetFilter.sortBy === 'qty_desc' ? t('Largest qty', 'அதிக அளவு', 'अधिक मात्रा') : t('Ending soonest', 'விரைவில் முடியும்', 'जल्द समाप्त')} ×
                              </Text>
                            </Pressable>
                          )}
                          <Pressable testID="buyer-bids-clear-filters" accessibilityRole="button" onPress={() => setBidsSheetFilter(DEFAULT_BUYER_BIDS_FILTER)} style={styles.filterTab}>
                            <Text style={[styles.filterTabText, strongFont]}>{t('Clear all', 'அனைத்தையும் அழி', 'सभी साफ़ करें')}</Text>
                          </Pressable>
                        </FadeEdgeScroll>
                      )}

                      {/* Compact Curved Pill Filter Tabs */}
                      <FadeEdgeScroll color={harvestTheme.bg} style={styles.filterTabScroll} contentContainerStyle={styles.filterTabRow} testID="bid-filter-scroll" accessibilityRole="tablist">
                        {(['All', 'Active', 'Accepted', 'Withdrawn'] as BidFilterTab[]).map((tab) => {
                          const active = bidFilter === tab;
                          const tabLabel =
                            tab === 'All'
                              ? copy.filterAll
                              : tab === 'Active'
                                ? copy.filterActive
                                : tab === 'Accepted'
                                  ? copy.filterAccepted
                                  : copy.filterWithdrawn;
                          return (
                            <Pressable
                              key={tab}
                              testID={`bid-filter-${tab.toLowerCase()}`}
                              accessibilityRole="tab" accessibilityState={{ selected: active }} aria-selected={active}
                              onPress={() => setBidFilter(tab)}
                              style={[styles.filterTab, active && styles.filterTabActive]}
                            >
                              <Text
                                style={[
                                  styles.filterTabText,
                                  strongFont,
                                  active && styles.filterTabTextActive,
                                ]}
                              >
                                {tabLabel} ({bidTabCounts[tab]})
                              </Text>
                            </Pressable>
                          );
                        })}
                      </FadeEdgeScroll>

                      {/* Bid Cards (2x2 Grid) */}
                      {visibleBids.length === 0 ? (
                        <View style={styles.emptyCard}>
                          <StateMascot pose="basket" size={76} />
                          <Text style={[styles.emptyTitle, strongFont]}>
                            {bidFilter === 'All' && bidsFilterCount === 0 ? copy.noBidsYet : copy.noFilteredBids}
                          </Text>
                          <Pressable
                            style={styles.smallPrimaryBtn} accessibilityRole="button"
                            onPress={() => {
                              if (bidsFilterCount > 0) {
                                setBidsSheetFilter(DEFAULT_BUYER_BIDS_FILTER);
                                setBidFilter('All');
                              } else {
                                setActiveTab('market');
                              }
                            }}
                          >
                            <Text style={[styles.smallPrimaryBtnText, strongFont]}>
                              {bidsFilterCount > 0 ? t('Clear filters', 'வடிகட்டிகளை அழி', 'फ़िल्टर हटाएँ') : copy.browseMarket}
                            </Text>
                          </Pressable>
                        </View>
                      ) : (
                        <View style={styles.feedGrid}>
                          {visibleBids.map((bid,index) => {
                            const badge = getBadgeProps(bid, copy, locale);
                            const effectivePrice = bid.counterPrice ?? bid.offerPrice;
                            const total = effectivePrice * bid.quantityKg;
                            const isActiveBid =
                              bid.status === 'counteroffer' ||
                              bid.status === 'awaiting' ||
                              bid.status === 'top_bidder';
                            const countdown = isActiveBid
                              ? formatCountdown(bid.expiresAtMs, nowMs)
                              : null;
                            const statusPill=bid.status!=='accepted'&&!!badge.label&&<View style={[styles.bidListBadge,pillBelow&&styles.bidListBadgeNarrow,{backgroundColor:badge.bg}]}><Text style={[styles.badgeText,strongFont,{color:badge.text}]}>{badge.label}</Text></View>;
                            const bidBody = <>
                                  <View style={styles.bidListHeader}>
                                    <LotPhoto source={bid.image} style={styles.bidListPhoto} resizeMode="cover" label={bidName(bid)} missingLabel={copy.photoUnavailable}/>
                                    <View style={styles.flex1}>
                                      <Text style={[styles.marketLotTitle,productNameFont(bidName(bid))]}>{bidName(bid)}</Text>
                                      <Text style={[styles.compactMeta,regularFont]}>{bid.status==='accepted' ? (bid.contactConfirmed && bid.confirmationSource==='server' && bid.sellerContact?.name) || growerCode(bid.growerCode) : growerCode(bid.growerCode)}</Text>
                                      {bid.status==='accepted'&&!!badge.label&&<Text style={[styles.compactMeta,strongFont,{color:badge.text}]}>{badge.label}</Text>}
                                      {!!countdown&&<Text style={[styles.countdownText,regularFont]}>{countdown} {copy.timeLeft}</Text>}
                                      {pillBelow&&statusPill}
                                    </View>
                                    {bid.status==='accepted'?<Pressable testID={`bid-deal-detail-${bid.id}`} accessibilityRole="button" accessibilityLabel={`${copy.viewDealBtn}: ${bidName(bid)}`} onPress={()=>setSelectedDeal(bid)} style={({pressed})=>[styles.dealCardArrow,pressed&&{backgroundColor:harvestTheme.softMint}]}><MarketLineIcon name="chevron-right" size={20} color={harvestTheme.primary}/></Pressable>:!pillBelow&&statusPill}
                                  </View>
                                  <View style={styles.bidListMetrics}>
                                    <View style={styles.bidListMetric}><Text style={[styles.metricLabel,regularFont]}>{bid.counterPrice!==undefined?t('Grower rate','விவசாயி விலை','उत्पादक दर'):copy.rateLabel}</Text><Text testID="bid-rate" style={[styles.bidListValue,compactMarket&&styles.bidListValueNarrow,strongFont]}>{formatPricePerKg(effectivePrice,bid.unit??'kg')}</Text></View>
                                    <View style={styles.bidListMetric}><Text style={[styles.metricLabel,regularFont]}>{copy.qtyLabel}</Text><Text style={[styles.bidListValue,compactMarket&&styles.bidListValueNarrow,strongFont]}>{formatWeight(bid.quantityKg,bid.unit??'kg')}</Text></View>
                                    <View style={styles.bidListMetric}><Text style={[styles.metricLabel,regularFont]}>{copy.total}</Text><Text testID="bid-total" style={[styles.bidListValue,compactMarket&&styles.bidListValueNarrow,strongFont]}>{formatCurrency(total)}</Text></View>
                                  </View>
                            </>;
                            return (
                              <View key={bid.id} style={styles.bidGroupRow}>
                                {(bidFilter==='All' && bidsSheetFilter.sortBy==='priority' && (index===0 || ((bid.status==='counteroffer'?0:bid.status==='awaiting'||bid.status==='top_bidder'?1:bid.status==='accepted'?2:3)!==(visibleBids[index-1].status==='counteroffer'?0:visibleBids[index-1].status==='awaiting'||visibleBids[index-1].status==='top_bidder'?1:visibleBids[index-1].status==='accepted'?2:3)))) &&
                                  <Text style={[styles.sectionHeading,strongFont]}>{bid.status==='counteroffer'?copy.priorityReply:bid.status==='awaiting'||bid.status==='top_bidder'?copy.statusAwaiting:bid.status==='accepted'?copy.recordedDeals:copy.filterWithdrawn}</Text>}
                              <View testID={`bid-card-${bid.id}`} style={styles.bidListCard}>
                                {bid.status==='accepted'?<View style={styles.bidListMain}>{bidBody}</View>:<Pressable style={styles.bidListMain} accessibilityRole="button" accessibilityLabel={Platform.OS === 'web' ? undefined : `${bidName(bid)}, ${badge.label}, ${formatPricePerKg(effectivePrice, bid.unit ?? 'kg')}, ${formatWeight(bid.quantityKg, bid.unit ?? 'kg')}, ${formatCurrency(total)}`} onPress={() => setSelectedBidDetail(bid)}>{bidBody}</Pressable>}
                                {bid.status!=='accepted'&&<Pressable accessibilityRole="button" style={styles.bidListAction} onPress={()=>bid.status==='counteroffer'&&!bid.pendingOperation?setCounterTargetBid(bid):setSelectedBidDetail(bid)}>
                                  <Text style={[styles.bidListActionText,strongFont]}>{bid.status==='counteroffer'&&!bid.pendingOperation?copy.reviewBtn:t('View offer','விலை விவரம்','प्रस्ताव देखें')}</Text>
                                  <MarketLineIcon name="chevron-right" size={18} color={harvestTheme.primary}/>
                                </Pressable>}
                              </View></View>
                            );
                          })}
                        </View>
                      )}
                    </>
                  )}
                </Animated.View>
              </ScrollView>
              </KeyboardAvoidingView>

              {/* Bottom Navigation Bar (3 Tabs: Dashboard, Market, My Bids) */}
              {!keyboardOpen && activeTab!=='saved' && (
                <MarketBottomNav
                  activeTab={activeTab}
                  onSelect={setActiveTab}
                  width={width}
                  dashboardLabel={copy.dashboardTab}
                  marketLabel={copy.marketTab}
                  offersLabel={copy.offersTab}
                  offersText={copy.offersTabShort}
                  activeCount={activeBids.length}
                  activeCountLabel={copy.activeCount}
                  locale={locale}
                  reduceMotion={reduceMotion}
                />
              )}
              {win && (
                <View pointerEvents="box-none" style={styles.winWrap}>
                  <Pressable testID={'win-' + win.kind} accessibilityRole="alert" accessibilityLiveRegion="polite" onPress={() => setWin(null)} style={styles.winCard}>
                    <StateMascot pose="cheer" size={56} />
                    <View style={styles.flex1}>
                      <Text style={[styles.winTitle, strongFont]}>{win.kind === 'sent'
                        ? t('Offer sent', 'விலை அனுப்பப்பட்டது', 'प्रस्ताव भेजा गया')
                        : t('Deal accepted', 'ஒப்பந்தம் ஏற்கப்பட்டது', 'सौदा स्वीकार हुआ')}</Text>
                      <Text style={[styles.winBody, regularFont]}>{win.kind === 'sent'
                        ? t('The grower’s reply will show in My Bids.', 'விவசாயியின் பதில் ஏலங்களில் தெரியும்.', 'उत्पादक का जवाब बोलियों में दिखेगा।')
                        : t('See the deal in My Bids.', 'ஒப்பந்தத்தை ஏலங்களில் பாருங்கள்.', 'सौदा बोलियों में देखें।')}</Text>
                    </View>
                  </Pressable>
                </View>
              )}
            </>
          )}
        </SafeAreaView>
      )}

      {/* Lot preview is a single drawer. Detail navigation is optional. */}
      <Modal visible={Boolean(previewLot)} transparent animationType={reduceMotion ? 'none' : 'slide'} onRequestClose={() => setPreviewLot(null)}>
        {previewLot && (
          <View style={styles.previewBackdrop}>
            <Pressable style={styles.previewScrim} onPress={() => setPreviewLot(null)} accessibilityRole="button" accessibilityLabel={copy.cancel} />
            <View accessibilityViewIsModal style={styles.previewSheet} testID="lot-preview-sheet">
              <View style={styles.previewHandle} />
              <View style={styles.rowBetween}>
                <Text style={[styles.pageTitle, productNameFont(lotName(previewLot)), styles.flex1]}>{lotName(previewLot)}</Text>
                <Pressable accessibilityRole="button" accessibilityLabel={saveLabel(previewLot.id)} accessibilityState={{selected:saved.ids.includes(previewLot.id),disabled:!saved.ready}} disabled={!saved.ready} style={styles.saveButton} onPress={()=>saved.toggle(previewLot.id)}><MarketLineIcon name={saved.ids.includes(previewLot.id)?'bookmark-check':'bookmark'} size={20} color={harvestTheme.primary}/></Pressable>
                <Pressable accessibilityRole="button" accessibilityLabel={copy.cancel} style={styles.closeDetail} onPress={() => setPreviewLot(null)}><MarketLineIcon name="close" size={20} color={harvestTheme.primary} /></Pressable>
              </View>
              <ScrollView style={styles.detailScroll} contentContainerStyle={styles.detailContent}>
                <LotGallery key={previewLot.id} images={previewLot.images} fallback={previewLot.image}
                  height={compactMarket?128:175} resizeMode="cover" style={styles.drawerGallery} label={lotName(previewLot)} missingLabel={copy.photoUnavailable}
                  previousLabel={copy.previousPhoto} nextLabel={copy.nextPhoto} galleryTestID="buyer-lot-preview-gallery" />
                <Text style={[styles.mutedLine, regularFont]}>{growerCode(previewLot.growerCode)}{previewLot.location ? ` · ${previewLot.location}` : ''}</Text>
                <View style={styles.statGridRow}>
                  <View style={[styles.card, styles.flex1, styles.statCard]}><Text style={[styles.statLabel, regularFont]}>{copy.askingRate}</Text><Text style={[styles.statValuePrimary, compactMarket&&styles.statValueNarrow, strongFont]}>{formatPricePerKg(previewLot.askingRate, previewLot.unit ?? 'kg')}</Text></View>
                  <View style={[styles.card, styles.flex1, styles.statCard]}><Text style={[styles.statLabel, regularFont]}>{copy.availableStock}</Text><Text style={[styles.statValue, compactMarket&&styles.statValueNarrow, strongFont]}>{formatWeight(previewLot.availableKg, previewLot.unit ?? 'kg')}</Text></View>
                </View>
                <View style={styles.previewAttributes} testID="buyer-lot-preview-attributes">
                  {([[copy.categoryLabel,categoryLabel(previewLot.category,locale)],[copy.gradeLabel,previewLot.grade||copy.gradeUnspecified],[copy.varietyLabel,previewLot.variety],[copy.harvestDateLabel,previewLot.harvestDate],[copy.originLabel,previewLot.location],[copy.qualityLabel,previewLot.quality]] as const).filter(([,value])=>Boolean(value?.trim())).map(([label,value])=><View key={label} style={styles.attributeRow}><Text style={[styles.attributeLabel,regularFont]}>{label}</Text><Text style={[styles.attributeValue,strongFont]}>{value}</Text></View>)}
                </View>
                <Text style={[styles.privacyNote, regularFont]}>{copy.privacyNote}</Text>
              </ScrollView>
              <View style={styles.lotActions}><Pressable style={[styles.secondaryCta,styles.previewSecondary,styles.flex1]} accessibilityRole="button" testID="lot-preview-details" onPress={() => {setSelectedLot(previewLot); setPreviewLot(null);}}><Text style={[styles.secondaryCtaText,strongFont]}>{copy.moreDetails}</Text></Pressable><Pressable style={[styles.primaryCta,styles.previewSecondary,styles.flex1]} accessibilityRole="button" testID="lot-preview-offer" onPress={() => requestPlaceBid(previewLot)}><Text style={[styles.primaryCtaText, strongFont]}>{copy.makeOffer}</Text></Pressable>
              </View>
            </View>
          </View>
        )}
      </Modal>

      {/* Modals & Bottom Sheets */}
      <SearchFiltersSheet
        visible={filtersVisible}
        initial={filters}
        availableCategories={categoryIds}
        reduceMotion={reduceMotion}
        onClose={() => setFiltersVisible(false)}
        onApply={setFilters}
      />
      <BuyerBidsFilterSheet
        visible={bidsFilterOpen}
        locale={locale}
        initial={bidsSheetFilter}
        bids={bids}
        lotsById={lotsById}
        reduceMotion={reduceMotion}
        onClose={() => setBidsFilterOpen(false)}
        onApply={setBidsSheetFilter}
      />
      <PlaceBidSheet
        lot={bidTargetLot}
        draft={bidTargetLot ? draftsByLot[bidTargetLot.id] : undefined}
        reduceMotion={reduceMotion}
        onDraftChange={(lotId, nextDraft) =>
          setDraftsByLot((prev) => ({ ...prev, [lotId]: nextDraft }))
        }
        onClose={() => { setBidTargetLot(null); setResumedOfferLotId(null); restorePreview(); }}
        onSubmit={(lot, price, quantity) => { setResumedOfferLotId(null); handlePlaceBid(lot, price, quantity); }}
        verifyLabel={journey.businessVerified && journey.aadhaarIdentityConfirmed === true ? undefined : journey.businessVerified
          ? t('Verify identity to send', 'அடையாளம் சரிபார்த்து அனுப்பு', 'पहचान सत्यापित करके भेजें')
          : t('Verify business to send', 'சரிபார்த்து அனுப்பு', 'सत्यापित करके भेजें')}
        onVerify={lot => { setBidTargetLot(null); startBusinessVerification(lot); }}
        resumed={!!bidTargetLot && bidTargetLot.id === resumedOfferLotId && !!draftsByLot[bidTargetLot.id]}
      />
      <ReviewCounterofferSheet
        bid={counterTargetBid}
        nowMs={nowMs}
        hasVoucher={journey.reward === 'available'}
        reduceMotion={reduceMotion}
        onClose={() => setCounterTargetBid(null)}
        onAccept={handleAcceptCounteroffer}
        onDecline={handleDeclineCounteroffer}
      />
      <WithdrawBidDialog
        bid={withdrawTargetBid}
        reduceMotion={reduceMotion}
        onCancel={() => setWithdrawTargetBid(null)}
        onConfirm={handleConfirmWithdraw}
      />

      {/* Post-Login Verification Gate Modal (Business + Identity) */}
      <Modal
        visible={rewardRouteFocused && !journey.showReward && Boolean(gateLot) && !(journey.businessVerified && journey.aadhaarIdentityConfirmed === true)}
        transparent
        animationType={reduceMotion ? 'none' : 'slide'}
        onRequestClose={dismissVerificationGate}
      >
        <View style={styles.gateBackdrop}>
          <Pressable style={StyleSheet.absoluteFill} onPress={dismissVerificationGate} accessible={false} />
          <View testID="market-verification-gate" style={[styles.gateCard,styles.offerGateCard]} accessibilityViewIsModal>
            <View style={styles.sheetHandle} />
            <View style={styles.sheetTitleRow}>
              <Text style={[styles.gateTitle, styles.flex1, strongFont]}>
                {journey.businessVerified
                  ? t('Verify your identity', 'உங்கள் அடையாளத்தை உறுதிசெய்க', 'अपनी पहचान सत्यापित करें')
                  : copy.verifyTitle}
              </Text>
              <Pressable onPress={dismissVerificationGate} style={styles.closeDetail} accessibilityRole="button" accessibilityLabel={t('Close', 'மூடு', 'बंद करें')}>
                <MarketLineIcon name="close" size={20} color={harvestTheme.primary} />
              </Pressable>
            </View>
            <Text style={[styles.gateBody, regularFont]}>
              {journey.businessVerified
                ? t(
                    'You can browse freely right now. Complete identity verification to place offers.',
                    'இப்போது நீங்கள் சுதந்திரமாகப் பார்க்கலாம். ஏலம் முன்வைக்க அடையாளச் சரிபார்ப்பை முடிக்கவும்.',
                    'अभी आप स्वतंत्र रूप से देख सकते हैं। बोली लगाने के लिए पहचान सत्यापन पूरा करें।',
                  )
                : copy.verifyBody}
            </Text>
            <Pressable accessibilityRole="button" style={styles.primaryCta} onPress={() => startBusinessVerification()}>
              <Text style={[styles.primaryCtaText, strongFont]}>
                {journey.businessVerified
                  ? t('Verify identity', 'அடையாளத்தை உறுதிசெய்', 'पहचान सत्यापित करें')
                  : copy.start}
              </Text>
            </Pressable>
            <Pressable accessibilityRole="button" style={styles.secondaryCta} onPress={dismissVerificationGate}>
              <Text style={[styles.secondaryCtaText, strongFont]}>{copy.close}</Text>
            </Pressable>
          </View>
        </View>
      </Modal>

      {/* Bid details */}
      <Modal
        visible={Boolean(selectedBidDetail)}
        transparent
        animationType={reduceMotion ? 'none' : 'slide'}
        onRequestClose={() => setSelectedBidDetail(null)}
      >
        {selectedBidDetail && (() => {
          const detailBadge = getBadgeProps(selectedBidDetail, copy, locale);
          const effectiveRate = selectedBidDetail.counterPrice ?? selectedBidDetail.offerPrice;
          const detailTotal = effectiveRate * selectedBidDetail.quantityKg;
          const isDetailActive =
            selectedBidDetail.status === 'counteroffer' ||
            selectedBidDetail.status === 'awaiting' ||
            selectedBidDetail.status === 'top_bidder';
          const detailCountdown = isDetailActive
            ? formatCountdown(selectedBidDetail.expiresAtMs, nowMs)
            : null;

          return (
            <Pressable
              style={styles.gateBackdrop}
              onPress={() => setSelectedBidDetail(null)}
            >
              <Pressable
                style={styles.bidDetailModalCard}
                accessibilityViewIsModal testID="buyer-bid-detail-modal"
                onPress={(e) => e.stopPropagation()}
              >
                <View style={styles.rowBetween}>
                  <View style={styles.flex1}>
                    <Text style={[styles.gateTitle, productNameFont(bidName(selectedBidDetail))]}>
                      {bidName(selectedBidDetail)}
                    </Text>
                    <Text style={[styles.compactMeta, regularFont]}>
                      {selectedBidDetail.status === 'accepted'
                        ? (selectedBidDetail.contactConfirmed && selectedBidDetail.confirmationSource === 'server' && selectedBidDetail.sellerContact?.name) || growerCode(selectedBidDetail.growerCode)
                        : growerCode(selectedBidDetail.growerCode)}
                    </Text>
                  </View>
                  <Pressable onPress={() => setSelectedBidDetail(null)} style={styles.closeDetail} accessibilityRole="button" accessibilityLabel={copy.cancel}>
                    <MarketLineIcon name="close" size={20} color={harvestTheme.primary} />
                  </Pressable>
                </View>

                <ScrollView style={styles.detailScroll} contentContainerStyle={styles.detailContent} keyboardShouldPersistTaps="handled">
                <LotGallery key={selectedBidDetail.id} images={selectedBidDetail.images} fallback={selectedBidDetail.image}
                  height={140} style={styles.drawerGallery} label={bidName(selectedBidDetail)} missingLabel={copy.photoUnavailable}
                  previousLabel={copy.previousPhoto} nextLabel={copy.nextPhoto} galleryTestID="buyer-bid-detail-gallery" />

                <View style={styles.rowBetween}>
                  {!!detailBadge.label && <View style={[styles.badge, { backgroundColor: detailBadge.bg }]}>
                    <Text style={[styles.badgeText, strongFont, { color: detailBadge.text }]}>
                      {detailBadge.label}
                    </Text>
                  </View>}
                  {detailCountdown && (
                    <View style={styles.countdownPill}>
                      <Text style={[styles.countdownText, regularFont]}>
                        {detailCountdown} {copy.timeLeft}
                      </Text>
                    </View>
                  )}
                </View>



                {selectedBidDetail.pendingOperation && (
                  <Text accessibilityLiveRegion="polite" style={[styles.mutedLine, regularFont]}>{copy.confirmationPendingHelp}</Text>
                )}
                {selectedBidDetail.status === 'withdrawn' && !!selectedBidDetail.withdrawalReason && (
                  <View testID="withdrawal-reason-recorded" style={styles.withdrawalRecorded}>
                    <Text style={[styles.metricLabel, regularFont]}>{copy.withdrawalReason}</Text>
                    <Text style={[styles.mutedLine, regularFont]}>{selectedBidDetail.withdrawalReason}</Text>
                  </View>
                )}
                </ScrollView>
                {/* Never hide the price, quantity or total behind acceptance controls. */}
                <View style={styles.bidDetailSummaryBox} testID="buyer-detail-terms">
                  <View style={styles.bidDetailPair}>
                  <View style={styles.flex1}>
                    <Text style={[styles.metricLabel, regularFont]}>{selectedBidDetail.counterPrice !== undefined ? t('Grower rate','விவசாயி விலை','उत्पादक दर') : copy.yourRate}</Text>
                    <Text style={[styles.metricValuePrimary, compactMarket&&styles.statValueNarrow, strongFont]}>
                      {formatPricePerKg(effectiveRate, selectedBidDetail.unit ?? 'kg')}
                    </Text>
                  </View>
                  <View style={styles.flex1}>
                    <Text style={[styles.metricLabel, regularFont]}>{copy.qtyLabel}</Text>
                    <Text style={[styles.metricValueDark, compactMarket&&styles.statValueNarrow, strongFont]}>
                      {formatWeight(selectedBidDetail.quantityKg, selectedBidDetail.unit ?? 'kg')}
                    </Text>
                  </View>
                  </View>
                  <View style={styles.bidDetailTotalRow} testID="buyer-detail-total">
                    <Text style={[styles.metricLabel, regularFont, styles.flex1]}>{copy.totalValue}</Text>
                    <Text style={[styles.metricValuePrimary, compactMarket&&styles.statValueNarrow, strongFont, {flexShrink:1,textAlign:'right'}]}>
                      {formatCurrency(detailTotal)}
                    </Text>
                  </View>
                </View>
                {/* Actions remain visible while the detail body scrolls on small screens. */}
                <View style={styles.bidDetailActions} testID="buyer-bid-detail-actions">
                  {selectedBidDetail.status === 'counteroffer' && !selectedBidDetail.pendingOperation && (
                    <Pressable
                      style={[styles.primaryCta, styles.flex1]}
                      accessibilityRole="button" accessibilityLabel={`${copy.acceptBtn} ${formatPricePerKg(effectiveRate, selectedBidDetail.unit ?? 'kg')}`} testID="buyer-detail-accept"
                      onPress={() => {
                        const target = selectedBidDetail;
                        setSelectedBidDetail(null);
                        handleAcceptCounteroffer(target);
                      }}
                    >
                      <Text style={[styles.primaryCtaText, strongFont]}>
                        {copy.acceptBtn}
                      </Text>
                    </Pressable>
                  )}
                  {isDetailActive && !selectedBidDetail.pendingOperation && (
                    <Pressable
                      style={[styles.secondaryCta, styles.flex1, styles.withdrawAction]}
                      accessibilityRole="button" testID="buyer-detail-withdraw"
                      onPress={() => {
                        const target = selectedBidDetail;
                        setSelectedBidDetail(null);
                        setWithdrawTargetBid(target);
                      }}
                    >
                      <Text style={[styles.secondaryCtaText, strongFont, styles.withdrawActionText]}>{copy.withdrawBtn}</Text>
                    </Pressable>
                  )}
                  {selectedBidDetail.status === 'accepted' && (
                    <Pressable
                      style={[styles.primaryCta, styles.flex1]}
                      accessibilityRole="button" testID="buyer-detail-deal"
                      onPress={() => {
                        const target = selectedBidDetail;
                        setSelectedBidDetail(null);
                        setSelectedDeal(target);
                      }}
                    >
                      <Text style={[styles.primaryCtaText, strongFont]}>{copy.viewDealBtn}</Text>
                    </Pressable>
                  )}
                </View>
              </Pressable>
            </Pressable>
          );
        })()}
      </Modal>

      {/* Subscription / Wallet Gate Modal (1 Free Contact Voucher Used) */}
      <Modal
        visible={Boolean(subscribePromptLot)}
        transparent
        animationType={reduceMotion ? 'none' : 'slide'}
        onRequestClose={() => { setSubscribePromptLot(null); restorePreview(); }}
      >
        <Pressable
          style={styles.gateBackdrop}
          onPress={() => { setSubscribePromptLot(null); restorePreview(); }}
        >
          <Pressable style={styles.gateCard} onPress={(e) => e.stopPropagation()}>
            <View style={styles.sheetHandle} />
            <View style={styles.sheetTitleRow}>
              <Text style={[styles.gateTitle, styles.flex1, strongFont]}>{copy.membershipRequired}</Text>
              <Pressable onPress={() => { setSubscribePromptLot(null); restorePreview(); }} style={styles.closeDetail} accessibilityRole="button" accessibilityLabel={t('Close', 'மூடு', 'बंद करें')}>
                <MarketLineIcon name="close" size={20} color={harvestTheme.primary} />
              </Pressable>
            </View>
            <Text style={[styles.gateBody, regularFont]}>
              {copy.membershipBody}
            </Text>
            <Pressable
              style={styles.primaryCta}
              onPress={() => {
                const lot = subscribePromptLot;
                setPreservedLotForBilling(lot);
                setSubscribePromptLot(null);
                setBillingOpen(true);
              }}
            >
              <Text style={[styles.primaryCtaText, strongFont]}>{copy.viewPlans}</Text>
            </Pressable>
            <Pressable
              style={styles.secondaryCta}
              onPress={() => {
                setSubscribePromptLot(null);
                setShowProfile(true);
              }}
            >
              <Text style={[styles.secondaryCtaText, strongFont]}>{copy.openProfileWallet}</Text>
            </Pressable>
            <Pressable onPress={() => { setSubscribePromptLot(null); restorePreview(); }} style={styles.cancelLinkBtn}>
              <Text style={[styles.cancelLinkText, strongFont]}>{copy.cancel}</Text>
            </Pressable>
          </Pressable>
        </Pressable>
      </Modal>

      {billingOpen && (
        <BillingFlow onBackRequest={onBillingBackRequest}
          locale={locale}
          scope={role}
          entry="pricing"
          withCoins={billingWithCoins}
          controller={billingController}
          activeMonthly={contactEntitlements.active}
          verified={journey.businessVerified && journey.aadhaarIdentityConfirmed === true}
          pass={contactEntitlements.pass==='ready'||contactEntitlements.pass==='saved'?'available':contactEntitlements.pass}
          onEntitlementSaved={()=>{setSelectedLot(null);setShowProfile(true);}}
          onClose={() => {
            setBillingOpen(false);
            setBillingWithCoins(false);
            if (preservedLotForBilling) {
              setSelectedLot(preservedLotForBilling);
              setPreservedLotForBilling(null);
            }
          }}
          wallet={billingReviewLedger.transactions.some(t=>t.kind==='recharge')?{state:'confirmed',balancePaise:billingReviewLedger.walletPaise}:{state:'notEnabled'}}
        />
      )}

      {notificationsOpen && (
        <BuyerNotificationsSheet
          locale={locale}
          notifications={notifications}
          loading={!notificationsHydrated}
          closing={notificationsClosing}
          onClose={requestCloseNotifications}
          onClosed={finishCloseNotifications}
          onMarkRead={markAllNotificationsRead}
        />
      )}

      {rewardRouteFocused && coinBid && <CoinUnlock
        locale={locale}
        subject={bidName(coinBid.bid)}
        contact={{name:tearCopy[locale].sampleName,place:growerCode(coinBid.bid.growerCode),phone:samplePhone}}
        coinsLeft={coinBid.left}
        onClose={() => setCoinBid(null)}
      />}

      <TearTicketSheet
        visible={rewardRouteFocused && Boolean(tearBid)}
        locale={locale}
        subject={tearBid ? `${bidName(tearBid)}\n${growerCode(tearBid.growerCode)}` : ''}
        onTear={() => { if (tearBid && contactWay==='ticket') dispatch({ type: 'openContact', bidId: tearBid.id, with: 'ticket', at:new Date().toISOString() }); }}
        onClose={() => setTearBid(null)}
      />

      {/* Gift only after authenticated identity and business confirmation */}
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
        onDismiss={() => dispatch({ type:'dismissRewardPresentation' })}
        profileTarget={profileTarget}
      />

      {Platform.OS === 'web' &&
        createElement('iframe', {
          ref: bridgeIframeRef,
          src: GROWER_URL,
          title: 'SWABHIMAAN Grower Sync Bridge',
          onLoad: () => {
            void flushToGrowerBridge();
          },
          style: {
            position: 'absolute',
            width: 0,
            height: 0,
            border: 'none',
            opacity: 0,
            pointerEvents: 'none',
          },
        })}
    </View>
  );
}

