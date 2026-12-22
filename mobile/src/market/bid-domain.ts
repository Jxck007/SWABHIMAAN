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
  if (!Number.isFinite(availableKg) || availableKg <= 0) return 0;
  return availableKg < step ? Math.floor(availableKg) : step;
}

export function validateWholeRupeeRate(raw: string, unit: 'kg'|'box'='kg'):
  | { ok: true; value: number }
  | { ok: false; error: string } {
  const trimmed = raw.trim();
  if (!trimmed) {
    return { ok: false, error: `Enter an offer rate in ₹/${unit}.` };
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
  unit?: 'kg'|'box';
  isOwnListing?: boolean;
}):
  | { ok: true; price: number; quantityKg: number }
  | { ok: false; error: string } {
  if (input.isOwnListing) {
    return { ok: false, error: 'You cannot place a bid on your own listing.' };
  }
  if (!Number.isFinite(input.availableKg) || input.availableKg <= 0) {
    return { ok: false, error: 'This lot is currently out of stock.' };
  }
  const unit=input.unit??'kg';
  const rateCheck = validateWholeRupeeRate(input.rateRaw,unit);
  if (!rateCheck.ok) {
    return rateCheck;
  }
  const qtyTrimmed = input.quantityRaw.trim();
  if (!qtyTrimmed || !/^[0-9]+$/.test(qtyTrimmed)) {
    return { ok: false, error: `Enter a whole number quantity in ${unit}.` };
  }
  const quantityKg = Number(qtyTrimmed);
  const step = unit==='box'?5:(input.step??50);
  const minQty = getMinimumLotQuantity(input.availableKg, step);
  if (!Number.isSafeInteger(quantityKg) || quantityKg < minQty) {
    return { ok: false, error: `Minimum bid quantity is ${minQty} ${unit}.` };
  }
  if (quantityKg > input.availableKg) {
    return { ok: false, error: `Quantity cannot exceed available stock (${input.availableKg} ${unit}).` };
  }
  if(quantityKg!==input.availableKg && quantityKg%step!==0) return {ok:false,error:`Use ${step} ${unit} increments, or the full available stock.`};
  if(!Number.isSafeInteger(quantityKg*rateCheck.value))return {ok:false,error:'Offer total is too large.'};
  return { ok: true, price: rateCheck.value, quantityKg };
}
