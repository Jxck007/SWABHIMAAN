/**
 * One query interface for the Market: filtering, facet counts, sorting and paging. It runs on the lots the device
 * holds today; the parameters are the ones GET /api/market/lots can take, so a server can answer the same shape.
 */
import { filterLotsByUnit } from './bid-domain';
import type { FilterState, ProduceLot } from './buyer-data';
import type { ProduceCategory } from './category';
import { cropOf, inSeason, varietyOf } from './crops';

export type LotQuery = FilterState & { crop: string | null };
export type FacetName = 'category' | 'crop' | 'unit' | 'variety' | 'grade' | 'price' | 'quantity' | 'verified' | 'rating';

const gradeOf = (lot: ProduceLot) => lot.grade?.trim() ?? '';

const ofVariety = (lot: ProduceLot, query: LotQuery) => !query.varieties.length || query.varieties.includes(varietyOf(lot));
const ofGrade = (lot: ProduceLot, query: LotQuery) => !query.grades.length || query.grades.includes(gradeOf(lot));
/** Whether a lot of the open crop passes the chosen varieties and grades. */
export const matchesKind = (lot: ProduceLot, query: LotQuery) => ofVariety(lot, query) && ofGrade(lot, query);

/** Lots matching the query, ignoring one facet so that its own options keep their counts. */
export function matchingLots(lots: readonly ProduceLot[], query: LotQuery, ignore?: FacetName): ProduceLot[] {
  const unit = ignore === 'unit' ? 'all' : query.unit;
  const found = filterLotsByUnit(lots, {
    unit, sortBy: query.sortBy === 'relevance' ? 'price_asc' : query.sortBy,
    minPrice: ignore === 'price' ? '' : query.minPrice,
    maxPrice: ignore === 'price' ? '' : query.maxPrice,
    minQuantity: ignore === 'quantity' ? '' : query.minQuantity,
  });
  return found.filter(lot =>
    (ignore === 'category' || query.category === 'All' || lot.category === query.category)
    && (ignore === 'category' || ignore === 'crop' || !query.crop || cropOf(lot) === query.crop)
    && (ignore === 'variety' || ofVariety(lot, query))
    && (ignore === 'grade' || ofGrade(lot, query))
    && (ignore === 'verified' || !query.verifiedOnly || lot.sellerVerified === true)
    && (ignore === 'rating' || !query.minRating || (lot.sellerRating?.score ?? 0) >= query.minRating));
}

export type FacetOption<T = string> = { value: T; count: number };

function tally<T extends string>(lots: ProduceLot[], of: (lot: ProduceLot) => T | ''): FacetOption<T>[] {
  const counts = new Map<T, number>();
  for (const lot of lots) { const value = of(lot); if (value) counts.set(value, (counts.get(value) ?? 0) + 1); }
  return [...counts].map(([value, count]) => ({ value, count })).sort((a, b) => b.count - a.count || a.value.localeCompare(b.value));
}

/** Options come only from the lots themselves. A selected option stays listed even when it now matches nothing. */
function keep<T extends string>(options: FacetOption<T>[], selected: readonly T[]) {
  return [...options, ...selected.filter(value => !options.some(option => option.value === value)).map(value => ({ value, count: 0 }))];
}

export function lotFacets(lots: readonly ProduceLot[], query: LotQuery) {
  const categories = tally<Exclude<ProduceCategory, 'All'>>(matchingLots(lots, query, 'category'), lot => lot.category);
  const crops = tally(matchingLots(lots, query, 'crop'), cropOf);
  // Grading differs by crop, so variety and grade are only offered inside one crop.
  const varieties = query.crop ? keep(tally(matchingLots(lots, query, 'variety'), varietyOf), query.varieties) : [];
  const grades = query.crop ? keep(tally(matchingLots(lots, query, 'grade'), gradeOf), query.grades).sort((a, b) => a.value.localeCompare(b.value)) : [];
  const rated = matchingLots(lots, query, 'rating');
  return {
    total: matchingLots(lots, query).length,
    categories,
    allCategories: categories.reduce((sum, option) => sum + option.count, 0),
    crops,
    units: tally<'kg' | 'box'>(matchingLots(lots, query, 'unit'), lot => lot.unit ?? 'kg'),
    varieties,
    grades,
    verified: matchingLots(lots, query, 'verified').filter(lot => lot.sellerVerified === true).length,
    ratings: [4.5, 4, 3].map(value => ({ value, count: rated.filter(lot => (lot.sellerRating?.score ?? 0) >= value).length })).filter(option => option.count > 0 || query.minRating === option.value),
  };
}

/** A price bar needs one unit, so it is the chosen unit or the only one the other filters leave. */
export function priceScale(lots: readonly ProduceLot[], query: LotQuery, bins = 12) {
  const candidates = matchingLots(lots, query, 'price');
  const units = [...new Set(candidates.map(lot => lot.unit ?? 'kg'))];
  const unit = query.unit !== 'all' ? query.unit : units.length === 1 ? units[0] : null;
  if (!unit) return null;
  const prices = candidates.filter(lot => (lot.unit ?? 'kg') === unit).map(lot => lot.askingRate);
  if (prices.length < 2) return null;
  const min = Math.floor(Math.min(...prices)), max = Math.ceil(Math.max(...prices));
  if (min === max) return null;
  // Too few lots would draw a misleading shape, so the bars wait for a real spread.
  const histogram = prices.length >= MIN_HISTOGRAM_LOTS ? Array.from({ length: bins }, () => 0) : null;
  if (histogram) for (const price of prices) histogram[Math.min(bins - 1, Math.floor((price - min) / (max - min) * bins))] += 1;
  return { unit, min, max, histogram };
}
export const MIN_HISTOGRAM_LOTS = 12;

/** Cursor paging over the sorted result. The cursor is the last lot's ID; ties are broken by ID. */
export function queryLots(lots: readonly ProduceLot[], query: LotQuery, cursor?: string | null, limit = 40, month = new Date().getMonth()) {
  // Relevance: crops in season first, then the better rated grower, then the lower price.
  const relevance = (lot: ProduceLot) => (inSeason(cropOf(lot), month) ? 0 : 10) + (5 - (lot.sellerRating?.score ?? 0));
  const value = (lot: ProduceLot) => query.sortBy === 'relevance' ? relevance(lot) : query.sortBy === 'stock_desc' ? -lot.availableKg : query.sortBy === 'price_desc' ? -lot.askingRate : lot.askingRate;
  const sorted = matchingLots(lots, query).sort((a, b) =>
    Number((a.unit ?? 'kg') !== 'kg') - Number((b.unit ?? 'kg') !== 'kg') || value(a) - value(b) || a.askingRate - b.askingRate || a.id.localeCompare(b.id));
  const start = cursor ? sorted.findIndex(lot => lot.id === cursor) + 1 : 0;
  const items = cursor && start === 0 ? [] : sorted.slice(start, start + limit);
  return { items, total: sorted.length, nextCursor: start + items.length < sorted.length && items.length ? items[items.length - 1].id : null };
}
