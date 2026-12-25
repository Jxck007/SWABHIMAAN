import { useDialogScope } from '../../hooks/useDialogScope';
import { useGrowerLocale } from '../../locale';
import { useState } from 'react';
import {
  ChevronDown,
  Minus,
  Plus,
  X,
} from 'lucide-react';
import { validateExactStockQuantity, validateWholeRate } from '../../domain/bidDomain';
import type { AddProduceInput } from '../../hooks/useAgriStore';
import { ProducePhotoPicker } from './ProducePhotoPicker';

interface AddProduceSheetProps {
  isOpen: boolean;
  onClose: () => void;
  onPublish: (input: AddProduceInput) => void;
}

const CATEGORIES = ['Fruit', 'Vegetable', 'Grain', 'Spices', 'Pulses'];
const GRADES = ['Grade A', 'Grade A+', 'Grade B', 'Organic Certified'];
const UNITS = [
  { value: 'kg', label: 'kg' },
  { value: 'box', label: 'box' },
];

export function AddProduceSheet({ isOpen, onClose, onPublish }: AddProduceSheetProps) {
  const { t, unit: unitLabel, category: categoryLabel, grade: gradeLabel } = useGrowerLocale();
  const [name, setName] = useState('');
  const [category, setCategory] = useState('Fruit');
  const [grade, setGrade] = useState('Grade A');
  const [priceRaw, setPriceRaw] = useState('');
  const [unit, setUnit] = useState('kg');
  const [stockRaw, setStockRaw] = useState('');
  const [selectedImages, setSelectedImages] = useState<string[]>([]);
  const [photoBusy, setPhotoBusy] = useState(false);
  const [photoRequired, setPhotoRequired] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [attempted,setAttempted] = useState(false);

  const dialogRef = useDialogScope(isOpen, onClose);
  if (!isOpen) return null;

  const parsedPrice = validateWholeRate(priceRaw);
  const stockQty = validateExactStockQuantity(stockRaw, 1);

  const stockStep = 1;
  const nameInvalid = attempted && !name.trim();
  const priceInvalid = (attempted || priceRaw.length > 0) && !parsedPrice.ok;
  const stockInvalid = (attempted || stockRaw.length > 0) && stockQty === null;
  const locateError=(selector:string)=>{
    requestAnimationFrame(()=>{
      const field=dialogRef.current?.querySelector<HTMLElement>(selector);
      field?.focus({preventScroll:true});
      field?.scrollIntoView({block:'nearest',inline:'nearest'});
    });
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (photoBusy) return;
    setAttempted(true);
    if (!name.trim()) { locateError('#variety-name'); return; }
    if (!parsedPrice.ok) { locateError('#price-per-unit'); return; }
    if (stockQty === null) { locateError('#available-stock'); return; }
    if (!Number.isSafeInteger(stockQty * parsedPrice.value)) {
      setError(t("Reduce the quantity or unit price.", "அளவு அல்லது அலகு விலையைக் குறைக்கவும்.", "मात्रा या प्रति इकाई दर कम करें।"));
      locateError('#available-stock');
      return;
    }
    if (selectedImages.length === 0) {
      setPhotoRequired(true);
      locateError('[data-testid="produce-photo-add"]');
      return;
    }
    const photos = selectedImages;
    onPublish({
      name: name.trim(),
      category,
      grade,
      pricePerUnit: parsedPrice.value,
      unit,
      availableStockKg: stockQty,
      imageUrl: photos[0],
      imageUrls: photos,
    });
    setName('');
    setPriceRaw('');
    setStockRaw('');
    setSelectedImages([]);
    setPhotoRequired(false);
    setAttempted(false);
    setError(null);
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
        aria-labelledby="add-produce-title"
        onClick={(e) => e.stopPropagation()}
        className="w-full md:max-w-lg bg-surface-container-lowest rounded-t-3xl md:rounded-2xl sheet-elevation md:modal-elevation flex flex-col max-h-[90dvh] animate-sheet-up"
      >
        {/* Drag Handle (Mobile) */}
        <div className="w-full flex justify-center pt-3 pb-1 md:hidden">
          <div className="w-10 h-1 rounded-full bg-outline-variant" />
        </div>

        {/* Sheet Header */}
        <div className="flex items-center justify-between px-5 pt-2 pb-3 border-b border-surface-container-high">
          <h2
            id="add-produce-title"
            className="font-display text-[19px] font-bold text-on-surface"
          >
            {t("Add New Produce", "புதிய விளைபொருள் சேர்", "नई उपज जोड़ें")}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label={t("Close modal", "மூடு", "बंद करें")}
            className="w-12 h-12 shrink-0 rounded-full bg-surface-container-low hover:bg-surface-container text-on-surface-variant flex items-center justify-center transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Guided Form Fields */}
        <form
          id="produce-form"
          noValidate
          onSubmit={handleSubmit}
          className="flex-1 min-h-0 min-w-0 overflow-y-auto overflow-x-hidden px-5 py-3 space-y-3"
        >
          {/* Variety Name */}
          <div>
            <label
              htmlFor="variety-name"
              className="block text-[12px] font-semibold text-on-surface mb-1.5"
            >
              {t("Variety name", "வகையின் பெயர்", "किस्म का नाम")}
            </label>
            <input
              id="variety-name"
              aria-invalid={nameInvalid}
              aria-describedby={nameInvalid?"produce-name-error":undefined}
              type="text"
              placeholder={t("Enter variety", "வகையை உள்ளிடு", "किस्म भरें")}
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                if (error) setError(null);
              }}
              className="w-full min-w-0 h-12 rounded-xl bg-surface-container-lowest border border-outline-variant px-3.5 text-[14px] text-on-surface placeholder:text-outline focus:border-2 focus:border-primary-container focus:outline-none transition-colors"
              required
            />
            {nameInvalid && <p id="produce-name-error" role="alert" className="mt-1 text-sm text-error">{t("Enter a variety name.","வகையின் பெயரை உள்ளிடுங்கள்.","किस्म का नाम भरें।")}</p>}
          </div>

          <ProducePhotoPicker photos={selectedImages} onChange={setSelectedImages} onBusy={setPhotoBusy} requiredError={photoRequired} />

          {/* Category & Grade */}
          <div className="grid grid-cols-2 gap-3 [&>*]:min-w-0 [&>*]:flex [&>*]:flex-col">
            <div>
              <label
                htmlFor="produce-category"
                className="block text-[12px] font-semibold text-on-surface mb-1.5 flex-1"
              >
                {t("Produce category", "விளைபொருள் வகை", "उपज की श्रेणी")}
              </label>
              <div className="relative">
                <select
                  id="produce-category"
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="appearance-none min-w-0 w-full h-12 rounded-xl bg-surface-container-lowest border border-outline-variant px-3.5 pr-9 text-[14px] text-on-surface focus:border-2 focus:border-primary-container focus:outline-none"
                >
                  {CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {categoryLabel(c)}
                    </option>
                  ))}
                </select>
                <ChevronDown className="w-4 h-4 text-on-surface-variant pointer-events-none absolute right-3 top-1/2 -translate-y-1/2" />
              </div>
            </div>

            <div>
              <label
                htmlFor="produce-grade"
                className="block text-[12px] font-semibold text-on-surface mb-1.5 flex-1"
              >
                {t("Grade", "தரம்", "ग्रेड")}
              </label>
              <div className="relative">
                <select
                  id="produce-grade"
                  value={grade}
                  onChange={(e) => setGrade(e.target.value)}
                  className="appearance-none min-w-0 w-full h-12 rounded-xl bg-surface-container-lowest border border-outline-variant px-3.5 pr-9 text-[14px] text-on-surface focus:border-2 focus:border-primary-container focus:outline-none"
                >
                  {GRADES.map((g) => (
                    <option key={g} value={g}>
                      {gradeLabel(g)}
                    </option>
                  ))}
                </select>
                <ChevronDown className="w-4 h-4 text-on-surface-variant pointer-events-none absolute right-3 top-1/2 -translate-y-1/2" />
              </div>
            </div>
          </div>

          {/* 2-Column Row: Price per unit & Unit */}
          <div className="grid grid-cols-2 gap-3 [&>*]:min-w-0">
            <div>
              <label
                htmlFor="price-per-unit"
                className="block text-[12px] font-semibold text-on-surface mb-1.5"
              >
                {t("Price per unit (₹)", "அலகு விலை (₹)", "प्रति इकाई दर (₹)")}
              </label>
              <input
                id="price-per-unit"
                type="text"
                inputMode="numeric"
                value={priceRaw}
                aria-invalid={priceInvalid}
                aria-describedby={priceInvalid ? "produce-price-error" : undefined}
                onChange={(e) => { setPriceRaw(e.target.value); setError(null); }}
                placeholder="80"
                required
                className="w-full min-w-0 h-12 rounded-xl bg-surface-container-lowest border border-outline-variant px-3.5 text-[14px] font-semibold text-on-surface tabular-nums placeholder:text-outline focus:border-2 focus:border-primary-container focus:outline-none"
              />
              {priceInvalid && <p id="produce-price-error" role="alert" className="text-[12px] text-error mt-1">{t("Use a whole price of ₹1 to ₹9,99,999.", "₹1 முதல் ₹9,99,999 வரை முழு ரூபாய் விலை.", "₹1 से ₹9,99,999 तक पूरे रुपये भरें।")}</p>}
            </div>

            <div>
              <label
                htmlFor="unit-select"
                className="block text-[12px] font-semibold text-on-surface mb-1.5"
              >
                {t("Unit", "அலகு", "इकाई")}
              </label>
              <div className="relative">
                <select
                  id="unit-select"
                  value={unit}
                  onChange={(e) => {
                    const nextUnit = e.target.value;
                    setUnit(nextUnit);
                    setStockRaw('');
                  }}
                  className="appearance-none min-w-0 w-full h-12 rounded-xl bg-surface-container-lowest border border-outline-variant px-3.5 pr-9 text-[14px] text-on-surface focus:border-2 focus:border-primary-container focus:outline-none"
                >
                  {UNITS.map((u) => (
                    <option key={u.value} value={u.value}>
                      {unitLabel(u.label)}
                    </option>
                  ))}
                </select>
                <ChevronDown className="w-4 h-4 text-on-surface-variant pointer-events-none absolute right-3 top-1/2 -translate-y-1/2" />
              </div>
            </div>
          </div>

          {/* Available Stock in unit steps (50 kg or 5 box) */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label
                htmlFor="available-stock"
                className="block text-[12px] font-semibold text-on-surface"
              >
                {t("Available stock (", "கிடைக்கும் இருப்பு (", "उपलब्ध स्टॉक (")}{unitLabel(unit)})
              </label>
            </div>
            {stockInvalid && <p id="produce-stock-error" role="alert" className="text-sm text-error">{t("Use a whole quantity of at least 1.", "குறைந்தது 1 முழு அளவை உள்ளிடுங்கள்.", "कम से कम 1 की पूरी मात्रा भरें।")}</p>}
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                aria-label={t(`Decrease stock by ${stockStep}`, `இருப்பை ${stockStep} குறை`, `स्टॉक ${stockStep} घटाएँ`)}
                disabled={stockQty !== null && stockQty <= 1}
                onClick={() => {setStockRaw(String(Math.max(stockStep, (stockQty ?? 1) - stockStep)));setError(null);}}
                className="w-14 h-12 rounded-xl bg-surface-container-lowest border border-outline-variant text-on-surface flex items-center justify-center gap-0.5 hover:bg-surface-container-low active:scale-95 transition-transform shrink-0 font-bold text-[12px]"
              >
                <Minus className="w-5 h-5" aria-hidden="true" />
              </button>
              <input
                id="available-stock"
                type="text"
                inputMode="numeric"
                onChange={(e) => {setStockRaw(e.target.value);setError(null);}}
                value={stockRaw}
                aria-invalid={stockInvalid}
                aria-describedby={stockInvalid ? "produce-stock-error" : undefined}
                className="flex-1 min-w-0 w-0 min-h-12 rounded-xl bg-surface-container-low/60 border border-outline-variant px-3.5 text-[18px] font-bold text-on-surface tabular-nums text-center"
              />
              <button
                type="button"
                aria-label={t(`Increase stock by ${stockStep}`, `இருப்பை ${stockStep} உயர்த்து`, `स्टॉक ${stockStep} बढ़ाएँ`)}
                disabled={stockQty === Number.MAX_SAFE_INTEGER}
                onClick={() => {setStockRaw(String((stockQty ?? 0) + stockStep));setError(null);}}
                className="w-14 h-12 rounded-xl bg-surface-container-lowest border border-outline-variant text-on-surface flex items-center justify-center gap-0.5 hover:bg-surface-container-low active:scale-95 transition-transform shrink-0 font-bold text-[12px]"
              >
                <Plus className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>
          </div>

          {error && (
            <p role="alert" className="text-[12px] text-error font-semibold bg-error-container/50 rounded-lg px-3 py-2">
              {error}
            </p>
          )}
        </form>

        {/* Sticky inventory save action */}
        <div className="px-5 py-4 bg-surface-container-lowest border-t border-surface-container-high md:rounded-b-2xl">
          <button
            type="submit"
            form="produce-form"
            disabled={photoBusy || (stockRaw.length > 0 && stockQty === null) || (priceRaw.length > 0 && !parsedPrice.ok)}
            className="btn-primary-depress w-full h-12 rounded-xl bg-primary-container hover:bg-primary text-on-primary text-[14px] font-bold flex items-center justify-center gap-2 shadow-xs active:scale-[0.99] transition-all disabled:opacity-50"
          >
            <span>{t("Save to inventory", "இருப்பில் சேமி", "स्टॉक में सहेजें")}</span>
          </button>
        </div>
      </section>
    </div>
  );
}
