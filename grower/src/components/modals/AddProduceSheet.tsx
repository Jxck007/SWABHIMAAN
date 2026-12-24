import { useGrowerLocale } from '../../locale';
import { useRef, useState } from 'react';
import {
  Camera,
  Check,
  ChevronDown,
  Minus,
  Plus,
  X,
} from 'lucide-react';
import { PRESET_IMAGE_OPTIONS } from '../../data/seedData';
import type { AddProduceInput } from '../../hooks/useAgriStore';
import { ProduceImage } from '../ProduceImage';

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
  const [stockQty, setStockQty] = useState<number>(0);
  const [selectedImages, setSelectedImages] = useState<string[]>([]);
  const [showPresetPicker, setShowPresetPicker] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  if (!isOpen) return null;

  const hasDecimalPrice = priceRaw.includes('.');
  const parsedPrice = /^[0-9]+$/.test(priceRaw.trim()) ? Number(priceRaw.trim()) : 0;

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    if (files.length === 0) return;
    files.forEach((file) => {
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === 'string') {
          const dataUrl = reader.result;
          setSelectedImages((prev) => (prev.includes(dataUrl) ? prev : [...prev, dataUrl]));
        }
      };
      reader.readAsDataURL(file);
    });
    e.target.value = '';
  };

  const stockStep = 1;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setError(t("Enter a produce variety name.", "விளைபொருள் வகையின் பெயரை உள்ளிடு.", "उपज की किस्म का नाम भरें।"));
      return;
    }
    if (hasDecimalPrice) {
      setError(t("Enter a whole ₹ price per unit (decimals are not supported).", "அலகுக்கு முழு ரூபாய் விலையை உள்ளிடு. தசம எண் வேண்டாம்.", "प्रति इकाई पूरे रुपये भरें। दशमलव नहीं।"));
      return;
    }
    if (parsedPrice <= 0) {
      setError(t("Enter a valid price per unit.", "அலகுக்கு சரியான விலையை உள்ளிடு.", "प्रति इकाई सही दर भरें।"));
      return;
    }
    if (!Number.isSafeInteger(stockQty) || stockQty < stockStep) {
      setError(t(`Stock must be at least ${stockStep} ${unitLabel(unit)}.`,`குறைந்தது ${stockStep} ${unitLabel(unit)} தேவை.`,`कम से कम ${stockStep} ${unitLabel(unit)} चाहिए।`));
      return;
    }
    if (selectedImages.length === 0) {
      setError('Please upload at least one produce photo.');
      return;
    }
    const photos = selectedImages;
    onPublish({
      name: name.trim(),
      category,
      grade,
      pricePerUnit: parsedPrice,
      unit,
      availableStockKg: stockQty,
      imageUrl: photos[0],
      imageUrls: photos,
    });
    setName('');
    setPriceRaw('');
    setStockQty(0);
    setSelectedImages([]);
    setError(null);
    setShowPresetPicker(false);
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
        aria-labelledby="add-produce-title"
        onClick={(e) => e.stopPropagation()}
        className="w-full md:max-w-lg bg-surface-container-lowest rounded-t-3xl md:rounded-2xl sheet-elevation md:modal-elevation flex flex-col max-h-[90vh] animate-sheet-up"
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
            className="w-9 h-9 rounded-full bg-surface-container-low hover:bg-surface-container text-on-surface-variant flex items-center justify-center transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Guided Form Fields */}
        <form
          id="produce-form"
          onSubmit={handleSubmit}
          className="flex-1 overflow-y-auto px-5 py-4 space-y-3.5"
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
              type="text"
              placeholder={t("e.g. Kinnaur Golden Apple", "எ.கா. நாட்டு தக்காளி", "जैसे देसी टमाटर")}
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                if (error) setError(null);
              }}
              className="w-full h-12 rounded-xl bg-surface-container-lowest border border-outline-variant px-3.5 text-[14px] text-on-surface placeholder:text-outline focus:border-2 focus:border-primary-container focus:outline-none transition-colors"
              required
            />
          </div>

          {/* Produce Photo Picker */}
          <div>
            <span className="block text-[12px] font-semibold text-on-surface mb-1.5">
              Produce photos
            </span>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              multiple
              className="hidden"
              onChange={handleFileChange}
            />
            <div className="w-full rounded-xl border border-dashed border-outline-variant bg-surface-container-low px-3.5 py-2.5 space-y-2.5">
              <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pt-1">
                {selectedImages.map((imgSrc, idx) => (
                  <div key={`${imgSrc}-${idx}`} className="relative w-12 h-12 shrink-0">
                    <ProduceImage
                      src={imgSrc}
                      alt={`Selected produce ${idx + 1}`}
                      className="w-12 h-12 rounded-lg"
                    />
                    <button
                      type="button"
                      aria-label={`Remove photo ${idx + 1}`}
                      onClick={() =>
                        setSelectedImages((prev) => prev.filter((_, i) => i !== idx))
                      }
                      className="absolute -top-1.5 -right-1.5 w-4 h-4 rounded-full bg-error text-white flex items-center justify-center text-[10px]"
                    >
                      ×
                    </button>
                  </div>
                ))}
                <button
                  type="button"
                  aria-label="Add photo"
                  onClick={() => fileInputRef.current?.click()}
                  className="w-12 h-12 rounded-lg border-2 border-dashed border-primary/50 bg-white/80 hover:bg-white text-primary flex items-center justify-center shrink-0 transition-colors"
                  title="Add photo"
                >
                  <Plus className="w-5 h-5" />
                </button>
              </div>
              <div className="flex items-center gap-4">
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-primary hover:underline"
                >
                  <Camera className="w-4 h-4" />
                  <span>Upload Photos ({selectedImages.length})</span>
                </button>
                <button
                  type="button"
                  onClick={() => setShowPresetPicker((prev) => !prev)}
                  className="text-[13px] font-semibold text-on-surface-variant hover:text-on-surface hover:underline"
                >
                  {showPresetPicker ? 'Hide Presets' : 'Presets'}
                </button>
              </div>
            </div>

            {showPresetPicker && (
              <div className="mt-2 grid grid-cols-3 sm:grid-cols-6 gap-2">
                {PRESET_IMAGE_OPTIONS.map((opt) => {
                  const selected = selectedImages.includes(opt.url);
                  return (
                    <button
                      key={opt.url}
                      type="button"
                      onClick={() => {
                        setSelectedImages((prev) =>
                          prev.includes(opt.url)
                            ? prev.length > 1
                              ? prev.filter((u) => u !== opt.url)
                              : prev
                            : [...prev, opt.url]
                        );
                        setCategory(opt.category);
                      }}
                      className={`relative rounded-lg overflow-hidden border-2 transition-all ${
                        selected
                          ? 'border-primary-container ring-2 ring-secondary-container'
                          : 'border-transparent hover:border-outline-variant'
                      }`}
                      title={opt.label}
                    >
                      <ProduceImage
                        src={opt.url}
                        alt={opt.label}
                        className="w-full aspect-square border-0"
                      />
                      {selected && (
                        <span className="absolute top-1 right-1 w-4 h-4 rounded-full bg-primary-container text-on-primary flex items-center justify-center">
                          <Check className="w-3 h-3" strokeWidth={3} />
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Category & Grade */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="produce-category"
                className="block text-[12px] font-semibold text-on-surface mb-1.5"
              >
                {t("Produce category", "விளைபொருள் வகை", "उपज की श्रेणी")}
              </label>
              <div className="relative">
                <select
                  id="produce-category"
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="appearance-none w-full h-12 rounded-xl bg-surface-container-lowest border border-outline-variant px-3.5 pr-9 text-[14px] text-on-surface focus:border-2 focus:border-primary-container focus:outline-none"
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
                className="block text-[12px] font-semibold text-on-surface mb-1.5"
              >
                {t("Grade", "தரம்", "ग्रेड")}
              </label>
              <div className="relative">
                <select
                  id="produce-grade"
                  value={grade}
                  onChange={(e) => setGrade(e.target.value)}
                  className="appearance-none w-full h-12 rounded-xl bg-surface-container-lowest border border-outline-variant px-3.5 pr-9 text-[14px] text-on-surface focus:border-2 focus:border-primary-container focus:outline-none"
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
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="price-per-unit"
                className="block text-[12px] font-semibold text-on-surface mb-1.5"
              >
                {t("Price per unit (₹)", "அலகு விலை (₹)", "प्रति इकाई दर (₹)")}
              </label>
              <input
                id="price-per-unit"
                type="number"
                min="1"
                step="0.5"
                value={priceRaw}
                onChange={(e) => setPriceRaw(e.target.value)}
                placeholder="80.00"
                required
                className="w-full h-12 rounded-xl bg-surface-container-lowest border border-outline-variant px-3.5 text-[14px] font-semibold text-on-surface tabular-nums placeholder:text-outline focus:border-2 focus:border-primary-container focus:outline-none"
              />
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
                  value={unitLabel(unit)}
                  onChange={(e) => {
                    const nextUnit = e.target.value;
                    setUnit(nextUnit);
                    setStockQty(0);
                  }}
                  className="appearance-none w-full h-12 rounded-xl bg-surface-container-lowest border border-outline-variant px-3.5 pr-9 text-[14px] text-on-surface focus:border-2 focus:border-primary-container focus:outline-none"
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
              <span className="text-[11px] text-on-surface-variant font-medium">
                {stockStep} {unitLabel(unit)} {t("steps", "படிகள்", "प्रति चरण")}
              </span>
            </div>
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                aria-label={`Decrease stock by ${stockStep}`}
                onClick={() => setStockQty((q) => Math.max(stockStep, q - stockStep))}
                className="w-14 h-12 rounded-xl bg-surface-container-lowest border border-outline-variant text-on-surface flex items-center justify-center gap-0.5 hover:bg-surface-container-low active:scale-95 transition-transform shrink-0 font-bold text-[12px]"
              >
                <Minus className="w-3.5 h-3.5" />
                <span>{stockStep}</span>
              </button>
              <input
                id="available-stock"
                type="number"
                inputMode="numeric" min={1} step={1}
                onChange={(e) => setStockQty(e.target.value === "" ? 0 : Number(e.target.value))}
                value={stockQty || ""}
                className="flex-1 h-12 rounded-xl bg-surface-container-low/60 border border-outline-variant px-3.5 text-[18px] font-bold text-on-surface tabular-nums text-center"
              />
              <button
                type="button"
                aria-label={`Increase stock by ${stockStep}`}
                onClick={() => setStockQty((q) => q + stockStep)}
                className="w-14 h-12 rounded-xl bg-surface-container-lowest border border-outline-variant text-on-surface flex items-center justify-center gap-0.5 hover:bg-surface-container-low active:scale-95 transition-transform shrink-0 font-bold text-[12px]"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>{stockStep}</span>
              </button>
            </div>
          </div>

          {error && (
            <p className="text-[12px] text-error font-semibold bg-error-container/50 rounded-lg px-3 py-2">
              {error}
            </p>
          )}
        </form>

        {/* Sticky Bottom Publish Button */}
        <div className="px-5 py-4 bg-surface-container-lowest border-t border-surface-container-high md:rounded-b-2xl">
          <button
            type="submit"
            form="produce-form"
            className="btn-primary-depress w-full h-12 rounded-xl bg-primary-container hover:bg-primary text-on-primary text-[14px] font-bold flex items-center justify-center gap-2 shadow-xs active:scale-[0.99] transition-all"
          >
            <span>{t("Publish", "வெளியிடு", "प्रकाशित करें")}</span>
          </button>
        </div>
      </section>
    </div>
  );
}
