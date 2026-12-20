import { useRef, useState } from 'react';
import {
  AlertCircle,
  Camera,
  Check,
  ChevronDown,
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
  { value: 'quintal', label: 'quintal' },
  { value: 'box', label: 'box (10 kg)' },
  { value: 'tonne', label: 'tonne' },
];

export function AddProduceSheet({ isOpen, onClose, onPublish }: AddProduceSheetProps) {
  const [name, setName] = useState('');
  const [category, setCategory] = useState('Fruit');
  const [grade, setGrade] = useState('Grade A');
  const [priceRaw, setPriceRaw] = useState('80.00');
  const [unit, setUnit] = useState('kg');
  const [stockRaw, setStockRaw] = useState('500');
  const [selectedImage, setSelectedImage] = useState<string>(PRESET_IMAGE_OPTIONS[0].url);
  const [showPresetPicker, setShowPresetPicker] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  if (!isOpen) return null;

  const parsedStock = parseFloat(stockRaw.replace(/[^0-9.]/g, '')) || 0;
  const parsedPrice = parseFloat(priceRaw.replace(/[^0-9.]/g, '')) || 0;

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setSelectedImage(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setError('Enter a produce variety name.');
      return;
    }
    if (parsedPrice <= 0) {
      setError('Enter a valid price per unit.');
      return;
    }
    if (parsedStock <= 0) {
      setError('Enter available stock quantity.');
      return;
    }
    onPublish({
      name: name.trim(),
      category,
      grade,
      pricePerUnit: parsedPrice,
      unit,
      availableStockKg: Math.round(parsedStock),
      imageUrl: selectedImage,
    });
    setName('');
    setPriceRaw('80.00');
    setStockRaw('500');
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
            Add New Produce
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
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
              Variety name
            </label>
            <input
              id="variety-name"
              type="text"
              placeholder="e.g. Kinnaur Golden Apple"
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
              className="hidden"
              onChange={handleFileChange}
            />
            <div className="w-full rounded-xl border border-dashed border-outline-variant bg-surface-container-low px-3.5 py-2.5 flex items-center gap-3">
              <ProduceImage
                src={selectedImage}
                alt="Selected produce preview"
                className="w-12 h-12 rounded-lg shrink-0"
              />
              <div className="flex-1 min-w-0 flex items-center gap-4">
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-primary hover:underline"
                >
                  <Camera className="w-4 h-4" />
                  <span>Upload</span>
                </button>
                <button
                  type="button"
                  onClick={() => setShowPresetPicker((prev) => !prev)}
                  className="text-[13px] font-semibold text-on-surface-variant hover:text-on-surface hover:underline"
                >
                  {showPresetPicker ? 'Hide' : 'Presets'}
                </button>
              </div>
            </div>

            {showPresetPicker && (
              <div className="mt-2 grid grid-cols-3 sm:grid-cols-6 gap-2">
                {PRESET_IMAGE_OPTIONS.map((opt) => {
                  const selected = selectedImage === opt.url;
                  return (
                    <button
                      key={opt.url}
                      type="button"
                      onClick={() => {
                        setSelectedImage(opt.url);
                        setCategory(opt.category);
                        setShowPresetPicker(false);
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
                Produce category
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
                      {c}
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
                Grade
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
                      {g}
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
                Price per unit (₹)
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
                Unit
              </label>
              <div className="relative">
                <select
                  id="unit-select"
                  value={unit}
                  onChange={(e) => setUnit(e.target.value)}
                  className="appearance-none w-full h-12 rounded-xl bg-surface-container-lowest border border-outline-variant px-3.5 pr-9 text-[14px] text-on-surface focus:border-2 focus:border-primary-container focus:outline-none"
                >
                  {UNITS.map((u) => (
                    <option key={u.value} value={u.value}>
                      {u.label}
                    </option>
                  ))}
                </select>
                <ChevronDown className="w-4 h-4 text-on-surface-variant pointer-events-none absolute right-3 top-1/2 -translate-y-1/2" />
              </div>
            </div>
          </div>

          {/* Available Stock with Inline Validation Helper */}
          <div>
            <label
              htmlFor="available-stock"
              className="block text-[12px] font-semibold text-on-surface mb-1.5"
            >
              Available stock ({unit})
            </label>
            <input
              id="available-stock"
              type="number"
              min="1"
              step="10"
              value={stockRaw}
              onChange={(e) => setStockRaw(e.target.value)}
              placeholder="e.g. 500"
              required
              className="w-full h-12 rounded-xl bg-surface-container-lowest border border-outline-variant px-3.5 text-[14px] text-on-surface tabular-nums placeholder:text-outline focus:border-2 focus:border-primary-container focus:outline-none"
            />
            {parsedStock <= 0 && (
              <p className="mt-1.5 flex items-center gap-1.5 text-[12px] text-error">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>Enter stock quantity</span>
              </p>
            )}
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
            <span>Publish</span>
          </button>
        </div>
      </section>
    </div>
  );
}
