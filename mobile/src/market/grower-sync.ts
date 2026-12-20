import AsyncStorage from '@react-native-async-storage/async-storage';

const LISTINGS_KEY = 'swabhimaan.grower.listings.v1';
const BIDS_KEY = 'swabhimaan.grower.pending_bids.v1';

export const GROWER_URL = process.env.EXPO_PUBLIC_GROWER_URL ?? 'http://localhost:3000/';

export interface SyncedGrowerListing {
  id: string;
  lotCode: string;
  name: string;
  category: string;
  grade: string;
  pricePerUnit: number;
  unit: string;
  availableStockKg: number;
  status: 'active' | 'low_stock' | 'sold_out';
  imageUrl: string;
  storageNote?: string;
  sellerName: string;
  sellerLocation: string;
  isOwnListing?: boolean;
}

export interface SyncedBuyerBid {
  id: string;
  listingId: string;
  offeredPricePerKg: number;
  requestedQtyKg: number;
  buyerName: string;
  buyerLocation: string;
}

export function resolveGrowerImageUrl(imageUrl: string): string {
  if (!imageUrl) return '';
  if (/^https?:\/\//i.test(imageUrl) || imageUrl.startsWith('data:')) return imageUrl;
  const origin = GROWER_URL.replace(/\/$/, '');
  return `${origin}${imageUrl.startsWith('/') ? '' : '/'}${imageUrl}`;
}

export async function saveGrowerListings(listings: SyncedGrowerListing[]): Promise<void> {
  try {
    const activeOwn = listings.filter(
      (item) => item.isOwnListing !== false && item.status !== 'sold_out' && item.availableStockKg > 0
    );
    await AsyncStorage.setItem(LISTINGS_KEY, JSON.stringify(activeOwn));
  } catch {
    // Ignore storage quota or serialization errors.
  }
}

export async function loadGrowerListings(): Promise<SyncedGrowerListing[]> {
  try {
    const raw = await AsyncStorage.getItem(LISTINGS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export async function queueBuyerBid(bid: SyncedBuyerBid): Promise<void> {
  try {
    const existing = await loadPendingBuyerBids();
    const next = [bid, ...existing.filter((item) => item.id !== bid.id)];
    await AsyncStorage.setItem(BIDS_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage errors.
  }
}

export async function loadPendingBuyerBids(): Promise<SyncedBuyerBid[]> {
  try {
    const raw = await AsyncStorage.getItem(BIDS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export async function clearPendingBuyerBids(ids: string[]): Promise<void> {
  if (ids.length === 0) return;
  try {
    const idSet = new Set(ids);
    const existing = await loadPendingBuyerBids();
    const remaining = existing.filter((item) => !idSet.has(item.id));
    await AsyncStorage.setItem(BIDS_KEY, JSON.stringify(remaining));
  } catch {
    // Ignore storage errors.
  }
}
