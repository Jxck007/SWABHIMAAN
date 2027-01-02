/** One catalogue taxonomy, plural everywhere. Matches mobile/src/market/category.ts. */
export const CATEGORIES = ['Fruits', 'Vegetables', 'Grains', 'Pulses', 'Spices'] as const;
/** Listings saved before the names became plural still say 'Fruit', 'Vegetable' or 'Grain'. */
export function normalizeCategory(raw: string): string {
  const value = raw.trim().toLowerCase();
  return CATEGORIES.find(name => name.toLowerCase() === value || name.toLowerCase() === value + 's') ?? raw;
}
