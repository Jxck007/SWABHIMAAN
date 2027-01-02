import { ThemedText as Text, useTheme, useThemedStyles } from '../../src/ui/theme';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import {
  AccessibilityInfo,
  Animated,
    Easing,
  KeyboardAvoidingView,
  Linking,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
  useWindowDimensions
} from 'react-native';
import { cropOf } from '../../src/market/crops';
import { LotPreview } from '../../src/market/LotPreview';
import { BuyerHome } from '../../src/market/BuyerHome';
import { MarketBrowse } from '../../src/market/MarketBrowse';
import { BillingFlow, makeBillingController } from '../../src/billing/BillingFlow';
import { getReviewLedger, spendReviewContact, recordReviewCoveredContact } from '../../src/billing/review-ledger';
import { coinsForPaise } from '../../src/billing/domain';
import {
  canTransitionBuyerStatus,
  filterLotsByUnit,
  isBidExpired,
  isTerminalBuyerStatus,
  TWELVE_HOURS_MS,
  validateBidSubmission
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
  getHarvestTheme,
  initialBuyerBids,
  initialProduceLots,
  type ProduceLot
} from '../../src/market/buyer-data';
import {
    BackArrowIcon,
    MapPinIcon

} from '../../src/market/BuyerIcons';
import {
  PlaceBidSheet,
  ReviewCounterofferSheet,
  SearchFiltersSheet,
  WithdrawBidDialog
} from '../../src/market/BuyerModals';
import {
  clearPendingBuyerBidActions,
  clearPendingBuyerBids,
  fetchAuthoritativeSync,
      isAuthoritativeSyncConfigured,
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
  type SyncedGrowerListing
} from '../../src/market/grower-sync';
import { reconcileBuyerBid } from '../../src/market/bid-reconciliation';
import { availableProduceCategories, normalizeProduceCategory, type ProduceCategory } from '../../src/market/category';
import { categoryLabel, marketCopy } from '../../src/market/copy';
import { marketGrowerCode, marketPrice, marketProduceName, marketQuantity } from '../../src/market/presentation';
import { narrowWidth } from '../../src/ui/useNarrow';
import { BuyerNotificationsSheet } from '../../src/market/BuyerNotificationsSheet';
import { useMarketJourney } from '../../src/market/state';
import { languageFonts } from '../../src/onboarding/copy';
import { useOnboardingPreferences } from '../../src/onboarding/preferences';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useIsFocused } from '@react-navigation/native';
import type { TopOffer } from '../../src/market/top-offers';
import { useSavedLots } from '../../src/market/useSavedLots';
import { samplePhone, tearCopy } from '../../src/rewards/tear-copy';
import { TearTicketSheet } from '../../src/rewards/TearTicketSheet';
import { CoinUnlock } from '../../src/rewards/CoinUnlock';
import { UnlockContactBar } from '../../src/market/UnlockContact';


import { LotPhoto } from '../../src/market/LotPhoto';
import { LotGallery } from '../../src/market/LotGallery';
import {
  BuyerBidsFilterButton,
  BuyerBidsFilterSheet,
  DEFAULT_BUYER_BIDS_FILTER,
  countActiveBuyerBidsFilters,
  filterAndSortBuyerBids,
  type BuyerBidsFilterState
} from '../../src/market/BuyerBidsFilterSheet';
import { marketFixedMetrics, productNameFont } from '../../src/market/MarketLotCard';
import { createMarketStyles } from '../../src/market/market-styles';
import { FadeEdgeScroll } from '../../src/ui/FadeEdgeScroll';
import { StateMascot } from '../../src/brand/StateMascot';
import { currentOfferDrafts, loadOfferDrafts, offerDraftsLoaded, saveOfferDrafts } from '../../src/market/offer-drafts';
import type { WorkspaceHost } from '../../src/workspace/chrome';
import { Workspace } from '../../src/workspace/Workspace';
import { useContactEntitlements } from '../../src/billing/useContactEntitlements';
import { MarketLineIcon } from '../../src/market/MarketLineIcon';

type NotificationKind = 'accepted' | 'rejected' | 'counteroffer' | 'withdrawn' | 'expired';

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
  locale: keyof typeof marketCopy,
  harvestTheme: ReturnType<typeof getHarvestTheme>,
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
      return { label: bid.closedForStock ? copy.statusNoStock : copy.statusDeclined, bg: harvestTheme.coralBg, text: harvestTheme.coralText };
    case 'expired':
      return { label: copy.statusExpired, bg: harvestTheme.neutralBg, text: harvestTheme.neutralText };
    case 'awaiting':
    default:
      return { label: copy.statusAwaiting, bg: harvestTheme.neutralBg, text: harvestTheme.neutralText };
  }
}

export default function MarketRoute() { return <Workspace Buyer={Marketplace} />; }

/** The Buyer's pages. The header, the search, the bottom bar and Profile belong to the shared shell. */
function Marketplace({ host }: { host: WorkspaceHost }) {
  const { active, topInset, publish, onScroll, openProfile, profileOpen: showProfile, growerBridge } = host;
  const { colors } = useTheme();
  const harvestTheme = getHarvestTheme(colors);
  const router = useRouter();
  const { locale, role } = useOnboardingPreferences();
  // One sheet of English sizes, refitted for Tamil and Hindi letters.
  const styles = useThemedStyles(createMarketStyles, locale, marketFixedMetrics);
  const { journey, dispatch } = useMarketJourney('buyer');
  const rewardRouteFocused = useIsFocused() && active;
  const copy = marketCopy[locale];
  const formatPricePerKg = (price: number, unit: 'kg' | 'box' = 'kg') => marketPrice(price, unit, locale);
  const formatWeight = (qty: number, unit: 'kg' | 'box' = 'kg') => marketQuantity(qty, unit, locale);
  const lotName = (lot: ProduceLot) => marketProduceName(lot.id, lot.title, locale);
  const bidName = (bid: BuyerBid) => marketProduceName(bid.lotId, bid.title, locale);
  const growerCode = (code: string) => marketGrowerCode(code, locale);
  const fonts = languageFonts(locale);
  const strongFont = { fontFamily: fonts.strong };
  const regularFont = { fontFamily: fonts.regular };

  const [activeTab, setActiveTab] = useState<BuyerTab>('dashboard');
  const mainScroll=useRef<ScrollView>(null);
  const saved=useSavedLots();
  const {width}=useWindowDimensions();
  const compactMarket=width<narrowWidth;
  // Tamil status words are longer than the badge column on every phone.
  const pillBelow=compactMarket||locale==='ta';
  const t=(en:string,ta:string,hi:string)=>locale==='ta'?ta:locale==='hi'?hi:en;

  const billingBack=useRef<(()=>void)|null>(null);
  const onBillingBackRequest=useCallback((back:()=>void)=>{billingBack.current=back;},[]);

  const [previewLot, setPreviewLot] = useState<ProduceLot | null>(null);
  const [previewAmong, setPreviewAmong] = useState<ProduceLot[]>([]);
  const [previewFull, setPreviewFull] = useState(false);
  const closePreview = () => { setPreviewLot(null); setPreviewFull(false); };
  const openPreview = (lot: ProduceLot, among: ProduceLot[] = [lot]) => { setPreviewAmong(among); setPreviewFull(false); setPreviewLot(lot); };
  const [marketCrop, setMarketCrop] = useState<string | null>(null);
  const openMarket = (category: ProduceCategory = 'All', crop: string | null = null) => { setSearchQuery(''); setFilters(old => ({ ...(crop ? defaultFilters : old), category })); setMarketCrop(crop); setActiveTab('market'); };
  const previewReturnLot = useRef<ProduceLot | null>(null);
  const [selectedDeal, setSelectedDeal] = useState<BuyerBid | null>(null);
  useEffect(()=>{if(!selectedDeal)mainScroll.current?.scrollTo({y:0,animated:false});},[activeTab,selectedDeal]);
  const [bidTargetLot, setBidTargetLot] = useState<ProduceLot | null>(null);
  const [gateLot, setGateLot] = useState<ProduceLot | null>(null);
  const [subscribePromptLot, setSubscribePromptLot] = useState<ProduceLot | null>(null);
  const [billingOpen, setBillingOpen] = useState(false);
  const billingController = useMemo(() => makeBillingController(role), [role]);
  const { ledger: billingReviewLedger, decision: contactEntitlements } = useContactEntitlements(role, journey);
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
  const [topOffers, setTopOffers] = useState<Record<string, TopOffer[]>>({});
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
    if (previewLot) {if(previewFull)setPreviewFull(false);else closePreview();return true;}
    if (filtersVisible) {setFiltersVisible(false);return true;}
    return false;
  };
  const closeWorkspaceLayer=()=>{
    if(closeTopLayer())return true;
    if(selectedDeal){setSelectedDeal(null);return true;}
    if(activeTab==='saved'){setActiveTab('market');return true;}
    if(activeTab!=='dashboard'){setActiveTab('dashboard');return true;}
    return false;
  };
  const localDepth=(activeTab==='dashboard'?0:activeTab==='saved'?2:1)
    +(selectedDeal?1:previewLot?previewFull?2:1:previewReturnLot.current?1:0)
    +[billingOpen,tearBid,coinBid,selectedBidDetail,notificationsOpen,subscribePromptLot,gateLot,withdrawTargetBid,counterTargetBid,bidTargetLot,filtersVisible].filter(Boolean).length;
  useEffect(() => {
    if(!rewardRouteFocused||showProfile||Platform.OS!=='web')return;
    {
      const onKeyDown = (event: KeyboardEvent) => {
        // RN Web Modal owns Escape. Only handle non-modal workspace pages.
        if (event.key!=='Escape'||notificationsOpen||billingOpen||selectedBidDetail||subscribePromptLot||gateLot||withdrawTargetBid||counterTargetBid||bidTargetLot||previewLot||filtersVisible)return;
        if(selectedDeal)setSelectedDeal(null);
        else if(activeTab==='saved')setActiveTab('market');
      };
      window.addEventListener('keydown',onKeyDown);
      return()=>window.removeEventListener('keydown',onKeyDown);
    }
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
    if (isAuthoritativeSyncConfigured) return;
    const [pendingBids, pendingActions] = await Promise.all([
      loadPendingBuyerBids(),
      loadPendingBuyerBidActions(),
    ]);
    if (pendingBids.length > 0) {
      growerBridge.post({ type: 'agriconnect:buyer-bids', bids: pendingBids });
    }
    if (pendingActions.length > 0) {
      growerBridge.post({ type: 'agriconnect:buyer-bid-actions', actions: pendingActions });
    }
  }, [growerBridge]);

  useEffect(() => {
    if (isAuthoritativeSyncConfigured) return;
    // The shell has already checked where each message came from.
    return growerBridge.subscribe(data => {
      if (data.type === 'agriconnect:locale-ready') void flushToGrowerBridge();
      if (data.type === 'agriconnect:sync' && Array.isArray(data.listings)) {
        const syncedListings = publicListingProjection(data.listings as SyncedGrowerListing[]);
        void saveGrowerListings(syncedListings);
        setSyncedLots(syncedListings.map(mapSyncedListingToLot));
        if (Array.isArray(data.bids)) {
          const syncedBids = publicBidStatusProjection(data.bids as SyncedGrowerBidStatus[]);
          void saveGrowerBidStatuses(syncedBids);
          applyGrowerStatuses(syncedBids, 'bridge');
        }
      }
      if (data.type === 'agriconnect:buyer-bids-ack') {
        if (Array.isArray(data.ids) && data.ids.length > 0) {
          const ackIds = new Set(data.ids as string[]);
          void clearPendingBuyerBids(data.ids as string[]);
          setBids(prev => prev.map(b => ackIds.has(b.id) && b.pendingOperation === 'submission' ? {...b, pendingOperation: undefined, confirmationSource: 'bridge'} : b));
        }
        if (Array.isArray(data.rejectedIds) && data.rejectedIds.length > 0) {
          const rejectedSet = new Set(data.rejectedIds as string[]);
          void clearPendingBuyerBids(data.rejectedIds as string[]);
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
      if (data.type === 'agriconnect:buyer-bid-actions-ack') {
        if (Array.isArray(data.ids)) void clearPendingBuyerBidActions(data.ids as string[]);
        if (Array.isArray(data.rejectedIds) && data.rejectedIds.length) {
          const rejected = new Set<string>(data.rejectedIds);
          void clearPendingBuyerBidActions([...rejected]);
          setBids(prev => prev.map(bid => rejected.has(bid.id) && bid.pendingOperation && bid.pendingOperation !== 'submission' ? {...bid, pendingOperation:undefined} : bid));
          pushNotification('rejected','Action Not Accepted','Lot stock or rate changed before submission.');
        }
      }
    });
  }, [applyGrowerStatuses, pushNotification, growerBridge, flushToGrowerBridge]);

  useEffect(() => {
    if (!isAuthoritativeSyncConfigured) return;
    let active = true;
    const syncOnce = async () => {
      const snap = await fetchAuthoritativeSync();
      if (!active || !snap) return;
      void saveGrowerListings(snap.listings);
      setSyncedLots(snap.listings.map(mapSyncedListingToLot));
      setTopOffers(snap.topOffers);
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
    if (!active) return;
    setNowMs(Date.now());
    const id = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(id);
  }, [active]);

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

  const activeNow = useRef(active);
  activeNow.current = active;
  useFocusEffect(
    useCallback(() => {
      if (activeNow.current) dispatch({ type: 'cancel' });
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

  const allLots = useMemo(() => {
    const own = new Set(bids.map(bid => bid.id));
    return [...syncedLots.map(lot => ({ ...lot, topOffers: (topOffers[lot.syncedListingId!] ?? []).map(offer => ({ ...offer, mine: own.has(offer.id) })) })), ...initialProduceLots];
  }, [syncedLots, topOffers, bids]);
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
  const filtersActive = filters.unit!==defaultFilters.unit || !!filters.minPrice.trim() || !!filters.maxPrice.trim() || !!filters.minQuantity.trim() || filters.sortBy!==defaultFilters.sortBy;
  // The open category tab is the filter's category; the Market applies it itself so that search covers every crop.
  const filteredLots = useMemo(() => filterLotsByUnit(allLots, filters), [allLots, filters]);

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

  const contactWay = contactEntitlements.way;
  const contactSettlement=useRef(new Set<string>());

  const searchLabel = filtersActive?`${copy.searchFilters}, ${t('Filters applied','வடிகட்டிகள் பயன்படுத்தப்பட்டன','फ़िल्टर लागू हैं')}`:copy.searchFilters;
  // Runs after every render on purpose: the shell compares and redraws only what changed.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useLayoutEffect(() => publish({
    tab: activeTab === 'saved' ? 'market' : activeTab, hidden: Boolean(selectedDeal) || activeTab === 'saved', depth: localDepth,
    bids: activeBids.length, unread: notificationsHydrated ? unreadNotificationCount : 0,
    search: activeTab === 'dashboard' ? 'button' : activeTab === 'market' ? 'field' : 'none', query: searchQuery,
    ...(activeTab === 'market' && { categories: categoryIds, category: filters.category, filterLabel: searchLabel, filtersActive, filtersOpen: filtersVisible, savedCount: saved.ids.length }),
  }, {
    tab: setActiveTab, bell: () => { setNotificationsClosing(false); setNotificationsOpen(true); }, search: () => openMarket(), query: setSearchQuery, back: closeWorkspaceLayer,
    category: category => { setFilters(old => ({ ...old, category })); setMarketCrop(null); setSearchQuery(''); },
    filter: () => setFiltersVisible(true), saved: () => setActiveTab('saved'),
  }));

  function restorePreview() {
    if (previewReturnLot.current) { setPreviewLot(previewReturnLot.current); previewReturnLot.current = null; }
  }
  function requestPlaceBid(lot: ProduceLot) {
    if (previewLot) { previewReturnLot.current = lot; setPreviewLot(null); }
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

  const offerNeedsChecks = !journey.businessVerified || journey.aadhaarIdentityConfirmed !== true;
  const offerVerifyLabel = !offerNeedsChecks ? undefined : journey.businessVerified
    ? t('Verify identity to send', 'அடையாளம் சரிபார்த்து அனுப்பு', 'पहचान सत्यापित करके भेजें')
    : t('Verify business to send', 'சரிபார்த்து அனுப்பு', 'सत्यापित करके भेजें');
  // The lot page keeps its offer form in the page. Drafts, checks and sending are the drawer's own.
  const pageOffer = {
    drafts: draftsByLot,
    onDraftChange: (lotId: string, next: { priceText: string; qtyText: string }) => setDraftsByLot(prev => ({ ...prev, [lotId]: next })),
    start: (lot: ProduceLot) => {
      if (pendingLots.current.has(lot.id) || bids.some(bid => bid.lotId === lot.id && bid.pendingOperation === 'submission')) return false;
      if (!offerNeedsChecks && !contactEntitlements.canBid) { requestPlaceBid(lot); return false; }
      return true;
    },
    onSubmit: (lot: ProduceLot, price: number, quantity: number) => { closePreview(); handlePlaceBid(lot, price, quantity); },
    verifyLabel: offerVerifyLabel,
    onVerify: (lot: ProduceLot) => { closePreview(); startBusinessVerification(lot); },
  };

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
    } else if (contactWay === 'verify') openProfile();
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

  return (
    <View style={styles.root}>
        <View style={styles.root}>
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
          ) : (
            /* Main Tabbed Shell */
            <>
              {/* Top App Bar: Brand + Buyer pill on Left, Profile icon on Right */}
              {activeTab==='saved'?<View style={styles.topBar}><View style={[styles.topInner,styles.stackInner]}>
                <Pressable testID="saved-back" accessibilityRole="button" accessibilityLabel={copy.back} style={styles.backBtn} onPress={()=>setActiveTab('market')}><BackArrowIcon color={harvestTheme.text}/></Pressable>
                <Text style={[styles.stackTitle,strongFont]}>{copy.savedLots}</Text><View style={styles.stackRightSpacer}/>
              </View></View>:null}

              {/* Main Content */}
              <KeyboardAvoidingView
                style={styles.flex1}
                behavior={Platform.OS === 'ios' ? 'padding' : undefined}
              >
              {activeTab === 'market' ? <MarketBrowse locale={locale} lots={filteredLots} topInset={topInset}
                category={filters.category} onCategory={category => setFilters(old => ({ ...old, category }))} crop={marketCrop} onCrop={setMarketCrop}
                query={searchQuery} onQuery={setSearchQuery} sortLabel={sortLabel} filtersActive={filtersActive} onReset={() => setFilters(defaultFilters)}
                saved={saved} onOpen={openPreview} onOffer={requestPlaceBid} />
              : <ScrollView
                ref={mainScroll}
                testID="buyer-scroll-content"
                onScroll={event=>{if(active)onScroll(Math.max(0,event.nativeEvent.contentOffset.y));}}
                scrollEventThrottle={16}
                style={styles.flex1}
                contentContainerStyle={[styles.mainScrollContent,{paddingTop:topInset}]}
                keyboardShouldPersistTaps="handled"
              >
                <Animated.View
                  testID="market-home"
                  style={[
                    styles.mainContainer,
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
                    <BuyerHome locale={locale} lots={allLots.filter(lot => lot.availableKg > 0)} attention={priorityBid} timeLeft={formatCountdown(priorityBid?.expiresAtMs,nowMs)?.replace(/^0/,'').replace(/ \d+s$/,'')}
                      attentionCount={counterofferCount} waitingCount={awaitingCount} deals={recentDeals} dealCount={acceptedDeals.length} dealValue={dealValue}
                      verifyStep={journey.businessVerified ? journey.aadhaarIdentityConfirmed === true ? undefined : 3 : 2}
                      onVerify={() => {
                        if (journey.businessVerified) { dispatch({type:'beginIdentityVerification',flow:'combined'}); router.push('/setup/aadhaar'); }
                        else { dispatch({type:'beginProfileVerification'}); router.push('/setup/business'); }
                      }}
                      onReply={setCounterTargetBid} onBids={() => { setBidFilter('Active'); setActiveTab('bids'); }} onLot={openPreview} onDeal={setSelectedDeal}
                      onDeals={() => { setBidFilter('Accepted'); setActiveTab('bids'); }} onMarket={() => openMarket()} onCrop={(crop, category) => openMarket(category, crop)} />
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
                      {lot&&<View style={styles.lotActions}><Pressable testID={'saved-view-'+id} accessibilityRole="button" style={styles.viewLotBtn} onPress={()=>openPreview(lot,savedLots.flatMap(item=>item.lot??[]))}><Text style={[styles.categoryText,strongFont]}>{copy.viewLot}</Text></Pressable><Pressable testID={'saved-offer-'+id} accessibilityRole="button" style={[styles.compactBidBtn,styles.flex1]} onPress={()=>requestPlaceBid(lot)}><Text style={[styles.smallPrimaryBtnText,strongFont]}>{copy.makeOffer}</Text></Pressable></View>}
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
                            const badge = getBadgeProps(bid, copy, locale, harvestTheme);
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
              </ScrollView>}
              </KeyboardAvoidingView>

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
        </View>

      <LotPreview locale={locale} reduceMotion={reduceMotion} lots={previewAmong} lot={previewLot} full={previewFull} onFull={setPreviewFull} onLot={setPreviewLot}
        onClose={closePreview} offer={pageOffer} saved={saved}
        onSeeAll={lot => { closePreview(); setSearchQuery(''); setFilters(old => ({ ...old, category: lot.category })); setMarketCrop(cropOf(lot)); setActiveTab('market'); }} />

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
        verifyLabel={offerVerifyLabel}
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
          const detailBadge = getBadgeProps(selectedBidDetail, copy, locale, harvestTheme);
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
                openProfile();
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
          onEntitlementSaved={()=>{openProfile();}}
          onClose={() => {
            setBillingOpen(false);
            setBillingWithCoins(false);
            if (preservedLotForBilling) {
              openPreview(preservedLotForBilling);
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

    </View>
  );
}

