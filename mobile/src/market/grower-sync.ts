import { topOffersByListing, type TopOffer } from './top-offers';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { splitMarketPhotoRows, restoreMarketPhotoRows } from './market-photo-session';

const LISTINGS_KEY = 'swabhimaan.grower.listings.v1';
const BIDS_KEY = 'swabhimaan.grower.pending_bids.v1';
const BID_ACTIONS_KEY = 'swabhimaan.grower.pending_bid_actions.v1';
const GROWER_BID_STATUS_KEY = 'swabhimaan.grower.bid_statuses.v1';
const BUYER_BIDS_KEY = 'swabhimaan.buyer.bids.v1';
const VOUCHER_USED_KEY = 'swabhimaan.voucher.used.v1';

export const GROWER_URL =
  process.env.EXPO_PUBLIC_GROWER_URL ||
  process.env.EXPO_PUBLIC_SWABHIMAAN_GROWER_URL ||
  'http://localhost:3000/';
export const API_BASE_URL = (process.env.EXPO_PUBLIC_API_URL ?? '').replace(/\/$/, '');
export const isAuthoritativeSyncConfigured = API_BASE_URL.length > 0;
export function getGrowerOrigin(): string {
  try {
    const base = typeof window !== 'undefined' && window.location?.origin && window.location.origin !== 'null'
      ? window.location.origin
      : undefined;
    return new URL(GROWER_URL, base).origin;
  } catch {
    return '';
  }
}
export function resolveGrowerEntryUrl(locale: string, theme: 'light' | 'dark' = 'light'): string {
  try {
    const base = typeof window !== 'undefined' && window.location?.origin && window.location.origin !== 'null'
      ? window.location.origin
      : undefined;
    const url = new URL(GROWER_URL, base);
    url.searchParams.set('locale', locale);
    url.searchParams.set('theme', theme);
    // The app draws the header, the search and the bottom bar around this page.
    url.searchParams.set('shell', '1');
    return url.toString();
  } catch {
    return GROWER_URL;
  }
}
export const GROWER_ORIGIN = getGrowerOrigin();

export function isTrustedGrowerMessage(
  event: MessageEvent,
  expectedSource?: Window | null
): boolean {
  const origin = getGrowerOrigin();
  if (!origin || event.origin !== origin || !expectedSource || event.source !== expectedSource) return false;
  return true;
}

export interface SyncedGrowerListing {
  id: string;
  lotCode: string;
  name: string;
  category: string;
  grade: string;
  harvestDate?: string;
  pricePerUnit: number;
  unit: string;
  availableStockKg: number;
  unlockedStockKg?: number;
  status: 'active' | 'low_stock' | 'sold_out';
  imageUrl: string;
  imageUrls?: string[];
  storageNote?: string;
  sellerName?: string;
  sellerLocation?: string;
  isOwnListing?: boolean;
  isOwnFarm?: boolean;
  listedForBids?: boolean;
}

export interface SyncedGrowerBidStatus {
  id: string;
  status: 'pending' | 'countered' | 'accepted' | 'rejected' | 'withdrawn' | 'expired';
  counterPricePerKg?: number;
  expiresAtMs?: number;
  /** Closed because another accepted offer took the stock. */
  closedForStock?: boolean;
}

export interface SyncedBuyerBid {
  id: string;
  listingId: string;
  offeredPricePerKg: number;
  requestedQtyKg: number;
  unit?: 'kg' | 'box';
  buyerName: string;
  buyerLocation: string;
  expiresAtMs?: number;
}

export interface SyncedBuyerBidAction {
  id: string;
  action: 'accept' | 'decline' | 'withdraw';
  reason?: string;
  expectedRate?: number;
  requestedQtyKg?: number;
  unit?: 'kg' | 'box';
}

export function resolveGrowerImageUrl(imageUrl: string): string {
  if (typeof imageUrl!=='string'||!imageUrl) return '';
  // Accept only raster data; reject unbounded inline strings and arbitrary schemes.
  if(imageUrl.startsWith('data:'))return imageUrl.length<=1_500_000 &&
    /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/]+={0,2}$/.test(imageUrl)?imageUrl:'';
  if(/^https?:\/\//i.test(imageUrl)){
    try{const origin=getGrowerOrigin();return origin&&new URL(imageUrl,origin).origin===origin?imageUrl:'';}catch{return '';}
  }
  // Preserve existing same-origin bundled assets under the Grower dashboard path.
  if(!/^\/?src\/assets\/[A-Za-z0-9_./-]+$/.test(imageUrl)||imageUrl.includes('..'))return '';
  const root=GROWER_URL.replace(/\/$/, '');
  return `${root}${imageUrl.startsWith('/')?'':'/'}${imageUrl}`;
}

export function publicListingProjection(listings: SyncedGrowerListing[]): SyncedGrowerListing[] {
  return listings.filter(item => item && typeof item.id === 'string' && typeof item.name === 'string' && typeof item.category === 'string' &&
    Number.isSafeInteger(item.pricePerUnit) && item.pricePerUnit >= 1 &&
    Number.isSafeInteger(item.availableStockKg) && item.availableStockKg > 0 &&
    (item.unit === 'kg' || item.unit === 'Kg' || item.unit === 'box' || item.unit === 'Box') &&
    item.isOwnListing !== false && item.isOwnFarm !== false && item.listedForBids !== false &&
    item.status !== 'sold_out' && readyStock(item) > 0
  ).map(item => ({
    id: item.id, lotCode: typeof item.lotCode === 'string' ? item.lotCode : '',
    name: item.name, category: item.category, grade: typeof item.grade === 'string' ? item.grade : '',
    harvestDate: typeof item.harvestDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(item.harvestDate) ? item.harvestDate : undefined,
    pricePerUnit: item.pricePerUnit, unit: item.unit, availableStockKg: item.availableStockKg,
    unlockedStockKg: readyStock(item), status: item.status,
    imageUrl: typeof item.imageUrl === 'string' ? item.imageUrl : '',
    imageUrls: Array.isArray(item.imageUrls) ? item.imageUrls.filter(url => typeof url === 'string').slice(0, 3) : [],
  }));
}

export function readyStock(item: SyncedGrowerListing): number {
  if (Number.isSafeInteger(item.unlockedStockKg)) return Math.max(0, Math.min(item.availableStockKg, item.unlockedStockKg!));
  return Math.max(0, item.availableStockKg);
}

export function publicBidStatusProjection(bids: SyncedGrowerBidStatus[]): SyncedGrowerBidStatus[] {
  return bids.filter(bid => bid && typeof bid.id === 'string' &&
    ['pending','countered','accepted','rejected','withdrawn','expired'].includes(bid.status)
  ).map(bid => ({
    id: bid.id, status: bid.status,
    counterPricePerKg: Number.isSafeInteger(bid.counterPricePerKg) && bid.counterPricePerKg! > 0 ? bid.counterPricePerKg : undefined,
    expiresAtMs: Number.isFinite(bid.expiresAtMs) ? bid.expiresAtMs : undefined,
    ...(bid.closedForStock === true ? { closedForStock: true } : {}),
  }));
}

const tabPhotoMode=()=>typeof document!=='undefined'&&typeof window!=='undefined';
async function saveMarketPhotoRows<T>(key:string,rows:T[]):Promise<void>{
 if(!tabPhotoMode()){await AsyncStorage.setItem(key,JSON.stringify(rows));return;}
 const {metadata,photos}=splitMarketPhotoRows(rows);
 await AsyncStorage.setItem(key,JSON.stringify(metadata));
 try{window.sessionStorage.setItem(key+'.photo-session',JSON.stringify(photos));}catch{/* Session storage may be unavailable; never persist the photo durably instead. */}
}
async function loadMarketPhotoRows<T>(key:string):Promise<T[]>{
 const raw=await AsyncStorage.getItem(key);if(!raw)return [];
 const parsed=JSON.parse(raw);if(!Array.isArray(parsed))return [];
 if(!tabPhotoMode())return parsed;
 const {metadata}=splitMarketPhotoRows(parsed);
 if(JSON.stringify(metadata)!==raw)await AsyncStorage.setItem(key,JSON.stringify(metadata));
 try{return restoreMarketPhotoRows(metadata,JSON.parse(window.sessionStorage.getItem(key+'.photo-session')??'null'));}catch{return metadata;}
}
export async function saveGrowerListings(listings: SyncedGrowerListing[]): Promise<void> {
  try { await saveMarketPhotoRows(LISTINGS_KEY, publicListingProjection(listings)); }
  catch { /* unavailable local cache */ }
}

export async function saveGrowerBidStatuses(bids: SyncedGrowerBidStatus[]): Promise<void> {
  try {
    await AsyncStorage.setItem(GROWER_BID_STATUS_KEY, JSON.stringify(publicBidStatusProjection(bids)));
  } catch {
    // Ignore storage errors.
  }
}

export async function loadGrowerBidStatuses(): Promise<SyncedGrowerBidStatus[]> {
  try {
    const raw = await AsyncStorage.getItem(GROWER_BID_STATUS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? publicBidStatusProjection(parsed) : [];
  } catch {
    return [];
  }
}

export async function saveBuyerBidsSnapshot<T>(bids: T[]): Promise<void> {
  try {
    await saveMarketPhotoRows(BUYER_BIDS_KEY, bids);
  } catch {
    // Ignore storage errors.
  }
}

export async function loadBuyerBidsSnapshot<T>(): Promise<T[]> {
  try {
    return await loadMarketPhotoRows<T>(BUYER_BIDS_KEY);
  } catch {
    return [];
  }
}

export async function loadGrowerListings(): Promise<SyncedGrowerListing[]> {
  try {
    return publicListingProjection(await loadMarketPhotoRows<SyncedGrowerListing>(LISTINGS_KEY));
  } catch {
    return [];
  }
}

export async function queueBuyerBid(bid: SyncedBuyerBid): Promise<boolean> {
  try {
    const existing = await loadPendingBuyerBids();
    const next = [bid, ...existing.filter((item) => item.id !== bid.id)];
    await AsyncStorage.setItem(BIDS_KEY, JSON.stringify(next));
    return true;
  } catch { return false; }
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

export async function queueBuyerBidAction(entry: SyncedBuyerBidAction): Promise<boolean> {
  try {
    const existing = await loadPendingBuyerBidActions();
    const next = [entry, ...existing.filter((item) => item.id !== entry.id)];
    await AsyncStorage.setItem(BID_ACTIONS_KEY, JSON.stringify(next));
    return true;
  } catch { return false; }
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

export interface AuthoritativeSyncSnapshot {
  version: number;
  serverTimeMs: number;
  listings: SyncedGrowerListing[];
  bids: SyncedGrowerBidStatus[];
  topOffers: Record<string, TopOffer[]>;
}

function apiHeaders(extra?: Record<string, string>): Record<string, string> {
  const token = process.env.EXPO_PUBLIC_SWABHIMAAN_API_TOKEN;
  return {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...(extra ?? {}),
  };
}

let lastSyncFailure: 'offline' | 'forbidden' | null = null;
/** Why the last server refresh failed, if it did. */
export const syncFailure = () => lastSyncFailure;

export async function fetchAuthoritativeSync(
  signal?: AbortSignal
): Promise<AuthoritativeSyncSnapshot | null> {
  if (!isAuthoritativeSyncConfigured) return null;
  try {
    const res = await fetch(`${API_BASE_URL}/api/sync`, {
      method: 'GET',
      headers: apiHeaders(),
      signal,
    });
    lastSyncFailure = res.ok ? null : res.status === 401 || res.status === 403 ? 'forbidden' : 'offline';
    if (!res.ok) return null;
    const data = (await res.json()) as Partial<AuthoritativeSyncSnapshot>;
    if (!Array.isArray(data.listings) || !Array.isArray(data.bids)) return null;
    return {
      version: typeof data.version === 'number' ? data.version : 0,
      serverTimeMs: typeof data.serverTimeMs === 'number' ? data.serverTimeMs : Date.now(),
      listings: publicListingProjection(data.listings),
      bids: publicBidStatusProjection(data.bids),
      topOffers: topOffersByListing(data.bids),
    };
  } catch {
    lastSyncFailure = 'offline';
    return null;
  }
}

export async function submitBidToServer(
  bid: SyncedBuyerBid,
  signal?: AbortSignal
): Promise<{ ok: true; bidId: string } | { ok: false; status: number; error: string }> {
  if (!isAuthoritativeSyncConfigured) {
    return { ok: false, status: 0, error: 'Authoritative sync API not configured.' };
  }
  try {
    const res = await fetch(`${API_BASE_URL}/api/bids`, {
      method: 'POST',
      headers: apiHeaders({ 'Idempotency-Key': bid.id }),
      body: JSON.stringify(bid),
      signal,
    });
    const body = (await res.json().catch(() => ({}))) as { bid?: { id?: string; status?: string }; error?: string };
    if (!res.ok) {
      return { ok: false, status: res.status, error: body.error ?? 'Bid rejected by server.' };
    }
    if (body.bid?.id !== bid.id || body.bid.status !== 'pending') return { ok: false, status: 0, error: 'Bid confirmation unavailable.' };
    return { ok: true, bidId: body.bid.id };
  } catch {
    return { ok: false, status: 0, error: 'Network unavailable while submitting bid.' };
  }
}

export async function submitBidActionToServer(
  entry: SyncedBuyerBidAction,
  signal?: AbortSignal
): Promise<{ ok: true; acceptedRate?: number } | { ok: false; status: number; error: string }> {
  if (!isAuthoritativeSyncConfigured) {
    return { ok: false, status: 0, error: 'Authoritative sync API not configured.' };
  }
  try {
    const res = await fetch(`${API_BASE_URL}/api/bids/${encodeURIComponent(entry.id)}/action`, {
      method: 'POST',
      headers: apiHeaders(),
      body: JSON.stringify({ action: entry.action, reason: entry.reason, expectedRate: entry.expectedRate, requestedQtyKg: entry.requestedQtyKg, unit: entry.unit }),
      signal,
    });
    const body = (await res.json().catch(() => ({}))) as { bid?: { id?: string; status?: string; counterPricePerKg?: number }; error?: string };
    if (!res.ok) {
      return { ok: false, status: res.status, error: body.error ?? 'Action rejected by server.' };
    }
    const expectedStatus = entry.action === 'accept' ? 'accepted' : entry.action === 'withdraw' ? 'withdrawn' : 'rejected';
    if (body.bid?.id !== entry.id || body.bid.status !== expectedStatus) return { ok: false, status: 0, error: 'Action confirmation unavailable.' };
    return { ok: true, acceptedRate: body.bid.counterPricePerKg };
  } catch {
    return { ok: false, status: 0, error: 'Network unavailable while updating bid.' };
  }
}
