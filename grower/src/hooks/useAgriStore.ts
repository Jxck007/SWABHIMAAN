import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { INITIAL_STATE, INITIAL_LISTINGS } from '../data/seedData';
import { projectMarketSnapshot } from '../domain/marketSnapshot';
import { reviewProducePhotosSessionOnly } from '../domain/producePhotos';
import { splitProducePhotoState, restoreProducePhotoState } from '../domain/producePhotoSession';
import {
  canTransitionBidStatus,
  closeOffersThatNoLongerFit,
  matchesExpectedBidTerms,
  type ExpectedBidTerms,
  validateBidQuantity,
  validateExactStockQuantity,
  validateWholeRate,
  TWELVE_HOURS_MS,
} from '../domain/bidDomain';
import type {
  AppNotification,
  AppState,
  BidRecord,
  FarmProfile,
  OrderRecord,
  ProduceListing,
  UserRole,
} from '../types';

const STORAGE_KEY = 'agriconnect_state_v1';
const PHOTO_SESSION_KEY = STORAGE_KEY + '_photo_session';
function withSessionPhotos(state:AppState):AppState {
 // Only known, matching seeded inventory can regain bundled example photos.
 // An owner-created listing with no available photo remains honestly empty.
 const seeded=state.listings.map(row=>{
  if(row.imageUrl)return row;
  const seed=INITIAL_LISTINGS.find(s=>s.id===row.id&&s.name===row.name&&s.category===row.category);
  if(!seed)return row;
  return {...row,imageUrl:seed.imageUrl,imageUrls:row.imageUrls?.length?row.imageUrls:seed.imageUrls};
 });
 const fallback={...state,listings:seeded};
 if(!reviewProducePhotosSessionOnly)return fallback;
 try{return restoreProducePhotoState(fallback, JSON.parse(window.sessionStorage.getItem(PHOTO_SESSION_KEY)??'null'));}catch{return fallback;}
}
const API_BASE_URL = (
  (import.meta as unknown as { env?: Record<string, string | undefined> }).env?.VITE_API_URL ?? ''
).replace(/\/$/, '');

function parseBridgeEventData(data: unknown): Record<string, unknown> | null {
  if (!data) return null;
  if (typeof data === 'object') return data as Record<string, unknown>;
  if (typeof data === 'string') {
    try {
      const parsed = JSON.parse(data);
      return parsed && typeof parsed === 'object' ? (parsed as Record<string, unknown>) : null;
    } catch {
      return null;
    }
  }
  return null;
}

const PARENT_ORIGIN = (() => {
  try {
    return typeof document !== 'undefined' && document.referrer
      ? new URL(document.referrer).origin
      : '*';
  } catch {
    return '*';
  }
})();

export function isTrustedHostEvent(event: MessageEvent): boolean {
  if (typeof window === 'undefined') return false;
  if (window.parent !== window) {
    return event.source === window.parent && PARENT_ORIGIN !== '*' && event.origin === PARENT_ORIGIN;
  }
  const hasNativeBridge = Boolean(
    (window as unknown as { ReactNativeWebView?: { postMessage?: unknown } }).ReactNativeWebView
      ?.postMessage
  );
  if (hasNativeBridge && (!event.source || event.source === window)) {
    return true;
  }
  return event.source === window;
}

export function postToHost(payload: Record<string, unknown>) {
  if (typeof window === 'undefined') return;
  if (window.parent !== window && PARENT_ORIGIN !== '*') {
    window.parent.postMessage(payload, PARENT_ORIGIN);
  }
  const rnBridge = (
    window as unknown as { ReactNativeWebView?: { postMessage?: (msg: string) => void } }
  ).ReactNativeWebView;
  if (rnBridge?.postMessage) {
    rnBridge.postMessage(JSON.stringify(payload));
  }
}

function ensureBidExpiry(bids: BidRecord[]): BidRecord[] {
  const now = Date.now();
  return bids.map((b, i) => {
    if ((b.status === 'pending' || b.status === 'countered') && !b.expiresAtMs) {
      return { ...b, expiresAtMs: now + TWELVE_HOURS_MS - i * 45 * 60 * 1000 };
    }
    return b;
  });
}

const NOTIFICATIONS_KEY = 'swabhimaan.grower.notifications.v1';
const notificationTypes = { accepted: 'deal', countered: 'counteroffer', rejected: 'bid', withdrawn: 'bid', expired: 'bid' } as const;
const route = (kind: AppNotification['kind'], entityId?: string, at = 0) => ({ type: notificationTypes[kind], entityId, destination: 'bids' as const, workspace: 'grower' as const, at });

/** Read and deleted rows stay that way after a restart. */
function makeInitialNotifications(): AppNotification[] {
  try {
    const saved = JSON.parse(window.localStorage.getItem(NOTIFICATIONS_KEY) ?? 'null');
    if (Array.isArray(saved)) {
      return saved.filter(item => typeof item?.id === 'string' && typeof item?.read === 'boolean' && item.kind in notificationTypes)
        .slice(0, 100).map(item => ({ ...route(item.kind, item.entityId, item.at ?? 0), ...item }));
    }
  } catch {
    // An unreadable cache falls back to the starting rows.
  }
  return [
    {
      id: 'notif-seed-2',
      kind: 'countered',
      ...route('countered'),
      title: 'Counteroffer Active',
      detail: 'Fresh Nashik Tomatoes · Waiting on buyer response.',
      timestamp: '2h ago',
      read: false,
    },
    {
      id: 'notif-seed-1',
      kind: 'accepted',
      ...route('accepted'),
      title: 'Deal Accepted',
      detail: 'Fresh Nashik Tomatoes · 500 kg @ ₹28/kg accepted.',
      timestamp: 'Yesterday',
      read: true,
    },
  ];
}

function loadInitialState(): AppState {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...INITIAL_STATE, bids: ensureBidExpiry(INITIAL_STATE.bids) };
    const parsed = JSON.parse(raw) as Partial<AppState>;
    if (!parsed || !Array.isArray(parsed.listings) || !Array.isArray(parsed.bids)) {
      return { ...INITIAL_STATE, bids: ensureBidExpiry(INITIAL_STATE.bids) };
    }
    return withSessionPhotos({
      role: parsed.role === 'buyer' ? 'buyer' : 'seller',
      listings: parsed.listings,
      bids: ensureBidExpiry(parsed.bids),
      orders: Array.isArray(parsed.orders) ? parsed.orders : INITIAL_STATE.orders,
      profile: { ...INITIAL_STATE.profile, ...(parsed.profile ?? {}) },
      historicalVolumeKg:
        typeof parsed.historicalVolumeKg === 'number'
          ? parsed.historicalVolumeKg
          : INITIAL_STATE.historicalVolumeKg,
      historicalDealValue:
        typeof parsed.historicalDealValue === 'number'
          ? parsed.historicalDealValue
          : INITIAL_STATE.historicalDealValue,
    });
  } catch {
    return INITIAL_STATE;
  }
}

export interface AddProduceInput {
  name: string;
  category: string;
  grade: string;
  pricePerUnit: number;
  unit: string;
  availableStockKg: number;
  imageUrl: string;
  imageUrls?: string[];
  storageNote?: string;
}

export interface PlaceBuyerBidInput {
  listingId: string;
  requestedQtyKg: number;
  offeredPricePerKg: number;
}

export function useAgriStore() {
  const [state, setState] = useState<AppState>(loadInitialState);
  const [notifications, setNotifications] = useState<AppNotification[]>(makeInitialNotifications);
  const pendingHostActions = useRef(new Map<string, {action:'accept'|'decline'|'withdraw';terms?:ExpectedBidTerms}>());

  const pushNotification = useCallback(
    (kind: AppNotification['kind'], title: string, detail: string, entityId?: string) => {
      setNotifications((prev) => [
        {
          id: `notif-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          kind,
          ...route(kind, entityId, Date.now()),
          title,
          detail,
          timestamp: 'Just now',
          read: false,
        },
        ...prev,
      ]);
    },
    []
  );

  useEffect(() => {
    try {
      window.localStorage.setItem(NOTIFICATIONS_KEY, JSON.stringify(notifications.slice(0, 100)));
    } catch {
      // Storage is full or blocked: the list still works for this visit.
    }
  }, [notifications]);

  const markNotificationRead = useCallback((id: string) => {
    setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, read: true } : n)));
  }, []);
  const deleteNotification = useCallback((id: string) => {
    setNotifications((prev) => prev.filter((n) => n.id !== id));
  }, []);
  const restoreNotification = useCallback((item: AppNotification, index: number) => {
    setNotifications((prev) => prev.some((n) => n.id === item.id) ? prev : [...prev.slice(0, index), item, ...prev.slice(index)]);
  }, []);

  const markNotificationsRead = useCallback(() => {
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
  }, []);

  useEffect(() => {
    const timer = window.setInterval(() => {
      const now = Date.now();
      setState((prev) => {
        const expiredBids = prev.bids.filter(
          (b) =>
            (b.status === 'pending' || b.status === 'countered') &&
            typeof b.expiresAtMs === 'number' &&
            b.expiresAtMs <= now
        );
        if (expiredBids.length === 0) return prev;
        const expiredIds = new Set(expiredBids.map((b) => b.id));
        const updatedBids = prev.bids.map((b) =>
          expiredIds.has(b.id) ? { ...b, status: 'expired' as const } : b
        );
        const updatedListings = prev.listings.map((item) => {
          if (!expiredBids.some((b) => b.listingId === item.id)) return item;
          const stillHasLiveBid = updatedBids.some(
            (b) =>
              b.listingId === item.id && (b.status === 'pending' || b.status === 'countered')
          );
          if (stillHasLiveBid || !item.pendingStockUpdate) return item;
          return {
            ...item,
            availableStockKg: Math.max(
              0,
              item.pendingStockUpdate.availableStockKg -
                (item.pendingStockUpdate.soldSinceQueuedKg ?? 0)
            ),
            pricePerUnit: item.pendingStockUpdate.pricePerUnit,
            pendingStockUpdate: undefined,
          };
        });
        for (const eb of expiredBids) {
          pushNotification(
            'expired',
            'Bid Expired',
            `${eb.produceName} · ${eb.requestedQtyKg} ${eb.unit} 12h timer ended.`,
            eb.id
          );
        }
        return { ...prev, bids: updatedBids, listings: updatedListings };
      });
    }, 5000);
    return () => window.clearInterval(timer);
  }, [pushNotification]);

  useEffect(() => {
    try {
      if(reviewProducePhotosSessionOnly){
        const {metadata,photos}=splitProducePhotoState(state);
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(metadata));
        try{window.sessionStorage.setItem(PHOTO_SESSION_KEY,JSON.stringify(photos));}catch{window.sessionStorage.removeItem(PHOTO_SESSION_KEY);}
      } else window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore quota errors in restricted browsing contexts
    }
    postToHost({
      type: 'agriconnect:sync',
      ...projectMarketSnapshot(state.listings, state.bids),
    });
  }, [state]);

  useEffect(() => {
    if (!API_BASE_URL) return;
    let active = true;
    const pull = async () => {
      try {
        const res = await fetch(`${API_BASE_URL}/api/sync`);
        if (!active || !res.ok) return;
        const snap = (await res.json()) as {
          listings?: ProduceListing[];
          bids?: BidRecord[];
          orders?: OrderRecord[];
        };
        if (Array.isArray(snap.listings) && Array.isArray(snap.bids)) {
          setState((prev) => ({
            ...prev,
            listings: snap.listings!,
            bids: ensureBidExpiry(snap.bids!),
            orders: Array.isArray(snap.orders) ? snap.orders : prev.orders,
          }));
        }
      } catch {
        // Keep local snapshot when sync API is unreachable.
      }
    };
    void pull();
    const id = window.setInterval(() => {
      void pull();
    }, 8000);
    return () => {
      active = false;
      window.clearInterval(id);
    };
  }, []);

  useEffect(() => {
    const onMessage = (event: Event) => {
      const msgEvent = event as MessageEvent;
      if (!isTrustedHostEvent(msgEvent)) return;
      const payload = parseBridgeEventData(msgEvent.data);
      if (payload?.type !== 'agriconnect:buyer-bids') return;
      const incoming = payload.bids as Array<{
        id: string;
        listingId: string;
        offeredPricePerKg: number;
        requestedQtyKg: number;
        buyerName: string;
        buyerLocation: string;
        expiresAtMs?: number;
        unit?: string;
      }>;
      if (!Array.isArray(incoming) || incoming.length === 0) return;
      const acceptedIds: string[] = [];
      const rejectedIds: string[] = [];
      setState((prev) => {
        const existingIds = new Set(prev.bids.map((b) => b.id));
        const newBids: BidRecord[] = [];
        for (const item of incoming) {
          if (!item?.id || typeof item.id !== 'string' || typeof item.listingId !== 'string') {
            continue;
          }
          if (existingIds.has(item.id)) {
            acceptedIds.push(item.id);
            continue;
          }
          const listing = prev.listings.find((l) => l.id === item.listingId);
          if (!listing || listing.availableStockKg <= 0 || (item.unit !== undefined && item.unit !== listing.unit) ||
              (item.expiresAtMs !== undefined && (!Number.isFinite(item.expiresAtMs) || item.expiresAtMs <= Date.now()))) {
            rejectedIds.push(item.id);
            continue;
          }
          if (typeof item.requestedQtyKg !== 'number' || typeof item.offeredPricePerKg !== 'number') {
            rejectedIds.push(item.id);
            continue;
          }
          const qty = item.requestedQtyKg;
          const rate = item.offeredPricePerKg;
          const validatedRate = validateWholeRate(String(rate));
          if (
            validateBidQuantity(qty, listing.availableStockKg, listing.unit) === null ||
            !validatedRate.ok ||
            !Number.isSafeInteger(qty * rate)
          ) {
            rejectedIds.push(item.id);
            continue;
          }
          acceptedIds.push(item.id);
          existingIds.add(item.id);
          newBids.push({
            id: item.id,
            bidCode: `BID-${Math.floor(1000 + Math.random() * 8999)}`,
            listingId: listing.id,
            produceName: listing.name,
            grade: listing.grade,
            imageUrls: listing.imageUrls ?? [listing.imageUrl],
            buyerName: typeof item.buyerName === 'string' && item.buyerName.trim() ? item.buyerName.trim() : 'Buyer',
            buyerVerified: false,
            buyerLocation: typeof item.buyerLocation === 'string' && item.buyerLocation.trim() ? item.buyerLocation.trim() : '',
            buyerPhone: '',
            sellerName: listing.sellerName,
            sellerLocation: listing.sellerLocation,
            sellerPhone: listing.sellerPhone,
            timestamp: 'Just now',
            expiresIn: '12h 00m',
            expiresAtMs:
              typeof item.expiresAtMs === 'number' && item.expiresAtMs > Date.now()
                ? item.expiresAtMs
                : Date.now() + TWELVE_HOURS_MS,
            requestedQtyKg: qty,
            unit: listing.unit,
            offeredPricePerKg: validatedRate.value,
            listedPricePerKg: listing.pricePerUnit,
            status: 'pending',
            originRole: 'incoming',
          });
        }
        if (newBids.length === 0) return prev;
        return {
          ...prev,
          bids: [...newBids, ...prev.bids],
        };
      });
      if (acceptedIds.length > 0 || rejectedIds.length > 0) {
        postToHost({
          type: 'agriconnect:buyer-bids-ack',
          ids: acceptedIds,
          rejectedIds,
        });
      }
    };
    window.addEventListener('message', onMessage);
    document.addEventListener('message', onMessage);
    return () => {
      window.removeEventListener('message', onMessage);
      document.removeEventListener('message', onMessage);
    };
  }, []);

  useEffect(() => {
    const onProfileSync = (event: Event) => {
      const msgEvent = event as MessageEvent;
      if (!isTrustedHostEvent(msgEvent)) return;
      const payload = parseBridgeEventData(msgEvent.data);
      if (payload?.type !== 'agriconnect:profile-sync') return;
      const farmName = typeof payload.farmName === 'string' ? payload.farmName.trim() : '';
      const location = typeof payload.location === 'string' ? payload.location.trim() : '';
      if (!farmName && !location) return;
      setState((prev) => ({
        ...prev,
        profile: {
          ...prev.profile,
          ...(farmName ? { farmName } : {}),
          ...(location ? { location } : {}),
        },
      }));
    };
    window.addEventListener('message', onProfileSync);
    document.addEventListener('message', onProfileSync);
    return () => {
      window.removeEventListener('message', onProfileSync);
      document.removeEventListener('message', onProfileSync);
    };
  }, []);

  useEffect(() => {
    const onStorage = (event: StorageEvent) => {
      if (event.key === STORAGE_KEY && event.newValue) {
        try {
          const parsed = JSON.parse(event.newValue) as AppState;
          if (parsed && Array.isArray(parsed.listings) && Array.isArray(parsed.bids)) {
            setState(withSessionPhotos(parsed));
          }
        } catch {
          // Ignore malformed cross-tab state.
        }
      }
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  const setRole = useCallback((role: UserRole) => {
    setState((prev) => ({ ...prev, role }));
  }, []);

  const addProduce = useCallback((input: AddProduceInput): ProduceListing => {
    const prefix = input.name.trim().slice(0, 3).toUpperCase().replace(/[^A-Z]/g, 'LOT') || 'LOT';
    const num = Math.floor(100 + Math.random() * 899);
    const created: ProduceListing = {
      id: `lot-${Date.now()}`,
      lotCode: `${prefix}-${num}`,
      name: input.name.trim(),
      category: input.category,
      grade: input.grade,
      pricePerUnit: input.pricePerUnit,
      unit: input.unit,
      availableStockKg: input.availableStockKg,
      status: 'active',
      imageUrl: input.imageUrl,
      imageUrls: input.imageUrls?.length ? input.imageUrls : [input.imageUrl],
      storageNote: input.storageNote || "",
      sellerName: state.profile.farmName,
      sellerLocation: state.profile.location,
      sellerPhone: state.profile.phone,
      isOwnFarm: true,
      listedForBids: false,
      harvestDate: new Date().toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
      }),
    };
    setState((prev) => ({
      ...prev,
      listings: [created, ...prev.listings],
    }));
    return created;
  }, [state.profile.farmName, state.profile.location, state.profile.phone]);

  const updateStock = useCallback((listingId: string, newStockKg: number, newPricePerUnit?: number) => {
    setState((prev) => {
      const hasLiveBid = prev.bids.some(
        (b) => b.listingId === listingId && (b.status === 'pending' || b.status === 'countered')
      );
      return {
        ...prev,
        listings: prev.listings.map((item) => {
          if (item.id !== listingId) return item;
          const safeStock = validateExactStockQuantity(newStockKg, 0);
          if (safeStock === null) return item;
          const parsedRate = typeof newPricePerUnit === 'number' ? validateWholeRate(String(newPricePerUnit)) : null;
          if (parsedRate && !parsedRate.ok) return item;
          const safePrice = parsedRate?.ok ? parsedRate.value : item.pricePerUnit;
          if (hasLiveBid) {
            return {
              ...item,
              pendingStockUpdate: {
                availableStockKg: safeStock,
                pricePerUnit: safePrice,
                soldSinceQueuedKg: item.pendingStockUpdate?.availableStockKg === safeStock ? item.pendingStockUpdate.soldSinceQueuedKg ?? 0 : 0,
              },
            };
          }
          return {
            ...item,
            availableStockKg: safeStock,
            pricePerUnit: safePrice,
            pendingStockUpdate: undefined,
          };
        }),
      };
    });
  }, []);

  const toggleListInBids = useCallback(
    (listingId: string, nextListed: boolean, rawReason?: string): { ok: boolean; listed: boolean; reason?: string } => {
      const reason = rawReason?.trim() ?? '';
      // Require an explicit end state, never a stale toggle. A delayed repeated
      // confirmation cannot relist a removed lot. Intent reason stays local.
      const validate = (snapshot: AppState) => {
        const target = snapshot.listings.find(l => l.id === listingId && l.isOwnFarm);
        if (!target) return {ok:false,listed:false,reason:'missing'};
        const listed = target.listedForBids !== false;
        if (!nextListed && (!reason || reason.length>300)) return {ok:false,listed,reason:'required'};
        if (!nextListed && snapshot.bids.some(b => b.listingId === listingId && (b.status==='pending'||b.status==='countered'))) {
          return {ok:false,listed,reason:'active-bids'};
        }
        return {ok:true,listed:nextListed,reason:undefined};
      };
      const result=validate(state);
      if(!result.ok)return result;
      setState(prev => {
        if(!validate(prev).ok)return prev;
        const target=prev.listings.find(l=>l.id===listingId);
        if(!target||(target.listedForBids!==false)===nextListed)return prev;
        return {...prev,listings:prev.listings.map(item=>item.id===listingId
          ? {...item,listedForBids:nextListed,...(!nextListed?{lastUnlistReason:reason}:{})}:item)};
      });
      return result;
    },
    [state],
  );

  const toggleListingStatus = useCallback((listingId: string) => {
    setState((prev) => ({
      ...prev,
      listings: prev.listings.map((item) => {
        if (item.id !== listingId) return item;
        return { ...item, status: item.status === 'active' ? 'paused' : 'active' };
      }),
    }));
  }, []);

  const acceptBid = useCallback((bidId: string, expectedTerms?: ExpectedBidTerms): OrderRecord | null => {
    let createdOrder: OrderRecord | null = null;
    const now = Date.now();
    setState((prev) => {
      const target = prev.bids.find((b) => b.id === bidId);
      if (
        !target ||
        (expectedTerms !== undefined && !matchesExpectedBidTerms(target, expectedTerms)) ||
        !canTransitionBidStatus(target.status, 'accepted', target.expiresAtMs, now) ||
        prev.orders.some((o) => o.bidId === target.id)
      ) {
        return prev;
      }
      const targetListing = prev.listings.find((l) => l.id === target.listingId);
      if (!targetListing || targetListing.availableStockKg < target.requestedQtyKg) {
        return prev;
      }

      const finalPrice =
        target.status === 'countered' && typeof target.counterPricePerKg === 'number'
          ? target.counterPricePerKg
          : target.offeredPricePerKg;
      const totalValue = finalPrice * target.requestedQtyKg;
      if (!validateWholeRate(String(finalPrice)).ok || !Number.isSafeInteger(target.requestedQtyKg) ||
          target.requestedQtyKg <= 0 || !Number.isSafeInteger(totalValue)) return prev;

      const orderCode = `AC-${Math.floor(4100 + Math.random() * 5800)}`;
      const todayLabel = new Date().toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
      });

      const order: OrderRecord = {
        id: `ord-${Date.now()}`,
        orderCode,
        bidId: target.id,
        listingId: target.listingId,
        produceName: target.produceName,
        grade: target.grade,
        buyerName: target.buyerName,
        buyerLocation: target.buyerLocation,
        buyerPhone: target.buyerPhone,
        sellerName: target.sellerName,
        sellerLocation: target.sellerLocation,
        sellerPhone: target.sellerPhone,
        confirmedQtyKg: target.requestedQtyKg,
        unit: target.unit,
        acceptedPricePerKg: finalPrice,
        totalValue,
        status: 'active',
        acceptedDate: todayLabel,
        paymentNote: 'Contact unlocked · Pending settlement',
        deliveryNote: 'Coordinate pickup with counterparty',
        rolePerspective:
          target.originRole === 'buyer-placed'
            ? target.sellerName === prev.profile.farmName
              ? 'both'
              : 'buyer'
            : 'seller',
      };
      createdOrder = order;

      const queued = targetListing.pendingStockUpdate;
      const remaining = Math.min(
        targetListing.availableStockKg - target.requestedQtyKg,
        queued
          ? Math.max(0, queued.availableStockKg - (queued.soldSinceQueuedKg ?? 0) - target.requestedQtyKg)
          : Infinity
      );
      const updatedBids = closeOffersThatNoLongerFit(
        prev.bids.map((b) => (b.id === bidId ? { ...b, status: 'accepted' as const } : b)),
        target.listingId,
        remaining
      );
      const stillHasLiveBid = updatedBids.some(
        (b) =>
          b.listingId === target.listingId &&
          (b.status === 'pending' || b.status === 'countered')
      );

      const updatedListings = prev.listings.map((item) => {
        if (item.id !== target.listingId) return item;
        if (!stillHasLiveBid && item.pendingStockUpdate) {
          const totalSoldSinceQueue =
            (item.pendingStockUpdate.soldSinceQueuedKg ?? 0) + target.requestedQtyKg;
          return {
            ...item,
            availableStockKg: Math.max(0, item.pendingStockUpdate.availableStockKg - totalSoldSinceQueue),
            pricePerUnit: item.pendingStockUpdate.pricePerUnit,
            pendingStockUpdate: undefined,
          };
        }
        return {
          ...item,
          availableStockKg: Math.max(0, item.availableStockKg - target.requestedQtyKg),
          ...(item.pendingStockUpdate
            ? {
                pendingStockUpdate: {
                  ...item.pendingStockUpdate,
                  soldSinceQueuedKg:
                    (item.pendingStockUpdate.soldSinceQueuedKg ?? 0) + target.requestedQtyKg,
                },
              }
            : {}),
        };
      });

      return {
        ...prev,
        bids: updatedBids,
        listings: updatedListings,
        orders: [order, ...prev.orders],
      };
    });
    if (createdOrder) {
      const accepted = createdOrder as OrderRecord;
      pushNotification(
        'accepted',
        'Deal Accepted',
        `${accepted.produceName} · ${accepted.confirmedQtyKg} ${accepted.unit} @ ₹${accepted.acceptedPricePerKg}/${accepted.unit}`,
        bidId
      );
    }
    return createdOrder;
  }, [pushNotification]);

  const sendCounteroffer = useCallback(
    (bidId: string, counterRatePerKg: number) => {
      const rate = validateWholeRate(String(counterRatePerKg));
      if (!rate.ok) return;
      const now = Date.now();
      let produceLabel = '';
      setState((prev) => {
        const target = prev.bids.find((b) => b.id === bidId);
        if (!target || !canTransitionBidStatus(target.status, 'countered', target.expiresAtMs, now) || !Number.isSafeInteger(rate.value * target.requestedQtyKg)) {
          return prev;
        }
        produceLabel = `${target.produceName} · ₹${counterRatePerKg}/${target.unit}`;
        return {
          ...prev,
          bids: prev.bids.map((b) =>
            b.id === bidId
              ? {
                  ...b,
                  counterPricePerKg: rate.value,
                  status: 'countered' as const,
                }
              : b
          ),
        };
      });
      if (produceLabel) {
        pushNotification('countered', 'Counteroffer Sent', produceLabel, bidId);
      }
    },
    [pushNotification]
  );

  const rejectBid = useCallback(
    (bidId: string, reason?: string) => {
      let rejectedLabel = '';
      setState((prev) => {
        const target = prev.bids.find((b) => b.id === bidId);
        if (!target || !canTransitionBidStatus(target.status, 'rejected')) {
          return prev;
        }
        rejectedLabel = `${target.produceName} · ${target.requestedQtyKg} ${target.unit}`;
        const updatedBids = prev.bids.map((b) =>
          b.id === bidId
            ? {
                ...b,
                status: 'rejected' as const,
                rejectionReason: reason?.trim() || undefined,
              }
            : b
        );
        const stillHasLiveBid = updatedBids.some(
          (b) =>
            b.listingId === target.listingId &&
            (b.status === 'pending' || b.status === 'countered')
        );

        const updatedListings = prev.listings.map((item) => {
          if (item.id !== target.listingId || stillHasLiveBid || !item.pendingStockUpdate) return item;
          return {
            ...item,
            availableStockKg: Math.max(
              0,
              item.pendingStockUpdate.availableStockKg -
                (item.pendingStockUpdate.soldSinceQueuedKg ?? 0)
            ),
            pricePerUnit: item.pendingStockUpdate.pricePerUnit,
            pendingStockUpdate: undefined,
          };
        });
        return {
          ...prev,
          bids: updatedBids,
          listings: updatedListings,
        };
      });
      if (rejectedLabel) {
        pushNotification('rejected', 'Bid Rejected', rejectedLabel, bidId);
      }
    },
    [pushNotification]
  );

  const placeBuyerBid = useCallback((input: PlaceBuyerBidInput): BidRecord | null => {
    let created: BidRecord | null = null;
    setState((prev) => {
      const listing = prev.listings.find((l) => l.id === input.listingId);
      if (!listing || listing.isOwnFarm || listing.availableStockKg <= 0) return prev;
      const quantity = validateBidQuantity(input.requestedQtyKg, listing.availableStockKg, listing.unit);
      const rate = validateWholeRate(String(input.offeredPricePerKg));
      if (quantity === null || !rate.ok || !Number.isSafeInteger(quantity * rate.value)) return prev;
      const code = `BID-${Math.floor(4200 + Math.random() * 5600)}`;
      const bid: BidRecord = {
        id: `bid-${Date.now()}`,
        bidCode: code,
        listingId: listing.id,
        produceName: listing.name,
        grade: listing.grade,
        buyerName: `${prev.profile.farmName} (Procurement)`,
        buyerLocation: prev.profile.location,
        buyerPhone: prev.profile.phone,
        buyerVerified: false,
        sellerName: listing.sellerName,
        sellerLocation: listing.sellerLocation,
        sellerPhone: listing.sellerPhone,
        timestamp: 'Just now',
        expiresIn: '12h 00m',
        expiresAtMs: Date.now() + TWELVE_HOURS_MS,
        requestedQtyKg: quantity,
        unit: listing.unit,
        offeredPricePerKg: rate.value,
        listedPricePerKg: listing.pricePerUnit,
        status: 'pending',
        originRole: 'buyer-placed',
      };
      created = bid;
      return {
        ...prev,
        bids: [bid, ...prev.bids],
      };
    });
    return created;
  }, []);

  useEffect(() => {
    const onActionMessage = (event: Event) => {
      const msgEvent = event as MessageEvent;
      if (!isTrustedHostEvent(msgEvent)) return;
      const payload = parseBridgeEventData(msgEvent.data);
      if (payload?.type !== 'agriconnect:buyer-bid-actions') return;
      const actions = payload.actions as Array<{
        id: string;
        action: 'accept' | 'decline' | 'withdraw';
        reason?: string;
        expectedRate?: number;
        requestedQtyKg?: number;
        unit?: string;
      }>;
      if (!Array.isArray(actions) || actions.length === 0) return;
      const ackIds: string[] = [];
      const rejectedIds: string[] = [];
      for (const item of actions) {
        if (!item?.id || typeof item.id !== 'string') continue;
        if (pendingHostActions.current.has(item.id)) continue;
        const bid = state.bids.find(b => b.id === item.id);
        if (!bid || (item.action !== 'accept' && item.action !== 'decline' && item.action !== 'withdraw')) {
          rejectedIds.push(item.id);
          continue;
        }
        if (item.action === 'accept') {
          if (typeof item.expectedRate !== 'number' || typeof item.requestedQtyKg !== 'number' || typeof item.unit !== 'string') {
            rejectedIds.push(item.id); continue;
          }
          const terms = {expectedRate:item.expectedRate, requestedQtyKg:item.requestedQtyKg, unit:item.unit};
          if (!matchesExpectedBidTerms(bid, terms)) {rejectedIds.push(item.id);continue;}
          if (bid.status === 'accepted') {ackIds.push(item.id);continue;}
          if (!canTransitionBidStatus(bid.status,'accepted',bid.expiresAtMs)) {rejectedIds.push(item.id);continue;}
          pendingHostActions.current.set(item.id,{action:'accept',terms});
          acceptBid(item.id, terms);
        } else {
          const reason = item.action === 'withdraw' && typeof item.reason === 'string' ? item.reason.trim() : '';
          if (item.action === 'withdraw' && (!reason || reason.length > 240)) {rejectedIds.push(item.id);continue;}
          if (bid.status === 'rejected') {ackIds.push(item.id);continue;}
          if (!canTransitionBidStatus(bid.status, 'rejected',bid.expiresAtMs)) {rejectedIds.push(item.id);continue;}
          pendingHostActions.current.set(item.id,{action:item.action});
          rejectBid(item.id,item.action === 'withdraw' ? reason : 'Declined by buyer');
        }
      }
      if (ackIds.length || rejectedIds.length) postToHost({type:'agriconnect:buyer-bid-actions-ack',ids:ackIds,rejectedIds});
    };
    window.addEventListener('message', onActionMessage);
    document.addEventListener('message', onActionMessage);
    return () => {
      window.removeEventListener('message', onActionMessage);
      document.removeEventListener('message', onActionMessage);
    };
  }, [acceptBid, rejectBid, state.bids]);

  // Acknowledge only committed state, never merely receiving a request.
  useEffect(() => {
    if (!pendingHostActions.current.size) return;
    const ids:string[] = [], rejectedIds:string[] = [];
    for (const [id, request] of pendingHostActions.current) {
      const bid = state.bids.find(b => b.id === id);
      if (bid && request.action === 'accept' && bid.status === 'accepted' && request.terms && matchesExpectedBidTerms(bid,request.terms)) ids.push(id);
      else if (bid && request.action !== 'accept' && bid.status === 'rejected') ids.push(id);
      else if (!bid || bid.status === 'accepted' || bid.status === 'expired' || bid.status === 'rejected' ||
        (request.action === 'accept' && request.terms && !matchesExpectedBidTerms(bid,request.terms))) rejectedIds.push(id);
    }
    for(const id of [...ids,...rejectedIds]) pendingHostActions.current.delete(id);
    if (ids.length || rejectedIds.length) postToHost({type:'agriconnect:buyer-bid-actions-ack',ids,rejectedIds});
  }, [state.bids]);

  const toggleOrderStatus = useCallback((orderId: string) => {
    setState((prev) => ({
      ...prev,
      orders: prev.orders.map((o) => {
        if (o.id !== orderId) return o;
        const nextStatus = o.status === 'active' ? 'completed' : 'active';
        return {
          ...o,
          status: nextStatus,
          paymentNote:
            nextStatus === 'completed'
              ? 'Settled via NEFT'
              : 'Contact unlocked · Pending settlement',
          deliveryNote:
            nextStatus === 'completed'
              ? 'Dispatched · Delivered'
              : 'Pickup coordination in progress',
        };
      }),
    }));
  }, []);

  const updateProfile = useCallback((patch: Partial<FarmProfile>) => {
    setState((prev) => {
      const nextFarmName = patch.farmName?.trim() || prev.profile.farmName;
      const computedInitials = nextFarmName
        .split(/\s+/)
        .filter(Boolean)
        .slice(0, 2)
        .map((part) => part[0]?.toUpperCase() || '')
        .join('');
      return {
        ...prev,
        profile: {
          ...prev.profile,
          ...patch,
          farmName: nextFarmName,
          initials: patch.initials || computedInitials || prev.profile.initials,
        },
      };
    });
  }, []);

  const resetDemoData = useCallback(() => {
    setState(INITIAL_STATE);
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(INITIAL_STATE));
      if(reviewProducePhotosSessionOnly)window.sessionStorage.removeItem(PHOTO_SESSION_KEY);
    } catch {
      // Ignore storage errors
    }
  }, []);

  const ownListings = useMemo(
    () => state.listings.filter((l) => l.isOwnFarm),
    [state.listings]
  );

  const marketplaceListings = useMemo(
    () => state.listings.filter((l) => l.status === 'active' && l.listedForBids !== false),
    [state.listings]
  );

  const incomingBids = useMemo(
    () =>
      state.bids.filter(
        (b) => b.originRole === 'incoming' || b.sellerName === state.profile.farmName
      ),
    [state.bids, state.profile.farmName]
  );

  const buyerPlacedBids = useMemo(
    () => state.bids.filter((b) => b.originRole === 'buyer-placed'),
    [state.bids]
  );

  const pendingIncomingCount = useMemo(
    () => incomingBids.filter((b) => b.status === 'pending').length,
    [incomingBids]
  );

  const activeListingsCount = useMemo(
    () => ownListings.filter((l) => l.status === 'active').length,
    [ownListings]
  );

  const sellerOrders = useMemo(
    () =>
      state.orders.filter(
        (o) => o.rolePerspective === 'seller' || o.rolePerspective === 'both'
      ),
    [state.orders]
  );

  const buyerOrders = useMemo(
    () =>
      state.orders.filter(
        (o) => o.rolePerspective === 'buyer' || o.rolePerspective === 'both'
      ),
    [state.orders]
  );

  const totalSaleVolumeKg = useMemo(() => {
    const ordersVolume = sellerOrders.reduce((sum, o) => sum + o.confirmedQtyKg, 0);
    return state.historicalVolumeKg + ordersVolume;
  }, [sellerOrders, state.historicalVolumeKg]);

  const totalDealValue = useMemo(() => {
    const ordersValue = sellerOrders.reduce((sum, o) => sum + o.totalValue, 0);
    return state.historicalDealValue + ordersValue;
  }, [sellerOrders, state.historicalDealValue]);

  const getActiveBidCountForListing = useCallback(
    (listingId: string) =>
      incomingBids.filter(
        (b) =>
          b.listingId === listingId &&
          (b.status === 'pending' || b.status === 'countered')
      ).length,
    [incomingBids]
  );

  const unreadNotificationCount = useMemo(
    () => notifications.filter((n) => !n.read).length,
    [notifications]
  );

  return {
    state,
    notifications,
    unreadNotificationCount,
    markNotificationsRead,
    markNotificationRead,
    deleteNotification,
    restoreNotification,
    ownListings,
    marketplaceListings,
    incomingBids,
    buyerPlacedBids,
    sellerOrders,
    buyerOrders,
    pendingIncomingCount,
    activeListingsCount,
    totalSaleVolumeKg,
    totalDealValue,
    getActiveBidCountForListing,
    setRole,
    addProduce,
    updateStock,
    toggleListingStatus,
    toggleListInBids,
    acceptBid,
    sendCounteroffer,
    rejectBid,
    placeBuyerBid,
    toggleOrderStatus,
    updateProfile,
    resetDemoData,
  };
}
