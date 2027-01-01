import type { Locale } from '../onboarding/copy';
import type { ProduceLot } from './buyer-data';

/**
 * Crops the Market can name. A lot carries only the grower's own title, so the crop and variety are read from it.
 * `tonnes` (thousands, 2013-14) and `states` (how many states pick it at their peak, January to December) come from
 * the National Horticulture Board's Indian Horticulture Database 2014. They only order the rail.
 */
type Crop = { names: [string, string, string]; words: string; varieties?: string[]; tonnes?: number; states?: number[] };

const crops: Record<string, Crop> = {
  mango: { names: ['Mango', 'மாம்பழம்', 'आम'], words: 'aam maambazham mampazham mamidi', varieties: ['Alphonso', 'Banganapalli', 'Dashehari', 'Neelum', 'Totapuri', 'Kesar', 'Langra', 'Mulgoa'], tonnes: 18431, states: [1, 2, 2, 6, 11, 16, 10, 2, 0, 0, 0, 0] },
  banana: { names: ['Banana', 'வாழைப்பழம்', 'केला'], words: 'kela vazhai vaazhai', varieties: ['Robusta', 'Poovan', 'Nendran', 'Rasthali', 'Red Banana', 'Grand Naine'], tonnes: 29725, states: [10, 12, 11, 9, 10, 11, 14, 19, 23, 20, 20, 14] },
  orange: { names: ['Orange', 'ஆரஞ்சு', 'संतरा'], words: 'santra mosambi kinnow mandarin lime', varieties: ['Nagpur', 'Kinnow', 'Mosambi', 'Coorg'], tonnes: 11147, states: [9, 6, 4, 2, 1, 1, 0, 0, 1, 1, 4, 13] },
  papaya: { names: ['Papaya', 'பப்பாளி', 'पपीता'], words: 'papita pappali', varieties: ['Red Lady'], tonnes: 5639, states: [14, 7, 8, 11, 12, 11, 6, 6, 7, 10, 9, 12] },
  guava: { names: ['Guava', 'கொய்யா', 'अमरूद'], words: 'amrood koyya', varieties: ['Allahabad Safeda', 'Lalit', 'Sardar'], tonnes: 3668, states: [10, 3, 4, 3, 2, 2, 6, 9, 8, 7, 6, 13] },
  pineapple: { names: ['Pineapple', 'அன்னாசி', 'अनानास'], words: 'ananas annasi', varieties: ['Kew', 'Queen', 'Mauritius'], tonnes: 2498, states: [2, 1, 1, 2, 5, 8, 7, 8, 2, 2, 3, 3] },
  apple: { names: ['Apple', 'ஆப்பிள்', 'सेब'], words: 'seb', varieties: ['Shimla', 'Royal Delicious', 'Red Delicious', 'Ambri'], tonnes: 2585, states: [0, 0, 0, 0, 0, 0, 1, 2, 4, 4, 2, 2] },
  sapota: { names: ['Sapota', 'சப்போட்டா', 'चीकू'], words: 'chikoo chiku', varieties: ['Kalipatti', 'Cricket Ball'], tonnes: 1744, states: [4, 7, 9, 8, 8, 7, 5, 3, 2, 4, 4, 4] },
  grapes: { names: ['Grapes', 'திராட்சை', 'अंगूर'], words: 'grape angoor dratchai', varieties: ['Thompson Seedless', 'Anab-e-Shahi', 'Red Globe'], tonnes: 1737, states: [0, 0, 3, 3, 3, 5, 2, 0, 0, 1, 1, 0] },
  pomegranate: { names: ['Pomegranate', 'மாதுளை', 'अनार'], words: 'anar mathulai', varieties: ['Bhagwa', 'Ganesh', 'Mridula', 'Jyoti'], tonnes: 1346, states: [5, 3, 7, 7, 6, 4, 6, 7, 4, 3, 6, 6] },
  pear: { names: ['Pear', 'பேரிக்காய்', 'नाशपाती'], words: 'pears nashpati perikkai', varieties: ['Kinnaur', 'Saharanpur'] },
  potato: { names: ['Potato', 'உருளைக்கிழங்கு', 'आलू'], words: 'aloo urulai', varieties: ['Kufri Jyoti'], tonnes: 41555, states: [11, 10, 9, 7, 4, 4, 5, 4, 4, 4, 3, 6] },
  tomato: { names: ['Tomato', 'தக்காளி', 'टमाटर'], words: 'tomatoes tamatar thakkali', varieties: ['Nashik'], tonnes: 19402, states: [14, 15, 6, 6, 8, 9, 9, 9, 6, 7, 7, 13] },
  onion: { names: ['Onion', 'வெங்காயம்', 'प्याज़'], words: 'pyaz vengayam', varieties: ['Bangalore Rose', 'Lasalgaon', 'Small'], tonnes: 18736, states: [1, 5, 8, 13, 4, 4, 0, 1, 2, 3, 4, 3] },
  brinjal: { names: ['Brinjal', 'கத்திரிக்காய்', 'बैंगन'], words: 'eggplant baingan kathirikai', tonnes: 13558, states: [15, 15, 14, 11, 8, 12, 11, 10, 9, 15, 19, 15] },
  cabbage: { names: ['Cabbage', 'முட்டைகோஸ்', 'पत्ता गोभी'], words: 'patta muttaikose', tonnes: 9039, states: [18, 16, 5, 3, 3, 3, 4, 6, 4, 5, 10, 17] },
  cauliflower: { names: ['Cauliflower', 'காலிஃபிளவர்', 'फूल गोभी'], words: 'phool gobi', tonnes: 8573, states: [21, 14, 4, 2, 1, 1, 2, 4, 3, 7, 11, 19] },
  okra: { names: ['Okra', 'வெண்டைக்காய்', 'भिंडी'], words: 'bhindi vendakkai ladyfinger', tonnes: 6346, states: [7, 8, 13, 12, 12, 9, 11, 7, 8, 9, 3, 3] },
  paddy: { names: ['Paddy', 'நெல்', 'धान'], words: 'rice dhaan nel basmati', varieties: ['Basmati', 'Ponni', 'Sona Masuri'] },
  wheat: { names: ['Wheat', 'கோதுமை', 'गेहूँ'], words: 'gehu godhumai' },
  maize: { names: ['Maize', 'மக்காச்சோளம்', 'मक्का'], words: 'corn makka cholam' },
};
const keys = Object.keys(crops);
const wordsOf = (key: string) => [...crops[key].names.map(name => name.toLowerCase()), ...crops[key].words.split(' ')];

/** The crop a lot belongs to. An unknown title is a crop of its own, so nothing is hidden or mislabelled. */
export function cropOf(lot: Pick<ProduceLot, 'title'>): string {
  const title = lot.title.toLowerCase(), tokens = title.split(/[^a-z]+/);
  // Short Latin words must match whole: "nel" is paddy, Nellore is not.
  const has = (word: string) => /^[a-z]+$/.test(word) ? tokens.some(token => word.length > 4 ? token.startsWith(word) : token === word) : title.includes(word);
  return keys.find(key => wordsOf(key).some(has)) ?? lot.title.trim();
}
export function cropName(key: string, locale: Locale) {
  return crops[key]?.names[locale === 'ta' ? 1 : locale === 'hi' ? 2 : 0] ?? key;
}
export function varietyOf(lot: Pick<ProduceLot, 'title' | 'variety'>): string {
  const title = lot.title.toLowerCase();
  return lot.variety?.trim() || crops[cropOf(lot)]?.varieties?.find(name => title.includes(name.toLowerCase())) || '';
}
const share = (key: string, month: number) => {
  const states = crops[key]?.states;
  return states ? states[month] / Math.max(...states) : 0;
};
/** At least 40% of the states that pick it in its busiest month are picking it now. */
export const inSeason = (key: string, month: number) => share(key, month) >= 0.4;
const harvest = (key: string, month: number) => share(key, month) * (crops[key]?.tonnes ?? 0);

export type CropEntry = { key: string; count: number; image: ProduceLot['image']; season: boolean };
/** Crops that have lots: the main harvest first, the biggest harvest at the top, then the rest. */
export function cropsInMarket(lots: ProduceLot[], month: number): CropEntry[] {
  const found = new Map<string, CropEntry>();
  for (const lot of lots) {
    const key = cropOf(lot), entry = found.get(key);
    if (entry) entry.count += 1;
    else found.set(key, { key, count: 1, image: lot.image, season: inSeason(key, month) });
  }
  return [...found.values()].sort((a, b) => Number(b.season) - Number(a.season) || harvest(b.key, month) - harvest(a.key, month) || a.key.localeCompare(b.key));
}
/** The variety with the most lots first. Each group keeps the order the buyer chose in the filter. */
export function groupByVariety(lots: ProduceLot[]): { variety: string; lots: ProduceLot[] }[] {
  const groups = new Map<string, ProduceLot[]>();
  for (const lot of lots) groups.set(varietyOf(lot), [...(groups.get(varietyOf(lot)) ?? []), lot]);
  return [...groups].map(([variety, items]) => ({ variety, lots: items }))
    .sort((a, b) => Number(!a.variety) - Number(!b.variety) || b.lots.length - a.lots.length || a.variety.localeCompare(b.variety));
}
/** Every word must start a word of the lot: its title, crop names in three languages, variety, or lot ID. */
export function lotMatches(lot: ProduceLot, query: string, shownTitle = ''): boolean {
  const key = cropOf(lot);
  const text = [lot.title, shownTitle, lot.growerCode, varietyOf(lot), ...(crops[key] ? wordsOf(key) : [])].join(' ').toLowerCase();
  const words = text.split(/[\s,()#]+/);
  return query.trim().toLowerCase().split(/\s+/).every(part => words.some(word => word.startsWith(part.replace(/^#/, ''))));
}
