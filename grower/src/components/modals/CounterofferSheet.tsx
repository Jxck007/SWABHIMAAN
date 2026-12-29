import { useDialogScope } from '../../hooks/useDialogScope';
import { useGrowerLocale } from '../../locale';
import { useEffect, useState } from 'react';
import { Minus, Plus, X } from 'lucide-react';
import { formatINR, formatNumberIN } from '../../data/seedData';
import { validateWholeRate } from '../../domain/bidDomain';
import type { BidRecord } from '../../types';

interface CounterofferSheetProps {
  bid: BidRecord | null;
  onClose: () => void;
  onSubmit: (bidId: string, counterRatePerKg: number) => void;
}

export function CounterofferSheet({ bid, onClose, onSubmit }: CounterofferSheetProps) {
  const { t, unit } = useGrowerLocale();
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

  const dialogRef = useDialogScope(Boolean(bid), onClose);
  if (!bid) return null;

  const parsedRate = validateWholeRate(rateRaw);
  const rate = parsedRate.ok ? parsedRate.value : null;
  const validTotal = rate !== null && Number.isSafeInteger(rate * bid.requestedQtyKg);
  const recalculatedTotal = validTotal ? rate! * bid.requestedQtyKg : null;

  const handleConfirm = () => {
    if (rate === null || !validTotal) {
      setRateError(t("Enter a whole rate of ₹1 to ₹9,99,999.", "₹1 முதல் ₹9,99,999 வரை முழு ரூபாய் விலையை உள்ளிடுங்கள்.", "₹1 से ₹9,99,999 तक पूरे रुपये में दर भरें।"));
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
        ref={dialogRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby="counteroffer-title"
        onClick={(e) => e.stopPropagation()}
        className="w-full md:max-w-md bg-surface-container-lowest rounded-t-3xl md:rounded-2xl sheet-elevation md:modal-elevation flex flex-col max-h-[90dvh] animate-sheet-up"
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
            {t("Send Counteroffer", "எதிர் விலை அனுப்பு", "नई दर भेजें")}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label={t("Close", "மூடு", "बंद करें")}
            className="w-12 h-12 shrink-0 rounded-full flex items-center justify-center text-on-surface-variant hover:bg-surface-container-low active:scale-95 transition-transform"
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
                : `${t("Buyer","வாங்குபவர்","खरीदार")} #${bid.bidCode.replace(/^BID-/i, '')}`}{' '}
              · {bid.produceName} · {formatNumberIN(bid.requestedQtyKg)} {unit(bid.unit)}
            </p>
            <div className="grid grid-cols-2 gap-3 pt-2.5 border-t border-surface-container-high">
              <div>
                <span className="block text-[12px] text-on-surface-variant">
                  {t("Original Offer", "முதல் விலை", "पहली पेशकश")}
                </span>
                <span className="font-display text-[17px] font-bold text-on-surface tabular-nums">
                  {formatINR(bid.offeredPricePerKg)}/{unit(bid.unit)}
                </span>
              </div>
              <div className="text-right">
                <span className="block text-[12px] text-on-surface-variant">
                  {t("Listed Price", "பட்டியல் விலை", "सूचीबद्ध दर")}
                </span>
                <span className="font-display text-[17px] font-bold text-primary tabular-nums">
                  {formatINR(bid.listedPricePerKg)}/{unit(bid.unit)}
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
              {t("Your Counter Rate (₹/", "உங்கள் எதிர் விலை (₹/", "आपकी नई दर (₹/")}{unit(bid.unit)})
            </label>
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                aria-label={t("Decrease rate", "விலையைக் குறை", "दर घटाएँ")}
                onClick={() => {
                  setRateRaw(String(Math.max(1, (rate || 1) - 1)));
                  setRateError(null);
                }}
                className="w-12 h-12 flex items-center justify-center rounded-xl border border-surface-container-high bg-surface-container-lowest text-on-surface hover:bg-surface-container-low active:scale-95 transition-transform shrink-0"
              >
                <Minus className="w-5 h-5" />
              </button>
              <div className="relative flex-1 min-w-0">
                <span className="absolute left-4 top-1/2 -translate-y-1/2 font-display text-[20px] font-bold text-on-surface-variant pointer-events-none">
                  ₹
                </span>
                <input
                  id="counter-rate-input"
                  type="text"
                  inputMode="numeric"
                  aria-invalid={!parsedRate.ok}
                  value={rateRaw}
                  onChange={(e) => {
                    setRateRaw(e.target.value);
                    setRateError(null);
                  }}
                  className="w-full h-12 pl-9 pr-4 rounded-xl bg-surface-container-lowest border border-surface-container-high focus:border-2 focus:border-primary-container font-display text-[22px] font-bold text-on-surface text-center outline-none tabular-nums"
                />
              </div>
              <button
                type="button"
                aria-label={t("Increase rate", "விலையை உயர்த்து", "दर बढ़ाएँ")}
                onClick={() => {
                  setRateRaw(String(Math.min(999999, Math.max(1, rate ?? 0) + 1)));
                  setRateError(null);
                }}
                className="w-12 h-12 flex items-center justify-center rounded-xl border border-surface-container-high bg-surface-container-lowest text-on-surface hover:bg-surface-container-low active:scale-95 transition-transform shrink-0"
              >
                <Plus className="w-5 h-5" />
              </button>
            </div>
            {(rateError || !parsedRate.ok) && <p role="alert" className="text-[12px] font-medium text-error">{rateError ?? t("Use whole rupees (₹1–₹9,99,999).", "முழு ரூபாய் விலையை உள்ளிடுங்கள்.", "पूरे रुपये में दर भरें।")}</p>}
          </div>

          {/* Recalculated Total Offer Value Box */}
          <div className="bg-secondary-container/45 border border-secondary-fixed-dim rounded-2xl p-4 flex items-center justify-between gap-3">
            <div>
              <span className="block text-[12px] font-semibold text-on-secondary-fixed-variant">
                {t("Total Offer", "மொத்த தொகை", "कुल पेशकश")}
              </span>
              <span className="block text-[12px] text-on-secondary-container mt-0.5 tabular-nums">
                {formatNumberIN(bid.requestedQtyKg)} {unit(bid.unit)} × {rate !== null ? formatINR(rate) : "—"}/{unit(bid.unit)}
              </span>
            </div>
            <div className="text-right shrink-0">
              <span className="font-display text-[24px] sm:text-[26px] font-bold text-primary tabular-nums">
                {recalculatedTotal !== null ? formatINR(recalculatedTotal) : "—"}
              </span>
            </div>
          </div>
        </div>

        {/* Sticky Bottom Action Row */}
        <div className="px-5 py-4 bg-surface-container-lowest border-t border-surface-container-high flex items-center gap-3 md:rounded-b-2xl">
          <button
            type="button"
            onClick={onClose}
            className="flex-1 min-w-0 min-h-12 rounded-xl border border-surface-container-high bg-surface-container-lowest text-on-surface text-[14px] font-semibold hover:bg-surface-container-low active:scale-[0.98] transition-[background-color,border-color,color,transform,opacity] duration-150 ease-[cubic-bezier(0.22,1,0.36,1)]"
          >
            {t("Cancel", "ரத்து", "रद्द करें")}
          </button>
          <button
            type="button"
            disabled={!validTotal}
            onClick={handleConfirm}
            className="flex-[1.5] min-w-0 min-h-12 rounded-xl bg-primary-container text-on-primary text-[14px] font-semibold hover:bg-primary active:scale-[0.98] transition-[background-color,border-color,color,transform,opacity] duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] shadow-xs disabled:opacity-50"
          >
            {t("Send Counteroffer", "எதிர் விலை அனுப்பு", "नई दर भेजें")}
          </button>
        </div>
      </section>
    </div>
  );
}
