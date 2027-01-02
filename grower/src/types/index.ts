export type UserRole = 'seller' | 'buyer';

export type SellerTab = 'dashboard' | 'stock' | 'bids' | 'account';
export type BuyerTab = 'marketplace' | 'my-bids' | 'account';

export type ListingStatus = 'active' | 'paused';
export type BidStatus = 'pending' | 'countered' | 'accepted' | 'rejected' | 'expired';
export type OrderStatus = 'active' | 'completed';

export interface AppNotification {
  id: string;
  kind: 'accepted' | 'rejected' | 'countered' | 'withdrawn' | 'expired';
  title: string;
  detail: string;
  timestamp: string;
  read: boolean;
  type: 'bid' | 'counteroffer' | 'deal';
  /** The bid the event is about. */
  entityId?: string;
  destination: 'bids';
  workspace: 'grower';
  /** When it happened, in milliseconds. */
  at: number;
}

export interface ProduceListing {
  id: string;
  lotCode: string;
  name: string;
  category: string;
  grade: string;
  pricePerUnit: number;
  unit: string;
  availableStockKg: number;
  pendingStockUpdate?: {
    availableStockKg: number;
    pricePerUnit: number;
    soldSinceQueuedKg?: number;
  };
  status: ListingStatus;
  imageUrl: string;
  imageUrls?: string[];
  storageNote?: string;
  sellerName: string;
  sellerLocation: string;
  sellerPhone: string;
  isOwnFarm: boolean;
  listedForBids?: boolean;
  /** Private local note for the latest deliberate unlist; excluded by market projection. */
  lastUnlistReason?: string;
  harvestDate: string;
}

export interface BidRecord {
  id: string;
  bidCode: string;
  listingId: string;
  produceName: string;
  grade: string;
  imageUrls?: string[];
  buyerName: string;
  buyerLocation: string;
  buyerPhone: string;
  buyerVerified: boolean;
  sellerName: string;
  sellerLocation: string;
  sellerPhone: string;
  timestamp: string;
  expiresIn?: string;
  expiresAtMs?: number;
  requestedQtyKg: number;
  unit: string;
  offeredPricePerKg: number;
  /** When the server received it; settles ties between equal rates. */
  createdAtMs?: number;
  listedPricePerKg: number;
  counterPricePerKg?: number;
  status: BidStatus;
  rejectionReason?: string;
  originRole: 'incoming' | 'buyer-placed';
}

export interface OrderRecord {
  id: string;
  orderCode: string;
  bidId?: string;
  listingId: string;
  produceName: string;
  grade: string;
  imageUrls?: string[];
  buyerName: string;
  buyerLocation: string;
  buyerPhone: string;
  sellerName: string;
  sellerLocation: string;
  sellerPhone: string;
  confirmedQtyKg: number;
  unit: string;
  acceptedPricePerKg: number;
  totalValue: number;
  status: OrderStatus;
  acceptedDate: string;
  paymentNote: string;
  deliveryNote: string;
  rolePerspective: 'seller' | 'buyer' | 'both';
}

export interface FarmProfile {
  farmName: string;
  initials: string;
  ownerName: string;
  location: string;
  phone: string;
  email: string;
  acreage: string;
  storageCapacity: string;
  gstin: string;
  kycStatus: 'Verified' | 'Pending';
  bankName: string;
  accountMasked: string;
  ifsc: string;
  upiId: string;
  notificationsEnabled: boolean;
  whatsappAlerts: boolean;
  language: 'English' | 'हिन्दी';
}

export interface AppState {
  role: UserRole;
  listings: ProduceListing[];
  bids: BidRecord[];
  orders: OrderRecord[];
  profile: FarmProfile;
  historicalVolumeKg: number;
  historicalDealValue: number;
}
