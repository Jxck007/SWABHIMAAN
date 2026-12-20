import { useEffect, useState } from 'react';
import { Lock, Minus, Package, Plus, X } from 'lucide-react';
import { formatINR, formatNumberIN } from '../../data/seedData';
import type { ProduceListing } from '../../types';

interface UpdateStockSheetProps {
  listing: ProduceListing | null;
  onClose: () => void;
  onSave: (listingId: string, newStockKg: number) => void;
}

const STEP = 50;

export function UpdateStockSheet({ listing, onClose, onSave }: UpdateStockSheetProps) {
  const [value, setValue] = useState<number>(0);
  const [showMinWarning, setShowMinWarning] = useState(false);

  useEffect(() => {
    if (listing) {
      setValue(listing.availableStockKg);
      setShowMinWarning(false);
    }
  }, [listing]);

  if (!listing) return null;

  const minAllowed = listing.reservedStockKg;

  const applyValue = (next: number) => {
    if (next < minAllowed) {
      setShowMinWarning(true);
      setValue(minAllowed);
      return;
    }
    setShowMinWarning(false);
    setValue(next);
  };

  const handleSave = () => {
    const safe = Math.max(minAllowed, value);
    onSave(listing.id, safe);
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
            Update Stock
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
              {listing.name} ({listing.grade}) · Listed {formatINR(listing.pricePerUnit)}/
              {listing.unit}
            </p>
            <div className="flex items-center gap-1.5 text-on-surface-variant text-[13px]">
              <Package className="w-4 h-4 text-primary shrink-0" />
              <p>
                Available:{' '}
                <span className="font-bold text-on-surface tabular-nums">
                  {formatNumberIN(listing.availableStockKg)} {listing.unit}
                </span>
              </p>
            </div>
          </div>

          {/* Reserved Stock Protection Note */}
          {minAllowed > 0 && (
            <div className="flex items-start gap-2.5 bg-secondary-container/45 border border-secondary-fixed-dim rounded-xl p-3">
              <Lock className="w-4 h-4 text-on-secondary-fixed-variant shrink-0 mt-0.5" />
              <p className="text-[12px] text-on-secondary-fixed-variant font-semibold">
                {formatNumberIN(minAllowed)} {listing.unit} reserved in active bids
              </p>
            </div>
          )}

          {/* New Available Stock Input with +/- Stepper */}
          <div className="space-y-2">
            <label
              htmlFor="stock-stepper-input"
              className="block text-[12px] font-semibold text-on-surface"
            >
              New available stock
            </label>
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                aria-label={`Decrease stock by ${STEP} ${listing.unit}`}
                onClick={() => applyValue(value - STEP)}
                className="w-12 h-12 rounded-xl bg-surface-container-lowest border border-outline-variant text-on-surface flex items-center justify-center hover:bg-surface-container-low active:scale-95 transition-transform shrink-0"
              >
                <Minus className="w-5 h-5" />
              </button>
              <div className="relative flex-1">
                <input
                  id="stock-stepper-input"
                  type="number"
                  min={minAllowed}
                  step={10}
                  value={value}
                  onChange={(e) => {
                    const parsed = parseInt(e.target.value, 10);
                    if (Number.isNaN(parsed)) {
                      setValue(minAllowed);
                      return;
                    }
                    setValue(parsed);
                    setShowMinWarning(parsed < minAllowed);
                  }}
                  onBlur={() => applyValue(value)}
                  className="w-full h-12 pl-4 pr-12 rounded-xl bg-surface-container-lowest border border-outline-variant focus:border-2 focus:border-primary focus:outline-none font-display text-[22px] font-bold text-on-surface tabular-nums"
                />
                <span className="absolute right-4 top-1/2 -translate-y-1/2 text-[13px] font-bold text-on-surface-variant pointer-events-none">
                  {listing.unit}
                </span>
              </div>
              <button
                type="button"
                aria-label={`Increase stock by ${STEP} ${listing.unit}`}
                onClick={() => applyValue(value + STEP)}
                className="w-12 h-12 rounded-xl bg-surface-container-lowest border border-outline-variant text-on-surface flex items-center justify-center hover:bg-surface-container-low active:scale-95 transition-transform shrink-0"
              >
                <Plus className="w-5 h-5" />
              </button>
            </div>
            {showMinWarning && (
              <p className="text-[12px] text-error font-semibold">
                Cannot reduce below {formatNumberIN(minAllowed)} {listing.unit} reserved in
                active bids.
              </p>
            )}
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
            onClick={handleSave}
            className="flex-1 h-12 rounded-xl bg-primary-container text-on-primary text-[14px] font-semibold hover:bg-primary active:scale-[0.98] transition-all shadow-xs"
          >
            Update Stock
          </button>
        </div>
      </section>
    </div>
  );
}
