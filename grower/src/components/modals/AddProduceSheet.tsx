import { useDialogScope } from '../../hooks/useDialogScope';
import { useGrowerLocale } from '../../locale';
import { useState } from 'react';
import {
  ChevronDown,
  ChevronLeft,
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
        className="w-full md:max-w-lg bg-background md:rounded-2xl sheet-elevation md:modal-elevation flex flex-col h-[100dvh] md:h-auto md:max-h-[92dvh] animate-sheet-up"
      >
        <div className="relative flex items-center bg-surface-container-lowest border-b border-surface-container-high px-3 min-h-14">
          <button type="button" onClick={onClose} aria-label={t('Close modal','மூடு','बंद करें')} className="w-12 h-12 shrink-0 rounded-xl flex items-center justify-center text-primary focus-visible:ring-2 focus-visible:ring-primary"><ChevronLeft size={24}/></button>
          <h2 id="add-produce-title" className="flex-1 text-center pr-12 font-display text-[19px] leading-tight font-bold text-on-surface">{t('Add produce','விளைபொருள் சேர்','उपज जोड़ें')}</h2>
        </div>
        {/* Guided Form Fields */}
        <form
          id="produce-form"
          noValidate
          onSubmit={handleSubmit}
          className="flex-1 min-h-0 min-w-0 overflow-y-auto overflow-x-hidden px-4 py-4 space-y-3"
        >
          <ProducePhotoPicker photos={selectedImages} onChange={setSelectedImages} onBusy={setPhotoBusy} requiredError={photoRequired} />
          <h3 className="font-display text-[16px] font-bold text-on-surface">{t('About the produce','விளைபொருள் விவரம்','उपज के बारे में')}</h3>
          {/* Variety Name */}
          <div>
            <label
              htmlFor="variety-name"
              className="block text-[12px] font-semibold text-on-surface mb-1.5"
            >
              {t("Variety name", "வகையின் பெயர்", "किस्म का नाम")} *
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
              className="w-full min-w-0 h-12 rounded-xl bg-surface-container-lowest border border-outline px-3.5 text-[14px] text-on-surface placeholder:text-outline focus:border-2 focus:border-primary-container focus:outline-none transition-colors"
              required
            />
            {nameInvalid && <p id="produce-name-error" role="alert" className="mt-1 text-sm text-error">{t("Enter a variety name.","வகையின் பெயரை உள்ளிடுங்கள்.","किस्म का नाम भरें।")}</p>}
          </div>

          {/* Category & Grade */}
          <div className="grid grid-cols-2 gap-3 [&>*]:min-w-0 [&>*]:flex [&>*]:flex-col">
            <div>
              <label
                htmlFor="produce-category"
                className="block text-[12px] font-semibold text-on-surface mb-1.5 flex-1"
              >
                {t("Category", "விளைபொருள் வகை", "उपज की श्रेणी")} *
              </label>
              <div className="relative">
                <select
                  id="produce-category"
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="appearance-none min-w-0 w-full h-12 rounded-xl bg-surface-container-lowest border border-outline px-3.5 pr-9 text-[14px] text-on-surface focus:border-2 focus:border-primary-container focus:outline-none"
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
                {t("Grade", "தரம்", "ग्रेड")} *
              </label>
              <div className="relative">
                <select
                  id="produce-grade"
                  value={grade}
                  onChange={(e) => setGrade(e.target.value)}
                  className="appearance-none min-w-0 w-full h-12 rounded-xl bg-surface-container-lowest border border-outline px-3.5 pr-9 text-[14px] text-on-surface focus:border-2 focus:border-primary-container focus:outline-none"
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

          <h3 className="font-display text-[16px] font-bold text-on-surface">{t('Stock & price','இருப்பு மற்றும் விலை','स्टॉक और दर')}</h3>
          <div className="grid grid-cols-2 gap-2.5 [&>*]:min-w-0">
            <div>
              <label htmlFor="available-stock" className="block text-[13px] font-semibold text-on-surface mb-1.5">{t('Available stock','கிடைக்கும் இருப்பு','उपलब्ध स्टॉक')} *</label>
              <input id="available-stock" type="text" inputMode="numeric" onChange={(e)=>{setStockRaw(e.target.value);setError(null);}} value={stockRaw} aria-invalid={stockInvalid} aria-describedby={stockInvalid?'produce-stock-error':undefined} placeholder={t('Quantity','அளவு','मात्रा')} required className="w-full min-h-12 min-w-0 rounded-xl bg-surface-container-lowest border border-outline px-3 text-[14px] text-on-surface"/>
              {stockInvalid&&<p id="produce-stock-error" role="alert" className="mt-1 text-[12px] text-error">{t('Use a whole quantity of at least 1.','குறைந்தது 1 முழு அளவை உள்ளிடுங்கள்.','कम से कम 1 की पूरी मात्रा भरें।')}</p>}
            </div>
            <div>
              <label htmlFor="unit-select" className="block text-[13px] font-semibold text-on-surface mb-1.5">{t('Unit','அலகு','इकाई')} *</label>
              <div className="relative"><select id="unit-select" required value={unit} onChange={(e)=>{setUnit(e.target.value);setStockRaw('');}} className="appearance-none min-w-0 w-full h-12 rounded-xl bg-surface-container-lowest border border-outline px-3.5 pr-8 text-[14px] text-on-surface">
                {UNITS.map(u=><option key={u.value} value={u.value}>{unitLabel(u.label)}</option>)}
              </select><ChevronDown aria-hidden="true" className="w-4 h-4 text-on-surface-variant pointer-events-none absolute right-3 top-1/2 -translate-y-1/2"/></div>
            </div>
          </div>
          <div>
            <label htmlFor="price-per-unit" className="block text-[13px] font-semibold text-on-surface mb-1.5">{t('Price per unit','அலகு விலை','प्रति इकाई दर')} *</label>
            <input id="price-per-unit" type="text" inputMode="numeric" value={priceRaw} aria-invalid={priceInvalid} aria-describedby={priceInvalid?'produce-price-error':undefined} onChange={(e)=>{setPriceRaw(e.target.value);setError(null);}} placeholder="₹" required className="w-full min-w-0 h-12 rounded-xl bg-surface-container-lowest border border-outline px-3 text-[14px] text-on-surface"/>
            {priceInvalid&&<p id="produce-price-error" role="alert" className="mt-1 text-[12px] text-error">{t('Use a whole price of ₹1 to ₹9,99,999.','₹1 முதல் ₹9,99,999 வரை முழு ரூபாய் விலை.','₹1 से ₹9,99,999 तक पूरे रुपये भरें।')}</p>}
          </div>

          {error && (
            <p role="alert" className="text-[12px] text-error font-semibold bg-error-container/50 rounded-lg px-3 py-2">
              {error}
            </p>
          )}
        </form>

        {/* Sticky inventory save action */}
        <div className="px-4 py-3 pb-safe bg-surface-container-lowest border-t border-surface-container-high md:rounded-b-2xl">
          <button
            type="submit"
            form="produce-form"
            disabled={(!name.trim()&&!priceRaw&&!stockRaw&&selectedImages.length===0)||photoBusy || (stockRaw.length > 0 && stockQty === null) || (priceRaw.length > 0 && !parsedPrice.ok)}
            className="btn-primary-depress w-full h-12 rounded-xl bg-primary-container hover:bg-primary text-on-primary text-[14px] font-bold flex items-center justify-center gap-2 shadow-xs active:scale-[0.99] transition-[background-color,border-color,color,transform,opacity] duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] disabled:opacity-50"
          >
            <span>{t("Save to inventory", "இருப்பில் சேமி", "स्टॉक में सहेजें")}</span>
          </button>
        </div>
      </section>
    </div>
  );
}
