import AsyncStorage from '@react-native-async-storage/async-storage';

const LISTINGS_KEY = 'swabhimaan.grower.listings.v1';
const BIDS_KEY = 'swabhimaan.grower.pending_bids.v1';
const BID_ACTIONS_KEY = 'swabhimaan.grower.pending_bid_actions.v1';
const GROWER_BID_STATUS_KEY = 'swabhimaan.grower.bid_statuses.v1';
const BUYER_BIDS_KEY = 'swabhimaan.buyer.bids.v1';
const VOUCHER_USED_KEY = 'swabhimaan.voucher.used.v1';

export const GROWER_URL = process.env.EXPO_PUBLIC_GROWER_URL ?? 'http://localhost:3000/';
export const GROWER_ORIGIN = (() => {
  try {
    return new URL(GROWER_URL).origin;
  } catch {
    return '';
  }
})();

export function isTrustedGrowerMessage(
  event: MessageEvent,
  expectedSource?: Window | null
): boolean {
  if (GROWER_ORIGIN && event.origin !== GROWER_ORIGIN) return false;
  if (expectedSource && event.source !== expectedSource) return false;
  return true;
}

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
  imageUrls?: string[];
  storageNote?: string;
  sellerName: string;
  sellerLocation: string;
  isOwnListing?: boolean;
  isOwnFarm?: boolean;
  listedForBids?: boolean;
}

export interface SyncedGrowerBidStatus {
  id: string;
  status: 'pending' | 'countered' | 'accepted' | 'rejected' | 'expired';
  counterPricePerKg?: number;
  expiresAtMs?: number;
}

export interface SyncedBuyerBid {
  id: string;
  listingId: string;
  offeredPricePerKg: number;
  requestedQtyKg: number;
  buyerName: string;
  buyerLocation: string;
  expiresAtMs?: number;
}

export interface SyncedBuyerBidAction {
  id: string;
  action: 'accept' | 'decline' | 'withdraw';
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
      (item) =>
        item.isOwnListing !== false &&
        item.isOwnFarm !== false &&
        item.listedForBids !== false &&
        item.status !== 'sold_out' &&
        item.availableStockKg > 0
    );
    await AsyncStorage.setItem(LISTINGS_KEY, JSON.stringify(activeOwn));
  } catch {
    // Ignore storage quota or serialization errors.
  }
}

export async function saveGrowerBidStatuses(bids: SyncedGrowerBidStatus[]): Promise<void> {
  try {
    await AsyncStorage.setItem(GROWER_BID_STATUS_KEY, JSON.stringify(bids));
  } catch {
    // Ignore storage errors.
  }
}

export async function loadGrowerBidStatuses(): Promise<SyncedGrowerBidStatus[]> {
  try {
    const raw = await AsyncStorage.getItem(GROWER_BID_STATUS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export async function saveBuyerBidsSnapshot<T>(bids: T[]): Promise<void> {
  try {
    await AsyncStorage.setItem(BUYER_BIDS_KEY, JSON.stringify(bids));
  } catch {
    // Ignore storage errors.
  }
}

export async function loadBuyerBidsSnapshot<T>(): Promise<T[]> {
  try {
    const raw = await AsyncStorage.getItem(BUYER_BIDS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as T[]) : [];
  } catch {
    return [];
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

export async function queueBuyerBidAction(entry: SyncedBuyerBidAction): Promise<void> {
  try {
    const existing = await loadPendingBuyerBidActions();
    const next = [entry, ...existing.filter((item) => item.id !== entry.id)];
    await AsyncStorage.setItem(BID_ACTIONS_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage errors.
  }
}

export async function loadPendingBuyerBidActions(): Promise<SyncedBuyerBidAction[]> {
  try {
    const raw = await AsyncStorage.getItem(BID_ACTIONS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export async function saveVoucherUsed(used: boolean): Promise<void> {
  try {
    await AsyncStorage.setItem(VOUCHER_USED_KEY, used ? '1' : '0');
  } catch {
    // Ignore storage errors.
  }
}

export async function loadVoucherUsed(): Promise<boolean> {
  try {
    return (await AsyncStorage.getItem(VOUCHER_USED_KEY)) === '1';
  } catch {
    return false;
  }
}

export async function clearPendingBuyerBidActions(ids: string[]): Promise<void> {
  if (ids.length === 0) return;
  try {
    const idSet = new Set(ids);
    const existing = await loadPendingBuyerBidActions();
    const remaining = existing.filter((item) => !idSet.has(item.id));
    await AsyncStorage.setItem(BID_ACTIONS_KEY, JSON.stringify(remaining));
  } catch {
    // Ignore storage errors.
  }
}
