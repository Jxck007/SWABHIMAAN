import { emptyAddress, type BusinessAddress } from './address';
export type Camera = { x: number; y: number; zoom: number; address?: string; detail?: string; label?: string; postcode?: string; fields?: BusinessAddress };
export type Place = { label: string; detail: string; postcode?: string; longitude: number; latitude: number; fields: BusinessAddress };
export type MapCommand =
  | { action: 'center'; camera: Camera }
  | { action: 'zoom'; amount: number }
  | { action: 'pan'; dx: number; dy: number };
export type MapSurfaceProps = {
  camera: Camera;
  mapLabel: string;
  locale?: import('../onboarding/copy').Locale;
  onReady: () => void;
  onFailure: () => void;
  onMoving: () => void;
  onMove: (camera: Camera, selected?: boolean) => void;
};
export const initialCamera: Camera = { x: 80.2707, y: 13.0827, zoom: 12 };
export const mapStyle = 'https://tiles.openfreemap.org/styles/liberty';
export const pinCoordinates = ({ x, y }: Camera) => ({ latitude: y, longitude: x });

const defaultSearch = 'https://photon.komoot.io/api/';
const searchEndpoint = process.env.EXPO_PUBLIC_LOCATION_SEARCH_URL || defaultSearch;
type PhotonFeature = {
  properties?: Record<string, unknown>;
  geometry?: { type?: string; coordinates?: unknown };
};
const asString = (value: unknown) => typeof value === 'string' ? value.trim() : '';
function parsePlace(feature: PhotonFeature): Place | null {
  const coordinates = feature.geometry?.coordinates;
  const p = feature.properties || {};
  if (feature.geometry?.type !== 'Point' || !Array.isArray(coordinates) ||
    asString(p.countrycode).toUpperCase() !== 'IN') return null;
  const [longitude, latitude] = coordinates;
  if (typeof longitude !== 'number' || typeof latitude !== 'number' ||
    !Number.isFinite(longitude) || !Number.isFinite(latitude) ||
    longitude < 67 || longitude > 98 || latitude < 6 || latitude > 38) return null;
  const label = asString(p.name) || [asString(p.housenumber), asString(p.street)].filter(Boolean).join(' ') ||
    asString(p.city) || asString(p.state);
  if (!label) return null;
  const street = [asString(p.housenumber), asString(p.street)].filter(Boolean).join(' ');
  const seen = new Set([label.toLocaleLowerCase()]);
  const detail = [street, p.locality, p.district, p.city, p.county, p.state, p.country]
    .map(asString).filter(value => {
      const key = value.toLocaleLowerCase();
      if (!key || seen.has(key)) return false;
      seen.add(key);
      return true;
    }).join(', ');
  const rawPostcode = asString(p.postcode);
  const postcode = /^[1-9][0-9]{5}$/.test(rawPostcode) ? rawPostcode : undefined;
  return { label, detail, postcode, longitude, latitude, fields: {
    ...emptyAddress, line: street && street !== label ? (asString(p.name) ? label + ', ' + street : street) : street || asString(p.name),
    city: asString(p.city) || asString(p.town) || asString(p.village),
    state: asString(p.state), postcode: postcode ?? '',
    locality: asString(p.locality) || asString(p.suburb) || asString(p.neighbourhood),
    district: asString(p.district),
  } };
}

export async function searchPlaces(query: string, signal: AbortSignal): Promise<Place[]> {
  const url = new URL(searchEndpoint);
  if (url.protocol !== 'https:') throw new Error('Location search requires HTTPS');
  url.searchParams.set('q', query);
  url.searchParams.set('limit', '6');
  url.searchParams.set('countrycode', 'IN');
  const response = await fetch(url.toString(), { signal, headers: { Accept: 'application/json' }, credentials: 'omit' });
  if (!response.ok) throw new Error('Location search unavailable');
  const body = await response.json() as { features?: PhotonFeature[] };
  if (!Array.isArray(body.features)) throw new Error('Invalid location response');
  const seen = new Set<string>();
  return body.features.slice(0, 12).flatMap(feature => {
    const place = feature && parsePlace(feature);
    if (!place) return [];
    const key = `${place.label}:${place.latitude.toFixed(5)}:${place.longitude.toFixed(5)}`;
    if (seen.has(key)) return [];
    seen.add(key);
    return [place];
  }).slice(0, 6);
}


export function cameraWithAddress(camera: Camera, place: Place): Camera {
  return {...camera, label:place.label, detail:place.detail, address:[place.label,place.detail,place.postcode].filter(Boolean).join(', '),
    postcode:place.postcode, fields:place.fields};
}

export async function reversePlace(camera: Camera, signal: AbortSignal): Promise<Place | null> {
  const configured = process.env.EXPO_PUBLIC_LOCATION_REVERSE_URL;
  // Never silently send coordinates to the public service if a custom search provider was configured.
  if (!configured && searchEndpoint !== defaultSearch) return null;
  const url = new URL(configured || 'https://photon.komoot.io/reverse');
  if (url.protocol !== 'https:') return null;
  url.searchParams.set('lat', camera.y.toFixed(6));
  url.searchParams.set('lon', camera.x.toFixed(6));
  url.searchParams.set('limit', '1');
  const response = await fetch(url.toString(), {signal,credentials:'omit',headers:{Accept:'application/json'}});
  if (!response.ok) return null;
  const body = await response.json() as {features?:PhotonFeature[]};
  const nearest = Array.isArray(body.features) && body.features[0] ? parsePlace(body.features[0]) : null;
  if (!nearest || Math.hypot((nearest.longitude-camera.x)*Math.cos(camera.y*Math.PI/180), nearest.latitude-camera.y)*111_200 > 120)
    return null;
  return nearest;
}
