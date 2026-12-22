import { Redirect, useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useMemo, useRef, useState } from 'react';
import {
  Image,
  Linking,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  useWindowDimensions,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { previewAuth } from '../../src/auth/service';
import { useAuthDraft } from '../../src/auth/state';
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
  BidsIcon,
  DashboardIcon,
  FilterIcon,
  MarketIcon,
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
  loadGrowerListings,
  queueBuyerBid,
  resolveGrowerImageUrl,
  type SyncedGrowerListing,
} from '../../src/market/grower-sync';
import { useMarketJourney } from '../../src/market/state';
import { OnboardingHeader } from '../../src/onboarding/OnboardingHeader';
import { useOnboardingPreferences } from '../../src/onboarding/preferences';
import { reviewVariant } from '../../src/profile/benefits';
import { ProfileExperience } from '../../src/profile/ProfileExperience';
import { FirstBidReward } from '../../src/rewards/FirstBidReward';
import { rewardCopy } from '../../src/rewards/reward-copy';
import { space } from '../../src/ui/tokens';

const BASE_DEAL_VALUE_OFFSET = 285000 - (28 * 1000 + 80.31 * 3200);
const fallbackImage = require('../../assets/market/stitch_tomatoes.png');

function mapSyncedListingToLot(item: SyncedGrowerListing, index: number): ProduceLot {
  const catLower = item.category.toLowerCase();
  const category: ProduceLot['category'] = catLower.includes('fruit')
    ? 'Fruits'
    : catLower.includes('grain')
      ? 'Grains'
      : 'Vegetables';
  const resolvedUrl = resolveGrowerImageUrl(item.imageUrl);
  return {
    id: `synced-${item.id}`,
    title: item.name,
    category,
    location: item.sellerLocation || 'Maharashtra',
    distanceKm: 35 + index * 12,
    askingRate: item.pricePerUnit,
    availableKg: item.availableStockKg,
    growerCode: `Grower #${item.lotCode || `G-${700 + index}`}`,
    image: resolvedUrl ? { uri: resolvedUrl } : fallbackImage,
    sellerContact: {
      name: item.sellerName || 'Verified Grower FPO',
      address: item.sellerLocation || 'APMC Market Yard',
      phone: '+91 98230 55110',
    },
    syncedListingId: item.id,
  };
}

function getBadgeProps(bid: BuyerBid): { label: string; bg: string; text: string } {
  switch (bid.status) {
    case 'counteroffer':
      return {
        label: `Counteroffer: ${formatPricePerKg(bid.counterPrice ?? bid.offerPrice)}`,
        bg: harvestTheme.coralBg,
        text: harvestTheme.coralText,
      };
    case 'top_bidder':
      return { label: 'Top Bidder', bg: harvestTheme.softMint, text: harvestTheme.onSoftMint };
    case 'accepted':
      return { label: 'Accepted', bg: harvestTheme.softMint, text: harvestTheme.onSoftMint };
    case 'declined':
      return { label: 'Declined', bg: harvestTheme.coralBg, text: harvestTheme.coralText };
    case 'awaiting':
    default:
      return { label: 'Awaiting Seller', bg: harvestTheme.neutralBg, text: harvestTheme.neutralText };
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
  const reward = rewardCopy[locale];
  const { width } = useWindowDimensions();
  const isWide = width >= 768;
  const isDesktop = width >= 1024;

  const [activeTab, setActiveTab] = useState<BuyerTab>('dashboard');
  const [showProfile, setShowProfile] = useState(false);
  const [selectedLot, setSelectedLot] = useState<ProduceLot | null>(null);
  const [selectedDeal, setSelectedDeal] = useState<BuyerBid | null>(null);
  const [bidTargetLot, setBidTargetLot] = useState<ProduceLot | null>(null);
  const [counterTargetBid, setCounterTargetBid] = useState<BuyerBid | null>(null);
  const [withdrawTargetBid, setWithdrawTargetBid] = useState<BuyerBid | null>(null);
  const [filtersVisible, setFiltersVisible] = useState(false);

  const [searchQuery, setSearchQuery] = useState('');
  const [filters, setFilters] = useState<FilterState>(defaultFilters);
  const [bidFilter, setBidFilter] = useState<BidFilterTab>('All');
  const [bids, setBids] = useState<BuyerBid[]>(initialBuyerBids);
  const [syncedLots, setSyncedLots] = useState<ProduceLot[]>([]);
  const [, setProfileOverlay] = useState(false);

  const profileTarget = useRef<View>(null);
  const dismissReward = useCallback(() => dispatch({ type: 'dismissReward' }), [dispatch]);

  useFocusEffect(
    useCallback(() => {
      dispatch({ type: 'cancel' });
      void loadGrowerListings().then((items) => {
        setSyncedLots(items.map(mapSyncedListingToLot));
      });
    }, [dispatch])
  );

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
      if (q && !lot.title.toLowerCase().includes(q) && !lot.location.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });

    return [...list].sort((a, b) => {
      if (filters.sortBy === 'nearest') return a.distanceKm - b.distanceKm;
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

  const visibleBids = useMemo(() => {
    if (bidFilter === 'All') return bids;
    if (bidFilter === 'Active') {
      return bids.filter(
        (b) => b.status === 'counteroffer' || b.status === 'awaiting' || b.status === 'top_bidder'
      );
    }
    if (bidFilter === 'Accepted') return bids.filter((b) => b.status === 'accepted');
    return bids.filter((b) => b.status === 'declined');
  }, [bids, bidFilter]);

  if (!previewAuth || !marketReady) return <Redirect href="/" />;
  if (role === 'grower') return <Redirect href="/grower" />;

  function handlePlaceBid(lot: ProduceLot, offerPrice: number, quantityKg: number) {
    const newBid: BuyerBid = {
      id: `bid-${Date.now()}`,
      lotId: lot.id,
      title: lot.title,
      location: lot.location,
      growerCode: lot.growerCode,
      image: lot.image,
      status: 'awaiting',
      offerPrice,
      quantityKg,
      sellerContact: lot.sellerContact,
      updatedAt: 'Just now',
    };
    setBids((prev) => [newBid, ...prev]);
    if (lot.syncedListingId) {
      void queueBuyerBid({
        id: newBid.id,
        listingId: lot.syncedListingId,
        offeredPricePerKg: offerPrice,
        requestedQtyKg: quantityKg,
        buyerName: 'Valley Grain Co.',
        buyerLocation: 'Delhi, DL',
      });
    }
    setBidTargetLot(null);
    setSelectedLot(null);
    setBidFilter('Active');
    setActiveTab('bids');
  }

  function handleAcceptCounteroffer(bid: BuyerBid) {
    const acceptedPrice = bid.counterPrice ?? bid.offerPrice;
    const updated: BuyerBid = {
      ...bid,
      status: 'accepted',
      offerPrice: acceptedPrice,
      counterPrice: undefined,
      updatedAt: 'Just now',
    };
    setBids((prev) => prev.map((item) => (item.id === bid.id ? updated : item)));
    setCounterTargetBid(null);
    setSelectedDeal(updated);
  }

  function handleDeclineCounteroffer(bid: BuyerBid) {
    setBids((prev) =>
      prev.map((item) =>
        item.id === bid.id ? { ...item, status: 'declined', updatedAt: 'Just now' } : item
      )
    );
    setCounterTargetBid(null);
  }

  function handleConfirmWithdraw(bid: BuyerBid) {
    setBids((prev) =>
      prev.map((item) =>
        item.id === bid.id ? { ...item, status: 'declined', updatedAt: 'Withdrawn' } : item
      )
    );
    setWithdrawTargetBid(null);
  }

  const recentDeal = acceptedDeals[0] ?? null;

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
            /* Stack Screen: Accepted Deal & Contact Unlocked */
            <>
              <View style={styles.topBar}>
                <View style={[styles.topInner, styles.stackInner]}>
                  <Pressable onPress={() => setSelectedDeal(null)} style={styles.backBtn} hitSlop={8}>
                    <BackArrowIcon color={harvestTheme.text} />
                  </Pressable>
                  <Text style={styles.stackTitle}>Deal Confirmed</Text>
                  <View style={styles.stackRightSpacer} />
                </View>
              </View>
              <ScrollView style={styles.flex1} contentContainerStyle={styles.stackScrollContent}>
                <View style={styles.narrowContainer}>
                  <View style={styles.unlockedBanner}>
                    <Text style={styles.unlockedBannerText}>Deal Accepted · Contact Unlocked</Text>
                  </View>

                  <View style={styles.card}>
                    <View style={styles.rowBetween}>
                      <Text style={styles.cardSectionTitle}>Deal Summary</Text>
                      <View style={[styles.badge, { backgroundColor: harvestTheme.softMint }]}>
                        <Text style={[styles.badgeText, { color: harvestTheme.onSoftMint }]}>
                          Confirmed
                        </Text>
                      </View>
                    </View>
                    <View style={styles.divider} />
                    <Text style={styles.dealProduceTitle}>{selectedDeal.title}</Text>
                    <Text style={styles.mutedLine}>
                      {formatWeight(selectedDeal.quantityKg)} @{' '}
                      {formatPricePerKg(selectedDeal.offerPrice)}
                    </Text>
                    <View style={styles.totalRow}>
                      <Text style={styles.totalRowLabel}>Total Deal Value</Text>
                      <Text style={styles.totalRowValue}>
                        {formatCurrency(selectedDeal.offerPrice * selectedDeal.quantityKg)}
                      </Text>
                    </View>
                  </View>

                  <View style={styles.card}>
                    <View style={styles.rowBetween}>
                      <Text style={styles.cardSectionTitle}>Unlocked Seller</Text>
                      <View style={[styles.badge, { backgroundColor: harvestTheme.softMint }]}>
                        <Text style={[styles.badgeText, { color: harvestTheme.onSoftMint }]}>
                          Verified
                        </Text>
                      </View>
                    </View>
                    <View style={styles.divider} />
                    <Text style={styles.sellerName}>{selectedDeal.sellerContact.name}</Text>
                    <Text style={styles.mutedLine}>{selectedDeal.sellerContact.address}</Text>
                    <Text style={styles.phoneText}>{selectedDeal.sellerContact.phone}</Text>
                  </View>
                </View>
              </ScrollView>

              <View style={styles.stickyBar}>
                <View style={styles.stickyInner}>
                  <Pressable
                    style={[styles.primaryCta, styles.flex1]}
                    onPress={() => {
                      const tel = selectedDeal.sellerContact.phone.replace(/\s+/g, '');
                      void Linking.openURL(`tel:${tel}`);
                    }}
                  >
                    <Text style={styles.primaryCtaText}>Call Seller</Text>
                  </Pressable>
                  <Pressable
                    style={[styles.secondaryCta, styles.flex1]}
                    onPress={() => {
                      const digits = selectedDeal.sellerContact.phone.replace(/\D/g, '');
                      void Linking.openURL(`https://wa.me/${digits}`);
                    }}
                  >
                    <Text style={styles.secondaryCtaText}>WhatsApp</Text>
                  </Pressable>
                </View>
              </View>
            </>
          ) : selectedLot ? (
            /* Stack Screen: Lot Details */
            <>
              <View style={styles.topBar}>
                <View style={[styles.topInner, styles.stackInner]}>
                  <Pressable onPress={() => setSelectedLot(null)} style={styles.backBtn} hitSlop={8}>
                    <BackArrowIcon color={harvestTheme.text} />
                  </Pressable>
                  <Text style={styles.stackTitle}>Lot Details</Text>
                  <View style={styles.stackRightSpacer} />
                </View>
              </View>
              <ScrollView style={styles.flex1} contentContainerStyle={styles.stackScrollContent}>
                <View style={styles.narrowContainer}>
                  <View style={styles.heroImageWrap}>
                    <Image
                      source={selectedLot.image}
                      style={styles.lotHeroImage}
                      resizeMode="cover"
                    />
                  </View>

                  <View style={styles.lotHeader}>
                    <Text style={styles.lotHeroTitle}>{selectedLot.title}</Text>
                    <Text style={styles.lotHeroLocation}>{selectedLot.location}</Text>
                  </View>

                  <View style={styles.statGridRow}>
                    <View style={[styles.card, styles.flex1, styles.statCard]}>
                      <Text style={styles.statLabel}>Asking Rate</Text>
                      <Text style={styles.statValuePrimary}>
                        {formatPricePerKg(selectedLot.askingRate)}
                      </Text>
                    </View>
                    <View style={[styles.card, styles.flex1, styles.statCard]}>
                      <Text style={styles.statLabel}>Available Stock</Text>
                      <Text style={styles.statValue}>{formatWeight(selectedLot.availableKg)}</Text>
                    </View>
                  </View>

                  <View style={styles.card}>
                    <View style={styles.rowBetween}>
                      <Text style={styles.sellerName}>{selectedLot.growerCode}</Text>
                      <View style={[styles.badge, { backgroundColor: harvestTheme.softMint }]}>
                        <Text style={[styles.badgeText, { color: harvestTheme.onSoftMint }]}>
                          Verified Grower
                        </Text>
                      </View>
                    </View>
                    <Text style={styles.privacyNote}>
                      Identity protected until bid acceptance
                    </Text>
                  </View>
                </View>
              </ScrollView>

              <View style={styles.stickyBar}>
                <View style={styles.stickyInner}>
                  <View style={styles.stickyPriceWrap}>
                    <Text style={styles.stickyPriceLabel}>Asking Rate</Text>
                    <Text style={styles.stickyPriceValue}>
                      {formatPricePerKg(selectedLot.askingRate)}
                    </Text>
                  </View>
                  <Pressable
                    style={[styles.primaryCta, styles.stickyBtn]}
                    onPress={() => setBidTargetLot(selectedLot)}
                  >
                    <Text style={styles.primaryCtaText}>Place Bid</Text>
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
                  <Pressable
                    style={styles.brandRow}
                    onPress={() => setActiveTab('dashboard')}
                  >
                    <View style={styles.brandIconBadge}>
                      <SproutIcon color={harvestTheme.primary} size={18} />
                    </View>
                    <Text style={styles.brandTitle}>Valley Grain Co.</Text>
                    <View style={styles.rolePill}>
                      <Text style={styles.rolePillText}>Buyer</Text>
                    </View>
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

              {/* Main Content */}
              <ScrollView
                style={styles.flex1}
                contentContainerStyle={styles.mainScrollContent}
                keyboardShouldPersistTaps="handled"
              >
                <View style={styles.mainContainer}>
                  {activeTab === 'dashboard' && (
                    <>
                      {/* KPI Grid (4 columns on website, 2x2 on phone) */}
                      <View style={styles.kpiGrid}>
                        <View style={[styles.kpiCard, isWide && styles.kpiCardWide]}>
                          <Text style={styles.kpiLabel}>Active Bids</Text>
                          <Text style={styles.kpiValue}>{activeBids.length}</Text>
                        </View>
                        <View style={[styles.kpiCard, isWide && styles.kpiCardWide]}>
                          <Text style={styles.kpiLabel}>Accepted Deals</Text>
                          <Text style={styles.kpiValue}>{acceptedDeals.length}</Text>
                        </View>
                        <View style={[styles.kpiCard, isWide && styles.kpiCardWide]}>
                          <Text style={styles.kpiLabel}>Purchase Volume</Text>
                          <Text style={styles.kpiValue}>{formatWeight(purchaseVolumeKg)}</Text>
                        </View>
                        <View style={[styles.kpiCard, isWide && styles.kpiCardWide]}>
                          <Text style={styles.kpiLabel}>Deal Value</Text>
                          <Text style={styles.kpiValue}>{formatCurrency(dealValue)}</Text>
                        </View>
                      </View>

                      {/* Primary CTA */}
                      <Pressable
                        style={styles.primaryCta}
                        onPress={() => setActiveTab('market')}
                      >
                        <Text style={styles.primaryCtaText}>Browse Marketplace</Text>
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
                          <Text style={styles.alertBannerText}>
                            {counterofferCount} counteroffer awaiting your response →
                          </Text>
                        </Pressable>
                      )}

                      {/* Recent Deal Card */}
                      {recentDeal && (
                        <View style={styles.recentSection}>
                          <Text style={styles.sectionHeading}>Recent Deal</Text>
                          <Pressable
                            style={styles.card}
                            onPress={() => setSelectedDeal(recentDeal)}
                          >
                            <View style={styles.recentDealRow}>
                              <Image
                                source={recentDeal.image}
                                style={styles.recentDealThumb}
                                resizeMode="cover"
                              />
                              <View style={styles.flex1}>
                                <View style={styles.rowBetween}>
                                  <Text style={styles.dealProduceTitle} numberOfLines={1}>
                                    {recentDeal.title}
                                  </Text>
                                  <View
                                    style={[styles.badge, { backgroundColor: harvestTheme.softMint }]}
                                  >
                                    <Text
                                      style={[styles.badgeText, { color: harvestTheme.onSoftMint }]}
                                    >
                                      Accepted
                                    </Text>
                                  </View>
                                </View>
                                <Text style={styles.mutedLine}>
                                  {formatWeight(recentDeal.quantityKg)} @{' '}
                                  {formatPricePerKg(recentDeal.offerPrice)}
                                </Text>
                              </View>
                            </View>
                            <View style={styles.divider} />
                            <View style={styles.rowBetween}>
                              <Text style={styles.cardSectionTitle}>Total</Text>
                              <Text style={styles.dealAmount}>
                                {formatCurrency(recentDeal.offerPrice * recentDeal.quantityKg)}
                              </Text>
                            </View>
                          </Pressable>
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
                            style={styles.searchInput}
                            placeholder="Search produce..."
                            placeholderTextColor={harvestTheme.muted}
                            value={searchQuery}
                            onChangeText={setSearchQuery}
                          />
                        </View>
                        <Pressable
                          style={styles.filterBtn}
                          onPress={() => setFiltersVisible(true)}
                          accessibilityLabel="Search and Filters"
                        >
                          <FilterIcon color={harvestTheme.primary} />
                        </Pressable>
                      </View>

                      {/* Produce Feed (multi-column on website, 1-column on phone) */}
                      <View style={[styles.feedGrid, isWide && styles.feedGridWide]}>
                        {filteredLots.map((lot) => (
                          <Pressable
                            key={lot.id}
                            style={[
                              styles.produceCard,
                              isDesktop
                                ? styles.produceCardThird
                                : isWide
                                  ? styles.produceCardHalf
                                  : undefined,
                            ]}
                            onPress={() => setSelectedLot(lot)}
                          >
                            <View style={styles.produceImageWrap}>
                              <Image
                                source={lot.image}
                                style={styles.produceImage}
                                resizeMode="cover"
                              />
                            </View>
                            <View style={styles.produceBody}>
                              <View style={styles.rowBetween}>
                                <View style={styles.flex1}>
                                  <Text style={styles.produceTitle} numberOfLines={1}>
                                    {lot.title}
                                  </Text>
                                  <Text style={styles.produceLocation}>{lot.location}</Text>
                                </View>
                                <Text style={styles.producePrice}>
                                  {formatPricePerKg(lot.askingRate)}
                                </Text>
                              </View>
                              <View style={styles.produceFooter}>
                                <Text style={styles.stockText}>
                                  {formatWeight(lot.availableKg)}
                                </Text>
                                <Pressable
                                  style={styles.smallPrimaryBtn}
                                  onPress={(e) => {
                                    e.stopPropagation();
                                    setBidTargetLot(lot);
                                  }}
                                >
                                  <Text style={styles.smallPrimaryBtnText}>Place Bid</Text>
                                </Pressable>
                              </View>
                            </View>
                          </Pressable>
                        ))}
                      </View>
                    </>
                  )}

                  {activeTab === 'bids' && (
                    <>
                      <View style={styles.rowBetween}>
                        <Text style={styles.pageTitle}>My Bids</Text>
                        <View style={[styles.badge, { backgroundColor: harvestTheme.surfaceHigh }]}>
                          <Text style={[styles.badgeText, { color: harvestTheme.muted }]}>
                            {activeBids.length} Active
                          </Text>
                        </View>
                      </View>

                      {/* Segmented Filter Tabs */}
                      <View style={styles.filterTabRow}>
                        {(['All', 'Active', 'Accepted', 'Declined'] as BidFilterTab[]).map((tab) => {
                          const active = bidFilter === tab;
                          return (
                            <Pressable
                              key={tab}
                              onPress={() => setBidFilter(tab)}
                              style={[styles.filterTab, active && styles.filterTabActive]}
                            >
                              <Text
                                style={[styles.filterTabText, active && styles.filterTabTextActive]}
                              >
                                {tab}
                              </Text>
                            </Pressable>
                          );
                        })}
                      </View>

                      {/* Bid Cards (2-column on website, 1-column on phone) */}
                      <View style={[styles.feedGrid, isWide && styles.feedGridWide]}>
                        {visibleBids.map((bid) => {
                          const badge = getBadgeProps(bid);
                          const effectivePrice = bid.counterPrice ?? bid.offerPrice;
                          const total = effectivePrice * bid.quantityKg;
                          return (
                            <View
                              key={bid.id}
                              style={[styles.card, isWide && styles.produceCardHalf]}
                            >
                              <View style={styles.bidHeaderRow}>
                                <Image
                                  source={bid.image}
                                  style={styles.bidThumb}
                                  resizeMode="cover"
                                />
                                <View style={styles.bidMeta}>
                                  <Text style={styles.produceTitle} numberOfLines={1}>
                                    {bid.title}
                                  </Text>
                                  <Text style={styles.produceLocation}>
                                    {bid.status === 'accepted'
                                      ? bid.sellerContact.name
                                      : bid.growerCode}
                                  </Text>
                                  <View
                                    style={[
                                      styles.badge,
                                      styles.selfStart,
                                      styles.badgeMt,
                                      { backgroundColor: badge.bg },
                                    ]}
                                  >
                                    <Text style={[styles.badgeText, { color: badge.text }]}>
                                      {badge.label}
                                    </Text>
                                  </View>
                                </View>
                              </View>

                              <View style={styles.divider} />

                              <View style={styles.rowBetween}>
                                <Text style={styles.mutedLine}>
                                  {formatWeight(bid.quantityKg)} @ {formatPricePerKg(bid.offerPrice)}
                                </Text>
                                <Text style={styles.dealAmount}>Total: {formatCurrency(total)}</Text>
                              </View>

                              {(bid.status === 'counteroffer' ||
                                bid.status === 'awaiting' ||
                                bid.status === 'top_bidder' ||
                                bid.status === 'accepted') && (
                                <View style={styles.bidActionRow}>
                                  {bid.status === 'counteroffer' && (
                                    <Pressable
                                      style={[styles.smallPrimaryBtn, styles.flex1]}
                                      onPress={() => setCounterTargetBid(bid)}
                                    >
                                      <Text style={styles.smallPrimaryBtnText}>
                                        Review Counteroffer
                                      </Text>
                                    </Pressable>
                                  )}
                                  {(bid.status === 'counteroffer' ||
                                    bid.status === 'awaiting' ||
                                    bid.status === 'top_bidder') && (
                                    <Pressable
                                      style={[
                                        styles.smallSecondaryBtn,
                                        bid.status !== 'counteroffer' && styles.flex1,
                                      ]}
                                      onPress={() => setWithdrawTargetBid(bid)}
                                    >
                                      <Text style={styles.smallSecondaryBtnText}>Withdraw</Text>
                                    </Pressable>
                                  )}
                                  {bid.status === 'accepted' && (
                                    <Pressable
                                      style={[styles.smallPrimaryBtn, styles.flex1]}
                                      onPress={() => setSelectedDeal(bid)}
                                    >
                                      <Text style={styles.smallPrimaryBtnText}>View Deal</Text>
                                    </Pressable>
                                  )}
                                </View>
                              )}
                            </View>
                          );
                        })}
                      </View>
                    </>
                  )}
                </View>
              </ScrollView>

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
                      Dashboard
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
                      Market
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
                      My Bids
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
        onClose={() => setFiltersVisible(false)}
        onApply={setFilters}
      />
      <PlaceBidSheet
        lot={bidTargetLot}
        onClose={() => setBidTargetLot(null)}
        onSubmit={handlePlaceBid}
      />
      <ReviewCounterofferSheet
        bid={counterTargetBid}
        onClose={() => setCounterTargetBid(null)}
        onAccept={handleAcceptCounteroffer}
        onDecline={handleDeclineCounteroffer}
      />
      <WithdrawBidDialog
        bid={withdrawTargetBid}
        onCancel={() => setWithdrawTargetBid(null)}
        onConfirm={handleConfirmWithdraw}
      />

      {/* Gift Box Animation on OTP Verification */}
      <FirstBidReward
        visible={journey.showReward}
        locale={locale}
        onDismiss={dismissReward}
        profileTarget={profileTarget}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: harvestTheme.bg },
  flex1: { flex: 1 },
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
  brandRow: { flexDirection: 'row', alignItems: 'center', gap: 10, flexShrink: 1 },
  brandIconBadge: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: harvestTheme.softMint,
    alignItems: 'center',
    justifyContent: 'center',
  },
  brandTitle: {
    fontFamily: 'Manrope700',
    fontSize: 17,
    color: harvestTheme.text,
    flexShrink: 1,
  },
  rolePill: {
    backgroundColor: harvestTheme.softMint,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  rolePillText: {
    fontFamily: 'NotoSans600',
    fontSize: 11,
    color: harvestTheme.onSoftMint,
  },
  profileIconBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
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
    padding: 16,
    gap: 6,
    shadowColor: '#142b22',
    shadowOpacity: 0.04,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 1 },
    elevation: 1,
  },
  kpiCardWide: {
    flexBasis: '23%',
  },
  kpiLabel: {
    fontFamily: 'NotoSans600',
    fontSize: 12,
    color: harvestTheme.muted,
  },
  kpiValue: {
    fontFamily: 'Manrope700',
    fontSize: 22,
    color: harvestTheme.text,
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
    gap: 14,
  },
  feedGridWide: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'stretch',
  },
  produceCard: {
    backgroundColor: harvestTheme.surface,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: harvestTheme.border,
    overflow: 'hidden',
    shadowColor: '#142b22',
    shadowOpacity: 0.04,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 1 },
    elevation: 1,
  },
  produceCardHalf: {
    flexBasis: '48.5%',
    flexGrow: 1,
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
  },
  produceImage: {
    width: '100%',
    height: '100%',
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
    gap: 4,
    backgroundColor: harvestTheme.surfaceHigh,
    padding: 4,
    borderRadius: 12,
  },
  filterTab: {
    flex: 1,
    paddingVertical: 8,
    paddingHorizontal: 10,
    borderRadius: 9,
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
    width: 68,
    height: 68,
    borderRadius: 10,
    backgroundColor: harvestTheme.surfaceContainer,
  },
  bidMeta: { flex: 1, gap: 2 },
  bidActionRow: {
    flexDirection: 'row',
    gap: 8,
    paddingTop: 2,
  },
  backBtn: {
    width: 40,
    height: 40,
    borderRadius: 10,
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
    fontSize: 11,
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
});
