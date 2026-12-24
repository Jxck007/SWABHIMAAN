import { useCallback, useEffect, useMemo, useState } from 'react';
import { INITIAL_STATE } from '../data/seedData';
import {
  canTransitionBidStatus,
  getMinimumBidQuantity,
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

function isTrustedHostEvent(event: MessageEvent): boolean {
  if (typeof window === 'undefined') return false;
  if (window.parent !== window) {
    return event.source === window.parent || event.source === window;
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

function postToHost(payload: Record<string, unknown>) {
  if (typeof window === 'undefined') return;
  if (window.parent !== window) {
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

function makeInitialNotifications(): AppNotification[] {
  return [
    {
      id: 'notif-seed-1',
      kind: 'accepted',
      title: 'Deal Accepted',
      detail: 'Fresh Nashik Tomatoes · 500 kg @ ₹28/kg accepted.',
      timestamp: 'Yesterday',
      read: false,
    },
    {
      id: 'notif-seed-2',
      kind: 'countered',
      title: 'Counteroffer Active',
      detail: 'Fresh Nashik Tomatoes · Waiting on buyer response.',
      timestamp: '2h ago',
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
    return {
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
    };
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

  const pushNotification = useCallback(
    (kind: AppNotification['kind'], title: string, detail: string) => {
      setNotifications((prev) => [
        {
          id: `notif-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          kind,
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
          const releasedQty = expiredBids
            .filter((b) => b.listingId === item.id)
            .reduce((sum, b) => sum + b.requestedQtyKg, 0);
          if (releasedQty === 0) return item;
          const nextReserved = Math.max(0, item.reservedStockKg - releasedQty);
          const stillHasLiveBid = updatedBids.some(
            (b) =>
              b.listingId === item.id && (b.status === 'pending' || b.status === 'countered')
          );
          if (!stillHasLiveBid && item.pendingStockUpdate) {
            const adjustedAvailable = Math.max(
              nextReserved,
              item.pendingStockUpdate.availableStockKg -
                (item.pendingStockUpdate.soldSinceQueuedKg ?? 0)
            );
            return {
              ...item,
              availableStockKg: adjustedAvailable,
              reservedStockKg: Math.min(adjustedAvailable, nextReserved),
              pricePerUnit: item.pendingStockUpdate.pricePerUnit,
              pendingStockUpdate: undefined,
            };
          }
          return {
            ...item,
            reservedStockKg: nextReserved,
          };
        });
        for (const eb of expiredBids) {
          pushNotification(
            'expired',
            'Bid Expired',
            `${eb.produceName} · ${eb.requestedQtyKg} ${eb.unit} 12h timer ended.`
          );
        }
        return { ...prev, bids: updatedBids, listings: updatedListings };
      });
    }, 5000);
    return () => window.clearInterval(timer);
  }, [pushNotification]);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore quota errors in restricted browsing contexts
    }
    postToHost({
      type: 'agriconnect:sync',
      listings: state.listings.filter((l) => l.listedForBids !== false),
      bids: state.bids,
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
      }>;
      if (!Array.isArray(incoming) || incoming.length === 0) return;
      const acceptedIds: string[] = [];
      const rejectedIds: string[] = [];
      setState((prev) => {
        const existingIds = new Set(prev.bids.map((b) => b.id));
        const newBids: BidRecord[] = [];
        const reservedAddedByListing = new Map<string, number>();
        for (const item of incoming) {
          if (!item?.id || typeof item.id !== 'string' || typeof item.listingId !== 'string') {
            continue;
          }
          if (existingIds.has(item.id)) {
            acceptedIds.push(item.id);
            continue;
          }
          const listing = prev.listings.find((l) => l.id === item.listingId);
          if (!listing || listing.availableStockKg <= 0) {
            rejectedIds.push(item.id);
            continue;
          }
          const qty = Number(item.requestedQtyKg);
          const rate = Number(item.offeredPricePerKg);
          const minQty = getMinimumBidQuantity(listing.availableStockKg, listing.unit);
          const alreadyAdded = reservedAddedByListing.get(listing.id) ?? 0;
          if (
            !Number.isFinite(qty) ||
            qty < minQty ||
            qty + alreadyAdded > listing.availableStockKg ||
            !Number.isFinite(rate) ||
            rate <= 0
          ) {
            rejectedIds.push(item.id);
            continue;
          }
          acceptedIds.push(item.id);
          reservedAddedByListing.set(listing.id, alreadyAdded + qty);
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
            offeredPricePerKg: Math.round(rate),
            listedPricePerKg: listing.pricePerUnit,
            status: 'pending',
            originRole: 'incoming',
          });
        }
        if (newBids.length === 0) return prev;
        return {
          ...prev,
          bids: [...newBids, ...prev.bids],
          listings: prev.listings.map((l) => {
            const added = reservedAddedByListing.get(l.id) ?? 0;
            if (!added) return l;
            return {
              ...l,
              reservedStockKg: Math.min(l.availableStockKg, l.reservedStockKg + added),
            };
          }),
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
            setState(parsed);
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
      reservedStockKg: 0,
      status: 'active',
      imageUrl: input.imageUrl,
      imageUrls: input.imageUrls?.length ? input.imageUrls : [input.imageUrl],
      storageNote: input.storageNote || `Cold Storage Bay #GV-${num}`,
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
          const safeStock = validateExactStockQuantity(newStockKg, item.reservedStockKg);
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
    (listingId: string): { ok: boolean; listed: boolean; reason?: string } => {
      let result: { ok: boolean; listed: boolean; reason?: string } = { ok: false, listed: false };
      setState((prev) => {
        const target = prev.listings.find((l) => l.id === listingId);
        if (!target) return prev;
        const currentlyListed = target.listedForBids !== false;
        const hasLiveBid = prev.bids.some(
          (b) => b.listingId === listingId && (b.status === 'pending' || b.status === 'countered')
        );
        if (currentlyListed && hasLiveBid) {
          result = { ok: false, listed: true, reason: 'Cannot unlist while active bids are open' };
          return prev;
        }
        const nextListed = !currentlyListed;
        result = { ok: true, listed: nextListed };
        return {
          ...prev,
          listings: prev.listings.map((item) =>
            item.id === listingId ? { ...item, listedForBids: nextListed } : item
          ),
        };
      });
      return result;
    },
    []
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

  const acceptBid = useCallback((bidId: string): OrderRecord | null => {
    let createdOrder: OrderRecord | null = null;
    const now = Date.now();
    setState((prev) => {
      const target = prev.bids.find((b) => b.id === bidId);
      if (
        !target ||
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

      const updatedBids = prev.bids.map((b) =>
        b.id === bidId ? { ...b, status: 'accepted' as const } : b
      );
      const stillHasLiveBid = updatedBids.some(
        (b) =>
          b.listingId === target.listingId &&
          (b.status === 'pending' || b.status === 'countered')
      );

      const updatedListings = prev.listings.map((item) => {
        if (item.id !== target.listingId) return item;
        const nextAvailable = Math.max(0, item.availableStockKg - target.requestedQtyKg);
        const nextReserved = Math.min(
          nextAvailable,
          Math.max(0, item.reservedStockKg - target.requestedQtyKg)
        );
        if (!stillHasLiveBid && item.pendingStockUpdate) {
          const totalSoldSinceQueue =
            (item.pendingStockUpdate.soldSinceQueuedKg ?? 0) + target.requestedQtyKg;
          const queuedAvailable = Math.max(
            nextReserved,
            item.pendingStockUpdate.availableStockKg - totalSoldSinceQueue
          );
          return {
            ...item,
            availableStockKg: queuedAvailable,
            reservedStockKg: Math.min(queuedAvailable, nextReserved),
            pricePerUnit: item.pendingStockUpdate.pricePerUnit,
            pendingStockUpdate: undefined,
          };
        }
        return {
          ...item,
          availableStockKg: nextAvailable,
          reservedStockKg: nextReserved,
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
        `${accepted.produceName} · ${accepted.confirmedQtyKg} ${accepted.unit} @ ₹${accepted.acceptedPricePerKg}/${accepted.unit}`
      );
    }
    return createdOrder;
  }, [pushNotification]);

  const sendCounteroffer = useCallback(
    (bidId: string, counterRatePerKg: number) => {
      if (!Number.isFinite(counterRatePerKg) || counterRatePerKg <= 0) return;
      const now = Date.now();
      let produceLabel = '';
      setState((prev) => {
        const target = prev.bids.find((b) => b.id === bidId);
        if (!target || !canTransitionBidStatus(target.status, 'countered', target.expiresAtMs, now)) {
          return prev;
        }
        produceLabel = `${target.produceName} · ₹${counterRatePerKg}/${target.unit}`;
        return {
          ...prev,
          bids: prev.bids.map((b) =>
            b.id === bidId
              ? {
                  ...b,
                  counterPricePerKg: Math.round(counterRatePerKg),
                  status: 'countered' as const,
                }
              : b
          ),
        };
      });
      if (produceLabel) {
        pushNotification('countered', 'Counteroffer Sent', produceLabel);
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
          if (item.id !== target.listingId) return item;
          const nextReserved = Math.max(0, item.reservedStockKg - target.requestedQtyKg);
          if (!stillHasLiveBid && item.pendingStockUpdate) {
            const queuedAvailable = Math.max(
              nextReserved,
              item.pendingStockUpdate.availableStockKg -
                (item.pendingStockUpdate.soldSinceQueuedKg ?? 0)
            );
            return {
              ...item,
              availableStockKg: queuedAvailable,
              reservedStockKg: Math.min(queuedAvailable, nextReserved),
              pricePerUnit: item.pendingStockUpdate.pricePerUnit,
              pendingStockUpdate: undefined,
            };
          }
          return {
            ...item,
            reservedStockKg: nextReserved,
          };
        });
        return {
          ...prev,
          bids: updatedBids,
          listings: updatedListings,
        };
      });
      if (rejectedLabel) {
        pushNotification('rejected', 'Bid Rejected', rejectedLabel);
      }
    },
    [pushNotification]
  );

  const placeBuyerBid = useCallback((input: PlaceBuyerBidInput): BidRecord | null => {
    let created: BidRecord | null = null;
    setState((prev) => {
      const listing = prev.listings.find((l) => l.id === input.listingId);
      if (!listing || listing.isOwnFarm || listing.availableStockKg <= 0) return prev;
      const minQty = getMinimumBidQuantity(listing.availableStockKg, listing.unit);
      if (
        !Number.isFinite(input.requestedQtyKg) ||
        input.requestedQtyKg < minQty ||
        input.requestedQtyKg > listing.availableStockKg ||
        !Number.isFinite(input.offeredPricePerKg) ||
        input.offeredPricePerKg <= 0
      ) {
        return prev;
      }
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
        buyerVerified: true,
        sellerName: listing.sellerName,
        sellerLocation: listing.sellerLocation,
        sellerPhone: listing.sellerPhone,
        timestamp: 'Just now',
        expiresIn: '12h 00m',
        expiresAtMs: Date.now() + TWELVE_HOURS_MS,
        requestedQtyKg: input.requestedQtyKg,
        unit: listing.unit,
        offeredPricePerKg: Math.round(input.offeredPricePerKg),
        listedPricePerKg: listing.pricePerUnit,
        status: 'pending',
        originRole: 'buyer-placed',
      };
      created = bid;
      return {
        ...prev,
        bids: [bid, ...prev.bids],
        listings: prev.listings.map((item) =>
          item.id === listing.id
            ? {
                ...item,
                reservedStockKg: Math.min(
                  item.availableStockKg,
                  item.reservedStockKg + input.requestedQtyKg
                ),
              }
            : item
        ),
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
      }>;
      if (!Array.isArray(actions) || actions.length === 0) return;
      const ackIds: string[] = [];
      for (const item of actions) {
        if (!item?.id || typeof item.id !== 'string') continue;
        ackIds.push(item.id);
        if (item.action === 'accept') {
          acceptBid(item.id);
        } else {
          rejectBid(
            item.id,
            item.action === 'withdraw' ? (typeof item.reason === 'string' && item.reason.trim() ? item.reason.trim().slice(0, 240) : 'Withdrawn by buyer') : 'Declined by buyer'
          );
        }
      }
      if (ackIds.length > 0) {
        postToHost({ type: 'agriconnect:buyer-bid-actions-ack', ids: ackIds });
      }
    };
    window.addEventListener('message', onActionMessage);
    document.addEventListener('message', onActionMessage);
    return () => {
      window.removeEventListener('message', onActionMessage);
      document.removeEventListener('message', onActionMessage);
    };
  }, [acceptBid, rejectBid]);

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
