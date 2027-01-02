import type { Locale } from '../onboarding/copy';
import { defaultFilters, type FilterState } from './buyer-data';
import { marketUnitLabel } from './presentation';

export type FilterChip = { key: string; label: string; onRemove: () => void };

/** One removable chip for each filter in force. Category and crop show in the Market itself. */
export function filterChips<T extends FilterState>(filters: T, locale: Locale, change: (next: T) => void): FilterChip[] {
  const t = (en: string, ta: string, hi: string) => locale === 'ta' ? ta : locale === 'hi' ? hi : en;
  const chips: FilterChip[] = [];
  const add = (key: string, label: string, next: Partial<FilterState>) => chips.push({ key, label, onRemove: () => change({ ...filters, ...next }) });
  const unit = filters.unit === 'all' ? '' : marketUnitLabel(filters.unit, locale);
  if (filters.unit !== 'all') add('unit', unit, { unit: 'all', minPrice: '', maxPrice: '', minQuantity: '' });
  const min = filters.minPrice.trim(), max = filters.maxPrice.trim();
  if (min || max) add('price', min && max ? `₹${min} – ₹${max}` : min ? `₹${min}+` : t(`Up to ₹${max}`, `₹${max} வரை`, `₹${max} तक`), { minPrice: '', maxPrice: '' });
  if (filters.minQuantity.trim()) add('quantity', `${filters.minQuantity}+ ${unit}`, { minQuantity: '' });
  for (const value of filters.varieties) add(`variety-${value}`, value, { varieties: filters.varieties.filter(item => item !== value) });
  for (const value of filters.grades) add(`grade-${value}`, value, { grades: filters.grades.filter(item => item !== value) });
  if (filters.verifiedOnly) add('verified', t('Verified only', 'சரிபார்க்கப்பட்டவர் மட்டும்', 'केवल सत्यापित'), { verifiedOnly: defaultFilters.verifiedOnly });
  if (filters.minRating) add('rating', `★ ${filters.minRating}+`, { minRating: 0 });
  return chips;
}
