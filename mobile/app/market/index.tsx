import { Redirect, useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { createElement, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AccessibilityInfo,
  BackHandler,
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
import { previewAuth } from '../../src/auth/service';
import { useAuthDraft } from '../../src/auth/state';
import { BillingFlow, makeBillingController } from '../../src/billing/BillingFlow';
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
  BidsIcon,
  DashboardIcon,
  FilterIcon,
  MapPinIcon,
  MarketIcon,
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
  GROWER_ORIGIN,
  GROWER_URL,
  isAuthoritativeSyncConfigured,
  isTrustedGrowerMessage,
  loadBuyerBidsSnapshot,
  loadGrowerBidStatuses,
  loadGrowerListings,
  loadPendingBuyerBidActions,
  loadPendingBuyerBids,
  loadVoucherUsed,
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
import { BuyerNotificationsSheet } from '../../src/market/BuyerNotificationsSheet';
import { useMarketJourney } from '../../src/market/state';
import { languageFonts } from '../../src/onboarding/copy';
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
import { space } from '../../src/ui/tokens';

import { LotPhoto } from '../../src/market/LotPhoto';
import { LotGallery } from '../../src/market/LotGallery';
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
        bg: harvestTheme.coralBg,
        text: harvestTheme.coralText,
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
  const saved=useSavedLots();
  const {width}=useWindowDimensions();
  const compactMarket=width<=340;
  const [showProfile, setShowProfile] = useState(false);
  // Keep the originating sheet/history intact until Expo actually navigates.
  // Clearing local layers before router.push races their asynchronous history.go
  // against the new route. On a verified return, we can safely close Profile.
  const profileVerificationNavigation=useRef<'starting'|'away'|null>(null);
  useEffect(()=>{
    if(!rewardRouteFocused){
      if(profileVerificationNavigation.current==='starting')profileVerificationNavigation.current='away';
      return;
    }
    if(profileVerificationNavigation.current!=='away')return;
    profileVerificationNavigation.current=null;
    if(journey.businessVerified)setShowProfile(false);
    else if(journey.verificationFromProfile)dispatch({type:'cancel'});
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
  const [bidTargetLot, setBidTargetLot] = useState<ProduceLot | null>(null);
  const [gateLot, setGateLot] = useState<ProduceLot | null>(null);
  const [subscribePromptLot, setSubscribePromptLot] = useState<ProduceLot | null>(null);
  const [billingOpen, setBillingOpen] = useState(false);
  const [billingController] = useState(makeBillingController);
  const [voucherUsed, setVoucherUsed] = useState(false);
  const [reduceMotion, setReduceMotion] = useState(false);
  const [preservedLotForBilling, setPreservedLotForBilling] = useState<ProduceLot | null>(null);
  const [draftsByLot, setDraftsByLot] = useState<
    Record<string, { priceText: string; qtyText: string }>
  >({});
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
  const [bidFilter, setBidFilter] = useState<BidFilterTab>('All');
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
    void loadVoucherUsed().then((used) => {
      if (used) setVoucherUsed(true);
    });
    void AccessibilityInfo.isReduceMotionEnabled().then(setReduceMotion).catch(() => {});
  }, []);

  const closeTopLayer = (): boolean => {
    if (billingOpen) {
      if(billingBack.current)billingBack.current();else setBillingOpen(false);
      return true;
    }
    if (selectedBidDetail) {setSelectedBidDetail(null);return true;}
    if (notificationsOpen) {requestCloseNotifications();return true;}
    if (subscribePromptLot) {setSubscribePromptLot(null);restorePreview();return true;}
    if (gateLot) {pendingVerificationLotRef.current=null;setGateLot(null);restorePreview();return true;}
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
    +[billingOpen,selectedBidDetail,notificationsOpen,subscribePromptLot,gateLot,withdrawTargetBid,counterTargetBid,bidTargetLot,filtersVisible].filter(Boolean).length;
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
    const targetOrigin = GROWER_ORIGIN;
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

  useEffect(() => {
    if (rewardRouteFocused && !journey.showReward && journey.step === 'browse' && journey.businessVerified && pendingVerificationLotRef.current) {
      const lotToBid = pendingVerificationLotRef.current;
      pendingVerificationLotRef.current = null;
      setGateLot(null);
      setBidTargetLot(lotToBid);
    }
  }, [rewardRouteFocused, journey.step, journey.businessVerified, journey.showReward]);

  const allLots = useMemo(() => [...syncedLots, ...initialProduceLots], [syncedLots]);

  const savedLots = useMemo(() => saved.ids.map(id=>({id,lot:allLots.find(lot=>lot.id===id&&lot.availableKg>0)})),[allLots,saved.ids]);
  const categoryIds=useMemo(()=>availableProduceCategories(allLots),[allLots]);
  const categories=categoryIds.map(id=>({id,label:categoryLabel(id,locale)}));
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

  const bidTabCounts = useMemo<Record<BidFilterTab, number>>(() => {
    let active = 0;
    let accepted = 0;
    let withdrawn = 0;
    for (const b of bids) {
      if (b.status === 'counteroffer' || b.status === 'awaiting' || b.status === 'top_bidder') {
        active += 1;
      } else if (b.status === 'accepted') {
        accepted += 1;
      } else if (b.status === 'withdrawn' || b.status === 'declined' || b.status === 'expired') {
        withdrawn += 1;
      }
    }
    return {
      All: bids.length,
      Active: active,
      Accepted: accepted,
      Withdrawn: withdrawn,
    };
  }, [bids]);

  const visibleBids = useMemo(() => {
    if (bidFilter === 'All') return bids;
    if (bidFilter === 'Active') {
      return bids.filter(
        (b) => b.status === 'counteroffer' || b.status === 'awaiting' || b.status === 'top_bidder'
      );
    }
    if (bidFilter === 'Accepted') return bids.filter((b) => b.status === 'accepted');
    return bids.filter((b) => b.status === 'withdrawn' || b.status === 'declined' || b.status === 'expired');
  }, [bids, bidFilter]);

  if (!previewAuth || !marketReady) return <Redirect href="/" />;
  if (activeMode === 'grower') return <Redirect href="/grower" />;

  function restorePreview() {
    if (previewReturnLot.current) { setPreviewLot(previewReturnLot.current); previewReturnLot.current = null; }
  }
  function requestPlaceBid(lot: ProduceLot) {
    if (previewLot?.id === lot.id) { previewReturnLot.current = lot; setPreviewLot(null); }
    if (pendingLots.current.has(lot.id) || bids.some(bid => bid.lotId === lot.id && bid.pendingOperation === 'submission')) return;
    if (!journey.businessVerified) {
      setGateLot(lot);
      return;
    }
    if ((voucherUsed || journey.reward === 'used') && !journey.subscribed) {
      setSubscribePromptLot(lot);
      return;
    }
    setBidTargetLot(lot);
  }

  function startBusinessVerification() {
    if (!gateLot || verificationNavigationRef.current) return;
    verificationNavigationRef.current=true;
    pendingVerificationLotRef.current = gateLot;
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
                fixture={benefits}
                onVerify={() => {
                  if(profileVerificationNavigation.current||journey.businessVerified)return;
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
              <View style={styles.topBar}>
                <View style={[styles.topInner, styles.stackInner]}>
                  <Pressable onPress={() => setSelectedDeal(null)} style={styles.backBtn} accessibilityRole="button" accessibilityLabel={copy.back}>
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
                      {(selectedDeal.contactConfirmed && selectedDeal.confirmationSource === 'server') ? copy.dealBanner : copy.contactPending}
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
                      <View style={styles.dealHighlightBox}>
                        <Text style={[styles.dealHighlightLabel, regularFont]}>{copy.totalQty}</Text>
                        <Text style={[styles.dealHighlightValue, strongFont]}>
                          {formatWeight(selectedDeal.quantityKg, selectedDeal.unit ?? 'kg')}
                        </Text>
                      </View>
                      <View style={styles.dealHighlightBox}>
                        <Text style={[styles.dealHighlightLabel, regularFont]}>{copy.agreedRate}</Text>
                        <Text style={[styles.dealHighlightValuePrimary, strongFont]}>
                          {formatPricePerKg(selectedDeal.offerPrice, selectedDeal.unit ?? 'kg')}
                        </Text>
                      </View>
                    </View>
                    <View style={styles.dealHighlightBox}>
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
                    ) : (
                      <Text style={[styles.mutedLine, regularFont]}>{copy.phoneUnavailable}</Text>
                    )}
                  </View>
                </View>
              </ScrollView>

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
                    height={184} style={styles.detailGallery} label={lotName(selectedLot)} missingLabel={copy.photoUnavailable}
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
                      <Text style={[styles.statValuePrimary, strongFont]}>
                        {formatPricePerKg(selectedLot.askingRate, selectedLot.unit ?? 'kg')}
                      </Text>
                    </View>
                    <View style={[styles.card, styles.flex1, styles.statCard]}>
                      <Text style={[styles.statLabel, regularFont]}>{copy.availableStock}</Text>
                      <Text style={[styles.statValue, strongFont]}>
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
              {role === 'both' && <TradingModeSwitch locale={locale} mode={activeMode} onChange={setActiveMode} />}
              {/* Top App Bar: Brand + Buyer pill on Left, Profile icon on Right */}
              <View style={styles.topBar}>
                <View style={styles.topInner}>
                  <Pressable accessibilityRole="button" accessibilityLabel={`SWABHIMAAN ${copy.roleBuyer}`} accessibilityHint={copy.dashboardTab} style={styles.brandRow} onPress={() => setActiveTab('dashboard')}>
                    <View style={styles.brandTextColumn}>
                      <BrandWordmark testID="market-brand-wordmark" />
                      <Text style={[styles.rolePillText, regularFont]}>{copy.roleBuyer}</Text>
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
                      <BellIcon color={harvestTheme.primary} />
                      {unreadNotificationCount > 0 && (
                        <View style={styles.bellBadge} aria-hidden importantForAccessibility="no-hide-descendants">
                          <Text style={styles.bellBadgeText}>
                            {unreadNotificationCount > 9 ? '9+' : unreadNotificationCount}
                          </Text>
                        </View>
                      )}
                    </Pressable>

                    <Pressable
                      ref={profileTarget}
                      testID="market-profile"
                      accessibilityRole="button"
                      accessibilityLabel={reward.profile}
                      onPress={() => setShowProfile(true)}
                      style={styles.profileIconBtn}
                    >
                      <AccountIcon color={harvestTheme.primary} />
                    </Pressable>
                  </View>
                </View>
              </View>

              {/* Main Content */}
              <KeyboardAvoidingView
                style={styles.flex1}
                behavior={Platform.OS === 'ios' ? 'padding' : undefined}
              >
              <ScrollView
                style={styles.flex1}
                contentContainerStyle={styles.mainScrollContent}
                keyboardShouldPersistTaps="handled"
              >
                <View style={styles.mainContainer}>
                  {activeTab === 'dashboard' && (
                    <>
                      <Text style={[styles.pageTitle,strongFont]}>{copy.tradingDesk}</Text>
                      {(!journey.businessVerified || journey.aadhaarIdentityConfirmed !== true) && (
                        <View testID="dashboard-profile-progress" style={styles.dashboardProgressCard}>
                          <Pressable testID="dashboard-profile-next" accessibilityRole="button"
                            onPress={() => {
                              if (journey.businessVerified) router.push('/setup/aadhaar');
                              else { dispatch({type:'beginProfileVerification'}); router.push('/setup/business'); }
                            }}
                            style={({pressed}) => [styles.dashboardProgressAction, pressed && {opacity:0.75}]}>
                            <View style={styles.dashboardProgressCopy}>
                              <Text style={[styles.dashboardProgressTitle, strongFont]}>{copy.completeProfile}</Text>
                              <Text style={[styles.dashboardProgressActionText, strongFont]}>
                                {journey.businessVerified ? identityReviewCopy[locale].open : copy.start}
                              </Text>
                            </View>
                            <MarketLineIcon name="chevron-right" size={20} color={harvestTheme.primary} />
                          </Pressable>
                          <StepProgress flow="profile" locale={locale} completed={journey.businessVerified ? 2 : 1} />
                        </View>
                      )}
                      {priorityBid && <Pressable testID="dashboard-priority-counter" style={styles.priorityCard} accessibilityRole="button" onPress={()=>setCounterTargetBid(priorityBid)}>
                        <View style={styles.flex1}><Text style={[styles.priorityLabel,strongFont]}>{copy.priorityReply}</Text>
                        <Text style={[styles.sectionHeading,productNameFont(bidName(priorityBid))]}>{bidName(priorityBid)}</Text>
                        <Text style={[styles.dashboardStatusText,regularFont]}>{formatPricePerKg(priorityBid.counterPrice ?? priorityBid.offerPrice, priorityBid.unit ?? 'kg')} · {formatWeight(priorityBid.quantityKg,priorityBid.unit ?? 'kg')}</Text></View>
                        <MarketLineIcon name="chevron-right" size={20} color={harvestTheme.amberText}/>
                      </Pressable>}
                      <Pressable testID="dashboard-browse" accessibilityRole="button" accessibilityLabel={copy.browseMarket} style={({pressed})=>[styles.dashboardPrimary,pressed&&{opacity:.86}]} onPress={()=>setActiveTab('market')}>
                        <MarketLineIcon name="shopping-bag" size={22} color="#fff"/><Text style={[styles.dashboardPrimaryText,strongFont]}>{copy.browseMarket}</Text><MarketLineIcon name="chevron-right" size={20} color="#fff"/>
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
                          <View style={styles.kpiIconBadge}>
                            <MarketLineIcon name="file-text" size={20} color={harvestTheme.primary} />
                          </View>
                          <Text style={[styles.dashboardLabel, strongFont]}>{copy.activeBids}</Text>
                          <Text style={styles.dashboardCount}>{activeBids.length}</Text>
                          {activeBids.length > 0 && (
                            <View style={styles.dashboardStatusTrack} accessible={false}>
                              {!!counterofferCount && <View style={[styles.dashboardCounterSegment, { flex: counterofferCount }]} />}
                              {!!awaitingCount && <View style={[styles.dashboardAwaitingSegment, { flex: awaitingCount }]} />}
                            </View>
                          )}
                          <View style={styles.dashboardLegend}>
                            <View style={[styles.dashboardLegendDot, styles.dashboardCounterSegment]} accessible={false} />
                            <Text style={[styles.dashboardStatusText, regularFont, { flex: 1 }]}>{counterofferCount} {copy.mixCounter}</Text>
                          </View>
                          <View style={styles.dashboardLegend}>
                            <View style={[styles.dashboardLegendDot, styles.dashboardAwaitingSegment]} accessible={false} />
                            <Text style={[styles.dashboardStatusText, regularFont, { flex: 1 }]}>{awaitingCount} {copy.mixAwaiting}</Text>
                          </View>
                        </Pressable>
                        <Pressable
                          testID="dashboard-accepted-deals"
                          accessibilityRole="button"
                          accessibilityLabel={Platform.OS === 'web' ? undefined : `${copy.acceptedDeals} ${acceptedDeals.length}`}
                          accessibilityHint={copy.viewDealBtn}
                          style={({ pressed }) => [styles.dashboardTile, pressed && { opacity: 0.85 }]}
                          onPress={() => { setBidFilter('Accepted'); setActiveTab('bids'); }}
                        >
                          <View style={styles.kpiIconBadge}>
                            <MarketLineIcon name="check-square" size={20} color={harvestTheme.primary} />
                          </View>
                          <Text style={[styles.dashboardLabel, strongFont]}>{copy.recordedDeals}</Text>
                          <Text style={styles.dashboardCount}>{acceptedDeals.length}</Text>
                          <Text style={[styles.dashboardStatusText,regularFont]}>{copy.dealValue}</Text>
                          <Text testID="dashboard-deal-value" style={styles.dashboardTileMoney}>{formatCurrency(dealValue)}</Text>
                        </Pressable>
                      </View>
                      {/* Recent Deals (2x2 Compact Grid) */}
                      {recentDeals.length > 0 && (
                        <View style={styles.recentSection}>
                          <Text style={[styles.sectionHeading, strongFont]}>{copy.recentActivity}</Text>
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
                                  <Text style={styles.dashboardDealTotal}>{formatCurrency(deal.offerPrice * deal.quantityKg)}</Text>
                                </View>
                                <MarketLineIcon name="chevron-right" size={18} color={harvestTheme.primary} />
                              </Pressable>
                            ))}
                          </View>
                        </View>
                      )}
                    </>
                  )}

                  {activeTab === 'market' && (
                    <>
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
                          />
                        </View>
                        <Pressable
                          style={styles.filterBtn} accessibilityRole="button"
                          onPress={() => setFiltersVisible(true)}
                          accessibilityLabel={copy.searchFilters}
                        >
                          <FilterIcon color={harvestTheme.primary} /><Text style={[styles.filterText,strongFont]}>{copy.filtersLabel}</Text>
                        </Pressable>
                      </View>

                      <View accessibilityRole="radiogroup" style={styles.categoryRow} testID="market-category-row">
                        {categories.map(cat=><Pressable key={cat.id} testID={'market-category-'+cat.id.toLowerCase()} accessibilityRole="radio" accessibilityState={{checked:filters.category===cat.id}} aria-checked={filters.category===cat.id} style={[styles.categoryChip,filters.category===cat.id&&styles.categorySelected]} onPress={()=>setFilters(prev=>({...prev,category:cat.id}))}><Text style={[styles.categoryText,strongFont,filters.category===cat.id&&styles.categoryTextSelected]}>{cat.label}</Text></Pressable>)}
                      </View>
                      <View style={styles.rowBetween}>
                        <Text style={[styles.sectionHeading,strongFont]}>{copy.inventory}</Text>
                        <Pressable testID="market-open-saved" style={styles.savedLink} accessibilityRole="button" accessibilityLabel={copy.savedLots+' '+saved.ids.length} onPress={()=>setActiveTab('saved')}><MarketLineIcon name="bookmark" size={20} color={harvestTheme.primary}/><Text style={[styles.categoryText,strongFont]}>{copy.savedLots} ({saved.ids.length})</Text></Pressable>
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
                          {filteredLots.map((lot) => (
                            <View key={lot.id} style={[styles.compactCard, styles.produceCardHalf]}>
                              <LotGallery key={lot.id} images={lot.images} fallback={lot.image}
                                height={compactMarket?82:105} compact resizeMode="cover" label={lotName(lot)} missingLabel={copy.photoUnavailable}
                                previousLabel={copy.previousPhoto} nextLabel={copy.nextPhoto}
                                photoTestID="buyer-lot-cover-photo" galleryTestID={`lot-gallery-${lot.id}`}
                                onOpen={() => setPreviewLot(lot)} openLabel={`${lotName(lot)} · ${copy.lotDetails}`} />
                              <Pressable accessibilityRole="button" accessibilityLabel={Platform.OS === 'web' ? undefined : `${lotName(lot)}, ${growerCode(lot.growerCode)}, ${formatPricePerKg(lot.askingRate, lot.unit ?? 'kg')}, ${formatWeight(lot.availableKg, lot.unit ?? 'kg')}`} accessibilityHint={copy.lotDetails} testID={`lot-card-${lot.id}`}
                                style={styles.flex1} onPress={() => setPreviewLot(lot)}>
                              <View style={styles.compactCardBody}>
                                <Text style={[styles.compactTitle, productNameFont(lotName(lot))]}>
                                  {lotName(lot)}
                                </Text>
                                <Text style={[styles.compactMeta, regularFont]} numberOfLines={1}>
                                  {lot.location || growerCode(lot.growerCode)}
                                </Text>
                                <View style={styles.marketLotFacts}>
                                  <Text style={[styles.marketPrice,strongFont]}>
                                    {formatPricePerKg(lot.askingRate, lot.unit ?? 'kg')}
                                  </Text>
                                  <Text style={[styles.compactStock, regularFont]}>
                                    {formatWeight(lot.availableKg, lot.unit ?? 'kg')}
                                  </Text>
                                </View>

                              </View>
                              </Pressable>
                              <View style={[styles.cardActionInset,styles.lotActions]}>
                                <Pressable style={styles.viewLotBtn} accessibilityRole="button" testID={`lot-offer-${lot.id}`} onPress={()=>requestPlaceBid(lot)}><Text style={[styles.categoryText,strongFont]}>{copy.makeOffer}</Text></Pressable>
                                <Pressable testID={`lot-save-${lot.id}`} accessibilityRole="button" accessibilityLabel={saveLabel(lot.id)} accessibilityState={{selected:saved.ids.includes(lot.id),disabled:!saved.ready}} disabled={!saved.ready} onPress={()=>saved.toggle(lot.id)} style={[styles.saveButton,saved.ids.includes(lot.id)&&styles.saveButtonSelected]}><MarketLineIcon name={saved.ids.includes(lot.id)?'bookmark-check':'bookmark'} size={20} color={harvestTheme.primary}/></Pressable>
                              </View>
                            </View>
                          ))}
                        </View>
                      )}
                    </>
                  )}

                  {activeTab === 'saved' && <>
                    <View style={styles.rowBetween}>
                      <Pressable testID="saved-back" accessibilityRole="button" accessibilityLabel={copy.back} style={styles.backBtn} onPress={()=>setActiveTab('market')}><BackArrowIcon color={harvestTheme.text}/></Pressable>
                      <Text style={[styles.pageTitle,strongFont,styles.flex1]}>{copy.savedLots}</Text>
                    </View>
                    {saved.storageError&&<Text accessibilityLiveRegion="polite" style={[styles.mutedLine,regularFont]}>{locale==='ta'?'சேமிக்க முடியவில்லை':locale==='hi'?'सहेज नहीं सके':'Could not save changes'}</Text>}
                    {!savedLots.length?<View style={styles.emptyCard}><Text style={[styles.emptyTitle,strongFont]}>{copy.noSavedLots}</Text><Pressable accessibilityRole="button" style={styles.smallPrimaryBtn} onPress={()=>setActiveTab('market')}><Text style={[styles.smallPrimaryBtnText,strongFont]}>{copy.browseMarket}</Text></Pressable></View>:savedLots.map(({id,lot})=><View key={id} style={styles.savedCard} testID={'saved-item-'+id}>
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
                        <Text style={[styles.pageTitle, strongFont]}>{copy.myBids}</Text>
                        <View style={[styles.badge, { backgroundColor: harvestTheme.surfaceHigh }]}>
                          <Text style={[styles.badgeText, strongFont, { color: harvestTheme.muted }]}>
                            {activeBids.length} {copy.activeCount}
                          </Text>
                        </View>
                      </View>

                      {/* Compact Curved Pill Filter Tabs */}
                      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.filterTabScroll} contentContainerStyle={styles.filterTabRow} testID="bid-filter-scroll" accessibilityRole="tablist">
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
                      </ScrollView>

                      {/* Bid Cards (2x2 Grid) */}
                      {visibleBids.length === 0 ? (
                        <View style={styles.emptyCard}>
                          <Text style={[styles.emptyTitle, strongFont]}>
                            {bidFilter === 'All' ? copy.noBidsYet : copy.noFilteredBids}
                          </Text>
                          <Pressable
                            style={styles.smallPrimaryBtn} accessibilityRole="button"
                            onPress={() => setActiveTab('market')}
                          >
                            <Text style={[styles.smallPrimaryBtnText, strongFont]}>{copy.browseMarket}</Text>
                          </Pressable>
                        </View>
                      ) : (
                        <View style={styles.feedGrid}>
                          {visibleBids.map((bid) => {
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
                            return (
                              <View key={bid.id} testID={`bid-card-${bid.id}`} style={[styles.compactCard, styles.produceCardHalf]}>
                                <Pressable style={styles.flex1} accessibilityRole="button" accessibilityLabel={Platform.OS === 'web' ? undefined : `${bidName(bid)}, ${badge.label}, ${formatPricePerKg(effectivePrice, bid.unit ?? 'kg')}, ${formatWeight(bid.quantityKg, bid.unit ?? 'kg')}, ${formatCurrency(total)}`} onPress={() => setSelectedBidDetail(bid)}>

                                <View style={styles.compactImgWrap}>
                                  <LotPhoto
                                    source={bid.image}
                                    style={styles.compactCardImg}
                                    resizeMode="cover" label={bidName(bid)} missingLabel={copy.photoUnavailable}
                                  />
                                </View>

                                <View style={styles.compactCardBody}>
                                  <Text style={[styles.compactTitle, productNameFont(bidName(bid))]}>
                                    {bidName(bid)}
                                  </Text>
                                  <Text style={[styles.compactMeta, regularFont]} numberOfLines={1}>
                                    {bid.status === 'accepted'
                                      ? (bid.contactConfirmed && bid.confirmationSource === 'server' && bid.sellerContact?.name) || growerCode(bid.growerCode)
                                      : growerCode(bid.growerCode)}
                                  </Text>

                                  {!!badge.label && <View
                                    style={[
                                      styles.badge,
                                      styles.selfStart,
                                      { backgroundColor: badge.bg },
                                    ]}
                                  >
                                    <Text
                                      style={[styles.badgeText, strongFont, { color: badge.text }]}
                                      >
                                      {badge.label}
                                    </Text>
                                  </View>}

                                  {countdown && (
                                    <View style={styles.countdownPill}>
                                      <Text style={[styles.countdownText, regularFont]}>
                                        {countdown} {copy.timeLeft}
                                      </Text>
                                    </View>
                                  )}

                                  <View style={styles.compactMetricGrid}>
                                    <View style={styles.rowBetween}>
                                      <Text style={[styles.metricLabel, regularFont]}>{bid.counterPrice !== undefined ? copy.statusCounter : copy.rateLabel}</Text>
                                      <Text testID="bid-rate" style={[styles.metricValuePrimary, strongFont]}>
                                        {formatPricePerKg(effectivePrice, bid.unit ?? 'kg')}
                                      </Text>
                                    </View>
                                    <View style={styles.rowBetween}>
                                      <Text style={[styles.metricLabel, regularFont]}>{copy.qtyLabel}</Text>
                                      <Text style={[styles.metricValueDark, strongFont]}>
                                        {formatWeight(bid.quantityKg, bid.unit ?? 'kg')}
                                      </Text>
                                    </View>
                                  </View>

                                  <View style={styles.rowBetween}>
                                    <Text style={[styles.metricLabel, regularFont]}>{copy.total}</Text>
                                    <Text testID="bid-total" style={styles.compactPrice}>
                                      {formatCurrency(total)}
                                    </Text>
                                  </View>

                                </View>
                                </Pressable>
                                  {(isActiveBid || bid.status === 'accepted') && (
                                    <View style={[styles.compactActionStack, styles.cardActionInset]}>
                                      {bid.status === 'counteroffer' && !bid.pendingOperation && (
                                        <Pressable
                                          style={styles.smallPrimaryBtn}
                                          onPress={(e) => {
                                            e.stopPropagation();
                                            setCounterTargetBid(bid);
                                          }}
                                        >
                                          <Text style={[styles.smallPrimaryBtnText, strongFont]}>{copy.reviewBtn}</Text>
                                        </Pressable>
                                      )}
                                      {isActiveBid && !bid.pendingOperation && (
                                        <Pressable
                                          testID={`withdraw-${bid.id}`} accessibilityRole="button"
                                          style={[styles.smallSecondaryBtn, styles.withdrawAction]}
                                          onPress={(e) => {
                                            e.stopPropagation();
                                            setWithdrawTargetBid(bid);
                                          }}
                                        >
                                          <Text style={[styles.smallSecondaryBtnText, strongFont, styles.withdrawActionText]}>{copy.withdrawBtn}</Text>
                                        </Pressable>
                                      )}
                                      {bid.status === 'accepted' && (
                                        <Pressable
                                          style={styles.smallPrimaryBtn}
                                          onPress={(e) => {
                                            e.stopPropagation();
                                            setSelectedDeal(bid);
                                          }}
                                        >
                                          <Text style={[styles.smallPrimaryBtnText, strongFont]}>{copy.viewDealBtn}</Text>
                                        </Pressable>
                                      )}
                                    </View>
                                  )}
                              </View>
                            );
                          })}
                        </View>
                      )}
                    </>
                  )}
                </View>
              </ScrollView>
              </KeyboardAvoidingView>

              {/* Bottom Navigation Bar (3 Tabs: Dashboard, Market, My Bids) */}
              <View style={styles.bottomNav}>
                <View style={styles.bottomNavInner}>
                  <Pressable
                    accessibilityRole="button" accessibilityLabel={copy.dashboardTab} accessibilityState={{ selected: activeTab === 'dashboard' }}
                    style={[styles.navItem, activeTab === 'dashboard' && styles.navItemActive]}
                    onPress={() => setActiveTab('dashboard')}
                  >
                    <DashboardIcon
                      color={
                        activeTab === 'dashboard' ? harvestTheme.onSoftMint : harvestTheme.muted
                      }
                    />
                    <Text
                      style={[styles.navLabel, strongFont, activeTab === 'dashboard' && styles.navLabelActive]}
                    >
                      {copy.dashboardTab}
                    </Text>
                  </Pressable>

                  <Pressable
                    accessibilityRole="button" accessibilityLabel={copy.marketTab} accessibilityState={{ selected: (activeTab === 'market' || activeTab === 'saved') }}
                    style={[styles.navItem, (activeTab === 'market' || activeTab === 'saved') && styles.navItemActive]}
                    onPress={() => setActiveTab('market')}
                  >
                    <MarketIcon
                      color={(activeTab === 'market' || activeTab === 'saved') ? harvestTheme.onSoftMint : harvestTheme.muted}
                    />
                    <Text
                      style={[styles.navLabel, strongFont, (activeTab === 'market' || activeTab === 'saved') && styles.navLabelActive]}
                    >
                      {copy.marketTab}
                    </Text>
                  </Pressable>

                  <Pressable
                    testID="market-bids-tab" accessibilityRole="button" accessibilityLabel={Platform.OS === 'web' ? undefined : copy.offersTab} accessibilityHint={`${activeBids.length} ${copy.activeCount}`} accessibilityState={{ selected: activeTab === 'bids' }}
                    style={[styles.navItem, activeTab === 'bids' && styles.navItemActive]}
                    onPress={() => setActiveTab('bids')}
                  >
                    <View style={styles.navIconWrap}>
                      <BidsIcon
                        color={activeTab === 'bids' ? harvestTheme.onSoftMint : harvestTheme.muted}
                      />
                      {activeBids.length > 0 && (
                        <View style={styles.navBadge} aria-hidden importantForAccessibility="no-hide-descendants">
                          <Text style={styles.navBadgeText}>{activeBids.length}</Text>
                        </View>
                      )}
                    </View>
                    <Text style={[styles.navLabel, strongFont, activeTab === 'bids' && styles.navLabelActive]}>
                      {locale === 'ta' ? 'ஏலங்கள்' : copy.offersTab}
                    </Text>
                  </Pressable>
                </View>
              </View>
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
                <Pressable accessibilityRole="button" accessibilityLabel={copy.cancel} style={styles.closeDetail} onPress={() => setPreviewLot(null)}><Text style={styles.notifCloseText}>✕</Text></Pressable>
              </View>
              <ScrollView style={styles.detailScroll} contentContainerStyle={styles.detailContent}>
                <LotGallery key={previewLot.id} images={previewLot.images} fallback={previewLot.image}
                  height={156} style={styles.drawerGallery} label={lotName(previewLot)} missingLabel={copy.photoUnavailable}
                  previousLabel={copy.previousPhoto} nextLabel={copy.nextPhoto} galleryTestID="buyer-lot-preview-gallery" />
                <Text style={[styles.mutedLine, regularFont]}>{growerCode(previewLot.growerCode)}{previewLot.location ? ` · ${previewLot.location}` : ''}</Text>
                <View style={styles.statGridRow}>
                  <View style={[styles.card, styles.flex1, styles.statCard]}><Text style={[styles.statLabel, regularFont]}>{copy.askingRate}</Text><Text style={[styles.statValuePrimary, strongFont]}>{formatPricePerKg(previewLot.askingRate, previewLot.unit ?? 'kg')}</Text></View>
                  <View style={[styles.card, styles.flex1, styles.statCard]}><Text style={[styles.statLabel, regularFont]}>{copy.availableStock}</Text><Text style={[styles.statValue, strongFont]}>{formatWeight(previewLot.availableKg, previewLot.unit ?? 'kg')}</Text></View>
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
      <PlaceBidSheet
        lot={bidTargetLot}
        draft={bidTargetLot ? draftsByLot[bidTargetLot.id] : undefined}
        reduceMotion={reduceMotion}
        onDraftChange={(lotId, nextDraft) =>
          setDraftsByLot((prev) => ({ ...prev, [lotId]: nextDraft }))
        }
        onClose={() => { setBidTargetLot(null); restorePreview(); }}
        onSubmit={handlePlaceBid}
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

      {/* Business Verification Gate Modal */}
      <Modal
        visible={rewardRouteFocused && !journey.showReward && Boolean(gateLot) && !(journey.businessVerified && pendingVerificationLotRef.current)}
        transparent
        animationType={reduceMotion ? 'none' : 'fade'}
        onRequestClose={() => { pendingVerificationLotRef.current=null;setGateLot(null); restorePreview(); }}
      >
        <View style={styles.gateBackdrop}>
          <View testID="market-verification-gate" style={styles.gateCard}>
            <Text style={[styles.gateTitle, strongFont]}>{copy.verifyTitle}</Text>
            <Text style={[styles.gateBody, regularFont]}>{copy.verifyBody}</Text>
            <Pressable accessibilityRole="button" style={styles.primaryCta} onPress={startBusinessVerification}>
              <Text style={[styles.primaryCtaText, strongFont]}>{copy.start}</Text>
            </Pressable>
            <Pressable accessibilityRole="button" style={styles.secondaryCta} onPress={() => { pendingVerificationLotRef.current=null;setGateLot(null); restorePreview(); }}>
              <Text style={[styles.secondaryCtaText, strongFont]}>{copy.close}</Text>
            </Pressable>
          </View>
        </View>
      </Modal>

      {/* Bid details */}
      <Modal
        visible={Boolean(selectedBidDetail)}
        transparent
        animationType={reduceMotion ? 'none' : 'fade'}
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
                    <Text style={styles.notifCloseText}>✕</Text>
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
                    <Text style={[styles.metricLabel, regularFont]}>{selectedBidDetail.counterPrice !== undefined ? copy.statusCounter : copy.yourRate}</Text>
                    <Text style={[styles.metricValuePrimary, strongFont]}>
                      {formatPricePerKg(effectiveRate, selectedBidDetail.unit ?? 'kg')}
                    </Text>
                  </View>
                  <View style={styles.flex1}>
                    <Text style={[styles.metricLabel, regularFont]}>{copy.qtyLabel}</Text>
                    <Text style={[styles.metricValueDark, strongFont]}>
                      {formatWeight(selectedBidDetail.quantityKg, selectedBidDetail.unit ?? 'kg')}
                    </Text>
                  </View>
                  </View>
                  <View style={styles.bidDetailTotalRow} testID="buyer-detail-total">
                    <Text style={[styles.metricLabel, regularFont, styles.flex1]}>{copy.totalValue}</Text>
                    <Text style={[styles.metricValuePrimary, strongFont, {flexShrink:1,textAlign:'right'}]}>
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
        animationType={reduceMotion ? 'none' : 'fade'}
        onRequestClose={() => { setSubscribePromptLot(null); restorePreview(); }}
      >
        <Pressable
          style={styles.gateBackdrop}
          onPress={() => { setSubscribePromptLot(null); restorePreview(); }}
        >
          <Pressable style={styles.gateCard} onPress={(e) => e.stopPropagation()}>
            <Text style={[styles.gateTitle, strongFont]}>{copy.membershipRequired}</Text>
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
          entry="pricing"
          controller={billingController}
          activeMonthly={false}
          onClose={() => {
            setBillingOpen(false);
            if (preservedLotForBilling) {
              setSelectedLot(preservedLotForBilling);
              setPreservedLotForBilling(null);
            }
          }}
          wallet={{ state: 'notEnabled' }}
        />
      )}

      {notificationsOpen && (
        <BuyerNotificationsSheet
          locale={locale}
          notifications={notifications}
          closing={notificationsClosing}
          onClose={requestCloseNotifications}
          onClosed={finishCloseNotifications}
          onMarkRead={markAllNotificationsRead}
        />
      )}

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

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: harvestTheme.bg },
  flex1: { flex: 1 },
  kpiLabelWrap: { flex: 1, flexShrink: 1, paddingRight: 6 },
  topBar: {
    width: '100%',
    backgroundColor: 'rgba(255,255,255,0.95)',
    borderBottomWidth: 1,
    borderBottomColor: harvestTheme.border,
    paddingHorizontal: space.base,
    paddingVertical: 10,
  },
  topInner: {
    width: '100%',
    maxWidth: 1152,
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  stackInner: { maxWidth: 768 },
  brandRow: { minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: 8, flex: 1, minWidth: 0 },
  brandIconBadge: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: harvestTheme.softMint,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  brandTitle: {
    fontFamily: 'Manrope700',
    fontSize: 15,
    color: harvestTheme.text,
    flexShrink: 1,
  },
  rolePill: {
    backgroundColor: harvestTheme.softMint,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
    flexShrink: 0,
  },
  rolePillText: {
    fontFamily: 'NotoSans600',
    fontSize: 11,
    color: harvestTheme.onSoftMint,
  },
  topRightRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flexShrink: 0,
  },
  bellIconBtn: {
    width: 48,
    height: 48,
    borderRadius: 22,
    backgroundColor: harvestTheme.surfaceLow,
    borderWidth: 1,
    borderColor: harvestTheme.border,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  bellBadge: {
    position: 'absolute',
    top: -2,
    right: -2,
    minWidth: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: '#dc2626',
    paddingHorizontal: 4,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bellBadgeText: {
    fontFamily: 'NotoSans600',
    fontSize: 10,
    color: '#ffffff',
  },
  profileIconBtn: {
    width: 48,
    height: 48,
    borderRadius: 22,
    backgroundColor: harvestTheme.softMint,
    alignItems: 'center',
    justifyContent: 'center',
  },
  mainScrollContent: {
    flexGrow: 1,
    paddingBottom: 28,
  },
  mainContainer: {
    width: '100%',
    maxWidth: 1152,
    alignSelf: 'center',
    paddingHorizontal: space.base,
    paddingTop: space.base,
    gap: 12,
  },
  stackScrollContent: {
    flexGrow: 1,
    paddingBottom: 28,
  },
  narrowContainer: {
    width: '100%',
    maxWidth: 768,
    alignSelf: 'center',
    paddingHorizontal: space.base,
    paddingTop: space.base,
    gap: 16,
  },
  brandTextColumn: { flexShrink: 1, minWidth: 0, gap: 0, alignItems:'flex-start', paddingTop: 6 },
  dashboardProgressCard: {
    backgroundColor: harvestTheme.surface, borderWidth: 1, borderColor: harvestTheme.border,
    borderRadius: 14, paddingHorizontal: 12, paddingTop: 4, paddingBottom: 8, gap: 1,
  },
  dashboardProgressTitle: { color: harvestTheme.text, fontSize: 14, lineHeight: 19 },
  dashboardProgressAction: { minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: 8, borderRadius: 10 },
  dashboardProgressCopy: { flex: 1, minWidth: 0, gap: 1 },
  dashboardProgressActionText: { fontSize: 12, lineHeight: 17, color: harvestTheme.primary },
  dashboardProgressChevron: { color: harvestTheme.primary, fontSize: 24, lineHeight: 28 },
  dashboardPrimary: {
    backgroundColor: harvestTheme.primary, minHeight: 48, padding: 10,
    borderRadius: 16, flexDirection: 'row', alignItems: 'center', gap: 10,
  },
  dashboardPrimaryBadge: {
    width: 36, height: 36, borderRadius: 10, backgroundColor: 'rgba(255,255,255,0.16)',
    alignItems: 'center', justifyContent: 'center',
  },
  dashboardPrimaryText: { flex: 1, minWidth: 0, color: '#ffffff', fontSize: 16 },
  dashboardChevron: { color: '#ffffff', fontSize: 28, lineHeight: 30 },
  dashboardRow: { flexDirection: 'row', alignItems: 'stretch', gap: 10 },
  dashboardTile: {
    flex: 1, minWidth: 0, backgroundColor: harvestTheme.surface,
    borderRadius: 16, borderWidth: 1, borderColor: harvestTheme.border,
    padding: 12, gap: 4,
  },
  dashboardLabel: { color: harvestTheme.muted, fontSize: 13, lineHeight: 21 },
  dashboardTileMoney:{fontFamily:'Manrope700',fontSize:18,color:harvestTheme.primary,flexShrink:1},
  dashboardCount: { fontFamily: 'Manrope700', color: harvestTheme.text, fontSize: 28, lineHeight: 35 },
  dashboardStatusTrack: {
    width: '100%', height: 6, borderRadius: 4, overflow: 'hidden',
    flexDirection: 'row', backgroundColor: harvestTheme.surfaceLow, marginVertical: 3,
  },
  dashboardCounterSegment: { backgroundColor: '#B45309' },
  dashboardAwaitingSegment: { backgroundColor: '#087653' },
  dashboardLegend: { flexDirection: 'row', alignItems: 'flex-start', gap: 6 },
  dashboardLegendDot: { width: 7, height: 7, borderRadius: 4, marginTop: 6 },
  dashboardStatusText: { color: harvestTheme.muted, fontSize: 12, lineHeight: 19 },
  dashboardSummary: {
    backgroundColor: harvestTheme.surface, borderWidth: 1, borderColor: harvestTheme.border,
    borderRadius: 16, padding: 14, gap: 6,
  },
  dashboardMoney: { fontFamily: 'Manrope700', color: harvestTheme.primary, fontSize: 28, lineHeight: 37 },
  dashboardDivider: { height: 1, backgroundColor: harvestTheme.border, marginVertical: 3 },
  dashboardQuantity: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  dashboardQuantityLabel: { flex: 1, minWidth: 0 },
  dashboardQuantityValues: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, alignItems: 'center' },
  dashboardQuantityValue: { fontFamily: 'Manrope700', color: harvestTheme.text, fontSize: 18, lineHeight: 24, flexShrink: 1 },
  dashboardDeals: { gap: 8 },
  dashboardDealRow: {
    flexDirection: 'row', alignItems: 'center', backgroundColor: harvestTheme.surface,
    borderWidth: 1, borderColor: harvestTheme.border, borderRadius: 14, padding: 10, gap: 10,
  },
  dashboardDealImage: { width: 56, height: 56, borderRadius: 10 },
  dashboardDealInfo: { flex: 1, minWidth: 0, gap: 2 },
  dashboardDealTitle: { fontSize: 14, color: harvestTheme.text },
  dashboardDealTotal: { fontFamily: 'Manrope700', fontSize: 16, color: harvestTheme.primary },
  kpiGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  kpiCard: {
    flexBasis: '47%',
    flexGrow: 1,
    backgroundColor: harvestTheme.surface,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: harvestTheme.border,
    padding: 15,
    gap: 5,
    shadowColor: '#142b22',
    shadowOpacity: 0.04,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 1 },
    elevation: 1,
  },
  kpiCardWide: {
    flexBasis: '23%',
  },
  kpiAmberBorder: { borderColor: '#fde68a' },
  kpiEmeraldBorder: { borderColor: '#a7f3d0' },
  kpiSkyBorder: { borderColor: '#bae6fd' },
  kpiTealBorder: { borderColor: '#99f6e4' },
  kpiDot: { width: 22, height: 22, borderRadius: 7 },
  kpiIconBadge: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: harvestTheme.softMint,
    alignItems: 'center',
    justifyContent: 'center',
  },
  kpiLabel: {
    fontFamily: 'NotoSans600',
    fontSize: 12,
    color: harvestTheme.muted,
  },
  kpiValue: {
    fontFamily: 'Manrope700',
    fontSize: 23,
    color: harvestTheme.text,
  },
  kpiSub: {
    fontFamily: 'NotoSans400',
    fontSize: 11,
    color: harvestTheme.muted,
  },
  primaryCta: {
    minHeight: 56, paddingVertical: 10,
    borderRadius: 12,
    backgroundColor: harvestTheme.primaryContainer,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
  },
  primaryCtaText: {
    textAlign: 'center',
    fontFamily: 'NotoSans600',
    fontSize: 15,
    color: '#ffffff',
  },
  secondaryCta: {
    minHeight: 56, paddingVertical: 10,
    borderRadius: 12,
    backgroundColor: harvestTheme.neutralBg,
    borderWidth: 1,
    borderColor: harvestTheme.border,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
  },
  secondaryCtaText: {
    textAlign: 'center',
    fontFamily: 'NotoSans600',
    fontSize: 15,
    color: harvestTheme.text,
  },
  alertBanner: {
    backgroundColor: harvestTheme.coralBg,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#fecaca',
    paddingHorizontal: 16,
    paddingVertical: 13,
  },
  alertBannerText: {
    fontFamily: 'NotoSans600',
    fontSize: 13,
    color: harvestTheme.coralText,
  },
  analyticsGrid: { gap: 14 },
  analyticsGridWide: { flexDirection: 'row', alignItems: 'stretch' },
  analyticsMain: { flex: 7 },
  analyticsSide: { flex: 5, justifyContent: 'space-between' },
  sectionHeadingSmall: {
    fontFamily: 'Manrope700',
    fontSize: 15,
    color: harvestTheme.text,
  },
  metricToggleWrap: {
    flexDirection: 'row',
    backgroundColor: harvestTheme.surfaceLow,
    borderWidth: 1,
    borderColor: harvestTheme.border,
    borderRadius: 10,
    padding: 3,
    gap: 2,
  },
  metricToggleBtn: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 7,
  },
  metricToggleActive: {
    backgroundColor: harvestTheme.primaryContainer,
  },
  metricToggleText: {
    fontFamily: 'NotoSans600',
    fontSize: 11,
    color: harvestTheme.muted,
  },
  metricToggleTextActive: {
    color: '#ffffff',
  },
  daySummaryPill: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: harvestTheme.surfaceLow,
    borderWidth: 1,
    borderColor: harvestTheme.border,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  daySummaryLeft: {
    fontFamily: 'NotoSans600',
    fontSize: 12,
    color: harvestTheme.text,
  },
  daySummaryRight: {
    fontFamily: 'Manrope700',
    fontSize: 14,
    color: harvestTheme.primary,
  },
  barChartRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    height: 146,
    gap: 10,
    paddingTop: 6,
  },
  barCol: {
    flex: 1,
    alignItems: 'center',
    gap: 5,
    height: '100%',
    justifyContent: 'flex-end',
  },
  barValuePill: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
  },
  barValuePillHover: {
    backgroundColor: harvestTheme.softMint,
  },
  barValueLabel: {
    fontFamily: 'NotoSans600',
    fontSize: 10,
    color: harvestTheme.muted,
  },
  barTrack: {
    width: '100%',
    maxWidth: 44,
    height: 98,
    borderRadius: 10,
    backgroundColor: harvestTheme.surfaceLow,
    justifyContent: 'flex-end',
    overflow: 'hidden',
  },
  barTrackHover: {
    transform: [{ scaleY: 1.04 }],
  },
  pieRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
    paddingTop: 4,
  },
  pieChartBox: {
    width: 124,
    height: 124,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  pieFallbackRing: {
    width: 106,
    height: 106,
    borderRadius: 53,
    borderWidth: 16,
    borderColor: '#059669',
  },
  pieCenterOverlay: {
    position: 'absolute',
    alignItems: 'center',
    justifyContent: 'center',
  },
  pieCenterValue: {
    fontFamily: 'Manrope700',
    fontSize: 18,
    color: harvestTheme.text,
  },
  pieCenterLabel: {
    fontFamily: 'NotoSans400',
    fontSize: 11,
    color: harvestTheme.muted,
  },
  pieLegendCol: {
    flex: 1,
    gap: 8,
  },
  mixCardRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderRadius: 10,
    backgroundColor: harvestTheme.surfaceLow,
    borderWidth: 1,
    borderColor: 'transparent',
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  barFill: {
    width: '100%',
    borderRadius: 8,
  },
  barDayLabel: {
    fontFamily: 'NotoSans400',
    fontSize: 11,
    color: harvestTheme.muted,
  },
  barDayLabelActive: {
    fontFamily: 'NotoSans600',
    color: harvestTheme.primary,
  },
  stackedBar: {
    height: 14,
    borderRadius: 999,
    backgroundColor: harvestTheme.surfaceLow,
    flexDirection: 'row',
    overflow: 'hidden',
  },
  mixLegendRow: {
    flexDirection: 'row',
    gap: 8,
  },
  mixCard: {
    flex: 1,
    borderRadius: 10,
    backgroundColor: harvestTheme.surfaceLow,
    borderWidth: 1,
    borderColor: 'transparent',
    padding: 8,
    gap: 3,
  },
  mixCardActive: {
    borderColor: harvestTheme.primary,
  },
  mixDotRow: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  mixDot: { width: 8, height: 8, borderRadius: 4 },
  mixLabel: { fontFamily: 'NotoSans600', fontSize: 11, color: harvestTheme.text },
  mixPct: { fontFamily: 'Manrope700', fontSize: 14, color: harvestTheme.text },
  recentSection: { gap: 10 },
  recentDealRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  recentDealThumb: {
    width: 56,
    height: 56,
    borderRadius: 10,
    backgroundColor: harvestTheme.surfaceContainer,
  },
  sectionHeading: {
    fontFamily: 'Manrope700',
    fontSize: 18,
    color: harvestTheme.text,
  },
  card: {
    backgroundColor: harvestTheme.surface,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: harvestTheme.border,
    padding: 16,
    gap: 10,
    shadowColor: '#142b22',
    shadowOpacity: 0.04,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 1 },
    elevation: 1,
  },
  rowBetween: {
    flexDirection: 'row', flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 6,
  },
  cardSectionTitle: {
    fontFamily: 'NotoSans600',
    fontSize: 13,
    color: harvestTheme.muted,
  },
  badge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  selfStart: { alignSelf: 'flex-start' },
  badgeMt: { marginTop: 4 },
  badgeText: {
    fontFamily: 'NotoSans600',
    fontSize: 12,
  },
  dealProduceTitle: {
    fontFamily: 'Manrope700',
    fontSize: 16,
    color: harvestTheme.text,
  },
  mutedLine: {
    fontFamily: 'NotoSans400',
    fontSize: 13,
    color: harvestTheme.muted,
  },
  dealAmount: {
    fontFamily: 'Manrope700',
    fontSize: 17,
    color: harvestTheme.primary,
  },
  searchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  searchInputWrap: {
    flex: 1,
    minHeight: 48,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: harvestTheme.border,
    backgroundColor: harvestTheme.surface,
    paddingHorizontal: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  searchInput: {
    flex: 1, minWidth: 0,
    fontFamily: 'NotoSans400',
    fontSize: 14,
    color: harvestTheme.text,
  },
  filterBtn: {
    minWidth: 80, paddingHorizontal:8, flexDirection:'row', gap:6,
    height: 48,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: harvestTheme.border,
    backgroundColor: harvestTheme.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  filterText:{fontSize:12,color:harvestTheme.primary},
  categoryRow:{flexDirection:'row',flexWrap:'wrap',gap:6},
  categoryChip:{minHeight:48,minWidth:48,paddingHorizontal:10,borderRadius:12,borderWidth:1,borderColor:harvestTheme.border,backgroundColor:harvestTheme.surface,justifyContent:'center',alignItems:'center',flexGrow:1},
  categorySelected:{backgroundColor:harvestTheme.primary,borderColor:harvestTheme.primary},
  categoryText:{fontSize:12,color:harvestTheme.primary,textAlign:'center'},
  categoryTextSelected:{color:'#fff'},
  savedLink:{minHeight:48,flexDirection:'row',alignItems:'center',gap:4,paddingHorizontal:8,borderRadius:10,backgroundColor:harvestTheme.softMint},
  saveButton:{width:48,minHeight:48,alignItems:'center',justifyContent:'center',borderRadius:10,flexShrink:0,borderWidth:1,borderColor:harvestTheme.border,backgroundColor:harvestTheme.surface},
  saveButtonSelected:{backgroundColor:harvestTheme.softMint,borderColor:harvestTheme.primary},
  lotActions:{flexDirection:'row',alignItems:'stretch',gap:6},
  viewLotBtn:{minHeight:48,flex:1,minWidth:0,backgroundColor:harvestTheme.surface,borderColor:harvestTheme.primary,borderWidth:1,borderRadius:10,justifyContent:'center',alignItems:'center',paddingHorizontal:4},
  marketLotFacts:{gap:2},
  marketPrice:{fontSize:18,color:harvestTheme.primary},
  savedCard:{backgroundColor:harvestTheme.surface,borderWidth:1,borderColor:harvestTheme.border,borderRadius:14,padding:12,gap:10},
  savedCardTop:{flexDirection:'row',alignItems:'center',gap:10},
  savedPhoto:{width:64,height:64,borderRadius:10},
  previewSecondary:{minHeight:48,paddingVertical:8,paddingHorizontal:8},
  priorityCard:{minHeight:88,flexDirection:'row',alignItems:'center',gap:10,padding:12,borderRadius:14,borderWidth:1,borderColor:harvestTheme.amberBg,backgroundColor:harvestTheme.amberBg},
  priorityLabel:{fontSize:13,color:harvestTheme.amberText},
  feedGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'stretch',
    gap: 8,
  },
  produceCardHalf: {
    flexBasis: '47%',
    flexGrow: 1,
    maxWidth: '49.2%', minWidth: 0,
  },
  compactCard: {
    backgroundColor: harvestTheme.surface,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: harvestTheme.border,
    overflow: 'hidden',
    shadowColor: '#142b22',
    shadowOpacity: 0.04,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 1 },
    elevation: 1,
  },
  compactImgWrap: {
    width: '100%',
    height: 106,
    backgroundColor: harvestTheme.surfaceContainer,
    position: 'relative',
  },
  compactCardImg: {
    width: '100%',
    height: 106,
    backgroundColor: harvestTheme.surfaceContainer,
  },
  compactBadgeOverlay: {
    position: 'absolute',
    top: 8,
    left: 8,
    right: 8,
    alignSelf: 'flex-start',
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 999,
  },
  compactCardBody: {
    flex: 1, minWidth: 0,
    padding: 10,
    gap: 6,
  },
  compactTitle: {
    fontFamily: 'Manrope700',
    fontSize: 14, lineHeight: 20,
    color: harvestTheme.text,
    minHeight: 40,
  },
  compactMeta: {
    fontFamily: 'NotoSans400',
    fontSize: 12, lineHeight: 18,
    color: harvestTheme.muted,
  },
  compactPrice: {
    fontFamily: 'Manrope700',
    fontSize: 14,
    color: harvestTheme.primary,
  },
  recentDealBadgeTopRight: {
    position: 'absolute',
    top: 8,
    right: 8,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: harvestTheme.softMint,
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  recentDealMetricsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: harvestTheme.surfaceLow,
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 6,
  },
  recentDealBigStat: {
    fontFamily: 'Manrope700',
    fontSize: 14,
    color: harvestTheme.text,
  },
  recentDealBigRate: {
    fontFamily: 'Manrope700',
    fontSize: 14,
    color: harvestTheme.primary,
  },
  recentDealTotalValue: {
    fontFamily: 'Manrope700',
    fontSize: 16,
    color: harvestTheme.primary,
  },
  compactStock: {
    fontFamily: 'NotoSans600',
    fontSize: 12, lineHeight: 18,
    color: harvestTheme.text,
  },
  compactBidBtn: {
    minHeight: 48, paddingVertical: 8, paddingHorizontal: 6,
    borderRadius: 9,
    backgroundColor: harvestTheme.primaryContainer,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 'auto',
  },
  countdownPill: {
    backgroundColor: '#fffbeb',
    borderWidth: 1,
    borderColor: '#fde68a',
    borderRadius: 999,
    paddingHorizontal: 7,
    paddingVertical: 2,
    alignSelf: 'flex-start',
  },
  countdownText: {
    fontFamily: 'NotoSans600',
    fontSize: 10,
    color: '#92400e',
  },
  cardActionInset: { paddingHorizontal: 8, paddingBottom: 8 },
  compactActionStack: {
    gap: 6,
    marginTop: 'auto',
  },
  cancelLinkBtn: {
    minHeight:48, justifyContent:'center',
    alignItems: 'center',
    paddingVertical: 6,
  },
  cancelLinkText: {
    fontFamily: 'NotoSans600',
    fontSize: 13,
    color: harvestTheme.muted,
  },
  previewBackdrop: { flex: 1, backgroundColor: 'rgba(17,30,24,.45)', justifyContent:'flex-end', alignItems:'center' },
  previewScrim: { flex:1, width:'100%' },
  previewSheet: { width:'100%', maxWidth:430, maxHeight:'92%', backgroundColor:harvestTheme.surface, borderTopLeftRadius:16, borderTopRightRadius:16, padding:16, gap:12 },
  previewHandle: { width:40, height:4, borderRadius:2, backgroundColor:harvestTheme.borderSubtle, alignSelf:'center' },
  detailScroll: { flexGrow: 0, flexShrink: 1 },
  detailContent: { gap: 12 },
  closeDetail: { width: 48, height: 48, alignItems:'center', justifyContent:'center' },
  bidDetailModalCard: {
    maxHeight: '90%',
    width: '100%',
    maxWidth: 420,
    backgroundColor: harvestTheme.surface,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: harvestTheme.border,
    padding: 18,
    gap: 12,
  },
  bidDetailBannerImg: {
    width: '100%',
    height: 124,
    borderRadius: 12,
    backgroundColor: harvestTheme.surfaceContainer,
  },
  bidDetailPair: { flexDirection:'row', gap: 12 },
  bidDetailTotalRow: { flexDirection:'row', alignItems:'center', justifyContent:'space-between', borderTopWidth:1, borderTopColor:harvestTheme.border, paddingTop:8, gap:8 },
  bidDetailSummaryBox: {
    flexDirection: 'column',
    flexShrink: 0,
    backgroundColor: harvestTheme.surfaceLow,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: harvestTheme.border,
    padding: 11,
    gap: 8,
  },
  rankSection: {
    gap: 7,
  },
  rankHeading: {
    fontFamily: 'Manrope700',
    fontSize: 13,
    color: harvestTheme.text,
  },
  rankRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: harvestTheme.surfaceLow,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: harvestTheme.border,
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  rankRowYou: {
    borderColor: harvestTheme.primary,
    backgroundColor: '#f0fdf4',
  },
  rankBadge: {
    width: 30,
    height: 30,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rankBadgeTop: {
    backgroundColor: harvestTheme.softMint,
  },
  rankBadgeOther: {
    backgroundColor: harvestTheme.surfaceHigh,
  },
  rankBadgeText: {
    fontFamily: 'Manrope700',
    fontSize: 12,
  },
  rankBadgeTextTop: {
    color: harvestTheme.onSoftMint,
  },
  rankBadgeTextOther: {
    color: harvestTheme.muted,
  },
  rankBidderName: {
    fontFamily: 'NotoSans600',
    fontSize: 13,
    color: harvestTheme.text,
  },
  rankRateText: {
    fontFamily: 'Manrope700',
    fontSize: 14,
    color: harvestTheme.primary,
  },
  bidDetailActions: {
    flexDirection: 'row',
    alignItems: 'stretch',
    flexShrink: 0,
    gap: 10,
  },
  compactMetricGrid: {
    gap: 4,
    backgroundColor: harvestTheme.surfaceLow,
    borderRadius: 8,
    padding: 8,
  },
  notifCloseText: {
    fontFamily: 'NotoSans600',
    fontSize: 16,
    color: harvestTheme.muted,
  },
  produceCardThird: {
    flexBasis: '31.5%',
    flexGrow: 1,
  },
  produceImageWrap: {
    width: '100%',
    height: 180,
    backgroundColor: harvestTheme.surfaceContainer,
    overflow: 'hidden',
    position: 'relative',
  },
  produceImage: {
    width: '100%',
    height: '100%',
  },
  photoCounterPill: {
    position: 'absolute',
    top: 10,
    right: 10,
    backgroundColor: 'rgba(17, 30, 24, 0.72)',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
  },
  photoCounterText: {
    fontFamily: 'NotoSans600',
    fontSize: 11,
    color: '#ffffff',
  },
  photoNavRow: {
    position: 'absolute',
    left: 10,
    right: 10,
    top: '50%',
    marginTop: -22,
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  photoNavBtn: {
    width: 48,
    height: 48,
    borderRadius: 22,
    backgroundColor: 'rgba(255,255,255,0.9)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  photoNavArrow: {
    fontFamily: 'Manrope700',
    fontSize: 18,
    color: harvestTheme.text,
  },
  produceBody: {
    padding: 14,
    gap: 10,
  },
  produceTitle: {
    fontFamily: 'Manrope700',
    fontSize: 16,
    color: harvestTheme.text,
  },
  produceLocation: {
    fontFamily: 'NotoSans400',
    fontSize: 13,
    color: harvestTheme.muted,
  },
  producePrice: {
    fontFamily: 'Manrope700',
    fontSize: 18,
    color: harvestTheme.primary,
  },
  produceFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderTopWidth: 1,
    borderTopColor: harvestTheme.divider,
    paddingTop: 10,
  },
  stockText: {
    fontFamily: 'NotoSans600',
    fontSize: 13,
    color: harvestTheme.text,
  },
  smallPrimaryBtn: {
    minHeight: 48, paddingVertical: 8,
    borderRadius: 10,
    backgroundColor: harvestTheme.primaryContainer,
    paddingHorizontal: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  smallPrimaryBtnText: {
    textAlign: 'center',
    fontFamily: 'NotoSans600',
    fontSize: 13,
    color: '#ffffff',
  },
  smallSecondaryBtn: {
    minHeight: 48, paddingVertical: 8,
    borderRadius: 10,
    backgroundColor: harvestTheme.surface,
    borderWidth: 1,
    borderColor: harvestTheme.border,
    paddingHorizontal: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  withdrawAction: {
    backgroundColor: harvestTheme.coralBg,
    borderColor: harvestTheme.coralText,
    borderWidth: 1,
  },
  withdrawActionText: { color: harvestTheme.coralText },
  withdrawalRecorded: { gap: 4, backgroundColor: harvestTheme.surfaceLow, borderRadius: 10, padding: 10 },
  smallSecondaryBtnText: {
    textAlign: 'center',
    fontFamily: 'NotoSans600',
    fontSize: 13,
    color: harvestTheme.text,
  },
  pageTitle: {
    fontFamily: 'Manrope700',
    fontSize: 22,
    color: harvestTheme.text,
  },
  filterTabScroll: { flexGrow: 0, maxWidth: '100%' },
  filterTabRow: {
    flexDirection: 'row',
    flexWrap: 'nowrap',
    gap: 4,
    backgroundColor: harvestTheme.surfaceHigh,
    padding: 4,
    borderRadius: 20,
  },
  filterTab: {
    minHeight: 48, flexShrink: 0, justifyContent: 'center',
    paddingVertical: 7,
    paddingHorizontal: 11,
    borderRadius: 999,
    alignItems: 'center',
  },
  filterTabActive: {
    backgroundColor: harvestTheme.surface,
    shadowColor: '#142b22',
    shadowOpacity: 0.05,
    shadowRadius: 3,
    shadowOffset: { width: 0, height: 1 },
    elevation: 1,
  },
  filterTabText: {
    fontFamily: 'NotoSans600',
    fontSize: 12,
    color: harvestTheme.muted,
  },
  filterTabTextActive: {
    color: harvestTheme.text,
  },
  bidHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  bidThumb: {
    width: 64,
    height: 64,
    borderRadius: 10,
    backgroundColor: harvestTheme.surfaceContainer,
  },
  bidMeta: { flex: 1, gap: 2 },
  metricStrip: {
    backgroundColor: harvestTheme.surfaceLow,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: harvestTheme.border,
    padding: 12,
    gap: 8,
  },
  metricRow2Col: {
    flexDirection: 'row',
    gap: 12,
  },
  metricLabel: {
    fontFamily: 'NotoSans600',
    fontSize: 11,
    color: harvestTheme.muted,
  },
  metricValuePrimary: {
    fontFamily: 'Manrope700',
    fontSize: 17,
    color: harvestTheme.primary,
  },
  metricValueDark: {
    fontFamily: 'Manrope700',
    fontSize: 17,
    color: harvestTheme.text,
  },
  metricTotalRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderTopWidth: 1,
    borderTopColor: harvestTheme.divider,
    paddingTop: 8,
  },
  bidActionRow: {
    flexDirection: 'row',
    gap: 8,
    paddingTop: 2,
  },
  backBtn: {
    width: 48,
    height: 48,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stackTitle: {
    fontFamily: 'Manrope700',
    fontSize: 17,
    color: harvestTheme.text,
  },
  stackRightSpacer: { width: 48 },
  heroImageWrap: {
    width: '100%',
    height: 240,
    borderRadius: 16,
    overflow: 'hidden',
    backgroundColor: harvestTheme.surfaceContainer,
    borderWidth: 1,
    borderColor: harvestTheme.border,
    position: 'relative',
  },
  lotHeroImage: {
    width: '100%',
    height: '100%',
  },
  detailGallery: { borderRadius: 16, borderWidth: 1, borderColor: harvestTheme.border },
  drawerGallery: { borderRadius: 12 },
  attributeRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 12, paddingVertical: 6 },
  attributeLabel: { flex: 1, minWidth: 0, fontSize: 13, color: harvestTheme.muted },
  attributeValue: { flex: 1, minWidth: 0, fontSize: 13, textAlign: 'right', color: harvestTheme.text },
  lotHeader: { gap: 4 },
  lotHeroTitle: {
    fontFamily: 'Manrope700',
    fontSize: 22,
    color: harvestTheme.text,
  },
  lotHeroLocation: {
    fontFamily: 'NotoSans400',
    fontSize: 14,
    color: harvestTheme.muted,
  },
  statGridRow: { flexDirection: 'row', gap: 12 },
  statCard: { gap: 4 },
  statLabel: {
    fontFamily: 'NotoSans600',
    fontSize: 12,
    color: harvestTheme.muted,
  },
  statValue: {
    fontFamily: 'Manrope700',
    fontSize: 20,
    color: harvestTheme.text,
  },
  statValuePrimary: {
    fontFamily: 'Manrope700',
    fontSize: 20,
    color: harvestTheme.primary,
  },
  sellerName: {
    fontFamily: 'Manrope700',
    fontSize: 16,
    color: harvestTheme.text,
  },
  privacyNote: {
    fontFamily: 'NotoSans400',
    fontSize: 13,
    color: harvestTheme.muted,
  },
  stickyBar: {
    width: '100%',
    backgroundColor: harvestTheme.surface,
    borderTopWidth: 1,
    borderTopColor: harvestTheme.border,
    paddingHorizontal: space.base,
    paddingVertical: 12,
  },
  stickyInner: {
    width: '100%',
    maxWidth: 768,
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  stickyPriceWrap: { gap: 2 },
  stickyPriceLabel: {
    fontFamily: 'NotoSans400',
    fontSize: 12,
    color: harvestTheme.muted,
  },
  stickyPriceValue: {
    fontFamily: 'Manrope700',
    fontSize: 18,
    color: harvestTheme.primary,
  },
  stickyBtn: { flex: 1 },
  unlockedBanner: {
    backgroundColor: harvestTheme.softMint,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: harvestTheme.primary,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  unlockedBannerText: {
    fontFamily: 'NotoSans600',
    fontSize: 14,
    color: harvestTheme.text,
    textAlign: 'center',
  },
  divider: {
    height: 1,
    backgroundColor: harvestTheme.divider,
  },
  totalRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 4,
  },
  totalRowLabel: {
    fontFamily: 'NotoSans600',
    fontSize: 14,
    color: harvestTheme.muted,
  },
  totalRowValue: {
    fontFamily: 'Manrope700',
    fontSize: 18,
    color: harvestTheme.primary,
  },
  dealHighlightGrid: {
    flexDirection: 'row',
    gap: 10,
  },
  dealHighlightBox: {
    flex: 1,
    backgroundColor: harvestTheme.surfaceLow,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: harvestTheme.border,
    padding: 12,
    gap: 3,
  },
  dealHighlightLabel: {
    fontFamily: 'NotoSans600',
    fontSize: 11,
    color: harvestTheme.muted,
  },
  dealHighlightValue: {
    fontFamily: 'Manrope700',
    fontSize: 20,
    color: harvestTheme.text,
  },
  dealHighlightValuePrimary: {
    fontFamily: 'Manrope700',
    fontSize: 20,
    color: harvestTheme.primary,
  },
  dealTotalBigValue: {
    fontFamily: 'Manrope700',
    fontSize: 22,
    color: harvestTheme.primary,
  },
  addressMapRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  mapPinBtn: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: harvestTheme.softMint,
    borderWidth: 1,
    borderColor: '#a7f3d0',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  phoneText: {
    fontFamily: 'NotoSans600',
    fontSize: 14,
    color: harvestTheme.primary,
  },
  bottomNav: {
    width: '100%',
    backgroundColor: 'rgba(255,255,255,0.95)',
    borderTopWidth: 1,
    borderTopColor: harvestTheme.border,
    paddingHorizontal: 8,
    paddingVertical: 6,
  },
  bottomNavInner: {
    width: '100%',
    maxWidth: 672,
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  navItem: {
    flex: 1,
    minHeight: 50,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
    paddingVertical: 6,
  },
  navItemActive: {
    backgroundColor: harvestTheme.softMint,
  },
  navIconWrap: {
    position: 'relative',
  },
  navBadge: {
    position: 'absolute',
    top: -4,
    right: -10,
    minWidth: 16,
    height: 16,
    borderRadius: 8,
    backgroundColor: harvestTheme.primaryContainer,
    paddingHorizontal: 4,
    alignItems: 'center',
    justifyContent: 'center',
  },
  navBadgeText: {
    fontFamily: 'NotoSans600',
    fontSize: 10,
    color: '#ffffff',
  },
  navLabel: {
    textAlign: 'center',
    paddingHorizontal: 2,
    fontFamily: 'NotoSans600',
    fontSize: 12,
    color: harvestTheme.muted,
  },
  navLabelActive: {
    color: harvestTheme.onSoftMint,
  },
  profileSurface: { flex: 1, backgroundColor: harvestTheme.bg },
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
  profileScrollContent: { flexGrow: 1, paddingBottom: 48 },
  profileContent: {
    width: '100%',
    maxWidth: 1152,
    alignSelf: 'center',
    paddingHorizontal: space.base,
    paddingTop: space.lg,
  },
  gateBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(17, 30, 24, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  gateCard: {
    width: '100%',
    maxWidth: 390,
    backgroundColor: harvestTheme.surface,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: harvestTheme.border,
    padding: 22,
    gap: 12,
  },
  gateTitle: {
    fontFamily: 'Manrope700',
    fontSize: 20,
    color: harvestTheme.text,
  },
  gateBody: {
    fontFamily: 'NotoSans400',
    fontSize: 14,
    lineHeight: 21,
    color: harvestTheme.muted,
    marginBottom: 4,
  },
  emptyCard: {
    backgroundColor: harvestTheme.surface,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: harvestTheme.border,
    padding: 28,
    alignItems: 'center',
    gap: 10,
  },
  emptyTitle: {
    fontFamily: 'Manrope700',
    fontSize: 16,
    color: harvestTheme.text,
    textAlign: 'center',
  },
});
