import { emptyAddress } from './address';
import { offlineMap } from './BusinessMap-offline';
import type { Camera, Place } from './BusinessMap-provider';
import { mapAccessEnabled } from './map-access';

// Set in mobile/.env.local (ignored by Git) or the build environment, never in source.
// Any EXPO_PUBLIC_ value ships inside the app, so restrict the key and cap its quota.
export const googleMapsKey = (process.env.EXPO_PUBLIC_GOOGLE_MAPS_KEY ?? '').trim();
export const googleMapsEnabled = googleMapsKey !== '' && mapAccessEnabled && !offlineMap;

export const googleScriptUrl = (locale: string, callback: string) =>
  'https://maps.googleapis.com/maps/api/js?' + new URLSearchParams({
    key: googleMapsKey, v: 'weekly', loading: 'async', region: 'IN', language: locale, callback,
  }).toString();

type Component = { longText?: string; types?: string[] };
type AddressResult = { location?: { latitude?: number; longitude?: number }; addressComponents?: Component[]; types?: string[] };

/** Groups the suggestions and final pick of one search for billing. Not a secret. */
export function newSearchSession() {
  const letters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
  return Array.from({ length: 32 }, () => letters[Math.floor(Math.random() * letters.length)]).join('');
}

async function request(url: string, fields: string, signal: AbortSignal, body?: unknown) {
  const response = await fetch(url, {
    method: body ? 'POST' : 'GET', signal, credentials: 'omit',
    headers: { 'Content-Type': 'application/json', 'X-Goog-Api-Key': googleMapsKey, 'X-Goog-FieldMask': fields },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
  if (!response.ok) throw new Error('Google Maps request failed: ' + response.status);
  return response.json() as Promise<unknown>;
}

function toPlace(result: AddressResult, name?: string): Place | null {
  const longitude = result.location?.longitude, latitude = result.location?.latitude;
  if (typeof longitude !== 'number' || typeof latitude !== 'number' ||
    !(longitude >= 67 && longitude <= 98 && latitude >= 6 && latitude <= 38)) return null;
  const part = (...types: string[]) => {
    for (const type of types) {
      const match = result.addressComponents?.find(component => component.types?.includes(type))?.longText?.trim();
      if (match) return match;
    }
    return '';
  };
  const unique = (values: string[]) => values.filter((value, index) => value && values.indexOf(value) === index);
  const street = unique([part('premise'), [part('street_number'), part('route')].filter(Boolean).join(' ')]).join(', ');
  const locality = part('sublocality_level_1', 'sublocality', 'neighborhood');
  const state = part('administrative_area_level_1');
  // In India level 3 is the district; level 2 can be a wider division.
  const district = part('administrative_area_level_3', 'administrative_area_level_2');
  const city = part('locality', 'postal_town') || district;
  const code = part('postal_code').replace(/\s/g, '');
  const postcode = /^[1-9][0-9]{5}$/.test(code) ? code : undefined;
  const label = name || street || locality || city || state;
  if (!label) return null;
  return {
    label, detail: unique([street, locality, city, state]).filter(value => value !== label).join(', '), postcode, longitude, latitude,
    fields: { ...emptyAddress, line: unique([name ?? '', street]).join(', ') || locality, locality, city, district, state, postcode: postcode ?? '' },
  };
}

/** Suggestions carry no position; resolveGooglePlace fetches it for the one picked. */
export async function suggestGooglePlaces(input: string, near: Camera, locale: string, session: string, signal: AbortSignal): Promise<Place[]> {
  const body = await request('https://places.googleapis.com/v1/places:autocomplete',
    'suggestions.placePrediction.placeId,suggestions.placePrediction.structuredFormat', signal, {
      input, includedRegionCodes: ['in'], languageCode: locale, regionCode: 'IN', sessionToken: session,
      locationBias: { circle: { center: { latitude: near.y, longitude: near.x }, radius: 50000 } },
    }) as { suggestions?: { placePrediction?: { placeId?: string; structuredFormat?: { mainText?: { text?: string }; secondaryText?: { text?: string } } } }[] };
  return (body.suggestions ?? []).flatMap(({ placePrediction: item }) => {
    const label = item?.structuredFormat?.mainText?.text;
    return item?.placeId && label ? [{
      placeId: item.placeId, label, detail: item.structuredFormat?.secondaryText?.text ?? '',
      longitude: near.x, latitude: near.y, fields: emptyAddress,
    }] : [];
  });
}

export async function resolveGooglePlace(place: Place, locale: string, session: string, signal: AbortSignal): Promise<Place> {
  const query = new URLSearchParams({ languageCode: locale, regionCode: 'IN', sessionToken: session });
  const found = toPlace(await request(`https://places.googleapis.com/v1/places/${encodeURIComponent(place.placeId ?? '')}?${query}`,
    'location,addressComponents', signal) as AddressResult, place.label);
  if (!found) throw new Error('Google Maps returned no usable position');
  return found;
}

export async function reverseGooglePlace(camera: Camera, locale: string, signal: AbortSignal): Promise<Place | null> {
  const query = new URLSearchParams({ languageCode: locale, regionCode: 'IN' });
  const body = await request(`https://geocode.googleapis.com/v4/geocode/location/${camera.y.toFixed(6)},${camera.x.toFixed(6)}?${query}`,
    'results.location,results.addressComponents,results.types', signal) as { results?: AddressResult[] };
  const result = body.results?.find(item => !item.types?.includes('plus_code'));
  return result ? toPlace(result) : null;
}
