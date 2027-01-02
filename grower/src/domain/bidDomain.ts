import type { BidRecord, BidStatus } from '../types';

export const TWELVE_HOURS_MS = 12 * 60 * 60 * 1000;

const TERMINAL_STATUSES = new Set<BidStatus>(['accepted', 'rejected', 'expired']);

export function isTerminalBidStatus(status: BidStatus): boolean {
  return TERMINAL_STATUSES.has(status);
}

export function isBidExpired(expiresAtMs: number | undefined, nowMs = Date.now()): boolean {
  return typeof expiresAtMs === 'number' && Number.isFinite(expiresAtMs) && expiresAtMs <= nowMs;
}

export function canTransitionBidStatus(
  from: BidStatus,
  to: BidStatus,
  expiresAtMs?: number,
  nowMs = Date.now()
): boolean {
  if (isTerminalBidStatus(from)) {
    return false;
  }
  if ((to === 'accepted' || to === 'countered') && isBidExpired(expiresAtMs, nowMs)) {
    return false;
  }
  if (from === 'pending') {
    return to === 'countered' || to === 'accepted' || to === 'rejected' || to === 'expired';
  }
  if (from === 'countered') {
    return to === 'accepted' || to === 'rejected' || to === 'expired';
  }
  return false;
}

export function getUnitStep(unit: string): number {
  return unit === 'box' ? 5 : 50;
}

export function getMinimumBidQuantity(availableStockKg: number, unit: string): number {
  if (!Number.isFinite(availableStockKg) || availableStockKg <= 0) return 0;
  const step = getUnitStep(unit);
  return availableStockKg < step ? Math.floor(availableStockKg) : step;
}

export function validateWholeRate(raw: string):
  | { ok: true; value: number }
  | { ok: false; error: string } {
  const trimmed = raw.trim();
  if (!trimmed) {
    return { ok: false, error: 'Enter a rate in ₹.' };
  }
  if (trimmed.includes('.')) {
    return { ok: false, error: 'Enter a whole ₹ amount (decimals are not supported).' };
  }
  if (!/^[0-9]+$/.test(trimmed)) {
    return { ok: false, error: 'Enter digits only for rate.' };
  }
  const value = Number(trimmed);
  if (!Number.isSafeInteger(value) || value < 1 || value > 999999) {
    return { ok: false, error: 'Rate must be between ₹1 and ₹9,99,999.' };
  }
  return { ok: true, value };
}


// Inventory amounts are exact counts; the buyer's minimum bid step does not
// determine how much produce a grower is allowed to list or retain.
export function validateExactStockQuantity(raw: string | number, reserved: number): number | null {
  if (typeof raw === 'string' && !/^[0-9]+$/.test(raw.trim())) return null;
  const value = Number(raw);
  return Number.isSafeInteger(value) && Number.isSafeInteger(reserved) &&
    reserved >= 0 && value >= reserved ? value : null;
}

/** Units are whole counts under the existing trading contract; never sanitize a fraction into a different quantity. */
export function validateBidQuantity(raw: string | number, available: number, unit: string): number | null {
  const quantity = validateExactStockQuantity(raw, getMinimumBidQuantity(available, unit));
  return quantity !== null && quantity > 0 && Number.isSafeInteger(available) && quantity <= available ? quantity : null;
}

export const STOCK_GONE_REASON = 'Not enough stock left after another offer was accepted.';

const isOpen = (bid: Pick<BidRecord, 'status'>) => bid.status === 'pending' || bid.status === 'countered';

/** Quantity asked for by open offers on these lots. It holds no stock and can exceed it. */
export function openOfferQty(bids: BidRecord[], listingIds: string[]): number {
  return bids.reduce((sum, b) => isOpen(b) && listingIds.includes(b.listingId) ? sum + b.requestedQtyKg : sum, 0);
}

/** After an accept, close the open offers on the lot that the remaining stock can no longer fill. */
export function closeOffersThatNoLongerFit(bids: BidRecord[], listingId: string, remaining: number): BidRecord[] {
  return bids.map(b => b.listingId === listingId && isOpen(b) && b.requestedQtyKg > remaining
    ? { ...b, status: 'rejected' as const, rejectionReason: STOCK_GONE_REASON } : b);
}

export type ExpectedBidTerms = { expectedRate: number; requestedQtyKg: number; unit: string };
/** Acceptance must refer to the exact current counteroffer or an already accepted replay. */
export function matchesExpectedBidTerms(bid: BidRecord, terms: ExpectedBidTerms): boolean {
  const rate = bid.counterPricePerKg ?? bid.offeredPricePerKg;
  return (bid.status === 'countered' || bid.status === 'accepted') &&
    Number.isSafeInteger(terms.expectedRate) && Number.isSafeInteger(terms.requestedQtyKg) &&
    terms.expectedRate === rate && terms.requestedQtyKg === bid.requestedQtyKg && terms.unit === bid.unit;
}
