import type { ImageSourcePropType } from 'react-native';
import type { ThemeColors } from '../ui/tokens';

import type { ProduceCategory } from './category';
import type { TopOffer } from './top-offers';
export type { ProduceCategory } from './category';
export type SortOption = 'relevance' | 'price_asc' | 'price_desc' | 'stock_desc';
export type TradeUnit = 'kg' | 'box';
export type BuyerTab = 'dashboard' | 'market' | 'saved' | 'bids';
export type BidFilterTab = 'All' | 'Active' | 'Accepted' | 'Withdrawn';
export type BidStatus =
  | 'counteroffer'
  | 'awaiting'
  | 'top_bidder'
  | 'accepted'
  | 'declined'
  | 'withdrawn'
  | 'expired';

export interface SellerContact {
  name: string;
  address: string;
  phone?: string;
}

export interface ProduceLot {
  id: string;
  title: string;
  category: Exclude<ProduceCategory, 'All'>;
  location?: string;
  grade?: string;
  variety?: string;
  harvestDate?: string;
  quality?: string;
  /** Not collected by the grower form yet; shown only when a listing carries them. */
  packaging?: string;
  fulfilment?: string;
  listedUpdatedAt?: string;
  askingRate: number;
  availableKg: number;
  unit?: TradeUnit;
  growerCode: string;
  sellerVerified?: boolean;
  /** The only thing a buyer may see about a grower before a deal. */
  sellerRating?: { score: number; deals: number };
  image: ImageSourcePropType | { uri: string };
  images?: (ImageSourcePropType | { uri: string })[];
  sellerContact?: SellerContact;
  syncedListingId?: string;
  /** Highest offers from other buyers; undefined when the app cannot know. */
  topOffers?: TopOffer[];
  topOffersSample?: boolean;
}

export interface BuyerBid {
  id: string;
  lotId: string;
  title: string;
  location?: string;
  growerCode: string;
  image: ImageSourcePropType | { uri: string };
  images?: (ImageSourcePropType | { uri: string })[];
  status: BidStatus;
  offerPrice: number;
  counterPrice?: number;
  quantityKg: number;
  unit?: TradeUnit;
  sellerContact?: SellerContact;
  /** No contact or entitlement is released without an explicit provider confirmation. */
  contactConfirmed?: boolean;
  sellerVerified?: boolean;
  confirmationSource?: 'local' | 'bridge' | 'server';
  closedForStock?: boolean;
  pendingOperation?: 'submission' | 'accept' | 'decline' | 'withdraw';
  updatedAt: string;
  withdrawalReason?: string;
  expiresAtMs?: number;
}

export interface FilterState {
  category: ProduceCategory;
  unit: TradeUnit | 'all';
  minPrice: string;
  maxPrice: string;
  minQuantity: string;
  sortBy: SortOption;
  /** Variety and grade belong to the one crop that is open. */
  varieties: string[];
  grades: string[];
  verifiedOnly: boolean;
  /** 0 means any rating. */
  minRating: number;
}

export const defaultFilters: FilterState = {
  category: 'All',
  unit: 'all',
  minPrice: '',
  maxPrice: '',
  minQuantity: '',
  sortBy: 'price_asc',
  varieties: [],
  grades: [],
  verifiedOnly: false,
  minRating: 0,
};

export const getHarvestTheme = (colors: ThemeColors) => ({
  primary: colors.primary,
  primaryContainer: colors.primary,
  bg: colors.canvas,
  surface: colors.surface,
  surfaceLow: colors.primarySoft,
  surfaceContainer: colors.primarySoft,
  surfaceHigh: colors.border,
  border: colors.border,
  borderSubtle: colors.controlBorder,
  divider: colors.border,
  text: colors.text,
  muted: colors.secondary,
  outline: colors.controlBorder,
  softMint: colors.primarySoft,
  onSoftMint: colors.primary,
  tabPill: colors.primarySoft,
  tabPillSoft: colors.primarySoft,
  amberBg: colors.pendingSurface,
  amberText: colors.pendingText,
  coralBg: colors.dangerSoft,
  coralText: colors.danger,
  neutralBg: colors.border,
  neutralText: colors.secondary,
});

export function formatPricePerKg(price: number, unit: TradeUnit = 'kg'): string {
  const rounded = Math.round(price);
  return `₹${rounded}/${unit}`;
}

export function formatCurrency(amount: number): string {
  const rounded = Math.round(amount);
  return `₹${rounded.toLocaleString('en-IN')}`;
}

export function formatWeight(qty: number, unit: TradeUnit = 'kg'): string {
  const label = unit === 'box' ? 'box' : 'kg';
  return `${Math.round(qty).toLocaleString('en-IN')} ${label}`;
}

/** Made-up offers for the bundled demo lots only, always labelled as sample. */
const withSampleOffers = (lot: ProduceLot): ProduceLot => ({ ...lot, topOffersSample: true, topOffers: [[1, 4, 4.6], [2, 8, 4.4], [4, 2, 4.1]].map(([below, steps, score], i) => ({
  id: `sample-${lot.id}-${i}`, rate: Math.max(1, lot.askingRate - below!), quantityKg: Math.min(lot.availableKg, steps! * (lot.unit === 'box' ? 5 : 50)), rating: { score: score!, deals: 0 } })) });

const sampleLots: ProduceLot[] = [
  {
    id: 'lot-tomatoes',
    title: 'Fresh Nashik Tomatoes',
    category: 'Vegetables',
    askingRate: 28,
    availableKg: 1500,
    growerCode: 'Grower #G-402',
    sellerVerified: false,
    sellerRating: { score: 4.6, deals: 38 },
    image: require('../../assets/market/stitch_tomatoes.png'),
    images: [
      require('../../assets/market/stitch_tomatoes.png'),
      require('../../assets/market/tomato.webp'),
    ],
  },
  {
    id: 'lot-mangoes',
    title: 'Golden Alphonso Mangoes',
    category: 'Fruits',
    askingRate: 120,
    availableKg: 800,
    growerCode: 'Grower #G-118',
    sellerVerified: false,
    sellerRating: { score: 4.8, deals: 52 },
    image: require('../../assets/market/stitch_mangoes.png'),
    images: [
      require('../../assets/market/stitch_mangoes.png'),
      require('../../assets/market/alphonso_mangoes.jpg'),
    ],
  },
  {
    id: 'lot-apples',
    title: 'Crisp Shimla Apples',
    category: 'Fruits',
    askingRate: 95,
    availableKg: 1200,
    growerCode: 'Grower #G-205',
    sellerVerified: false,
    sellerRating: { score: 4.3, deals: 21 },
    image: require('../../assets/market/stitch_apples.png'),
    images: [
      require('../../assets/market/stitch_apples.png'),
      require('../../assets/market/shimla_apples.jpg'),
    ],
  },
  {
    id: 'lot-onions',
    title: 'Red Onions',
    category: 'Vegetables',
    askingRate: 24,
    availableKg: 2400,
    growerCode: 'Grower #G-319',
    sellerVerified: false,
    sellerRating: { score: 4.5, deals: 64 },
    image: require('../../assets/market/red_onions.jpg'),
    images: [
      require('../../assets/market/red_onions.jpg'),
      require('../../assets/market/onion.webp'),
    ],
  },
  {
    id: 'lot-basmati',
    title: 'Basmati Paddy',
    category: 'Grains',
    askingRate: 42,
    availableKg: 3200,
    growerCode: 'Grower #G-514',
    sellerVerified: false,
    sellerRating: { score: 4.7, deals: 17 },
    image: require('../../assets/market/basmati_paddy.jpg'),
  },
];
export const initialProduceLots: ProduceLot[] = sampleLots.map(withSampleOffers);

export const initialBuyerBids: BuyerBid[] = [
  {
    id: 'bid-1',
    lotId: 'lot-tomatoes',
    title: 'Fresh Nashik Tomatoes',
    growerCode: 'Grower #G-402',
    image: require('../../assets/market/stitch_tomatoes.png'),
    status: 'counteroffer',
    confirmationSource: 'local',
    offerPrice: 27,
    counterPrice: 28,
    quantityKg: 1000,
    updatedAt: '10m ago',
    expiresAtMs: Date.now() + 11 * 3600 * 1000 + 50 * 60 * 1000,
  },
  {
    id: 'bid-2',
    lotId: 'lot-mangoes',
    title: 'Golden Alphonso Mangoes',
    growerCode: 'Grower #G-118',
    image: require('../../assets/market/stitch_mangoes.png'),
    images: [
      require('../../assets/market/stitch_mangoes.png'),
      require('../../assets/market/alphonso_mangoes.jpg'),
    ],
    status: 'awaiting',
    confirmationSource: 'local',
    offerPrice: 118,
    quantityKg: 500,
    updatedAt: '2h ago',
    expiresAtMs: Date.now() + 10 * 3600 * 1000,
  },
  {
    id: 'bid-3',
    lotId: 'lot-apples',
    title: 'Crisp Shimla Apples',
    growerCode: 'Grower #G-205',
    image: require('../../assets/market/stitch_apples.png'),
    status: 'awaiting',
    confirmationSource: 'local',
    offerPrice: 96,
    quantityKg: 800,
    updatedAt: '4h ago',
    expiresAtMs: Date.now() + 8 * 3600 * 1000,
  },
  {
    id: 'bid-4',
    lotId: 'lot-onions',
    title: 'Red Onions',
    location: 'Nashik, MH',
    growerCode: 'Grower #G-319',
    image: require('../../assets/market/red_onions.jpg'),
    status: 'accepted',
    offerPrice: 24,
    quantityKg: 1200,
    confirmationSource: 'local',
    updatedAt: 'Yesterday',
  },
  {
    id: 'bid-5',
    lotId: 'lot-basmati',
    title: 'Basmati Paddy',
    location: 'Karnal, HR',
    growerCode: 'Grower #G-514',
    image: require('../../assets/market/basmati_paddy.jpg'),
    status: 'accepted',
    offerPrice: 80,
    quantityKg: 3200,
    confirmationSource: 'local',
    updatedAt: '2d ago',
  },
];
