import { useEffect, useState } from 'react';
import { Minus, Plus, X } from 'lucide-react';
import { formatINR, formatNumberIN } from '../../data/seedData';
import type { BidRecord } from '../../types';

interface CounterofferSheetProps {
  bid: BidRecord | null;
  onClose: () => void;
  onSubmit: (bidId: string, counterRatePerKg: number) => void;
}

export function CounterofferSheet({ bid, onClose, onSubmit }: CounterofferSheetProps) {
  const [rateRaw, setRateRaw] = useState<string>('0');
  const [rateError, setRateError] = useState<string | null>(null);

  useEffect(() => {
    if (bid) {
      const midpoint =
        typeof bid.counterPricePerKg === 'number'
          ? Math.round(bid.counterPricePerKg)
          : Math.round((bid.offeredPricePerKg + bid.listedPricePerKg) / 2);
      setRateRaw(String(Math.max(1, midpoint)));
      setRateError(null);
    }
  }, [bid]);

  if (!bid) return null;

  const hasDecimal = rateRaw.includes('.');
  const rate = /^[0-9]+$/.test(rateRaw.trim()) ? Number(rateRaw.trim()) : 0;
  const recalculatedTotal = rate * bid.requestedQtyKg;

  const handleConfirm = () => {
    if (hasDecimal) {
      setRateError('Enter a whole ₹ amount (decimals are not supported).');
      return;
    }
    if (!Number.isSafeInteger(rate) || rate < 1) {
      setRateError('Enter a valid counter rate of at least ₹1.');
      return;
    }
    onSubmit(bid.id, rate);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-on-surface/50 backdrop-blur-[2px] flex items-end md:items-center justify-center animate-fade-in"
      onClick={onClose}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="counteroffer-title"
        onClick={(e) => e.stopPropagation()}
        className="w-full md:max-w-md bg-surface-container-lowest rounded-t-3xl md:rounded-2xl sheet-elevation md:modal-elevation flex flex-col max-h-[90vh] animate-sheet-up"
      >
        {/* Drag Handle (Mobile) */}
        <div className="w-full flex justify-center pt-3 pb-1 md:hidden">
          <div className="w-10 h-1 rounded-full bg-outline-variant" />
        </div>

        {/* Header */}
        <div className="flex items-center justify-between px-5 pt-2 pb-4 border-b border-surface-container-high">
          <h2
            id="counteroffer-title"
            className="font-display text-[21px] font-bold text-on-surface"
          >
            Send Counteroffer
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="w-9 h-9 rounded-full flex items-center justify-center text-on-surface-variant hover:bg-surface-container-low active:scale-95 transition-transform"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="px-5 py-4 space-y-5 overflow-y-auto">
          {/* Reference Box */}
          <div className="bg-surface-container-low border border-surface-container-high rounded-2xl p-4 space-y-3">
            <p className="text-[14px] font-semibold text-on-surface leading-snug">
              {bid.status === 'accepted'
                ? bid.buyerName
                : `Verified Buyer #${bid.bidCode.replace(/^BID-/i, '')}`}{' '}
              · {bid.produceName} · {formatNumberIN(bid.requestedQtyKg)} {bid.unit}
            </p>
            <div className="grid grid-cols-2 gap-3 pt-2.5 border-t border-surface-container-high">
              <div>
                <span className="block text-[12px] text-on-surface-variant">
                  Original Offer
                </span>
                <span className="font-display text-[17px] font-bold text-on-surface tabular-nums">
                  {formatINR(bid.offeredPricePerKg)}/{bid.unit}
                </span>
              </div>
              <div className="text-right">
                <span className="block text-[12px] text-on-surface-variant">
                  Listed Price
                </span>
                <span className="font-display text-[17px] font-bold text-primary tabular-nums">
                  {formatINR(bid.listedPricePerKg)}/{bid.unit}
                </span>
              </div>
            </div>
          </div>

          {/* Counter Rate Input with +/- ₹1 Stepper */}
          <div className="space-y-2">
            <label
              htmlFor="counter-rate-input"
              className="block text-[12px] font-semibold text-on-surface"
            >
              Your Counter Rate (₹/{bid.unit})
            </label>
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                aria-label="Decrease rate"
                onClick={() => {
                  setRateRaw(String(Math.max(1, (rate || 1) - 1)));
                  setRateError(null);
                }}
                className="w-12 h-12 flex items-center justify-center rounded-xl border border-surface-container-high bg-surface-container-lowest text-on-surface hover:bg-surface-container-low active:scale-95 transition-transform shrink-0"
              >
                <Minus className="w-5 h-5" />
              </button>
              <div className="relative flex-1">
                <span className="absolute left-4 top-1/2 -translate-y-1/2 font-display text-[20px] font-bold text-on-surface-variant pointer-events-none">
                  ₹
                </span>
                <input
                  id="counter-rate-input"
                  type="text"
                  inputMode="decimal"
                  value={rateRaw}
                  onChange={(e) => {
                    setRateRaw(e.target.value.replace(/[^0-9.]/g, ''));
                    setRateError(null);
                  }}
                  className="w-full h-12 pl-9 pr-4 rounded-xl bg-surface-container-lowest border border-surface-container-high focus:border-2 focus:border-primary-container font-display text-[22px] font-bold text-on-surface text-center outline-none tabular-nums"
                />
              </div>
              <button
                type="button"
                aria-label="Increase rate"
                onClick={() => {
                  setRateRaw(String(Math.max(1, rate) + 1));
                  setRateError(null);
                }}
                className="w-12 h-12 flex items-center justify-center rounded-xl border border-surface-container-high bg-surface-container-lowest text-on-surface hover:bg-surface-container-low active:scale-95 transition-transform shrink-0"
              >
                <Plus className="w-5 h-5" />
              </button>
            </div>
            {rateError && <p className="text-[12px] font-medium text-error">{rateError}</p>}
          </div>

          {/* Recalculated Total Offer Value Box */}
          <div className="bg-secondary-container/45 border border-secondary-fixed-dim rounded-2xl p-4 flex items-center justify-between gap-3">
            <div>
              <span className="block text-[12px] font-semibold text-on-secondary-fixed-variant">
                Total Offer
              </span>
              <span className="block text-[12px] text-on-secondary-container mt-0.5 tabular-nums">
                {formatNumberIN(bid.requestedQtyKg)} {bid.unit} × {formatINR(rate)}/{bid.unit}
              </span>
            </div>
            <div className="text-right shrink-0">
              <span className="font-display text-[24px] sm:text-[26px] font-bold text-primary tabular-nums">
                {formatINR(recalculatedTotal)}
              </span>
            </div>
          </div>
        </div>

        {/* Sticky Bottom Action Row */}
        <div className="px-5 py-4 bg-surface-container-lowest border-t border-surface-container-high flex items-center gap-3 md:rounded-b-2xl">
          <button
            type="button"
            onClick={onClose}
            className="flex-1 h-12 rounded-xl border border-surface-container-high bg-surface-container-lowest text-on-surface text-[14px] font-semibold hover:bg-surface-container-low active:scale-[0.98] transition-all"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleConfirm}
            className="flex-[1.5] h-12 rounded-xl bg-primary-container text-on-primary text-[14px] font-semibold hover:bg-primary active:scale-[0.98] transition-all shadow-xs"
          >
            Send Counteroffer
          </button>
        </div>
      </section>
    </div>
  );
}
