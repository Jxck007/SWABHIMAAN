import type { ImageSourcePropType } from 'react-native';

export type ProduceCategory = 'All' | 'Fruits' | 'Vegetables' | 'Grains';
export type SortOption = 'price_asc' | 'price_desc' | 'stock_desc';
export type TradeUnit = 'kg' | 'box';
export type BuyerTab = 'dashboard' | 'market' | 'bids';
export type BidFilterTab = 'All' | 'Active' | 'Accepted' | 'Withdrawn' | 'Closed';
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
  askingRate: number;
  availableKg: number;
  unit?: TradeUnit;
  growerCode: string;
  sellerVerified?: boolean;
  image: ImageSourcePropType | { uri: string };
  images?: (ImageSourcePropType | { uri: string })[];
  sellerContact?: SellerContact;
  syncedListingId?: string;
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
  bridgeListingId?: string;
  acceptedRate?: number;
  confirmedAtMs?: number;
  historicalDemoContact?: boolean;
  submissionStatus?: 'pending'|'confirmed'|'rejected';
  pendingAction?: {id:string; action:'accept'|'decline'|'withdraw'};
  updatedAt: string;
  expiresAtMs?: number;
}

export interface FilterState {
  category: ProduceCategory;
  unit: 'all' | TradeUnit;
  minPrice: string;
  maxPrice: string;
  minQuantity: string;
  sortBy: SortOption;
}

export const defaultFilters: FilterState = {
  category: 'All',
  unit: 'all',
  minPrice: '',
  maxPrice: '',
  minQuantity: '',
  sortBy: 'price_asc',
};

export const harvestTheme = {
  primary: '#005b3f',
  primaryContainer: '#087653',
  bg: '#edfdf3',
  surface: '#ffffff',
  surfaceLow: '#e7f7ed',
  surfaceContainer: '#e2f2e8',
  surfaceHigh: '#dcece2',
  border: '#dcece2',
  borderSubtle: '#bec9c1',
  divider: '#dcece2',
  text: '#111e18',
  muted: '#3e4943',
  outline: '#6e7a72',
  softMint: '#a8f2d1',
  onSoftMint: '#277156',
  tabPill: '#a8f2d1',
  tabPillSoft: '#e7f7ed',
  amberBg: '#fef3c7',
  amberText: '#92400e',
  coralBg: '#ffdad6',
  coralText: '#93000a',
  neutralBg: '#d4e7dd',
  neutralText: '#3a4a43',
} as const;

export function formatPricePerKg(price: number, unit: TradeUnit = 'kg'): string {
  const rounded = Math.round(price);
  return `₹${rounded}/${unit}`;
}

export function formatCurrency(amount: number): string {
  const rounded = Math.round(amount);
  return `₹${rounded.toLocaleString('en-IN')}`;
}

export function formatWeight(qty: number, unit: TradeUnit = 'kg'): string {
  const label = unit === 'box' ? (qty === 1 ? 'box' : 'boxes') : 'kg';
  return `${Math.round(qty).toLocaleString('en-IN')} ${label}`;
}

export const initialProduceLots: ProduceLot[] = [
  {
    id: 'lot-tomatoes',
    title: 'Fresh Nashik Tomatoes',
    category: 'Vegetables',
    askingRate: 28,
    availableKg: 1500,
    growerCode: 'Grower #G-402',
    sellerVerified: false,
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
    image: require('../../assets/market/basmati_paddy.jpg'),
  },
];

export const initialBuyerBids: BuyerBid[] = [
  {
    id: 'bid-1',
    lotId: 'lot-tomatoes',
    title: 'Fresh Nashik Tomatoes',
    growerCode: 'Grower #G-402',
    image: require('../../assets/market/stitch_tomatoes.png'),
    status: 'counteroffer',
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
    offerPrice: 96,
    quantityKg: 800,
    updatedAt: '4h ago',
    expiresAtMs: Date.now() + 8 * 3600 * 1000,
  },
  {
    id: 'bid-4',
    lotId: 'lot-tomatoes',
    title: 'Fresh Nashik Tomatoes',
    location: 'Nashik, MH',
    growerCode: 'Grower #G-402',
    image: require('../../assets/market/stitch_tomatoes.png'),
    status: 'accepted',
    historicalDemoContact: true,
    offerPrice: 28,
    quantityKg: 1000,
    sellerContact: {
      name: 'Green Valley Farms',
      address: 'Plot 14, Nashik APMC, MH',
      phone: '+91 98230 11223',
    },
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
    historicalDemoContact: true,
    offerPrice: 80,
    quantityKg: 3200,
    sellerContact: {
      name: 'Haryana Grain Producers',
      address: 'Bay 9, New Anaj Mandi, Karnal, HR',
      phone: '+91 98120 55219',
    },
    updatedAt: '2d ago',
  },
];
