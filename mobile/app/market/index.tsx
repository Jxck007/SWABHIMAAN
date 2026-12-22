import { Redirect, useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { createElement, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AccessibilityInfo,
  BackHandler,
  Image,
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
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { previewAuth } from '../../src/auth/service';
import { useAuthDraft } from '../../src/auth/state';
import { BillingFlow, makeBillingController } from '../../src/billing/BillingFlow';
import {
  canTransitionBuyerStatus,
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
  formatPricePerKg,
  formatWeight,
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
  CheckCircleIcon,
  DashboardIcon,
  FilterIcon,
  MapPinIcon,
  MarketIcon,
  RupeeIcon,
  ScaleIcon,
  SearchIcon,
  SproutIcon,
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
  saveBuyerBidsSnapshot,
  saveGrowerBidStatuses,
  saveGrowerListings,
  saveVoucherUsed,
  submitBidActionToServer,
  submitBidToServer,
  type SyncedGrowerBidStatus,
  type SyncedGrowerListing,
} from '../../src/market/grower-sync';
import { marketCopy } from '../../src/market/copy';
import { useMarketJourney } from '../../src/market/state';
import { languageFonts } from '../../src/onboarding/copy';
import { OnboardingHeader } from '../../src/onboarding/OnboardingHeader';
import { useOnboardingPreferences } from '../../src/onboarding/preferences';
import { reviewVariant } from '../../src/profile/benefits';
import { ProfileExperience } from '../../src/profile/ProfileExperience';
import { FirstBidReward } from '../../src/rewards/FirstBidReward';
import { rewardCopy } from '../../src/rewards/reward-copy';
import { space } from '../../src/ui/tokens';

const BASE_DEAL_VALUE_OFFSET = 285000 - (28 * 1000 + 80 * 3200);
const fallbackImage = require('../../assets/market/stitch_tomatoes.png');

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

interface RankedBidEntry {
  rank: 1 | 2 | 3;
  bidder: string;
  rate: number;
  qtyKg: number;
  isYou: boolean;
}

function getTopBidRanking(bid: BuyerBid, youLabel = 'You'): RankedBidEntry[] {
  const yourRate = Math.round(bid.offerPrice);
  const isTop = bid.status === 'top_bidder' || bid.status === 'accepted';
  const raw: Omit<RankedBidEntry, 'rank'>[] = isTop
    ? [
        { bidder: youLabel, rate: yourRate, qtyKg: bid.quantityKg, isYou: true },
        { bidder: 'Buyer #B-904', rate: Math.max(1, yourRate - 1), qtyKg: 750, isYou: false },
        { bidder: 'Buyer #B-618', rate: Math.max(1, yourRate - 2), qtyKg: 500, isYou: false },
      ]
    : [
        {
          bidder: 'Buyer #B-904',
          rate: Math.round(bid.counterPrice ? bid.counterPrice : yourRate + 2),
          qtyKg: Math.max(500, bid.quantityKg),
          isYou: false,
        },
        { bidder: youLabel, rate: yourRate, qtyKg: bid.quantityKg, isYou: true },
        { bidder: 'Buyer #B-618', rate: Math.max(1, yourRate - 2), qtyKg: 500, isYou: false },
      ];
  return raw
    .sort((a, b) => b.rate - a.rate)
    .map((entry, idx) => ({ ...entry, rank: (idx + 1) as 1 | 2 | 3 }));
}

const WEEKLY_BUYER_SERIES: {
  day: keyof (typeof marketCopy)['en']['days'];
  spend: number;
  bids: number;
  kg: number;
}[] = [
  { day: 'Mon', spend: 28000, bids: 2, kg: 950 },
  { day: 'Tue', spend: 54000, bids: 3, kg: 1400 },
  { day: 'Wed', spend: 42000, bids: 2, kg: 1100 },
  { day: 'Thu', spend: 76000, bids: 4, kg: 1950 },
  { day: 'Fri', spend: 64000, bids: 3, kg: 1650 },
  { day: 'Sat', spend: 92000, bids: 5, kg: 2400 },
  { day: 'Today', spend: 59000, bids: 3, kg: 1500 },
];

type ChartMetric = 'spend' | 'bids';
type MixKey = 'accepted' | 'counter' | 'awaiting';

function mapSyncedListingToLot(item: SyncedGrowerListing, index: number): ProduceLot {
  const catLower = item.category.toLowerCase();
  const category: ProduceLot['category'] = catLower.includes('fruit')
    ? 'Fruits'
    : catLower.includes('grain')
      ? 'Grains'
      : 'Vegetables';
  const resolvedUrl = resolveGrowerImageUrl(item.imageUrl);
  const primaryImg = resolvedUrl ? { uri: resolvedUrl } : fallbackImage;
  const gallery = (item.imageUrls ?? [])
    .map((u) => resolveGrowerImageUrl(u))
    .filter(Boolean)
    .map((u) => ({ uri: u }));
  return {
    id: `synced-${item.id}`,
    title: item.name,
    category,
    askingRate: item.pricePerUnit,
    availableKg: item.availableStockKg,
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
  copy: (typeof marketCopy)['en']
): { label: string; bg: string; text: string } {
  switch (bid.status) {
    case 'counteroffer':
      return {
        label: `${copy.statusCounter}: ${formatPricePerKg(bid.counterPrice ?? bid.offerPrice, bid.unit ?? 'kg')}`,
        bg: harvestTheme.coralBg,
        text: harvestTheme.coralText,
      };
    case 'top_bidder':
      return { label: copy.statusTopBidder, bg: harvestTheme.softMint, text: harvestTheme.onSoftMint };
    case 'accepted':
      return { label: copy.statusAccepted, bg: harvestTheme.softMint, text: harvestTheme.onSoftMint };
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
  const { locale, role } = useOnboardingPreferences();
  const { journey, dispatch } = useMarketJourney();
  const copy = marketCopy[locale];
  const reward = rewardCopy[locale];
  const fonts = languageFonts(locale);
  const strongFont = { fontFamily: fonts.strong };
  const regularFont = { fontFamily: fonts.regular };

  const [activeTab, setActiveTab] = useState<BuyerTab>('dashboard');
  const [showProfile, setShowProfile] = useState(false);
  const [selectedLot, setSelectedLot] = useState<ProduceLot | null>(null);
  const [lotPhotoIdx, setLotPhotoIdx] = useState(0);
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
  const [counterTargetBid, setCounterTargetBid] = useState<BuyerBid | null>(null);
  const [withdrawTargetBid, setWithdrawTargetBid] = useState<BuyerBid | null>(null);
  const [selectedBidDetail, setSelectedBidDetail] = useState<BuyerBid | null>(null);
  const [filtersVisible, setFiltersVisible] = useState(false);

  const [chartMetric, setChartMetric] = useState<ChartMetric>('spend');
  const [activeDayIdx, setActiveDayIdx] = useState<number>(6);
  const [hoveredDayIdx, setHoveredDayIdx] = useState<number | null>(null);
  const [activeMix, setActiveMix] = useState<MixKey | null>(null);
  const [hoveredMix, setHoveredMix] = useState<MixKey | null>(null);

  const [searchQuery, setSearchQuery] = useState('');
  const [filters, setFilters] = useState<FilterState>(defaultFilters);
  const [bidFilter, setBidFilter] = useState<BidFilterTab>('All');
  const [bids, setBids] = useState<BuyerBid[]>(initialBuyerBids);
  const [syncedLots, setSyncedLots] = useState<ProduceLot[]>([]);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [notifications, setNotifications] = useState<BuyerNotification[]>([
    {
      id: 'notif-init-1',
      kind: 'counteroffer',
      title: 'Counteroffer Received',
      detail: 'Fresh Nashik Tomatoes · ₹27.50/kg',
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
  const [, setProfileOverlay] = useState(false);

  const profileTarget = useRef<View>(null);
  const bridgeIframeRef = useRef<HTMLIFrameElement | null>(null);
  const dismissReward = useCallback(() => dispatch({ type: 'dismissReward' }), [dispatch]);

  useEffect(() => {
    void loadVoucherUsed().then((used) => {
      if (used) setVoucherUsed(true);
    });
    void AccessibilityInfo.isReduceMotionEnabled().then(setReduceMotion).catch(() => {});
  }, []);

  useEffect(() => {
    const closeTopLayer = (): boolean => {
      if (billingOpen) {
        setBillingOpen(false);
        return true;
      }
      if (selectedBidDetail) {
        setSelectedBidDetail(null);
        return true;
      }
      if (notificationsOpen) {
        setNotificationsOpen(false);
        return true;
      }
      if (subscribePromptLot) {
        setSubscribePromptLot(null);
        return true;
      }
      if (gateLot) {
        setGateLot(null);
        return true;
      }
      if (withdrawTargetBid) {
        setWithdrawTargetBid(null);
        return true;
      }
      if (counterTargetBid) {
        setCounterTargetBid(null);
        return true;
      }
      if (bidTargetLot) {
        setBidTargetLot(null);
        return true;
      }
      if (filtersVisible) {
        setFiltersVisible(false);
        return true;
      }
      return false;
    };

    if (Platform.OS === 'web') {
      const onKeyDown = (e: KeyboardEvent) => {
        if (e.key !== 'Escape') return;
        closeTopLayer();
      };
      window.addEventListener('keydown', onKeyDown);
      return () => window.removeEventListener('keydown', onKeyDown);
    }

    if (Platform.OS === 'android') {
      const sub = BackHandler.addEventListener('hardwareBackPress', () => {
        if (closeTopLayer()) return true;
        if (showProfile) {
          setShowProfile(false);
          return true;
        }
        if (selectedDeal) {
          setSelectedDeal(null);
          return true;
        }
        if (selectedLot) {
          setSelectedLot(null);
          return true;
        }
        if (activeTab !== 'dashboard') {
          setActiveTab('dashboard');
          return true;
        }
        return false;
      });
      return () => sub.remove();
    }
    return undefined;
  }, [
    billingOpen,
    selectedBidDetail,
    notificationsOpen,
    subscribePromptLot,
    gateLot,
    withdrawTargetBid,
    counterTargetBid,
    bidTargetLot,
    filtersVisible,
    showProfile,
    selectedDeal,
    selectedLot,
    activeTab,
  ]);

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
    (growerStatuses: SyncedGrowerBidStatus[]) => {
      if (growerStatuses.length === 0) return;
      const statusMap = new Map(growerStatuses.map((s) => [s.id, s]));
      setBids((prev) =>
        prev.map((b) => {
          const match = statusMap.get(b.id);
          if (!match || isTerminalBuyerStatus(b.status)) return b;
          if (match.status === 'countered' && canTransitionBuyerStatus(b.status, 'counteroffer', b.expiresAtMs)) {
            pushNotification(
              'counteroffer',
              'Counteroffer Received',
              `${b.title} · ${formatPricePerKg(match.counterPricePerKg ?? b.offerPrice)}`
            );
            return {
              ...b,
              status: 'counteroffer',
              counterPrice: match.counterPricePerKg ?? b.counterPrice,
              expiresAtMs: match.expiresAtMs ?? b.expiresAtMs ?? Date.now() + TWELVE_HOURS_MS,
              updatedAt: 'Updated',
            };
          }
          if (match.status === 'accepted' && b.status !== 'accepted') {
            pushNotification(
              'accepted',
              'Deal Accepted',
              `${b.title} · ${formatWeight(b.quantityKg)} @ ${formatPricePerKg(match.counterPricePerKg ?? b.offerPrice)}`
            );
            return {
              ...b,
              status: 'accepted',
              offerPrice: match.counterPricePerKg ?? b.offerPrice,
              updatedAt: 'Accepted',
            };
          }
          if (match.status === 'rejected' && b.status !== 'declined') {
            pushNotification(
              'rejected',
              'Bid Rejected',
              `${b.title} · ${formatWeight(b.quantityKg)}`
            );
            return { ...b, status: 'declined', updatedAt: 'Declined' };
          }
          if (match.status === 'expired' && b.status !== 'expired') {
            pushNotification('expired', 'Bid Expired', `${b.title} · 12h window ended`);
            return { ...b, status: 'expired', updatedAt: 'Expired' };
          }
          return b;
        })
      );
    },
    [pushNotification]
  );

  const flushToGrowerBridge = useCallback(async () => {
    if (Platform.OS !== 'web' || !bridgeIframeRef.current?.contentWindow) return;
    const targetOrigin = GROWER_ORIGIN || '*';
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
    if (Platform.OS !== 'web') return;
    const onMessage = (event: MessageEvent) => {
      if (!isTrustedGrowerMessage(event, bridgeIframeRef.current?.contentWindow ?? null)) return;
      if (event.data?.type === 'agriconnect:sync' && Array.isArray(event.data.listings)) {
        const syncedListings = event.data.listings as SyncedGrowerListing[];
        void saveGrowerListings(syncedListings);
        setSyncedLots(syncedListings.map(mapSyncedListingToLot));
        if (Array.isArray(event.data.bids)) {
          const syncedBids = event.data.bids as SyncedGrowerBidStatus[];
          void saveGrowerBidStatuses(syncedBids);
          applyGrowerStatuses(syncedBids);
        }
      }
      if (event.data?.type === 'agriconnect:buyer-bids-ack') {
        if (Array.isArray(event.data.ids) && event.data.ids.length > 0) {
          void clearPendingBuyerBids(event.data.ids as string[]);
        }
        if (Array.isArray(event.data.rejectedIds) && event.data.rejectedIds.length > 0) {
          const rejectedSet = new Set(event.data.rejectedIds as string[]);
          void clearPendingBuyerBids(event.data.rejectedIds as string[]);
          setBids((prev) =>
            prev.map((b) =>
              rejectedSet.has(b.id) && !isTerminalBuyerStatus(b.status)
                ? { ...b, status: 'declined', updatedAt: 'Rejected' }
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
      if (
        event.data?.type === 'agriconnect:buyer-bid-actions-ack' &&
        Array.isArray(event.data.ids)
      ) {
        void clearPendingBuyerBidActions(event.data.ids as string[]);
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
        applyGrowerStatuses(snap.bids);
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
        if (isActive && b.expiresAtMs && b.expiresAtMs <= nowMs) {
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
          `${b.title} · ${formatWeight(b.quantityKg)} @ ${formatPricePerKg(b.offerPrice)}`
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
        const statusMap = new Map(growerStatuses.map((s) => [s.id, s]));
        setBids((prev) => {
          const base = savedBids.length > 0 ? savedBids : prev;
          return base.map((b) => {
            const match = statusMap.get(b.id);
            if (!match) return b;
            if (match.status === 'countered' && b.status !== 'counteroffer') {
              pushNotification(
                'counteroffer',
                'Counteroffer Received',
                `${b.title} · ${formatPricePerKg(match.counterPricePerKg ?? b.offerPrice)}`
              );
              return {
                ...b,
                status: 'counteroffer',
                counterPrice: match.counterPricePerKg ?? b.counterPrice,
                expiresAtMs: match.expiresAtMs ?? b.expiresAtMs ?? Date.now() + TWELVE_HOURS_MS,
                updatedAt: 'Updated',
              };
            }
            if (match.status === 'accepted' && b.status !== 'accepted') {
              pushNotification(
                'accepted',
                'Deal Accepted',
                `${b.title} · ${formatWeight(b.quantityKg)} @ ${formatPricePerKg(match.counterPricePerKg ?? b.offerPrice)}`
              );
              return {
                ...b,
                status: 'accepted',
                offerPrice: match.counterPricePerKg ?? b.offerPrice,
                updatedAt: 'Accepted',
              };
            }
            if (match.status === 'rejected' && b.status !== 'declined') {
              pushNotification(
                'rejected',
                'Bid Rejected',
                `${b.title} · ${formatWeight(b.quantityKg)}`
              );
              return { ...b, status: 'declined', updatedAt: 'Declined' };
            }
            if (match.status === 'expired' && b.status !== 'expired') {
              pushNotification(
                'expired',
                'Bid Expired',
                `${b.title} · 12h window ended`
              );
              return { ...b, status: 'expired', updatedAt: 'Expired' };
            }
            return b;
          });
        });
      });
    }, [dispatch, pushNotification])
  );

  useEffect(() => {
    void saveBuyerBidsSnapshot(bids);
  }, [bids]);

  useEffect(() => {
    if (journey.step === 'browse' && journey.businessVerified && pendingVerificationLotRef.current) {
      const lotToBid = pendingVerificationLotRef.current;
      pendingVerificationLotRef.current = null;
      setBidTargetLot(lotToBid);
    }
  }, [journey.step, journey.businessVerified]);

  const allLots = useMemo(() => [...syncedLots, ...initialProduceLots], [syncedLots]);

  const filteredLots = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const minP = filters.minPrice ? Number(filters.minPrice) : 0;
    const maxP = filters.maxPrice ? Number(filters.maxPrice) : Infinity;
    const minQ = filters.minQuantity ? Number(filters.minQuantity) : 0;

    const list = allLots.filter((lot) => {
      if (filters.category !== 'All' && lot.category !== filters.category) return false;
      if (lot.askingRate < minP || lot.askingRate > maxP) return false;
      if (lot.availableKg < minQ) return false;
      if (q && !lot.title.toLowerCase().includes(q) && !lot.growerCode.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });

    return [...list].sort((a, b) => {
      if (filters.sortBy === 'price_desc') return b.askingRate - a.askingRate;
      if (filters.sortBy === 'stock_desc') return b.availableKg - a.availableKg;
      return a.askingRate - b.askingRate;
    });
  }, [allLots, searchQuery, filters]);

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
  const purchaseVolumeKg = useMemo(
    () => acceptedDeals.reduce((sum, b) => sum + b.quantityKg, 0),
    [acceptedDeals]
  );
  const dealValue = useMemo(
    () =>
      BASE_DEAL_VALUE_OFFSET +
      acceptedDeals.reduce((sum, b) => sum + b.offerPrice * b.quantityKg, 0),
    [acceptedDeals]
  );

  const bidTabCounts = useMemo<Record<BidFilterTab, number>>(() => {
    let active = 0;
    let accepted = 0;
    let withdrawn = 0;
    for (const b of bids) {
      if (b.status === 'counteroffer' || b.status === 'awaiting' || b.status === 'top_bidder') {
        active += 1;
      } else if (b.status === 'accepted') {
        accepted += 1;
      } else if (b.status === 'declined' || b.status === 'expired') {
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
    return bids.filter((b) => b.status === 'declined' || b.status === 'expired');
  }, [bids, bidFilter]);

  if (!previewAuth || !marketReady) return <Redirect href="/" />;
  if (role === 'grower') return <Redirect href="/grower" />;

  function requestPlaceBid(lot: ProduceLot) {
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
    if (!gateLot) return;
    pendingVerificationLotRef.current = gateLot;
    setGateLot(null);
    dispatch({ type: 'pick', lot: 'tomato' });
    dispatch({ type: 'begin' });
    router.push('/setup/business');
  }

  function handlePlaceBid(lot: ProduceLot, offerPrice: number, quantityKg: number) {
    const unit = lot.unit ?? 'kg';
    const unitStep = unit === 'box' ? 5 : 50;
    const check = validateBidSubmission({
      availableKg: lot.availableKg,
      quantityRaw: String(quantityKg),
      rateRaw: String(offerPrice),
      step: unitStep,
    });
    if (!check.ok) {
      pushNotification('rejected', 'Offer Invalid', check.error);
      return;
    }
    const buyerName =
      journey.accountName?.trim() || journey.businessProfile?.name?.trim() || 'SWABHIMAAN';
    const buyerLocation =
      journey.businessProfile?.location.address.city ||
      journey.businessProfile?.market ||
      '';
    const expiresAtMs = Date.now() + TWELVE_HOURS_MS;
    const newBid: BuyerBid = {
      id: `bid-${Date.now()}`,
      lotId: lot.id,
      title: lot.title,
      location: lot.location,
      growerCode: lot.growerCode,
      image: lot.image,
      images: lot.images,
      status: 'awaiting',
      offerPrice: check.price,
      quantityKg: check.quantityKg,
      unit,
      sellerContact: lot.sellerContact,
      updatedAt: 'Just now',
      expiresAtMs,
    };
    setBids((prev) => [newBid, ...prev]);
    setDraftsByLot((prev) => {
      const next = { ...prev };
      delete next[lot.id];
      return next;
    });
    setVoucherUsed(true);
    void saveVoucherUsed(true);
    if (lot.syncedListingId) {
      const payload = {
        id: newBid.id,
        listingId: lot.syncedListingId,
        offeredPricePerKg: check.price,
        requestedQtyKg: check.quantityKg,
        buyerName,
        buyerLocation,
        expiresAtMs,
      };
      if (isAuthoritativeSyncConfigured) {
        void submitBidToServer(payload).then((res) => {
          if (!res.ok) {
            setBids((prev) =>
              prev.map((b) =>
                b.id === newBid.id && !isTerminalBuyerStatus(b.status)
                  ? { ...b, status: 'declined', updatedAt: 'Rejected' }
                  : b
              )
            );
            pushNotification('rejected', 'Bid Not Accepted', res.error);
          }
        });
      } else {
        void queueBuyerBid(payload).then(() => flushToGrowerBridge());
      }
    }
    setBidTargetLot(null);
    setSelectedLot(null);
    setBidFilter('Active');
    setActiveTab('bids');
  }

  function handleAcceptCounteroffer(bid: BuyerBid) {
    if (!canTransitionBuyerStatus(bid.status, 'accepted', bid.expiresAtMs) || isBidExpired(bid.expiresAtMs)) {
      pushNotification('expired', 'Cannot Accept Bid', `${bid.title} is no longer active.`);
      setCounterTargetBid(null);
      return;
    }
    const acceptedPrice = bid.counterPrice ?? bid.offerPrice;
    const updated: BuyerBid = {
      ...bid,
      status: 'accepted',
      offerPrice: acceptedPrice,
      counterPrice: undefined,
      updatedAt: 'Just now',
    };
    setBids((prev) => prev.map((item) => (item.id === bid.id ? updated : item)));
    if (isAuthoritativeSyncConfigured) {
      void submitBidActionToServer({ id: bid.id, action: 'accept' }).then((res) => {
        if (!res.ok) {
          pushNotification('rejected', 'Accept Failed', res.error);
        }
      });
    } else {
      void queueBuyerBidAction({ id: bid.id, action: 'accept' }).then(() => flushToGrowerBridge());
    }
    pushNotification(
      'accepted',
      'Deal Accepted',
      `${bid.title} · ${formatWeight(bid.quantityKg)} @ ${formatPricePerKg(acceptedPrice)}`
    );
    setVoucherUsed(true);
    void saveVoucherUsed(true);
    if (journey.reward === 'available') {
      dispatch({ type: 'redeem' });
    }
    setCounterTargetBid(null);
    setSelectedDeal(updated);
  }

  function handleDeclineCounteroffer(bid: BuyerBid) {
    if (!canTransitionBuyerStatus(bid.status, 'declined', bid.expiresAtMs)) return;
    setBids((prev) =>
      prev.map((item) =>
        item.id === bid.id ? { ...item, status: 'declined', updatedAt: 'Just now' } : item
      )
    );
    if (isAuthoritativeSyncConfigured) {
      void submitBidActionToServer({ id: bid.id, action: 'decline' });
    } else {
      void queueBuyerBidAction({ id: bid.id, action: 'decline' }).then(() => flushToGrowerBridge());
    }
    pushNotification(
      'rejected',
      'Counteroffer Declined',
      `${bid.title} · ${formatWeight(bid.quantityKg)}`
    );
    setCounterTargetBid(null);
  }

  function handleConfirmWithdraw(bid: BuyerBid) {
    if (!canTransitionBuyerStatus(bid.status, 'withdrawn', bid.expiresAtMs)) return;
    setBids((prev) =>
      prev.map((item) =>
        item.id === bid.id ? { ...item, status: 'declined', updatedAt: 'Withdrawn' } : item
      )
    );
    if (isAuthoritativeSyncConfigured) {
      void submitBidActionToServer({ id: bid.id, action: 'withdraw' });
    } else {
      void queueBuyerBidAction({ id: bid.id, action: 'withdraw' }).then(() => flushToGrowerBridge());
    }
    pushNotification(
      'withdrawn',
      'Bid Withdrawn',
      `${bid.title} · ${formatWeight(bid.quantityKg)}`
    );
    setWithdrawTargetBid(null);
  }

  const liveSeries = WEEKLY_BUYER_SERIES.map((pt, idx) =>
    idx === WEEKLY_BUYER_SERIES.length - 1
      ? {
          ...pt,
          bids: Math.max(pt.bids, activeBids.length),
          spend: Math.max(pt.spend, acceptedDeals[0] ? acceptedDeals[0].offerPrice * acceptedDeals[0].quantityKg : pt.spend),
          kg: Math.max(pt.kg, acceptedDeals[0]?.quantityKg ?? pt.kg),
        }
      : pt
  );
  const activeDay = liveSeries[activeDayIdx] ?? liveSeries[6];
  const maxSeriesVal =
    chartMetric === 'spend'
      ? Math.max(...liveSeries.map((d) => d.spend))
      : Math.max(...liveSeries.map((d) => d.bids));

  const totalMixCount = Math.max(1, acceptedDeals.length + counterofferCount + awaitingCount);
  const acceptedPct = Math.round((acceptedDeals.length / totalMixCount) * 100);
  const counterPct = Math.round((counterofferCount / totalMixCount) * 100);
  const awaitingPct = Math.max(0, 100 - acceptedPct - counterPct);

  const mixItems: { key: MixKey; label: string; pct: number; count: number; color: string }[] = [
    { key: 'accepted', label: copy.mixAccepted, pct: acceptedPct, count: acceptedDeals.length, color: '#059669' },
    { key: 'counter', label: copy.mixCounter, pct: counterPct, count: counterofferCount, color: '#f59e0b' },
    { key: 'awaiting', label: copy.mixAwaiting, pct: awaitingPct, count: awaitingCount, color: '#0284c7' },
  ];
  const effectiveMixKey = hoveredMix ?? activeMix;
  const selectedMix = mixItems.find((m) => m.key === effectiveMixKey) ?? null;

  const recentDeals = acceptedDeals.slice(0, 4);
  const lotPhotos = selectedLot?.images?.length
    ? selectedLot.images
    : selectedLot
      ? [selectedLot.image]
      : [];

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
                showVoucher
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
        <SafeAreaView style={styles.root} edges={['top', 'right', 'bottom', 'left']}>
          {selectedDeal ? (
            /* Stack Screen: Deal Confirmed & Contact Unlocked */
            <>
              <View style={styles.topBar}>
                <View style={[styles.topInner, styles.stackInner]}>
                  <Pressable onPress={() => setSelectedDeal(null)} style={styles.backBtn} hitSlop={8}>
                    <BackArrowIcon color={harvestTheme.text} />
                  </Pressable>
                  <Text style={[styles.stackTitle, strongFont]}>{copy.dealConfirmed}</Text>
                  <View style={styles.stackRightSpacer} />
                </View>
              </View>
              <ScrollView style={styles.flex1} contentContainerStyle={styles.stackScrollContent}>
                <View style={styles.narrowContainer}>
                  <View style={styles.unlockedBanner}>
                    <Text style={[styles.unlockedBannerText, regularFont]}>
                      {copy.dealBanner}
                    </Text>
                  </View>

                  <View style={styles.card}>
                    <View style={styles.rowBetween}>
                      <Text style={[styles.cardSectionTitle, strongFont]}>{copy.dealSummary}</Text>
                      <View style={[styles.badge, { backgroundColor: harvestTheme.softMint }]}>
                        <Text style={[styles.badgeText, strongFont, { color: harvestTheme.onSoftMint }]}>
                          {copy.confirmed}
                        </Text>
                      </View>
                    </View>
                    <View style={styles.divider} />
                    <View style={styles.recentDealRow}>
                      <Image source={selectedDeal.image} style={styles.recentDealThumb} resizeMode="cover" />
                      <View style={styles.flex1}>
                        <Text style={styles.dealProduceTitle}>{selectedDeal.title}</Text>
                        <Text style={styles.mutedLine}>{selectedDeal.location}</Text>
                      </View>
                    </View>
                    <View style={styles.dealHighlightGrid}>
                      <View style={styles.dealHighlightBox}>
                        <Text style={[styles.dealHighlightLabel, regularFont]}>{copy.totalQty}</Text>
                        <Text style={styles.dealHighlightValue}>
                          {formatWeight(selectedDeal.quantityKg, selectedDeal.unit ?? 'kg')}
                        </Text>
                      </View>
                      <View style={styles.dealHighlightBox}>
                        <Text style={[styles.dealHighlightLabel, regularFont]}>{copy.agreedRate}</Text>
                        <Text style={styles.dealHighlightValuePrimary}>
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
                      <Text style={[styles.cardSectionTitle, strongFont]}>{copy.unlockedSeller}</Text>
                      <View style={[styles.badge, { backgroundColor: harvestTheme.softMint }]}>
                        <Text style={[styles.badgeText, strongFont, { color: harvestTheme.onSoftMint }]}>
                          {copy.verified}
                        </Text>
                      </View>
                    </View>
                    <View style={styles.divider} />
                    <Text style={styles.sellerName}>
                      {selectedDeal.sellerContact?.name || selectedDeal.growerCode}
                    </Text>
                    {selectedDeal.sellerContact?.address ? (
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
                    {selectedDeal.sellerContact?.phone ? (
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

              {selectedDeal.sellerContact?.phone && (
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
                  <Pressable onPress={() => setSelectedLot(null)} style={styles.backBtn} hitSlop={8}>
                    <BackArrowIcon color={harvestTheme.text} />
                  </Pressable>
                  <Text style={[styles.stackTitle, strongFont]}>{copy.lotDetails}</Text>
                  <View style={styles.stackRightSpacer} />
                </View>
              </View>
              <ScrollView style={styles.flex1} contentContainerStyle={styles.stackScrollContent}>
                <View style={styles.narrowContainer}>
                  <View style={styles.heroImageWrap}>
                    <Image
                      source={lotPhotos[lotPhotoIdx] ?? selectedLot.image}
                      style={styles.lotHeroImage}
                      resizeMode="cover"
                    />
                    {lotPhotos.length > 1 && (
                      <>
                        <View style={styles.photoCounterPill}>
                          <Text style={styles.photoCounterText}>
                            {lotPhotoIdx + 1} / {lotPhotos.length}
                          </Text>
                        </View>
                        <View style={styles.photoNavRow}>
                          <Pressable
                            style={styles.photoNavBtn}
                            onPress={() =>
                              setLotPhotoIdx((i) => (i - 1 + lotPhotos.length) % lotPhotos.length)
                            }
                          >
                            <Text style={styles.photoNavArrow}>‹</Text>
                          </Pressable>
                          <Pressable
                            style={styles.photoNavBtn}
                            onPress={() => setLotPhotoIdx((i) => (i + 1) % lotPhotos.length)}
                          >
                            <Text style={styles.photoNavArrow}>›</Text>
                          </Pressable>
                        </View>
                      </>
                    )}
                  </View>

                  <View style={styles.lotHeader}>
                    <Text style={styles.lotHeroTitle}>{selectedLot.title}</Text>
                    <Text style={styles.lotHeroLocation}>
                      {selectedLot.growerCode} · {copy.minLabel}{' '}
                      {selectedLot.availableKg < (selectedLot.unit === 'box' ? 5 : 50)
                        ? selectedLot.availableKg
                        : selectedLot.unit === 'box'
                          ? 5
                          : 50}{' '}
                      {selectedLot.unit ?? 'kg'}
                    </Text>
                  </View>

                  <View style={styles.statGridRow}>
                    <View style={[styles.card, styles.flex1, styles.statCard]}>
                      <Text style={[styles.statLabel, regularFont]}>{copy.askingRate}</Text>
                      <Text style={styles.statValuePrimary}>
                        {formatPricePerKg(selectedLot.askingRate, selectedLot.unit ?? 'kg')}
                      </Text>
                    </View>
                    <View style={[styles.card, styles.flex1, styles.statCard]}>
                      <Text style={[styles.statLabel, regularFont]}>{copy.availableStock}</Text>
                      <Text style={styles.statValue}>
                        {formatWeight(selectedLot.availableKg, selectedLot.unit ?? 'kg')}
                      </Text>
                    </View>
                  </View>

                  <View style={styles.card}>
                    <View style={styles.rowBetween}>
                      <Text style={styles.sellerName}>{selectedLot.growerCode}</Text>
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
                    <Text style={styles.stickyPriceValue}>
                      {formatPricePerKg(selectedLot.askingRate, selectedLot.unit ?? 'kg')}
                    </Text>
                  </View>
                  <Pressable
                    style={[styles.primaryCta, styles.stickyBtn]}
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
              <View style={styles.topBar}>
                <View style={styles.topInner}>
                  <Pressable style={styles.brandRow} onPress={() => setActiveTab('dashboard')}>
                    <View style={styles.brandIconBadge}>
                      <SproutIcon color={harvestTheme.primary} size={18} />
                    </View>
                    <Text style={styles.brandTitle} numberOfLines={1}>
                      {journey.accountName?.trim() ||
                        journey.businessProfile?.name?.trim() ||
                        'SWABHIMAAN'}
                    </Text>
                    <View style={styles.rolePill}>
                      <Text style={[styles.rolePillText, strongFont]}>{copy.roleBuyer}</Text>
                    </View>
                  </Pressable>

                  <View style={styles.topRightRow}>
                    <Pressable
                      testID="market-notifications"
                      accessibilityRole="button"
                      accessibilityLabel={copy.notifications}
                      onPress={() => setNotificationsOpen(true)}
                      style={styles.bellIconBtn}
                    >
                      <BellIcon color={harvestTheme.primary} />
                      {unreadNotificationCount > 0 && (
                        <View style={styles.bellBadge}>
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
                      {/* 2x2 KPI Grid */}
                      <View style={styles.kpiGrid}>
                        <Pressable
                          style={[styles.kpiCard, styles.kpiAmberBorder]}
                          onPress={() => {
                            setBidFilter('Active');
                            setActiveTab('bids');
                          }}
                        >
                          <View style={styles.rowBetween}>
                            <Text style={[styles.kpiLabel, regularFont, styles.kpiLabelWrap]} numberOfLines={2}>
                              {copy.activeBids}
                            </Text>
                            <View style={[styles.kpiIconBadge, { backgroundColor: '#fef3c7' }]}>
                              <BidsIcon color="#b45309" />
                            </View>
                          </View>
                          <Text style={styles.kpiValue}>{activeBids.length}</Text>
                        </Pressable>

                        <Pressable
                          style={[styles.kpiCard, styles.kpiEmeraldBorder]}
                          onPress={() => {
                            setBidFilter('Accepted');
                            setActiveTab('bids');
                          }}
                        >
                          <View style={styles.rowBetween}>
                            <Text style={[styles.kpiLabel, regularFont, styles.kpiLabelWrap]} numberOfLines={2}>
                              {copy.acceptedDeals}
                            </Text>
                            <View style={[styles.kpiIconBadge, { backgroundColor: '#d1fae5' }]}>
                              <CheckCircleIcon color="#087653" />
                            </View>
                          </View>
                          <Text style={styles.kpiValue}>{acceptedDeals.length}</Text>
                        </Pressable>

                        <View style={[styles.kpiCard, styles.kpiSkyBorder]}>
                          <View style={styles.rowBetween}>
                            <Text style={[styles.kpiLabel, regularFont, styles.kpiLabelWrap]} numberOfLines={2}>
                              {copy.purchaseVolume}
                            </Text>
                            <View style={[styles.kpiIconBadge, { backgroundColor: '#e0f2fe' }]}>
                              <ScaleIcon color="#0369a1" />
                            </View>
                          </View>
                          <Text style={styles.kpiValue}>{formatWeight(purchaseVolumeKg)}</Text>
                        </View>

                        <View style={[styles.kpiCard, styles.kpiTealBorder]}>
                          <View style={styles.rowBetween}>
                            <Text style={[styles.kpiLabel, regularFont, styles.kpiLabelWrap]} numberOfLines={2}>
                              {copy.dealValue}
                            </Text>
                            <View style={[styles.kpiIconBadge, { backgroundColor: '#ccfbf1' }]}>
                              <RupeeIcon color="#0f766e" />
                            </View>
                          </View>
                          <Text
                            style={[styles.kpiValue, { color: harvestTheme.primary }]}
                            numberOfLines={1}
                            adjustsFontSizeToFit
                          >
                            {formatCurrency(dealValue)}
                          </Text>
                        </View>
                      </View>

                      {/* Primary CTA */}
                      <Pressable style={styles.primaryCta} onPress={() => setActiveTab('market')}>
                        <Text style={[styles.primaryCtaText, strongFont]}>{copy.browseMarket}</Text>
                      </Pressable>

                      {/* Counteroffer Alert Banner */}
                      {counterofferCount > 0 && (
                        <Pressable
                          style={styles.alertBanner}
                          onPress={() => {
                            setBidFilter('Active');
                            setActiveTab('bids');
                          }}
                        >
                          <Text style={[styles.alertBannerText, strongFont]}>
                            {counterofferCount}{' '}
                            {counterofferCount === 1
                              ? copy.counterAwaitingOne
                              : copy.counterAwaitingMany}
                          </Text>
                        </Pressable>
                      )}

                      {/* Horizontally Spacious Analytics Section */}
                      <View style={styles.analyticsGrid}>
                        {/* Weekly Purchasing Activity */}
                        <View style={styles.card}>
                          <View style={styles.rowBetween}>
                            <Text style={[styles.sectionHeadingSmall, strongFont, styles.flex1]}>
                              {copy.weeklyActivity}
                            </Text>
                            <View style={styles.metricToggleWrap}>
                              <Pressable
                                onPress={() => setChartMetric('spend')}
                                style={[
                                  styles.metricToggleBtn,
                                  chartMetric === 'spend' && styles.metricToggleActive,
                                ]}
                              >
                                <Text
                                  style={[
                                    styles.metricToggleText,
                                    strongFont,
                                    chartMetric === 'spend' && styles.metricToggleTextActive,
                                  ]}
                                >
                                  {copy.spendLabel}
                                </Text>
                              </Pressable>
                              <Pressable
                                onPress={() => setChartMetric('bids')}
                                style={[
                                  styles.metricToggleBtn,
                                  chartMetric === 'bids' && styles.metricToggleActive,
                                ]}
                              >
                                <Text
                                  style={[
                                    styles.metricToggleText,
                                    strongFont,
                                    chartMetric === 'bids' && styles.metricToggleTextActive,
                                  ]}
                                >
                                  {copy.bidsLabel}
                                </Text>
                              </Pressable>
                            </View>
                          </View>

                          <View style={styles.daySummaryPill}>
                            <Text style={[styles.daySummaryLeft, regularFont]}>
                              {copy.days[activeDay.day]} · {activeDay.bids} {copy.bidsLower} ·{' '}
                              {formatWeight(activeDay.kg)}
                            </Text>
                            <Text style={styles.daySummaryRight}>
                              {formatCurrency(activeDay.spend)}
                            </Text>
                          </View>

                          <View style={styles.barChartRow}>
                            {liveSeries.map((pt, idx) => {
                              const val = chartMetric === 'spend' ? pt.spend : pt.bids;
                              const pct = Math.max(
                                18,
                                Math.round((val / Math.max(1, maxSeriesVal)) * 100)
                              );
                              const isSelected = idx === activeDayIdx;
                              const isHovered = idx === hoveredDayIdx;
                              const topLabel =
                                chartMetric === 'spend'
                                  ? `₹${Math.round(pt.spend / 1000)}k`
                                  : `${pt.bids}`;
                              return (
                                <Pressable
                                  key={pt.day}
                                  style={styles.barCol}
                                  onPress={() => setActiveDayIdx(idx)}
                                  onHoverIn={() => {
                                    setHoveredDayIdx(idx);
                                    setActiveDayIdx(idx);
                                  }}
                                  onHoverOut={() => setHoveredDayIdx(null)}
                                >
                                  <View
                                    style={[
                                      styles.barValuePill,
                                      isHovered && styles.barValuePillHover,
                                    ]}
                                  >
                                    <Text
                                      style={[
                                        styles.barValueLabel,
                                        (isSelected || isHovered) && styles.barDayLabelActive,
                                      ]}
                                    >
                                      {topLabel}
                                    </Text>
                                  </View>
                                  <View
                                    style={[
                                      styles.barTrack,
                                      isHovered && styles.barTrackHover,
                                    ]}
                                  >
                                    <View
                                      style={[
                                        styles.barFill,
                                        {
                                          height: `${pct}%`,
                                          backgroundColor: isHovered
                                            ? harvestTheme.primary
                                            : isSelected
                                              ? harvestTheme.primaryContainer
                                              : '#6ee7b7',
                                        },
                                      ]}
                                    />
                                  </View>
                                  <Text
                                    style={[
                                      styles.barDayLabel,
                                      regularFont,
                                      (isSelected || isHovered) && styles.barDayLabelActive,
                                    ]}
                                  >
                                    {copy.days[pt.day]}
                                  </Text>
                                </Pressable>
                              );
                            })}
                          </View>
                        </View>

                        {/* Bid Breakdown Pie Chart */}
                        <View style={styles.card}>
                          <View style={styles.rowBetween}>
                            <Text style={[styles.sectionHeadingSmall, strongFont]}>
                              {copy.bidBreakdown}
                            </Text>
                            <Text style={[styles.kpiSub, regularFont]}>
                              {selectedMix
                                ? `${selectedMix.label}: ${selectedMix.count} (${selectedMix.pct}%)`
                                : `${totalMixCount} ${copy.bidsLower}`}
                            </Text>
                          </View>

                          <View style={styles.pieRow}>
                            <View style={styles.pieChartBox}>
                              {Platform.OS === 'web' ? (
                                createElement(
                                  'svg',
                                  { viewBox: '0 0 120 120', width: 124, height: 124 },
                                  (() => {
                                    const radius = 44;
                                    const circumference = 2 * Math.PI * radius;
                                    let offset = 0;
                                    return mixItems.map((seg) => {
                                      const dash = (seg.pct / 100) * circumference;
                                      const currentOffset = offset;
                                      offset += dash;
                                      const isSelected = effectiveMixKey === seg.key;
                                      return createElement('circle', {
                                        key: seg.key,
                                        cx: 60,
                                        cy: 60,
                                        r: radius,
                                        fill: 'none',
                                        stroke: seg.color,
                                        strokeWidth: isSelected ? 22 : 16,
                                        strokeDasharray: `${dash} ${circumference}`,
                                        strokeDashoffset: -currentOffset,
                                        transform: 'rotate(-90 60 60)',
                                        onMouseEnter: () => setHoveredMix(seg.key),
                                        onMouseLeave: () => setHoveredMix(null),
                                        onClick: () =>
                                          setActiveMix((prev) =>
                                            prev === seg.key ? null : seg.key
                                          ),
                                        style: {
                                          cursor: 'pointer',
                                          opacity: effectiveMixKey && !isSelected ? 0.35 : 1,
                                          transition: 'all 0.18s ease',
                                        },
                                      });
                                    });
                                  })()
                                )
                              ) : (
                                <View style={styles.pieFallbackRing} />
                              )}
                              <View style={styles.pieCenterOverlay} pointerEvents="none">
                                <Text style={styles.pieCenterValue}>
                                  {selectedMix ? `${selectedMix.pct}%` : totalMixCount}
                                </Text>
                                <Text style={[styles.pieCenterLabel, regularFont]}>
                                  {selectedMix ? selectedMix.label : copy.total}
                                </Text>
                              </View>
                            </View>

                            <View style={styles.pieLegendCol}>
                              {mixItems.map((seg) => {
                                const isActive = effectiveMixKey === seg.key;
                                return (
                                  <Pressable
                                    key={seg.key}
                                    onHoverIn={() => setHoveredMix(seg.key)}
                                    onHoverOut={() => setHoveredMix(null)}
                                    onPress={() =>
                                      setActiveMix((prev) => (prev === seg.key ? null : seg.key))
                                    }
                                    style={[styles.mixCardRow, isActive && styles.mixCardActive]}
                                  >
                                    <View style={styles.mixDotRow}>
                                      <View
                                        style={[styles.mixDot, { backgroundColor: seg.color }]}
                                      />
                                      <Text style={styles.mixLabel}>{seg.label}</Text>
                                    </View>
                                    <Text style={styles.mixPct}>
                                      {seg.count} ({seg.pct}%)
                                    </Text>
                                  </Pressable>
                                );
                              })}
                            </View>
                          </View>
                        </View>
                      </View>

                      {/* Recent Deals (2x2 Compact Grid) */}
                      {recentDeals.length > 0 && (
                        <View style={styles.recentSection}>
                          <Text style={[styles.sectionHeading, strongFont]}>{copy.recentDeal}</Text>
                          <View style={styles.feedGrid}>
                            {recentDeals.map((deal) => (
                              <Pressable
                                key={deal.id}
                                style={[styles.compactCard, styles.produceCardHalf]}
                                onPress={() => setSelectedDeal(deal)}
                              >
                                <View style={styles.compactImgWrap}>
                                  <Image
                                    source={deal.image}
                                    style={styles.compactCardImg}
                                    resizeMode="cover"
                                  />
                                  <View style={styles.recentDealBadgeTopRight}>
                                    <CheckCircleIcon color={harvestTheme.onSoftMint} />
                                    <Text
                                      style={[
                                        styles.badgeText,
                                        strongFont,
                                        { color: harvestTheme.onSoftMint },
                                      ]}
                                    >
                                      {copy.statusAccepted}
                                    </Text>
                                  </View>
                                </View>
                                <View style={styles.compactCardBody}>
                                  <Text style={styles.compactTitle} numberOfLines={1}>
                                    {deal.title}
                                  </Text>
                                  <View style={styles.recentDealMetricsRow}>
                                    <Text style={styles.recentDealBigStat}>
                                      {formatWeight(deal.quantityKg)}
                                    </Text>
                                    <Text style={styles.recentDealBigRate}>
                                      {formatPricePerKg(deal.offerPrice)}
                                    </Text>
                                  </View>
                                  <View style={styles.rowBetween}>
                                    <Text style={[styles.metricLabel, regularFont]}>{copy.totalValue}</Text>
                                    <Text style={styles.recentDealTotalValue}>
                                      {formatCurrency(deal.offerPrice * deal.quantityKg)}
                                    </Text>
                                  </View>
                                </View>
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
                          style={styles.filterBtn}
                          onPress={() => setFiltersVisible(true)}
                          accessibilityLabel={copy.searchFilters}
                        >
                          <FilterIcon color={harvestTheme.primary} />
                        </Pressable>
                      </View>

                      {/* Produce Feed (2x2 Grid) */}
                      {filteredLots.length === 0 ? (
                        <View style={styles.emptyCard}>
                          <Text style={[styles.emptyTitle, strongFont]}>{copy.noProduce}</Text>
                          <Pressable
                            style={styles.smallPrimaryBtn}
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
                            <Pressable
                              key={lot.id}
                              style={[styles.compactCard, styles.produceCardHalf]}
                              onPress={() => {
                                setLotPhotoIdx(0);
                                setSelectedLot(lot);
                              }}
                            >
                              <View style={styles.compactImgWrap}>
                                <Image
                                  source={lot.image}
                                  style={styles.compactCardImg}
                                  resizeMode="cover"
                                />
                                {(lot.images?.length ?? 0) > 1 && (
                                  <View style={styles.photoCounterPill}>
                                    <Text style={styles.photoCounterText}>
                                      1/{lot.images?.length}
                                    </Text>
                                  </View>
                                )}
                              </View>
                              <View style={styles.compactCardBody}>
                                <Text style={styles.compactTitle} numberOfLines={1}>
                                  {lot.title}
                                </Text>
                                <Text style={styles.compactMeta} numberOfLines={1}>
                                  {lot.growerCode}
                                </Text>
                                <View style={styles.rowBetween}>
                                  <Text style={styles.compactPrice}>
                                    {formatPricePerKg(lot.askingRate, lot.unit ?? 'kg')}
                                  </Text>
                                  <Text style={styles.compactStock}>
                                    {formatWeight(lot.availableKg, lot.unit ?? 'kg')}
                                  </Text>
                                </View>
                                <View style={styles.rowBetween}>
                                  <Text style={[styles.metricLabel, regularFont]}>{copy.totalValue}</Text>
                                  <Text style={styles.compactPrice}>
                                    {formatCurrency(lot.askingRate * lot.availableKg)}
                                  </Text>
                                </View>
                                <Pressable
                                  style={styles.compactBidBtn}
                                  onPress={(e) => {
                                    e.stopPropagation();
                                    requestPlaceBid(lot);
                                  }}
                                >
                                  <Text style={styles.smallPrimaryBtnText}>{copy.makeOffer}</Text>
                                </Pressable>
                              </View>
                            </Pressable>
                          ))}
                        </View>
                      )}
                    </>
                  )}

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
                      <View style={styles.filterTabRow}>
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
                      </View>

                      {/* Bid Cards (2x2 Grid) */}
                      {visibleBids.length === 0 ? (
                        <View style={styles.emptyCard}>
                          <Text style={[styles.emptyTitle, strongFont]}>
                            {bidFilter === 'All' ? copy.noBidsYet : copy.noFilteredBids}
                          </Text>
                          <Pressable
                            style={styles.smallPrimaryBtn}
                            onPress={() => setActiveTab('market')}
                          >
                            <Text style={[styles.smallPrimaryBtnText, strongFont]}>{copy.browseMarket}</Text>
                          </Pressable>
                        </View>
                      ) : (
                        <View style={styles.feedGrid}>
                          {visibleBids.map((bid) => {
                            const badge = getBadgeProps(bid, copy);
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
                              <Pressable
                                key={bid.id}
                                style={[styles.compactCard, styles.produceCardHalf]}
                                onPress={() => setSelectedBidDetail(bid)}
                              >
                                <View style={styles.compactImgWrap}>
                                  <Image
                                    source={bid.image}
                                    style={styles.compactCardImg}
                                    resizeMode="cover"
                                  />
                                </View>

                                <View style={styles.compactCardBody}>
                                  <Text style={styles.compactTitle} numberOfLines={1}>
                                    {bid.title}
                                  </Text>
                                  <Text style={styles.compactMeta} numberOfLines={1}>
                                    {bid.status === 'accepted'
                                      ? bid.sellerContact?.name || bid.growerCode
                                      : bid.growerCode}
                                  </Text>

                                  <View
                                    style={[
                                      styles.badge,
                                      styles.selfStart,
                                      { backgroundColor: badge.bg },
                                    ]}
                                  >
                                    <Text
                                      style={[styles.badgeText, strongFont, { color: badge.text }]}
                                      numberOfLines={1}
                                    >
                                      {badge.label}
                                    </Text>
                                  </View>

                                  {countdown && (
                                    <View style={styles.countdownPill}>
                                      <Text style={[styles.countdownText, regularFont]}>
                                        {countdown} {copy.timeLeft}
                                      </Text>
                                    </View>
                                  )}

                                  <View style={styles.compactMetricGrid}>
                                    <View style={styles.rowBetween}>
                                      <Text style={[styles.metricLabel, regularFont]}>{copy.rateLabel}</Text>
                                      <Text style={styles.metricValuePrimary}>
                                        {formatPricePerKg(bid.offerPrice, bid.unit ?? 'kg')}
                                      </Text>
                                    </View>
                                    <View style={styles.rowBetween}>
                                      <Text style={[styles.metricLabel, regularFont]}>{copy.qtyLabel}</Text>
                                      <Text style={styles.metricValueDark}>
                                        {formatWeight(bid.quantityKg, bid.unit ?? 'kg')}
                                      </Text>
                                    </View>
                                  </View>

                                  <View style={styles.rowBetween}>
                                    <Text style={[styles.metricLabel, regularFont]}>{copy.total}</Text>
                                    <Text style={styles.compactPrice}>
                                      {formatCurrency(total)}
                                    </Text>
                                  </View>

                                  {(isActiveBid || bid.status === 'accepted') && (
                                    <View style={styles.compactActionStack}>
                                      {bid.status === 'counteroffer' && (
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
                                      {isActiveBid && (
                                        <Pressable
                                          style={styles.smallSecondaryBtn}
                                          onPress={(e) => {
                                            e.stopPropagation();
                                            setWithdrawTargetBid(bid);
                                          }}
                                        >
                                          <Text style={[styles.smallSecondaryBtnText, strongFont]}>{copy.withdrawBtn}</Text>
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
                              </Pressable>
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
                    style={[styles.navItem, activeTab === 'dashboard' && styles.navItemActive]}
                    onPress={() => setActiveTab('dashboard')}
                  >
                    <DashboardIcon
                      color={
                        activeTab === 'dashboard' ? harvestTheme.onSoftMint : harvestTheme.muted
                      }
                    />
                    <Text
                      style={[styles.navLabel, activeTab === 'dashboard' && styles.navLabelActive]}
                    >
                      {copy.dashboardTab}
                    </Text>
                  </Pressable>

                  <Pressable
                    style={[styles.navItem, activeTab === 'market' && styles.navItemActive]}
                    onPress={() => setActiveTab('market')}
                  >
                    <MarketIcon
                      color={activeTab === 'market' ? harvestTheme.onSoftMint : harvestTheme.muted}
                    />
                    <Text
                      style={[styles.navLabel, activeTab === 'market' && styles.navLabelActive]}
                    >
                      {copy.marketTab}
                    </Text>
                  </Pressable>

                  <Pressable
                    style={[styles.navItem, activeTab === 'bids' && styles.navItemActive]}
                    onPress={() => setActiveTab('bids')}
                  >
                    <View style={styles.navIconWrap}>
                      <BidsIcon
                        color={activeTab === 'bids' ? harvestTheme.onSoftMint : harvestTheme.muted}
                      />
                      {activeBids.length > 0 && (
                        <View style={styles.navBadge}>
                          <Text style={styles.navBadgeText}>{activeBids.length}</Text>
                        </View>
                      )}
                    </View>
                    <Text style={[styles.navLabel, activeTab === 'bids' && styles.navLabelActive]}>
                      {copy.offersTab}
                    </Text>
                  </Pressable>
                </View>
              </View>
            </>
          )}
        </SafeAreaView>
      )}

      {/* Modals & Bottom Sheets */}
      <SearchFiltersSheet
        visible={filtersVisible}
        initial={filters}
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
        onClose={() => setBidTargetLot(null)}
        onSubmit={handlePlaceBid}
      />
      <ReviewCounterofferSheet
        bid={counterTargetBid}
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
        visible={Boolean(gateLot)}
        transparent
        animationType="fade"
        onRequestClose={() => setGateLot(null)}
      >
        <View style={styles.gateBackdrop}>
          <View testID="market-verification-gate" style={styles.gateCard}>
            <Text style={styles.gateTitle}>{copy.verifyTitle}</Text>
            <Text style={styles.gateBody}>{copy.verifyBody}</Text>
            <Pressable style={styles.primaryCta} onPress={startBusinessVerification}>
              <Text style={styles.primaryCtaText}>{copy.start}</Text>
            </Pressable>
            <Pressable style={styles.secondaryCta} onPress={() => setGateLot(null)}>
              <Text style={styles.secondaryCtaText}>{copy.close}</Text>
            </Pressable>
          </View>
        </View>
      </Modal>

      {/* Bid Details & Top 1-2-3 Ranking Pop-Up */}
      <Modal
        visible={Boolean(selectedBidDetail)}
        transparent
        animationType="fade"
        onRequestClose={() => setSelectedBidDetail(null)}
      >
        {selectedBidDetail && (() => {
          const detailBadge = getBadgeProps(selectedBidDetail, copy);
          const effectiveRate = selectedBidDetail.counterPrice ?? selectedBidDetail.offerPrice;
          const detailTotal = effectiveRate * selectedBidDetail.quantityKg;
          const isDetailActive =
            selectedBidDetail.status === 'counteroffer' ||
            selectedBidDetail.status === 'awaiting' ||
            selectedBidDetail.status === 'top_bidder';
          const detailCountdown = isDetailActive
            ? formatCountdown(selectedBidDetail.expiresAtMs, nowMs)
            : null;
          const ranking = getTopBidRanking(selectedBidDetail, copy.you);
          return (
            <Pressable
              style={styles.gateBackdrop}
              onPress={() => setSelectedBidDetail(null)}
            >
              <Pressable
                style={styles.bidDetailModalCard}
                onPress={(e) => e.stopPropagation()}
              >
                <View style={styles.rowBetween}>
                  <View style={styles.flex1}>
                    <Text style={styles.gateTitle} numberOfLines={1}>
                      {selectedBidDetail.title}
                    </Text>
                    <Text style={styles.compactMeta}>
                      {selectedBidDetail.status === 'accepted'
                        ? selectedBidDetail.sellerContact?.name || selectedBidDetail.growerCode
                        : selectedBidDetail.growerCode}
                    </Text>
                  </View>
                  <Pressable onPress={() => setSelectedBidDetail(null)} hitSlop={8}>
                    <Text style={styles.notifCloseText}>✕</Text>
                  </Pressable>
                </View>

                <Image
                  source={selectedBidDetail.image}
                  style={styles.bidDetailBannerImg}
                  resizeMode="cover"
                />

                <View style={styles.rowBetween}>
                  <View style={[styles.badge, { backgroundColor: detailBadge.bg }]}>
                    <Text style={[styles.badgeText, { color: detailBadge.text }]}>
                      {detailBadge.label}
                    </Text>
                  </View>
                  {detailCountdown && (
                    <View style={styles.countdownPill}>
                      <Text style={[styles.countdownText, regularFont]}>
                        {detailCountdown} {copy.timeLeft}
                      </Text>
                    </View>
                  )}
                </View>

                <View style={styles.bidDetailSummaryBox}>
                  <View style={styles.flex1}>
                    <Text style={[styles.metricLabel, regularFont]}>{copy.yourRate}</Text>
                    <Text style={styles.metricValuePrimary}>
                      {formatPricePerKg(selectedBidDetail.offerPrice)}
                    </Text>
                  </View>
                  <View style={styles.flex1}>
                    <Text style={[styles.metricLabel, regularFont]}>{copy.qtyLabel}</Text>
                    <Text style={styles.metricValueDark}>
                      {formatWeight(selectedBidDetail.quantityKg)}
                    </Text>
                  </View>
                  <View style={styles.flex1}>
                    <Text style={[styles.metricLabel, regularFont]}>{copy.totalValue}</Text>
                    <Text style={styles.metricValuePrimary}>
                      {formatCurrency(detailTotal)}
                    </Text>
                  </View>
                </View>

                {/* Top 1-2-3 Bid Ranking */}
                <View style={styles.rankSection}>
                  <Text style={[styles.rankHeading, strongFont]}>{copy.topBidsRanking}</Text>
                  {ranking.map((entry) => (
                    <View
                      key={`${entry.rank}-${entry.bidder}`}
                      style={[
                        styles.rankRow,
                        entry.isYou && styles.rankRowYou,
                      ]}
                    >
                      <View
                        style={[
                          styles.rankBadge,
                          entry.rank === 1 ? styles.rankBadgeTop : styles.rankBadgeOther,
                        ]}
                      >
                        <Text
                          style={[
                            styles.rankBadgeText,
                            entry.rank === 1
                              ? styles.rankBadgeTextTop
                              : styles.rankBadgeTextOther,
                          ]}
                        >
                          #{entry.rank}
                        </Text>
                      </View>
                      <View style={styles.flex1}>
                        <Text style={[styles.rankBidderName, strongFont]}>
                          {entry.bidder}
                          {entry.rank === 1 ? ` · ${copy.topBid}` : ''}
                        </Text>
                        <Text style={styles.compactMeta}>{formatWeight(entry.qtyKg)}</Text>
                      </View>
                      <Text style={styles.rankRateText}>{formatPricePerKg(entry.rate)}</Text>
                    </View>
                  ))}
                </View>

                {/* Actions */}
                <View style={styles.bidDetailActions}>
                  {selectedBidDetail.status === 'counteroffer' && (
                    <Pressable
                      style={[styles.primaryCta, styles.flex1]}
                      onPress={() => {
                        const target = selectedBidDetail;
                        setSelectedBidDetail(null);
                        handleAcceptCounteroffer(target);
                      }}
                    >
                      <Text style={[styles.primaryCtaText, strongFont]}>
                        {copy.acceptBtn} {formatPricePerKg(effectiveRate)}
                      </Text>
                    </Pressable>
                  )}
                  {isDetailActive && (
                    <Pressable
                      style={[styles.secondaryCta, styles.flex1]}
                      onPress={() => {
                        const target = selectedBidDetail;
                        setSelectedBidDetail(null);
                        setWithdrawTargetBid(target);
                      }}
                    >
                      <Text style={[styles.secondaryCtaText, strongFont]}>{copy.withdrawBtn}</Text>
                    </Pressable>
                  )}
                  {selectedBidDetail.status === 'accepted' && (
                    <Pressable
                      style={[styles.primaryCta, styles.flex1]}
                      onPress={() => {
                        const target = selectedBidDetail;
                        setSelectedBidDetail(null);
                        setSelectedDeal(target);
                      }}
                    >
                      <Text style={[styles.primaryCtaText, strongFont]}>{copy.viewContact}</Text>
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
        onRequestClose={() => setSubscribePromptLot(null)}
      >
        <Pressable
          style={styles.gateBackdrop}
          onPress={() => setSubscribePromptLot(null)}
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
            <Pressable onPress={() => setSubscribePromptLot(null)} style={styles.cancelLinkBtn}>
              <Text style={[styles.cancelLinkText, strongFont]}>{copy.cancel}</Text>
            </Pressable>
          </Pressable>
        </Pressable>
      </Modal>

      {billingOpen && (
        <BillingFlow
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

      {/* Notifications Modal */}
      <Modal
        visible={notificationsOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setNotificationsOpen(false)}
      >
        <Pressable
          style={styles.gateBackdrop}
          onPress={() => setNotificationsOpen(false)}
        >
          <Pressable style={styles.notifCard} onPress={(e) => e.stopPropagation()}>
            <View style={styles.rowBetween}>
              <Text style={[styles.gateTitle, strongFont]}>{copy.notifications}</Text>
              <View style={styles.notifHeaderActions}>
                {unreadNotificationCount > 0 && (
                  <Pressable onPress={markAllNotificationsRead}>
                    <Text style={[styles.markReadText, strongFont]}>{copy.markRead}</Text>
                  </Pressable>
                )}
                <Pressable onPress={() => setNotificationsOpen(false)}>
                  <Text style={styles.notifCloseText}>✕</Text>
                </Pressable>
              </View>
            </View>
            <ScrollView style={styles.notifScroll} contentContainerStyle={styles.notifList}>
              {notifications.length === 0 ? (
                <Text style={[styles.mutedLine, regularFont]}>{copy.noNotifications}</Text>
              ) : (
                notifications.map((n) => (
                  <View
                    key={n.id}
                    style={[styles.notifItem, !n.read && styles.notifItemUnread]}
                  >
                    <View style={styles.rowBetween}>
                      <Text style={styles.notifItemTitle}>{n.title}</Text>
                      <Text style={styles.notifItemTime}>{n.time}</Text>
                    </View>
                    <Text style={styles.notifItemDetail}>{n.detail}</Text>
                  </View>
                ))
              )}
            </ScrollView>
          </Pressable>
        </Pressable>
      </Modal>

      {/* Gift Box Animation on OTP Verification */}
      <FirstBidReward
        visible={journey.showReward}
        locale={locale}
        onDismiss={dismissReward}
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
  brandRow: { flexDirection: 'row', alignItems: 'center', gap: 8, flex: 1, minWidth: 0 },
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
    width: 44,
    height: 44,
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
    width: 44,
    height: 44,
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
    gap: 16,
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
    width: 30,
    height: 30,
    borderRadius: 9,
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
    height: 48,
    borderRadius: 12,
    backgroundColor: harvestTheme.primaryContainer,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
  },
  primaryCtaText: {
    fontFamily: 'NotoSans600',
    fontSize: 15,
    color: '#ffffff',
  },
  secondaryCta: {
    height: 48,
    borderRadius: 12,
    backgroundColor: harvestTheme.neutralBg,
    borderWidth: 1,
    borderColor: harvestTheme.border,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
  },
  secondaryCtaText: {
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
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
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
    height: 46,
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
    flex: 1,
    fontFamily: 'NotoSans400',
    fontSize: 14,
    color: harvestTheme.text,
    ...(Platform.OS === 'web' ? { outlineStyle: 'none' as unknown as 'solid' } : {}),
  },
  filterBtn: {
    width: 46,
    height: 46,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: harvestTheme.border,
    backgroundColor: harvestTheme.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  feedGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'stretch',
    gap: 10,
  },
  produceCardHalf: {
    flexBasis: '47%',
    flexGrow: 1,
    maxWidth: '49.2%',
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
    padding: 10,
    gap: 6,
  },
  compactTitle: {
    fontFamily: 'Manrope700',
    fontSize: 13,
    color: harvestTheme.text,
    flex: 1,
  },
  compactMeta: {
    fontFamily: 'NotoSans400',
    fontSize: 11,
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
    fontSize: 11,
    color: harvestTheme.text,
  },
  compactBidBtn: {
    height: 34,
    borderRadius: 9,
    backgroundColor: harvestTheme.primaryContainer,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 2,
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
  compactActionStack: {
    gap: 6,
    marginTop: 2,
  },
  cancelLinkBtn: {
    alignItems: 'center',
    paddingVertical: 6,
  },
  cancelLinkText: {
    fontFamily: 'NotoSans600',
    fontSize: 13,
    color: harvestTheme.muted,
  },
  bidDetailModalCard: {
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
  bidDetailSummaryBox: {
    flexDirection: 'row',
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
    gap: 10,
    paddingTop: 2,
  },
  compactMetricGrid: {
    gap: 4,
    backgroundColor: harvestTheme.surfaceLow,
    borderRadius: 8,
    padding: 8,
  },
  notifCard: {
    width: '100%',
    maxWidth: 420,
    maxHeight: '75%',
    backgroundColor: harvestTheme.surface,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: harvestTheme.border,
    padding: 18,
    gap: 12,
  },
  notifHeaderActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  markReadText: {
    fontFamily: 'NotoSans600',
    fontSize: 12,
    color: harvestTheme.primary,
  },
  notifCloseText: {
    fontFamily: 'NotoSans600',
    fontSize: 16,
    color: harvestTheme.muted,
  },
  notifScroll: {
    maxHeight: 340,
  },
  notifList: {
    gap: 8,
  },
  notifItem: {
    borderRadius: 12,
    borderWidth: 1,
    borderColor: harvestTheme.border,
    backgroundColor: harvestTheme.surfaceLow,
    padding: 11,
    gap: 3,
  },
  notifItemUnread: {
    borderColor: harvestTheme.primary,
    backgroundColor: '#f0fdf4',
  },
  notifItemTitle: {
    fontFamily: 'Manrope700',
    fontSize: 13,
    color: harvestTheme.text,
  },
  notifItemTime: {
    fontFamily: 'NotoSans400',
    fontSize: 11,
    color: harvestTheme.muted,
  },
  notifItemDetail: {
    fontFamily: 'NotoSans400',
    fontSize: 12,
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
    marginTop: -16,
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  photoNavBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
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
    height: 38,
    borderRadius: 10,
    backgroundColor: harvestTheme.primaryContainer,
    paddingHorizontal: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  smallPrimaryBtnText: {
    fontFamily: 'NotoSans600',
    fontSize: 13,
    color: '#ffffff',
  },
  smallSecondaryBtn: {
    height: 38,
    borderRadius: 10,
    backgroundColor: harvestTheme.surface,
    borderWidth: 1,
    borderColor: harvestTheme.border,
    paddingHorizontal: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  smallSecondaryBtnText: {
    fontFamily: 'NotoSans600',
    fontSize: 13,
    color: harvestTheme.text,
  },
  pageTitle: {
    fontFamily: 'Manrope700',
    fontSize: 22,
    color: harvestTheme.text,
  },
  filterTabRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignSelf: 'flex-start',
    maxWidth: '100%',
    gap: 4,
    backgroundColor: harvestTheme.surfaceHigh,
    padding: 4,
    borderRadius: 20,
  },
  filterTab: {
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
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stackTitle: {
    fontFamily: 'Manrope700',
    fontSize: 17,
    color: harvestTheme.text,
  },
  stackRightSpacer: { width: 40 },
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
