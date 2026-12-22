import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

export const TWELVE_HOURS_MS = 12 * 60 * 60 * 1000;

const TERMINAL_BID_STATUSES = new Set(['accepted', 'rejected', 'withdrawn', 'expired']);

export function getUnitStep(unit) {
  return String(unit || '').toLowerCase() === 'box' ? 5 : 50;
}

export function getMinimumBidQuantity(availableStockKg, unit) {
  if (!Number.isFinite(availableStockKg) || availableStockKg <= 0) return 0;
  const step = getUnitStep(unit);
  return availableStockKg < step ? Math.floor(availableStockKg) : step;
}

export function isBidExpired(bid, nowMs = Date.now()) {
  return (
    typeof bid?.expiresAtMs === 'number' &&
    Number.isFinite(bid.expiresAtMs) &&
    bid.expiresAtMs <= nowMs
  );
}

export function canTransitionBidStatus(from, to, expiresAtMs, nowMs = Date.now()) {
  if (TERMINAL_BID_STATUSES.has(from)) return false;
  if (to === 'accepted' && typeof expiresAtMs === 'number' && expiresAtMs <= nowMs) {
    return false;
  }
  if (from === 'pending') {
    return (
      to === 'countered' ||
      to === 'accepted' ||
      to === 'rejected' ||
      to === 'withdrawn' ||
      to === 'expired'
    );
  }
  if (from === 'countered') {
    return to === 'accepted' || to === 'rejected' || to === 'withdrawn' || to === 'expired';
  }
  return false;
}

export function validateWholeRupee(value) {
  const num = Number(value);
  if (!Number.isSafeInteger(num) || num < 1 || num > 999999) {
    return { ok: false, error: 'Rate must be a whole number between ₹1 and ₹9,99,999.' };
  }
  return { ok: true, value: num };
}

function defaultListings() {
  return [
    {
      id: 'srv-lot-tomatoes',
      lotCode: 'TOM-402',
      name: 'Fresh Nashik Tomatoes',
      category: 'Vegetables',
      grade: 'Grade A',
      pricePerUnit: 28,
      unit: 'kg',
      availableStockKg: 1500,
      reservedStockKg: 0,
      status: 'active',
      imageUrl: '',
      imageUrls: [],
      storageNote: 'Cold Storage Bay #GV-402',
      sellerName: 'Green Valley Farms',
      sellerLocation: 'Nashik, MH',
      sellerPhone: '+91 98230 11223',
      sellerId: 'grower-default',
      isOwnFarm: true,
      listedForBids: true,
      harvestDate: 'Today',
    },
    {
      id: 'srv-lot-mangoes',
      lotCode: 'MAN-118',
      name: 'Golden Alphonso Mangoes',
      category: 'Fruits',
      grade: 'Premium',
      pricePerUnit: 120,
      unit: 'kg',
      availableStockKg: 800,
      reservedStockKg: 0,
      status: 'active',
      imageUrl: '',
      imageUrls: [],
      storageNote: 'Ripening Chamber #2',
      sellerName: 'Ratnagiri Orchards',
      sellerLocation: 'Ratnagiri, MH',
      sellerPhone: '+91 98221 44510',
      sellerId: 'grower-118',
      isOwnFarm: false,
      listedForBids: true,
      harvestDate: 'Today',
    },
    {
      id: 'srv-lot-onions',
      lotCode: 'ONI-319',
      name: 'Red Onions',
      category: 'Vegetables',
      grade: 'Grade A',
      pricePerUnit: 24,
      unit: 'kg',
      availableStockKg: 2400,
      reservedStockKg: 0,
      status: 'active',
      imageUrl: '',
      imageUrls: [],
      storageNote: 'Dry Vent Shed #4',
      sellerName: 'Kisan Agro Collective',
      sellerLocation: 'Perambalur, TN',
      sellerPhone: '+91 94430 88211',
      sellerId: 'grower-319',
      isOwnFarm: false,
      listedForBids: true,
      harvestDate: 'Yesterday',
    },
  ];
}

function makeInitialState() {
  return {
    version: 1,
    listings: defaultListings(),
    bids: [],
    orders: [],
    idempotency: {},
    billingOrders: {},
    billingByIdempotency: {},
    voucherRedemptions: {},
    businessVerifications: {},
  };
}

function applyPendingStockIfClear(listing, bids, soldDelta = 0) {
  const stillHasLiveBid = bids.some(
    (b) => b.listingId === listing.id && (b.status === 'pending' || b.status === 'countered')
  );
  if (!stillHasLiveBid && listing.pendingStockUpdate) {
    const soldSinceQueuedKg = (listing.pendingStockUpdate.soldSinceQueuedKg ?? 0) + soldDelta;
    const adjustedAvailable = Math.max(
      listing.reservedStockKg,
      listing.pendingStockUpdate.availableStockKg - soldSinceQueuedKg
    );
    return {
      ...listing,
      availableStockKg: adjustedAvailable,
      reservedStockKg: Math.min(adjustedAvailable, listing.reservedStockKg),
      pricePerUnit: listing.pendingStockUpdate.pricePerUnit,
      pendingStockUpdate: undefined,
    };
  }
  if (soldDelta > 0 && listing.pendingStockUpdate) {
    return {
      ...listing,
      pendingStockUpdate: {
        ...listing.pendingStockUpdate,
        soldSinceQueuedKg: (listing.pendingStockUpdate.soldSinceQueuedKg ?? 0) + soldDelta,
      },
    };
  }
  return listing;
}

export class AuthoritativeStore {
  constructor(dataFile = null) {
    this.dataFile = dataFile;
    this.state = makeInitialState();
    this._load();
  }

  _load() {
    if (!this.dataFile) return;
    try {
      if (!fs.existsSync(this.dataFile)) return;
      const raw = fs.readFileSync(this.dataFile, 'utf8');
      const parsed = JSON.parse(raw);
      if (parsed && Array.isArray(parsed.listings) && Array.isArray(parsed.bids)) {
        this.state = {
          ...makeInitialState(),
          ...parsed,
        };
      }
    } catch {
      // Fall back to fresh initial state if snapshot file is unreadable.
    }
  }

  _persist() {
    if (!this.dataFile) return;
    const dir = path.dirname(this.dataFile);
    fs.mkdirSync(dir, { recursive: true });
    const tmp = `${this.dataFile}.${process.pid}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(this.state, null, 2), 'utf8');
    fs.renameSync(tmp, this.dataFile);
  }

  expireOverdueBids(nowMs = Date.now()) {
    const expired = this.state.bids.filter(
      (b) => (b.status === 'pending' || b.status === 'countered') && isBidExpired(b, nowMs)
    );
    if (expired.length === 0) return 0;

    const expiredIds = new Set(expired.map((b) => b.id));
    this.state.bids = this.state.bids.map((b) =>
      expiredIds.has(b.id) ? { ...b, status: 'expired', updatedAtMs: nowMs } : b
    );
    this.state.listings = this.state.listings.map((listing) => {
      const released = expired
        .filter((b) => b.listingId === listing.id)
        .reduce((sum, b) => sum + b.requestedQtyKg, 0);
      if (!released) return listing;
      const updated = {
        ...listing,
        reservedStockKg: Math.max(0, listing.reservedStockKg - released),
      };
      return applyPendingStockIfClear(updated, this.state.bids, 0);
    });
    this.state.version += 1;
    this._persist();
    return expired.length;
  }

  getSnapshot(nowMs = Date.now()) {
    this.expireOverdueBids(nowMs);
    return {
      version: this.state.version,
      serverTimeMs: nowMs,
      listings: this.state.listings.map((l) => ({
        ...l,
        unlockedStockKg: Math.max(0, l.availableStockKg - l.reservedStockKg),
      })),
      bids: this.state.bids,
      orders: this.state.orders,
    };
  }

  upsertListing(input, nowMs = Date.now()) {
    this.expireOverdueBids(nowMs);
    const name = String(input?.name || '').trim();
    if (!name) return { ok: false, status: 400, error: 'Listing name is required.' };
    const priceCheck = validateWholeRupee(input?.pricePerUnit);
    if (!priceCheck.ok) return { ok: false, status: 400, error: priceCheck.error };
    const availableStockKg = Math.floor(Number(input?.availableStockKg));
    if (!Number.isSafeInteger(availableStockKg) || availableStockKg < 0) {
      return { ok: false, status: 400, error: 'Available stock must be a non-negative integer.' };
    }
    const unit = String(input?.unit || 'kg').toLowerCase() === 'box' ? 'box' : 'kg';
    const prefix = name.slice(0, 3).toUpperCase().replace(/[^A-Z]/g, 'LOT') || 'LOT';
    const id = typeof input?.id === 'string' && input.id.trim()
      ? input.id.trim()
      : `lot-${crypto.randomUUID().slice(0, 8)}`;

    const existing = this.state.listings.find((l) => l.id === id);
    if (existing) {
      return this.updateListing(id, input, nowMs);
    }

    const created = {
      id,
      lotCode: String(input?.lotCode || `${prefix}-${Math.floor(100 + Math.random() * 899)}`),
      name,
      category: String(input?.category || 'Vegetables'),
      grade: String(input?.grade || 'Grade A'),
      pricePerUnit: priceCheck.value,
      unit,
      availableStockKg,
      reservedStockKg: 0,
      status: input?.status === 'paused' ? 'paused' : 'active',
      imageUrl: String(input?.imageUrl || ''),
      imageUrls: Array.isArray(input?.imageUrls) ? input.imageUrls.filter((u) => typeof u === 'string') : [],
      storageNote: input?.storageNote ? String(input.storageNote) : undefined,
      sellerName: String(input?.sellerName || 'Grower'),
      sellerLocation: String(input?.sellerLocation || ''),
      sellerPhone: String(input?.sellerPhone || ''),
      sellerId: input?.sellerId ? String(input.sellerId) : 'grower-default',
      isOwnFarm: input?.isOwnFarm !== false,
      listedForBids: input?.listedForBids !== false,
      harvestDate: String(input?.harvestDate || 'Today'),
      updatedAtMs: nowMs,
    };
    this.state.listings = [created, ...this.state.listings];
    this.state.version += 1;
    this._persist();
    return { ok: true, status: 201, data: { version: this.state.version, listing: created } };
  }

  updateListing(id, patch, nowMs = Date.now()) {
    this.expireOverdueBids(nowMs);
    const idx = this.state.listings.findIndex((l) => l.id === id);
    if (idx === -1) return { ok: false, status: 404, error: 'Listing not found.' };

    const current = this.state.listings[idx];
    const hasLiveBid = this.state.bids.some(
      (b) => b.listingId === id && (b.status === 'pending' || b.status === 'countered')
    );

    if (patch?.listedForBids === false && hasLiveBid) {
      return {
        ok: false,
        status: 409,
        error: 'Cannot unlist a lot while active bids are open.',
      };
    }

    let next = { ...current, updatedAtMs: nowMs };
    if (typeof patch?.listedForBids === 'boolean') next.listedForBids = patch.listedForBids;
    if (patch?.status === 'active' || patch?.status === 'paused') next.status = patch.status;

    const wantsStockChange = patch?.availableStockKg !== undefined;
    const wantsPriceChange = patch?.pricePerUnit !== undefined;
    if (wantsStockChange || wantsPriceChange) {
      const targetStock = wantsStockChange
        ? Math.max(current.reservedStockKg, Math.floor(Number(patch.availableStockKg)))
        : current.availableStockKg;
      let targetPrice = current.pricePerUnit;
      if (wantsPriceChange) {
        const priceCheck = validateWholeRupee(patch.pricePerUnit);
        if (!priceCheck.ok) return { ok: false, status: 400, error: priceCheck.error };
        targetPrice = priceCheck.value;
      }
      if (!Number.isSafeInteger(targetStock) || targetStock < 0) {
        return { ok: false, status: 400, error: 'Invalid stock amount.' };
      }
      if (hasLiveBid) {
        next.pendingStockUpdate = {
          availableStockKg: targetStock,
          pricePerUnit: targetPrice,
          soldSinceQueuedKg: 0,
        };
      } else {
        next.availableStockKg = targetStock;
        next.pricePerUnit = targetPrice;
        next.pendingStockUpdate = undefined;
      }
    }

    this.state.listings[idx] = next;
    this.state.version += 1;
    this._persist();
    return { ok: true, status: 200, data: { version: this.state.version, listing: next } };
  }

  placeBid(input, idempotencyKey, nowMs = Date.now()) {
    this.expireOverdueBids(nowMs);
    const key = typeof idempotencyKey === 'string' && idempotencyKey.trim()
      ? idempotencyKey.trim()
      : null;

    if (key && this.state.idempotency[key]) {
      return {
        ok: true,
        status: 200,
        data: { ...this.state.idempotency[key], replayed: true },
      };
    }

    const bidId = typeof input?.id === 'string' && input.id.trim()
      ? input.id.trim()
      : `bid-${crypto.randomUUID().slice(0, 12)}`;
    const existingBid = this.state.bids.find((b) => b.id === bidId);
    if (existingBid) {
      const listing = this.state.listings.find((l) => l.id === existingBid.listingId);
      return {
        ok: true,
        status: 200,
        data: { version: this.state.version, bid: existingBid, listing, replayed: true },
      };
    }

    const listingIdx = this.state.listings.findIndex((l) => l.id === input?.listingId);
    if (listingIdx === -1) {
      return { ok: false, status: 404, error: 'Listing not found.' };
    }
    const listing = this.state.listings[listingIdx];

    if (listing.status === 'paused' || listing.listedForBids === false) {
      return { ok: false, status: 409, error: 'Listing is not accepting bids.' };
    }
    if (input?.buyerId && listing.sellerId && input.buyerId === listing.sellerId) {
      return { ok: false, status: 400, error: 'You cannot place a bid on your own listing.' };
    }

    const rateCheck = validateWholeRupee(input?.offeredPricePerKg);
    if (!rateCheck.ok) {
      return { ok: false, status: 400, error: rateCheck.error };
    }

    const qty = Number(input?.requestedQtyKg);
    const unlockedStock = Math.max(0, listing.availableStockKg - listing.reservedStockKg);
    const minQty = getMinimumBidQuantity(unlockedStock, listing.unit);
    if (unlockedStock <= 0) {
      return { ok: false, status: 409, error: 'All stock on this lot is currently reserved or sold.' };
    }
    if (!Number.isSafeInteger(qty) || qty < minQty) {
      return { ok: false, status: 400, error: `Minimum bid quantity is ${minQty} ${listing.unit}.` };
    }
    if (qty > unlockedStock) {
      return {
        ok: false,
        status: 409,
        error: `Only ${unlockedStock} ${listing.unit} is currently unlocked and available.`,
      };
    }

    const expiresAtMs = nowMs + TWELVE_HOURS_MS;
    const bid = {
      id: bidId,
      bidCode: `BID-${Math.floor(1000 + Math.random() * 8999)}`,
      listingId: listing.id,
      produceName: listing.name,
      grade: listing.grade,
      imageUrls: listing.imageUrls ?? (listing.imageUrl ? [listing.imageUrl] : []),
      buyerId: input?.buyerId ? String(input.buyerId) : 'buyer-default',
      buyerName: String(input?.buyerName || 'Buyer').trim() || 'Buyer',
      buyerLocation: String(input?.buyerLocation || '').trim(),
      buyerPhone: String(input?.buyerPhone || '').trim(),
      buyerVerified: Boolean(input?.buyerVerified),
      sellerName: listing.sellerName,
      sellerLocation: listing.sellerLocation,
      sellerPhone: listing.sellerPhone,
      timestamp: 'Just now',
      expiresAtMs,
      requestedQtyKg: qty,
      unit: listing.unit,
      offeredPricePerKg: rateCheck.value,
      listedPricePerKg: listing.pricePerUnit,
      status: 'pending',
      originRole: 'incoming',
      createdAtMs: nowMs,
      updatedAtMs: nowMs,
    };

    const updatedListing = {
      ...listing,
      reservedStockKg: Math.min(listing.availableStockKg, listing.reservedStockKg + qty),
      updatedAtMs: nowMs,
    };

    this.state.listings[listingIdx] = updatedListing;
    this.state.bids = [bid, ...this.state.bids];
    this.state.version += 1;

    const payload = { version: this.state.version, bid, listing: updatedListing };
    if (key) {
      this.state.idempotency[key] = payload;
    }
    this._persist();
    return { ok: true, status: 201, data: payload };
  }

  applyBidAction(bidId, input, nowMs = Date.now()) {
    this.expireOverdueBids(nowMs);
    const bidIdx = this.state.bids.findIndex((b) => b.id === bidId);
    if (bidIdx === -1) return { ok: false, status: 404, error: 'Bid not found.' };

    const bid = this.state.bids[bidIdx];
    const listingIdx = this.state.listings.findIndex((l) => l.id === bid.listingId);
    if (listingIdx === -1) return { ok: false, status: 404, error: 'Listing not found.' };
    const listing = this.state.listings[listingIdx];

    const action = String(input?.action || '').toLowerCase();
    const targetStatus =
      action === 'accept'
        ? 'accepted'
        : action === 'counter'
          ? 'countered'
          : action === 'withdraw'
            ? 'withdrawn'
            : action === 'reject' || action === 'decline'
              ? 'rejected'
              : null;

    if (!targetStatus) {
      return { ok: false, status: 400, error: 'Unsupported bid action.' };
    }

    if (!canTransitionBidStatus(bid.status, targetStatus, bid.expiresAtMs, nowMs)) {
      return {
        ok: false,
        status: 409,
        error: `Cannot transition bid from '${bid.status}' to '${targetStatus}'.`,
      };
    }

    if (targetStatus === 'countered') {
      const rateCheck = validateWholeRupee(input?.counterPricePerKg);
      if (!rateCheck.ok) return { ok: false, status: 400, error: rateCheck.error };
      const updatedBid = {
        ...bid,
        status: 'countered',
        counterPricePerKg: rateCheck.value,
        updatedAtMs: nowMs,
      };
      this.state.bids[bidIdx] = updatedBid;
      this.state.version += 1;
      this._persist();
      return {
        ok: true,
        status: 200,
        data: { version: this.state.version, bid: updatedBid, listing },
      };
    }

    if (targetStatus === 'accepted') {
      if (this.state.orders.some((o) => o.bidId === bid.id)) {
        const existingOrder = this.state.orders.find((o) => o.bidId === bid.id);
        return {
          ok: true,
          status: 200,
          data: { version: this.state.version, bid, listing, order: existingOrder, replayed: true },
        };
      }
      if (listing.availableStockKg < bid.requestedQtyKg) {
        return { ok: false, status: 409, error: 'Insufficient stock to accept this bid.' };
      }

      const finalPrice =
        bid.status === 'countered' && typeof bid.counterPricePerKg === 'number'
          ? bid.counterPricePerKg
          : bid.offeredPricePerKg;
      const updatedBid = { ...bid, status: 'accepted', updatedAtMs: nowMs };
      this.state.bids[bidIdx] = updatedBid;

      const order = {
        id: `ord-${crypto.randomUUID().slice(0, 12)}`,
        orderCode: `AC-${Math.floor(4100 + Math.random() * 5800)}`,
        bidId: bid.id,
        listingId: listing.id,
        produceName: bid.produceName,
        grade: bid.grade,
        buyerName: bid.buyerName,
        buyerLocation: bid.buyerLocation,
        buyerPhone: bid.buyerPhone,
        sellerName: listing.sellerName,
        sellerLocation: listing.sellerLocation,
        sellerPhone: listing.sellerPhone,
        confirmedQtyKg: bid.requestedQtyKg,
        unit: bid.unit,
        acceptedPricePerKg: finalPrice,
        totalValue: finalPrice * bid.requestedQtyKg,
        status: 'active',
        acceptedDate: new Date(nowMs).toISOString(),
        paymentNote: 'Contact unlocked · Pending direct settlement',
        deliveryNote: 'Coordinate pickup with counterparty',
        rolePerspective: 'both',
      };

      const deductedListing = {
        ...listing,
        availableStockKg: Math.max(0, listing.availableStockKg - bid.requestedQtyKg),
        reservedStockKg: Math.min(
          Math.max(0, listing.availableStockKg - bid.requestedQtyKg),
          Math.max(0, listing.reservedStockKg - bid.requestedQtyKg)
        ),
        updatedAtMs: nowMs,
      };
      this.state.listings[listingIdx] = applyPendingStockIfClear(
        deductedListing,
        this.state.bids,
        bid.requestedQtyKg
      );
      this.state.orders = [order, ...this.state.orders];
      this.state.version += 1;
      this._persist();
      return {
        ok: true,
        status: 200,
        data: {
          version: this.state.version,
          bid: updatedBid,
          listing: this.state.listings[listingIdx],
          order,
        },
      };
    }

    // rejected or withdrawn
    const updatedBid = {
      ...bid,
      status: targetStatus,
      rejectionReason:
        typeof input?.reason === 'string' && input.reason.trim()
          ? input.reason.trim()
          : undefined,
      updatedAtMs: nowMs,
    };
    this.state.bids[bidIdx] = updatedBid;
    const releasedListing = {
      ...listing,
      reservedStockKg: Math.max(0, listing.reservedStockKg - bid.requestedQtyKg),
      updatedAtMs: nowMs,
    };
    this.state.listings[listingIdx] = applyPendingStockIfClear(
      releasedListing,
      this.state.bids,
      0
    );
    this.state.version += 1;
    this._persist();
    return {
      ok: true,
      status: 200,
      data: {
        version: this.state.version,
        bid: updatedBid,
        listing: this.state.listings[listingIdx],
      },
    };
  }

  reconcileBillingOrder(idempotencyKey) {
    const orderId = this.state.billingByIdempotency[idempotencyKey];
    if (!orderId) return null;
    return this.state.billingOrders[orderId] ?? null;
  }

  applyWebhookOutcome(outcome) {
    const orderId = String(outcome?.orderId || '').trim();
    const revision = Number(outcome?.revision);
    const status = String(outcome?.status || '').trim();
    const allowedStatuses = new Set([
      'processing',
      'successful',
      'failed',
      'cancelled',
      'pending',
      'expired',
      'refunded',
    ]);
    if (!orderId || !Number.isSafeInteger(revision) || revision < 0 || !allowedStatuses.has(status)) {
      return { ok: false, status: 400, error: 'Invalid webhook payload.' };
    }

    const previous = this.state.billingOrders[orderId];
    if (previous) {
      if (revision <= previous.revision) {
        return { ok: true, status: 200, data: { ignored: true, order: previous } };
      }
      if (previous.status === 'refunded' && status !== 'refunded') {
        return { ok: true, status: 200, data: { ignored: true, order: previous } };
      }
      if (previous.status === 'successful' && status !== 'successful' && status !== 'refunded') {
        return { ok: true, status: 200, data: { ignored: true, order: previous } };
      }
    }

    const noPayment =
      Boolean(outcome?.noPayment) && ['failed', 'cancelled', 'expired'].includes(status);
    const next = {
      ...(previous ?? {}),
      orderId,
      revision,
      status,
      noPayment,
      retrySafe: outcome?.retrySafe === true && noPayment,
      reference: outcome?.reference ? String(outcome.reference) : previous?.reference,
      confirmedAmountPaise:
        typeof outcome?.confirmedAmountPaise === 'number'
          ? outcome.confirmedAmountPaise
          : previous?.confirmedAmountPaise,
      walletCreditedPaise:
        typeof outcome?.walletCreditedPaise === 'number'
          ? outcome.walletCreditedPaise
          : previous?.walletCreditedPaise,
      walletBalancePaise:
        typeof outcome?.walletBalancePaise === 'number'
          ? outcome.walletBalancePaise
          : previous?.walletBalancePaise,
      membershipExpiresAt:
        typeof outcome?.membershipExpiresAt === 'string'
          ? outcome.membershipExpiresAt
          : previous?.membershipExpiresAt,
      updatedAtMs: Date.now(),
    };
    this.state.billingOrders[orderId] = next;
    this._persist();
    return { ok: true, status: 200, data: { ignored: false, order: next } };
  }
}
