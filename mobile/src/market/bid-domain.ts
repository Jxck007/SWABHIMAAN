export const TWELVE_HOURS_MS = 12 * 60 * 60 * 1000;

export type CanonicalBidStatus =
  | 'pending'
  | 'countered'
  | 'accepted'
  | 'rejected'
  | 'withdrawn'
  | 'expired';

export type BuyerBidStatus =
  | 'counteroffer'
  | 'awaiting'
  | 'top_bidder'
  | 'accepted'
  | 'declined'
  | 'withdrawn'
  | 'expired';

const TERMINAL_BUYER_STATUSES = new Set<BuyerBidStatus>([
  'accepted',
  'declined',
  'withdrawn',
  'expired',
]);

export function isTerminalBuyerStatus(status: BuyerBidStatus): boolean {
  return TERMINAL_BUYER_STATUSES.has(status);
}

export function isBidExpired(expiresAtMs: number | undefined, nowMs = Date.now()): boolean {
  return typeof expiresAtMs === 'number' && Number.isFinite(expiresAtMs) && expiresAtMs <= nowMs;
}

export function canTransitionBuyerStatus(
  from: BuyerBidStatus,
  to: BuyerBidStatus,
  expiresAtMs?: number,
  nowMs = Date.now()
): boolean {
  if (isTerminalBuyerStatus(from)) {
    return false;
  }
  if (to === 'accepted' && isBidExpired(expiresAtMs, nowMs)) {
    return false;
  }
  if (from === 'awaiting' || from === 'top_bidder') {
    return (
      to === 'counteroffer' ||
      to === 'accepted' ||
      to === 'declined' ||
      to === 'withdrawn' ||
      to === 'expired' ||
      to === 'top_bidder'
    );
  }
  if (from === 'counteroffer') {
    return to === 'accepted' || to === 'declined' || to === 'withdrawn' || to === 'expired';
  }
  return false;
}

export function getMinimumLotQuantity(availableKg: number, step = 50): number {
  if (!Number.isSafeInteger(availableKg) || availableKg <= 0) return 0;
  return availableKg < step ? availableKg : step;
}

export function validateWholeRupeeRate(raw: string):
  | { ok: true; value: number }
  | { ok: false; error: string } {
  const trimmed = raw.trim();
  if (!trimmed) {
    return { ok: false, error: 'Enter an offer rate in ₹/kg.' };
  }
  if (trimmed.includes('.')) {
    return { ok: false, error: 'Enter a whole ₹ amount (decimals are not supported).' };
  }
  if (!/^[0-9]+$/.test(trimmed)) {
    return { ok: false, error: 'Enter digits only for offer rate.' };
  }
  const value = Number(trimmed);
  if (!Number.isSafeInteger(value) || value < 1 || value > 999999) {
    return { ok: false, error: 'Offer rate must be between ₹1 and ₹9,99,999.' };
  }
  return { ok: true, value };
}

export function validateBidSubmission(input: {
  availableKg: number;
  quantityRaw: string;
  rateRaw: string;
  step?: number;
  isOwnListing?: boolean;
}):
  | { ok: true; price: number; quantityKg: number }
  | { ok: false; error: string } {
  if (input.isOwnListing) {
    return { ok: false, error: 'You cannot place a bid on your own listing.' };
  }
  if (!Number.isSafeInteger(input.availableKg) || input.availableKg <= 0) {
    return { ok: false, error: 'This lot is currently out of stock.' };
  }
  const rateCheck = validateWholeRupeeRate(input.rateRaw);
  if (!rateCheck.ok) {
    return rateCheck;
  }
  const qtyTrimmed = input.quantityRaw.trim();
  if (!qtyTrimmed || !/^[0-9]+$/.test(qtyTrimmed)) {
    return { ok: false, error: 'Enter a whole number quantity in Kg.' };
  }
  const quantityKg = Number(qtyTrimmed);
  const step = input.step ?? 50;
  const minQty = getMinimumLotQuantity(input.availableKg, step);
  if (!Number.isSafeInteger(quantityKg) || quantityKg < Math.max(1, minQty)) {
    return { ok: false, error: `Minimum bid quantity is ${minQty} Kg.` };
  }
  if (quantityKg > input.availableKg) {
    return { ok: false, error: `Quantity cannot exceed available stock (${input.availableKg} Kg).` };
  }
  return { ok: true, price: rateCheck.value, quantityKg };
}

/** Compare rates and quantities only within the same unit. Never infer a kg/box conversion. */
export function filterLotsByUnit<T extends { unit?: 'kg' | 'box'; askingRate: number; availableKg: number }>(
  lots: readonly T[],
  filter: { unit: 'all' | 'kg' | 'box'; minPrice: string; maxPrice: string; minQuantity: string; sortBy: 'price_asc' | 'price_desc' | 'stock_desc' },
): T[] {
  return lots.filter(lot => {
    const unit = lot.unit ?? 'kg';
    if (filter.unit === 'all') return true;
    if (unit !== filter.unit) return false;
    const min = Number(filter.minPrice || 0);
    const max = filter.maxPrice ? Number(filter.maxPrice) : Infinity;
    return lot.askingRate >= min && lot.askingRate <= max && lot.availableKg >= Number(filter.minQuantity || 0);
  }).sort((a, b) => {
    const aUnit = a.unit ?? 'kg';
    const bUnit = b.unit ?? 'kg';
    if (aUnit !== bUnit) return aUnit === 'kg' ? -1 : 1;
    if (filter.sortBy === 'price_desc') return b.askingRate - a.askingRate;
    if (filter.sortBy === 'stock_desc') return b.availableKg - a.availableKg;
    return a.askingRate - b.askingRate;
  });
}

export function validateUnitFilters(filter: { unit: 'all' | 'kg' | 'box'; minPrice: string; maxPrice: string; minQuantity: string }): boolean {
  if (filter.unit === 'all') return !filter.minPrice && !filter.maxPrice && !filter.minQuantity;
  const values = [filter.minPrice, filter.maxPrice, filter.minQuantity];
  if (values.some(value => value !== '' && (!/^\d+$/.test(value) || !Number.isSafeInteger(Number(value))))) return false;
  return !filter.minPrice || !filter.maxPrice || Number(filter.minPrice) <= Number(filter.maxPrice);
}
