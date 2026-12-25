import type { Locale } from '../onboarding/copy';
import type { TradeUnit } from './buyer-data';

/** Format display strings only; never translate authoritative IDs or change ledger units. */
export function marketUnitLabel(unit: TradeUnit, locale: Locale) {
  return locale === 'ta' ? (unit === 'box' ? 'பெட்டி' : 'கிலோ') :
    locale === 'hi' ? (unit === 'box' ? 'पेटी' : 'किलो') : unit;
}

const sampleNames: Record<string, [string, string, string]> = {
  'lot-tomatoes': ['Fresh Nashik Tomatoes', 'புதிய நாசிக் தக்காளி', 'ताज़े नासिक टमाटर'],
  'lot-mangoes': ['Golden Alphonso Mangoes', 'அல்போன்சா மாம்பழங்கள்', 'अल्फांसो आम'],
  'lot-apples': ['Crisp Shimla Apples', 'சிம்லா ஆப்பிள்கள்', 'शिमला सेब'],
  'lot-onions': ['Red Onions', 'சிவப்பு வெங்காயம்', 'लाल प्याज़'],
  'lot-basmati': ['Basmati Paddy', 'பாஸ்மதி நெல்', 'बासमती धान'],
};

export function marketProduceName(id: string, value: string, locale: Locale) {
  const fixture = sampleNames[id];
  // Only the known sample strings are translated. User-supplied names are kept exactly.
  return fixture?.[0] === value ? fixture[locale === 'ta' ? 1 : locale === 'hi' ? 2 : 0] : value;
}

export function marketGrowerCode(value: string, locale: Locale) {
  return value.replace(/^Grower (?=#)/, locale === 'ta' ? 'விவசாயி ' : locale === 'hi' ? 'किसान ' : 'Grower ');
}

export function marketPrice(price: number, unit: TradeUnit, locale: Locale) {
  return `₹${Math.round(price).toLocaleString('en-IN')}/${marketUnitLabel(unit, locale)}`;
}

export function marketQuantity(qty: number, unit: TradeUnit, locale: Locale) {
  return `${Math.round(qty).toLocaleString('en-IN')} ${locale === 'en' && unit === 'kg' ? 'Kg' : marketUnitLabel(unit, locale)}`;
}
