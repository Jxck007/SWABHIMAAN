import { useEffect, useState } from 'react';
import { Lock, Minus, Package, Plus, X } from 'lucide-react';
import { formatINR, formatNumberIN } from '../../data/seedData';
import type { ProduceListing } from '../../types';

interface UpdateStockSheetProps {
  listing: ProduceListing | null;
  hasActiveBids?: boolean;
  onClose: () => void;
  onSave: (listingId: string, newStockKg: number, newPricePerUnit: number) => void;
}

function snapToStep(val: number, min: number, step: number): number {
  const snapped = Math.round(val / step) * step;
  return Math.max(min, snapped);
}

export function UpdateStockSheet({
  listing,
  hasActiveBids = false,
  onClose,
  onSave,
}: UpdateStockSheetProps) {
  const [value, setValue] = useState<number>(0);
  const [rate, setRate] = useState<string>('');
  const [showMinWarning, setShowMinWarning] = useState(false);

  const step = listing?.unit === 'box' ? 5 : 50;

  useEffect(() => {
    if (listing) {
      const unitStep = listing.unit === 'box' ? 5 : 50;
      const initialQty = listing.pendingStockUpdate?.availableStockKg ?? listing.availableStockKg;
      const initialRate = listing.pendingStockUpdate?.pricePerUnit ?? listing.pricePerUnit;
      setValue(snapToStep(initialQty, listing.reservedStockKg, unitStep));
      setRate(String(initialRate));
      setShowMinWarning(false);
    }
  }, [listing]);

  if (!listing) return null;

  const minAllowed = Math.ceil(listing.reservedStockKg / step) * step;

  const applyValue = (next: number) => {
    const snapped = snapToStep(next, minAllowed, step);
    if (next < minAllowed) {
      setShowMinWarning(true);
      setValue(minAllowed);
      return;
    }
    setShowMinWarning(false);
    setValue(snapped);
  };

  const parsedRate = Number(rate);
  const validRate = Number.isFinite(parsedRate) && parsedRate > 0;

  const handleSave = () => {
    if (!validRate) return;
    const safe = snapToStep(value, minAllowed, step);
    onSave(listing.id, safe, parsedRate);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-inverse-surface/55 backdrop-blur-[2px] flex items-end md:items-center justify-center animate-fade-in"
      onClick={onClose}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="update-stock-title"
        onClick={(e) => e.stopPropagation()}
        className="w-full md:max-w-md bg-surface-container-lowest rounded-t-3xl md:rounded-2xl sheet-elevation md:modal-elevation flex flex-col animate-sheet-up"
      >
        {/* Drag Handle (Mobile) */}
        <div className="pt-3 pb-1 flex justify-center md:hidden">
          <div className="w-10 h-1 bg-outline-variant rounded-full" />
        </div>

        {/* Sheet Header */}
        <div className="px-5 pt-2 pb-4 flex items-center justify-between border-b border-surface-container-high">
          <h2
            id="update-stock-title"
            className="font-display text-[19px] font-bold text-on-surface"
          >
            Update Inventory & Rate
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="w-9 h-9 rounded-full flex items-center justify-center text-on-surface-variant hover:bg-surface-container-low transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Sheet Body */}
        <div className="px-5 py-4 space-y-4">
          {/* Produce Summary Header */}
          <div className="bg-surface-container-low border border-outline-variant rounded-xl p-3.5 space-y-1.5">
            <p className="text-[14px] font-bold text-on-surface">
              {listing.name} · Listed {formatINR(listing.pricePerUnit)}/{listing.unit}
            </p>
            <div className="flex items-center justify-between text-on-surface-variant text-[12px]">
              <span className="inline-flex items-center gap-1.5">
                <Package className="w-4 h-4 text-primary shrink-0" />
                Available:{' '}
                <strong className="text-on-surface tabular-nums">
                  {formatNumberIN(listing.availableStockKg)} {listing.unit}
                </strong>
              </span>
              <span className="px-2 py-0.5 rounded-full bg-secondary-container text-on-secondary-container font-semibold text-[11px]">
                {step} {listing.unit} steps
              </span>
            </div>
          </div>

          {/* Live Bid Lock / Queue Notice */}
          {hasActiveBids && (
            <div className="flex items-start gap-2.5 bg-amber-50 border border-amber-200 rounded-xl p-3">
              <Lock className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
              <p className="text-[12px] text-amber-900 font-semibold leading-snug">
                Live bid active — stock & rate cannot change while a bid is live. Your update will
                be queued and applied automatically once the active bid closes.
              </p>
            </div>
          )}
          {!hasActiveBids && minAllowed > 0 && (
            <div className="flex items-start gap-2.5 bg-secondary-container/45 border border-secondary-fixed-dim rounded-xl p-3">
              <Lock className="w-4 h-4 text-on-secondary-fixed-variant shrink-0 mt-0.5" />
              <p className="text-[12px] text-on-secondary-fixed-variant font-semibold leading-snug">
                {formatNumberIN(minAllowed)} {listing.unit} reserved in active bids. Existing buyer
                offers stay at their bid qty & price.
              </p>
            </div>
          )}

          {/* New Available Stock Input with +/- 50 Stepper */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label
                htmlFor="stock-stepper-input"
                className="block text-[12px] font-semibold text-on-surface"
              >
                Available stock (multiples of {step} {listing.unit})
              </label>
              <span className="text-[11px] text-on-surface-variant font-medium">
                Custom buyer qty allowed
              </span>
            </div>
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                aria-label={`Decrease stock by ${step} ${listing.unit}`}
                onClick={() => applyValue(value - step)}
                className="w-14 h-12 rounded-xl bg-surface-container-lowest border border-outline-variant text-on-surface flex items-center justify-center gap-0.5 hover:bg-surface-container-low active:scale-95 transition-transform shrink-0 font-bold text-[12px]"
              >
                <Minus className="w-3.5 h-3.5" />
                <span>{step}</span>
              </button>
              <div className="relative flex-1">
                <input
                  id="stock-stepper-input"
                  type="number"
                  min={minAllowed}
                  step={step}
                  readOnly
                  value={value}
                  className="w-full h-12 pl-4 pr-12 rounded-xl bg-surface-container-low/60 border border-outline-variant font-display text-[22px] font-bold text-on-surface tabular-nums cursor-default"
                />
                <span className="absolute right-4 top-1/2 -translate-y-1/2 text-[13px] font-bold text-on-surface-variant pointer-events-none">
                  {listing.unit}
                </span>
              </div>
              <button
                type="button"
                aria-label={`Increase stock by ${step} ${listing.unit}`}
                onClick={() => applyValue(value + step)}
                className="w-14 h-12 rounded-xl bg-surface-container-lowest border border-outline-variant text-on-surface flex items-center justify-center gap-0.5 hover:bg-surface-container-low active:scale-95 transition-transform shrink-0 font-bold text-[12px]"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>{step}</span>
              </button>
            </div>
            {showMinWarning && (
              <p className="text-[12px] text-error font-semibold">
                Cannot reduce below {formatNumberIN(minAllowed)} {listing.unit} reserved in active
                bids.
              </p>
            )}
          </div>

          {/* Asking Rate Input */}
          <div className="space-y-1.5">
            <label
              htmlFor="stock-rate-input"
              className="block text-[12px] font-semibold text-on-surface"
            >
              Asking rate (₹/{listing.unit})
            </label>
            <div className="relative">
              <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[15px] font-bold text-primary">
                ₹
              </span>
              <input
                id="stock-rate-input"
                type="number"
                min={1}
                step="0.5"
                value={rate}
                onChange={(e) => setRate(e.target.value)}
                className="w-full h-12 pl-8 pr-14 rounded-xl bg-surface-container-lowest border border-outline-variant focus:border-2 focus:border-primary focus:outline-none font-display text-[18px] font-bold text-on-surface tabular-nums"
              />
              <span className="absolute right-4 top-1/2 -translate-y-1/2 text-[12px] font-semibold text-on-surface-variant">
                /{listing.unit}
              </span>
            </div>
          </div>
        </div>

        {/* Sticky Bottom Row */}
        <div className="px-5 py-4 bg-surface-container-lowest border-t border-surface-container-high flex items-center gap-3 md:rounded-b-2xl">
          <button
            type="button"
            onClick={onClose}
            className="flex-1 h-12 rounded-xl bg-surface-container-lowest border border-outline-variant text-on-surface text-[14px] font-semibold hover:bg-surface-container-low active:scale-[0.98] transition-all"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={!validRate}
            onClick={handleSave}
            className="flex-1 h-12 rounded-xl bg-primary-container text-on-primary text-[14px] font-semibold hover:bg-primary active:scale-[0.98] transition-all shadow-xs disabled:opacity-50"
          >
            {hasActiveBids ? 'Queue Stock Update' : 'Save Changes'}
          </button>
        </div>
      </section>
    </div>
  );
}
