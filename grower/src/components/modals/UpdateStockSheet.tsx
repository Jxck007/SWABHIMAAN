import { useDialogScope } from '../../hooks/useDialogScope';
import { useGrowerLocale } from '../../locale';
import { useEffect, useState } from 'react';
import { Lock, Minus, Package, Plus, X } from 'lucide-react';
import { formatINR, formatNumberIN } from '../../data/seedData';
import { getReadyStock, validateExactStockQuantity, validateWholeRate } from '../../domain/bidDomain';
import type { ProduceListing } from '../../types';

interface UpdateStockSheetProps {
  listing: ProduceListing | null;
  hasActiveBids?: boolean;
  onClose: () => void;
  onSave: (listingId: string, newStockKg: number, newPricePerUnit: number) => void;
}

export function UpdateStockSheet({
  listing,
  hasActiveBids = false,
  onClose,
  onSave,
}: UpdateStockSheetProps) {
  const { t, unit } = useGrowerLocale();
  const [value, setValue] = useState<string>('');
  const [rate, setRate] = useState<string>('');

  const step = 1;

  useEffect(() => {
    if (listing) {
      const initialQty = listing.pendingStockUpdate?.availableStockKg ?? listing.availableStockKg;
      const initialRate = listing.pendingStockUpdate?.pricePerUnit ?? listing.pricePerUnit;
      setValue(String(initialQty));
      setRate(String(initialRate));
    }
  }, [listing]);

  const dialogRef = useDialogScope(Boolean(listing), onClose);
  if (!listing) return null;

  const minAllowed = listing.reservedStockKg;
  const parsedStock = validateExactStockQuantity(value, minAllowed);
  const parsedRate = validateWholeRate(rate);
  const applyValue = (next: number) => setValue(String(Math.min(Number.MAX_SAFE_INTEGER, Math.max(minAllowed, next))));
  const handleSave = () => {
    if (!parsedRate.ok || parsedStock === null) return;
    onSave(listing.id, parsedStock, parsedRate.value);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-inverse-surface/55 backdrop-blur-[2px] flex items-end md:items-center justify-center animate-fade-in"
      onClick={onClose}
    >
      <section
        ref={dialogRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby="update-stock-title"
        onClick={(e) => e.stopPropagation()}
        className="w-full md:max-w-md bg-surface-container-lowest rounded-t-3xl md:rounded-2xl sheet-elevation md:modal-elevation flex flex-col max-h-[90dvh] animate-sheet-up"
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
            {t("Update Inventory & Rate", "இருப்பும் விலையும் புதுப்பி", "स्टॉक और दर अपडेट करें")}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label={t("Close", "மூடு", "बंद करें")}
            className="w-12 h-12 shrink-0 rounded-full flex items-center justify-center text-on-surface-variant hover:bg-surface-container-low transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Sheet Body */}
        <div className="px-5 py-4 space-y-4 overflow-y-auto min-h-0">
          {/* Produce Summary Header */}
          <div className="bg-surface-container-low border border-outline-variant rounded-xl p-3.5 space-y-1.5">
            <p className="text-[14px] font-bold text-on-surface">
              {listing.name} {t("· Listed", "· பட்டியல் விலை", "· सूचीबद्ध दर")} {formatINR(listing.pricePerUnit)}/{unit(listing.unit)}
            </p>
            <div className="flex items-center justify-between text-on-surface-variant text-[12px]">
              <span className="inline-flex items-center gap-1.5">
                <Package className="w-4 h-4 text-primary shrink-0" />
                {t("Total stock:", "மொத்த இருப்பு:", "कुल स्टॉक:")}{' '}
                <strong className="text-on-surface tabular-nums">
                  {formatNumberIN(listing.availableStockKg)} {unit(listing.unit)}
                </strong>
              </span>
            </div>
            <p className="text-[12px] text-on-surface-variant">{t("Ready", "விற்கத் தயார்", "तैयार")}: {formatNumberIN(getReadyStock(listing.availableStockKg, listing.reservedStockKg))} {unit(listing.unit)} · {t("Reserved", "ஒதுக்கியது", "आरक्षित")}: {formatNumberIN(listing.reservedStockKg)} {unit(listing.unit)}</p>
          </div>

          {/* Live Bid Lock / Queue Notice */}
          {hasActiveBids && (
            <div className="flex items-start gap-2.5 bg-amber-50 border border-amber-200 rounded-xl p-3">
              <Lock className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
              <p className="text-[12px] text-amber-900 font-semibold leading-snug">
                {t("Live bid active — stock & rate cannot change while a bid is live. Your update will be queued and applied automatically once the active bid closes.", "ஏலம் நடக்கிறது. மாற்றம் ஏலம் முடிந்ததும் அமலாகும்.", "बोली चल रही है। बदलाव बोली बंद होने पर लागू होगा।")}
              </p>
            </div>
          )}
          {!hasActiveBids && minAllowed > 0 && (
            <div className="flex items-start gap-2.5 bg-secondary-container/45 border border-secondary-fixed-dim rounded-xl p-3">
              <Lock className="w-4 h-4 text-on-secondary-fixed-variant shrink-0 mt-0.5" />
              <p className="text-[12px] text-on-secondary-fixed-variant font-semibold leading-snug">
                {formatNumberIN(minAllowed)} {unit(listing.unit)} {t("reserved in active bids. Existing buyer offers stay at their bid qty & price.", "ஏலத்தில் ஒதுக்கப்பட்டுள்ளது. தற்போதைய ஏலத்தின் அளவும் விலையும் மாறாது.", "बोली में आरक्षित है। मौजूदा बोली की मात्रा और दर नहीं बदलेगी।")}
              </p>
            </div>
          )}

          {/* New Available Stock Input with +/- 50 Stepper */}
          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label
                htmlFor="stock-stepper-input"
                className="block text-[12px] font-semibold text-on-surface"
              >
                {t("Total stock (", "மொத்த இருப்பு (", "कुल स्टॉक (")}{unit(listing.unit)})
              </label>
              <span className="text-[11px] text-on-surface-variant font-medium">
                {t("Custom buyer qty allowed", "தேவையான அளவை வாங்கலாம்", "खरीदार अपनी मात्रा चुन सकते हैं")}
              </span>
            </div>
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                aria-label={t(`Decrease stock by ${step} ${unit(listing.unit)}`, `இருப்பை ${step} ${unit(listing.unit)} குறை`, `स्टॉक ${step} ${unit(listing.unit)} घटाएँ`)}
                onClick={() => applyValue((parsedStock ?? minAllowed) - step)}
                className="w-14 h-12 rounded-xl bg-surface-container-lowest border border-outline-variant text-on-surface flex items-center justify-center gap-0.5 hover:bg-surface-container-low active:scale-95 transition-transform shrink-0 font-bold text-[12px]"
              >
                <Minus className="w-5 h-5" aria-hidden="true" />
              </button>
              <div className="relative flex-1 min-w-0">
                <input
                  id="stock-stepper-input"
                  type="text"
                  inputMode="numeric"
                  aria-invalid={parsedStock === null}
                  onChange={e => setValue(e.target.value)}
                  value={value}
                  className="w-full h-12 pl-4 pr-12 rounded-xl bg-surface-container-low/60 border border-outline-variant font-display text-[22px] font-bold text-on-surface tabular-nums "
                />
                <span className="absolute right-4 top-1/2 -translate-y-1/2 text-[13px] font-bold text-on-surface-variant pointer-events-none">
                  {unit(listing.unit)}
                </span>
              </div>
              <button
                type="button"
                aria-label={t(`Increase stock by ${step} ${unit(listing.unit)}`, `இருப்பை ${step} ${unit(listing.unit)} உயர்த்து`, `स्टॉक ${step} ${unit(listing.unit)} बढ़ाएँ`)}
                onClick={() => applyValue((parsedStock ?? minAllowed) + step)}
                className="w-14 h-12 rounded-xl bg-surface-container-lowest border border-outline-variant text-on-surface flex items-center justify-center gap-0.5 hover:bg-surface-container-low active:scale-95 transition-transform shrink-0 font-bold text-[12px]"
              >
                <Plus className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>
            {parsedStock === null && (
              <p className="text-[12px] text-error font-semibold">
                {t("Enter a whole quantity of at least", "குறைந்தபட்ச முழு அளவை உள்ளிடு:", "कम से कम इतनी पूरी मात्रा भरें:")} {formatNumberIN(minAllowed)} {unit(listing.unit)}.
              </p>
            )}
          </div>

          {/* Asking Rate Input */}
          <div className="space-y-1.5">
            <label
              htmlFor="stock-rate-input"
              className="block text-[12px] font-semibold text-on-surface"
            >
              {t("Asking rate (₹/", "கேட்கும் விலை (₹/", "माँगी गई दर (₹/")}{unit(listing.unit)})
            </label>
            <div className="relative">
              <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[15px] font-bold text-primary">
                ₹
              </span>
              <input
                id="stock-rate-input"
                type="text"
                inputMode="numeric"
                aria-invalid={!parsedRate.ok}
                value={rate}
                onChange={(e) => setRate(e.target.value)}
                className="w-full h-12 pl-8 pr-14 rounded-xl bg-surface-container-lowest border border-outline-variant focus:border-2 focus:border-primary focus:outline-none font-display text-[18px] font-bold text-on-surface tabular-nums"
              />
              <span className="absolute right-4 top-1/2 -translate-y-1/2 text-[12px] font-semibold text-on-surface-variant">
                /{unit(listing.unit)}
              </span>
            </div>
            {!parsedRate.ok && <p role="alert" className="text-[12px] text-error">{t("Use a whole price of ₹1 to ₹9,99,999.", "₹1 முதல் ₹9,99,999 வரை முழு ரூபாய் விலை.", "₹1 से ₹9,99,999 तक पूरे रुपये भरें।")}</p>}
          </div>
        </div>

        {/* Sticky Bottom Row */}
        <div className="px-5 py-4 bg-surface-container-lowest border-t border-surface-container-high flex items-center gap-3 md:rounded-b-2xl">
          <button
            type="button"
            onClick={onClose}
            className="flex-1 min-w-0 min-h-12 rounded-xl bg-surface-container-lowest border border-outline-variant text-on-surface text-[14px] font-semibold hover:bg-surface-container-low active:scale-[0.98] transition-[background-color,border-color,color,transform,opacity] duration-150 ease-[cubic-bezier(0.22,1,0.36,1)]"
          >
            {t("Cancel", "ரத்து", "रद्द करें")}
          </button>
          <button
            type="button"
            disabled={!parsedRate.ok || parsedStock === null}
            onClick={handleSave}
            className="flex-1 min-w-0 min-h-12 rounded-xl bg-primary-container text-on-primary text-[14px] font-semibold hover:bg-primary active:scale-[0.98] transition-[background-color,border-color,color,transform,opacity] duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] shadow-xs disabled:opacity-50"
          >
            {hasActiveBids ? t("Queue Stock Update", "இருப்பு மாற்றத்தை ஒதுக்கு", "बदलाव कतार में रखें") : t("Save Changes", "மாற்றங்களைச் சேமி", "बदलाव सहेजें")}
          </button>
        </div>
      </section>
    </div>
  );
}
