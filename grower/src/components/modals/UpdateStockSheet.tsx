import { useDialogScope } from '../../hooks/useDialogScope';
import { useGrowerLocale } from '../../locale';
import { useEffect, useRef, useState } from 'react';
import { ArrowRight, Lock, Minus, Plus, X } from 'lucide-react';
import { formatINR, formatNumberIN } from '../../data/seedData';
import { validateExactStockQuantity, validateWholeRate } from '../../domain/bidDomain';
import type { ProduceListing } from '../../types';
import { ProduceImage } from '../ProduceImage';
import { quickAdds, stockStep } from '../inventory/inventory-logic';

interface UpdateStockSheetProps {
  listing: ProduceListing | null;
  hasActiveBids?: boolean;
  /** Opened from Restock: the quantity is what the grower came to change. */
  focusQuantity?: boolean;
  onClose: () => void;
  onSave: (listingId: string, newStockKg: number, newPricePerUnit: number) => void;
}

export function UpdateStockSheet({ listing, hasActiveBids = false, focusQuantity = false, onClose, onSave }: UpdateStockSheetProps) {
  const { t, unit } = useGrowerLocale();
  const [value, setValue] = useState<string>('');
  const [rate, setRate] = useState<string>('');
  const quantityRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (listing) {
      setValue(String(listing.pendingStockUpdate?.availableStockKg ?? listing.availableStockKg));
      setRate(String(listing.pendingStockUpdate?.pricePerUnit ?? listing.pricePerUnit));
    }
  }, [listing]);
  useEffect(() => {
    if (!listing || !focusQuantity) return;
    const frame = requestAnimationFrame(() => { quantityRef.current?.focus({ preventScroll: true }); quantityRef.current?.select(); });
    return () => cancelAnimationFrame(frame);
  }, [listing, focusQuantity]);

  const dialogRef = useDialogScope(Boolean(listing), onClose);
  if (!listing) return null;

  const startQty = listing.pendingStockUpdate?.availableStockKg ?? listing.availableStockKg;
  const startRate = listing.pendingStockUpdate?.pricePerUnit ?? listing.pricePerUnit;
  const parsedStock = validateExactStockQuantity(value, 0);
  const parsedRate = validateWholeRate(rate);
  const step = stockStep(listing.unit, parsedStock ?? startQty);
  const u = unit(listing.unit);
  const applyValue = (next: number) => setValue(String(Math.min(Number.MAX_SAFE_INTEGER, Math.max(0, next))));
  const changedQty = parsedStock !== null && parsedStock !== startQty;
  const changedRate = parsedRate.ok && parsedRate.value !== startRate;
  const canSave = parsedStock !== null && parsedRate.ok && (changedQty || changedRate);
  const handleSave = () => {
    if (!canSave || !parsedRate.ok || parsedStock === null) return;
    onSave(listing.id, parsedStock, parsedRate.value);
    onClose();
  };
  const stepper = 'w-14 h-12 rounded-xl bg-surface-container-lowest border border-outline-variant text-on-surface flex items-center justify-center hover:bg-surface-container-low active:scale-95 transition-transform shrink-0';
  const to = <><ArrowRight size={14} aria-hidden="true" /><span className="sr-only">{t(' to ', ' இலிருந்து ', ' से ')}</span></>;

  return (
    <div className="fixed inset-0 z-50 bg-scrim backdrop-blur-[2px] flex items-end md:items-center justify-center animate-fade-in" onClick={onClose}>
      <section ref={dialogRef} tabIndex={-1} role="dialog" aria-modal="true" aria-labelledby="update-stock-title" onClick={(e) => e.stopPropagation()} data-testid="update-stock-sheet"
        className="w-full md:max-w-md bg-surface-container-lowest rounded-t-3xl md:rounded-2xl sheet-elevation md:modal-elevation flex flex-col max-h-[90dvh] animate-sheet-up">
        <div className="pt-3 pb-1 flex justify-center md:hidden"><div className="w-10 h-1 bg-outline-variant rounded-full" /></div>

        <div className="pl-5 pr-2 pt-1 pb-3 flex items-center justify-between gap-2 border-b border-surface-container-high">
          <h2 id="update-stock-title" className="font-display text-[19px] font-bold text-on-surface">{t('Update stock & price', 'இருப்பும் விலையும் மாற்று', 'स्टॉक और दर बदलें')}</h2>
          <button type="button" onClick={onClose} aria-label={t('Close', 'மூடு', 'बंद करें')}
            className="w-12 h-12 shrink-0 rounded-full flex items-center justify-center text-on-surface-variant hover:bg-surface-container-low transition-colors"><X className="w-5 h-5" aria-hidden="true" /></button>
        </div>

        <div className="px-5 py-4 space-y-4 overflow-y-auto min-h-0">
          <div className="flex items-center gap-3">
            <ProduceImage src={listing.imageUrl} alt="" className="w-14 h-14 rounded-xl shrink-0" />
            <div className="min-w-0">
              <p className="text-[15px] font-bold text-on-surface leading-snug line-clamp-2 [overflow-wrap:anywhere]">{listing.name}</p>
              <p className="text-[13px] text-on-surface-variant tabular-nums">{t('Now', 'இப்போது', 'अभी')}: {formatNumberIN(listing.availableStockKg)} {u} · {formatINR(listing.pricePerUnit)}/{u}</p>
            </div>
          </div>

          {hasActiveBids && <div className="flex items-start gap-2.5 bg-pending-surface rounded-xl p-3">
            <Lock className="w-4 h-4 text-pending shrink-0 mt-0.5" aria-hidden="true" />
            <p className="text-[13px] text-pending font-semibold leading-snug">{t('An offer is live. Your change applies when it closes.', 'ஏலம் நடக்கிறது. அது முடிந்ததும் மாற்றம் அமலாகும்.', 'बोली चल रही है। बंद होने पर बदलाव लागू होगा।')}</p>
          </div>}

          <div className="space-y-2">
            <label htmlFor="stock-stepper-input" className="block text-[13px] font-semibold text-on-surface">{t('Stock', 'இருப்பு', 'स्टॉक')} ({u})</label>
            <div className="flex items-center gap-2.5">
              <button type="button" onClick={() => applyValue((parsedStock ?? 0) - step)} className={stepper}
                aria-label={t(`Decrease stock by ${step} ${u}`, `இருப்பை ${step} ${u} குறை`, `स्टॉक ${step} ${u} घटाएँ`)}><Minus className="w-5 h-5" aria-hidden="true" /></button>
              <div className="relative flex-1 min-w-0">
                <input ref={quantityRef} id="stock-stepper-input" type="text" inputMode="numeric" aria-invalid={parsedStock === null} aria-describedby={parsedStock === null ? 'stock-qty-error' : undefined}
                  onChange={e => setValue(e.target.value)} value={value}
                  className="w-full h-12 pl-4 pr-14 rounded-xl bg-surface-container-low/60 border border-outline-variant focus:border-2 focus:border-primary focus:outline-none font-display text-[22px] font-bold text-on-surface tabular-nums" />
                <span className="absolute right-4 top-1/2 -translate-y-1/2 text-[13px] font-bold text-on-surface-variant pointer-events-none">{u}</span>
              </div>
              <button type="button" onClick={() => applyValue((parsedStock ?? 0) + step)} className={stepper}
                aria-label={t(`Increase stock by ${step} ${u}`, `இருப்பை ${step} ${u} உயர்த்து`, `स्टॉक ${step} ${u} बढ़ाएँ`)}><Plus className="w-5 h-5" aria-hidden="true" /></button>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {quickAdds(listing.unit).map(add => <button key={add} type="button" onClick={() => applyValue((parsedStock ?? 0) + add)} data-testid={`stock-quick-${add}`}
                aria-label={t(`Add ${add} ${u}`, `${add} ${u} சேர்`, `${add} ${u} जोड़ें`)}
                className="min-h-12 px-3.5 rounded-full border border-outline-variant bg-surface-container-lowest text-[13px] font-semibold text-on-surface tabular-nums hover:bg-surface-container-low">+{formatNumberIN(add)}</button>)}
              <button type="button" onClick={() => setValue('0')} data-testid="stock-mark-sold-out"
                className="min-h-12 px-3 ml-auto rounded-full text-[13px] font-semibold text-error underline underline-offset-4">{t('Mark sold out', 'இருப்பை 0 ஆக்கு', 'स्टॉक 0 करें')}</button>
            </div>
            {parsedStock === null && <p id="stock-qty-error" role="alert" className="text-[12px] text-error font-semibold">{t('Enter a whole number, 0 or more.', '0 அல்லது அதற்கு மேல் முழு எண்ணை உள்ளிடவும்.', '0 या उससे ज़्यादा पूरी संख्या भरें।')}</p>}
          </div>

          <div className="space-y-1.5">
            <label htmlFor="stock-rate-input" className="block text-[13px] font-semibold text-on-surface">{t('Price', 'விலை', 'दर')} (₹/{u})</label>
            <div className="relative">
              <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[15px] font-bold text-primary" aria-hidden="true">₹</span>
              <input id="stock-rate-input" type="text" inputMode="numeric" aria-invalid={!parsedRate.ok} value={rate} onChange={(e) => setRate(e.target.value)}
                className="w-full h-12 pl-8 pr-14 rounded-xl bg-surface-container-lowest border border-outline-variant focus:border-2 focus:border-primary focus:outline-none font-display text-[18px] font-bold text-on-surface tabular-nums" />
              <span className="absolute right-4 top-1/2 -translate-y-1/2 text-[12px] font-semibold text-on-surface-variant">/{u}</span>
            </div>
            {!parsedRate.ok && <p role="alert" className="text-[12px] text-error">{t('Use a whole price of ₹1 to ₹9,99,999.', '₹1 முதல் ₹9,99,999 வரை முழு ரூபாய் விலை.', '₹1 से ₹9,99,999 तक पूरे रुपये भरें।')}</p>}
          </div>

          {canSave && parsedStock !== null && parsedRate.ok && <p data-testid="stock-change-preview" aria-live="polite" className="inv-fade flex flex-wrap items-center gap-x-2 gap-y-1 rounded-xl bg-surface-container-low px-3 py-2 text-[13px] font-semibold text-on-surface tabular-nums">
            {changedQty && <span className="inline-flex items-center gap-1">{formatNumberIN(startQty)}{to}{formatNumberIN(parsedStock)} {u}</span>}
            {changedQty && changedRate && <span aria-hidden="true">·</span>}
            {changedRate && <span className="inline-flex items-center gap-1">{formatINR(startRate)}{to}{formatINR(parsedRate.value)}</span>}
          </p>}
        </div>

        <div className="px-5 py-4 pb-safe bg-surface-container-lowest border-t border-surface-container-high flex items-center gap-3 md:rounded-b-2xl">
          <button type="button" onClick={onClose}
            className="flex-1 min-w-0 min-h-12 rounded-xl bg-surface-container-lowest border border-outline-variant text-on-surface text-[14px] font-semibold hover:bg-surface-container-low active:scale-[0.98] transition-[background-color,transform] duration-150">{t('Cancel', 'ரத்து', 'रद्द करें')}</button>
          <button type="button" disabled={!canSave} onClick={handleSave} data-testid="stock-save"
            className="btn-primary-depress flex-1 min-w-0 min-h-12 rounded-xl bg-action hover:bg-action-pressed text-on-action text-[14px] font-semibold active:scale-[0.98] transition-[background-color,transform,opacity] duration-150 disabled:opacity-50 disabled:cursor-not-allowed">
            {hasActiveBids ? t('Queue update', 'மாற்றத்தை வரிசையில் வை', 'बदलाव कतार में रखें') : t('Save', 'சேமி', 'सहेजें')}
          </button>
        </div>
      </section>
    </div>
  );
}
