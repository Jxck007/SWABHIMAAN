import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { INITIAL_STATE, migrateProduceImage } from '../data/seedData';
import {
  canTransitionBidStatus,
  TWELVE_HOURS_MS,
} from '../domain/bidDomain';
import {buyerActionReceipt,canApplyBuyerAction,isListedUnit,syncedBidStatuses,validBuyerAction,validTradeInteger,validTradeTerms,type BuyerActionRequest} from '../domain/bridgeDomain';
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
    return event.source === window.parent && PARENT_ORIGIN !== '*' && event.origin === PARENT_ORIGIN;
  }
  return event.source === window && event.origin === window.location.origin;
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
      listings: parsed.listings.map(l=>({...l,imageUrl:migrateProduceImage(l.imageUrl),imageUrls:l.imageUrls?.map(migrateProduceImage)})),
      bids: ensureBidExpiry(parsed.bids.map(b=>({...b,imageUrls:b.imageUrls?.map(migrateProduceImage)}))),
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
  const pendingSubmissions=useRef(new Map<string,{id:string;listingId:string;unit:string;requestedQtyKg:number;offeredPricePerKg:number}>());
  const pendingReceipts=useRef(new Map<string,BuyerActionRequest>());
  const [receiptRevision,setReceiptRevision]=useState(0);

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
      listings: state.listings.filter(l=>l.isOwnFarm&&l.listedForBids!==false&&l.status==='active'&&isListedUnit(l.unit))
        .map(({sellerPhone:_sellerPhone,...l})=>({...l,availableStockKg:Math.max(0,l.availableStockKg-l.reservedStockKg)})),
      bids: syncedBidStatuses(state),
    });
  }, [state]);

  useEffect(() => {
    const onMessage = (event: MessageEvent) => {
      if (!isTrustedHostEvent(event)) return;
      if (event.data?.type !== 'agriconnect:buyer-bids') return;
      const incoming = event.data.bids as Array<{
        id: string;
        listingId: string;
        offeredPricePerKg: number;
        requestedQtyKg: number;
        unit: string;
        buyerName: string;
        buyerLocation: string;
        expiresAtMs?: number;
      }>;
      if (!Array.isArray(incoming) || incoming.length === 0) return;
      for(const item of incoming)if(item&&typeof item.id==='string'&&typeof item.listingId==='string')pendingSubmissions.current.set(item.id,item);
      setState((prev) => {
        const existingIds = new Set(prev.bids.map((b) => b.id));
        const newBids: BidRecord[] = [];
        const reservedAddedByListing = new Map<string, number>();
        for (const item of incoming) {
          if (!item?.id || typeof item.id !== 'string' || typeof item.listingId !== 'string') {
            continue;
          }
          if (existingIds.has(item.id)) {
            continue;
          }
          const listing = prev.listings.find((l) => l.id === item.listingId);
          if (!listing || !listing.isOwnFarm || listing.listedForBids===false || listing.availableStockKg <= 0) {
            continue;
          }
          const qty = Number(item.requestedQtyKg);
          const rate = Number(item.offeredPricePerKg);
          const alreadyAdded = reservedAddedByListing.get(listing.id) ?? 0;
          if (!validTradeTerms(listing,item.unit,qty,rate,alreadyAdded)||!Number.isFinite(item.expiresAtMs)||item.expiresAtMs!<=Date.now()) {
            continue;
          }
          existingIds.add(item.id);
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
            expiresAtMs: item.expiresAtMs,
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
      setReceiptRevision(n=>n+1);
    };
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, []);

  useEffect(() => {
    const onProfileSync = (event: MessageEvent) => {
      if (!isTrustedHostEvent(event)) return;
      if (event.data?.type !== 'agriconnect:profile-sync') return;
      const farmName = typeof event.data.farmName === 'string' ? event.data.farmName.trim() : '';
      const location = typeof event.data.location === 'string' ? event.data.location.trim() : '';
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
    return () => window.removeEventListener('message', onProfileSync);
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
          const step = item.unit === 'box' ? 5 : 50;
          const snapped = Math.round(newStockKg / step) * step;
          const safeStock = Math.max(item.reservedStockKg, snapped);
          const safePrice =
            typeof newPricePerUnit === 'number' && newPricePerUnit > 0
              ? Math.round(newPricePerUnit * 100) / 100
              : item.pricePerUnit;
          if (hasLiveBid) {
            return {
              ...item,
              pendingStockUpdate: {
                availableStockKg: safeStock,
                pricePerUnit: safePrice,
                soldSinceQueuedKg: 0,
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

  const acceptBid = useCallback((bidId: string, request?:BuyerActionRequest): OrderRecord | null => {
    let createdOrder: OrderRecord | null = null;
    const now = Date.now();
    setState((prev) => {
      const target = prev.bids.find((b) => b.id === bidId);
      if (
        !target || (request&&!canApplyBuyerAction(target,request,now)) ||
        !canTransitionBidStatus(target.status, 'accepted', target.expiresAtMs, now) ||
        prev.orders.some((o) => o.bidId === target.id)
      ) {
        return prev;
      }
      const targetListing = prev.listings.find((l) => l.id === target.listingId);
      if (!targetListing || targetListing.unit!==target.unit || targetListing.availableStockKg < target.requestedQtyKg ||
          !validTradeInteger(target.requestedQtyKg)) {
        return prev;
      }

      const finalPrice =
        target.status === 'countered' && typeof target.counterPricePerKg === 'number'
          ? target.counterPricePerKg
          : target.offeredPricePerKg;
      const totalValue = finalPrice * target.requestedQtyKg;
      if(!validTradeInteger(finalPrice)||!Number.isSafeInteger(totalValue))return prev;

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
        paymentNote: 'Payment arranged directly with counterparty · Not collected in this app',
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
        b.id === bidId ? { ...b, status: 'accepted' as const,acceptedPricePerKg:finalPrice,acceptedAtMs:now } : b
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
      if (!validTradeInteger(counterRatePerKg)) return;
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
    (bidId: string, reason?: string, terminal:'rejected'|'withdrawn'='rejected', request?:BuyerActionRequest) => {
      let rejectedLabel = '';
      setState((prev) => {
        const target = prev.bids.find((b) => b.id === bidId);
        if (!target || (request&&!canApplyBuyerAction(target,request)) || !canTransitionBidStatus(target.status,terminal,target.expiresAtMs)) {
          return prev;
        }
        rejectedLabel = `${target.produceName} · ${target.requestedQtyKg} ${target.unit}`;
        const updatedBids = prev.bids.map((b) =>
          b.id === bidId
            ? {
                ...b,
                status: terminal,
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
        pushNotification(terminal==='withdrawn'?'withdrawn':'rejected',terminal==='withdrawn'?'Bid Withdrawn':'Bid Rejected', rejectedLabel);
      }
    },
    [pushNotification]
  );

  const placeBuyerBid = useCallback((input: PlaceBuyerBidInput): BidRecord | null => {
    const listing = state.listings.find((l) => l.id === input.listingId);
      if (!listing || listing.isOwnFarm || listing.availableStockKg <= 0) return null;
      if (!validTradeTerms(listing,listing.unit,input.requestedQtyKg,input.offeredPricePerKg)) {
        return null;
      }
      const code = `BID-${Math.floor(4200 + Math.random() * 5600)}`;
      const bid: BidRecord = {
        id: `bid-${Date.now()}`,
        bidCode: code,
        listingId: listing.id,
        produceName: listing.name,
        grade: listing.grade,
        buyerName: `${state.profile.farmName} (Procurement)`,
        buyerLocation: state.profile.location,
        buyerPhone: state.profile.phone,
        buyerVerified: false,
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
    setState((prev) => {
      const live=prev.listings.find(l=>l.id===input.listingId);
      if(!live||!validTradeTerms(live,listing.unit,input.requestedQtyKg,input.offeredPricePerKg))return prev;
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
    return bid;
  }, [state]);

  useEffect(() => {
    const onActionMessage = (event: MessageEvent) => {
      if (!isTrustedHostEvent(event)) return;
      if (event.data?.type !== 'agriconnect:buyer-bid-actions') return;
      const actions=event.data.actions;
      if(!Array.isArray(actions)||!actions.length)return;
      for(const item of actions){
        if(!validBuyerAction(item))continue;
        if(pendingReceipts.current.has(item.requestId))continue;
        pendingReceipts.current.set(item.requestId,item);
        if(item.action==='accept')acceptBid(item.id,item);
        else rejectBid(item.id,item.action==='withdraw'?'Withdrawn by buyer':'Declined by buyer',
          item.action==='withdraw'?'withdrawn':'rejected',item);
      }
      setReceiptRevision(n=>n+1);
    };
    window.addEventListener('message', onActionMessage);
    return () => window.removeEventListener('message', onActionMessage);
  }, [acceptBid, rejectBid]);

  // Acknowledge only after React committed the actual transition (or rejected it).
  useEffect(()=>{
    if(pendingSubmissions.current.size){
      const ids:string[]=[],rejectedIds:string[]=[];
      for(const r of pendingSubmissions.current.values()){
        const b=state.bids.find(x=>x.id===r.id);
        (b&&b.listingId===r.listingId&&b.unit===r.unit&&b.requestedQtyKg===r.requestedQtyKg&&b.offeredPricePerKg===r.offeredPricePerKg?ids:rejectedIds).push(r.id);
      }
      pendingSubmissions.current.clear();postToHost({type:'agriconnect:buyer-bids-ack',ids,rejectedIds});
    }
    if(pendingReceipts.current.size){
      const results=Array.from(pendingReceipts.current.values(),r=>buyerActionReceipt(state,r));
      pendingReceipts.current.clear();postToHost({type:'agriconnect:buyer-bid-actions-ack',results});
    }
  },[state,receiptRevision]);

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
              ? 'Marked complete · payment arranged outside this app'
              : 'Payment arranged directly · not collected here',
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
    const ordersVolume = sellerOrders.reduce((sum, o) => sum + (o.unit==='kg'?o.confirmedQtyKg:0), 0);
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
