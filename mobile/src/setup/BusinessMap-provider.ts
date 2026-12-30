import { emptyAddress, type BusinessAddress } from './address';
export type Camera = { x: number; y: number; zoom: number; address?: string; detail?: string; label?: string; postcode?: string; fields?: BusinessAddress };
/** placeId marks a Google suggestion whose position is still to be fetched. */
export type Place = { placeId?: string; label: string; detail: string; postcode?: string; longitude: number; latitude: number; fields: BusinessAddress };
export type MapLayerMode = 'satellite' | 'street';
export type MapCommand =
  | { action: 'center'; camera: Camera }
  | { action: 'zoom'; amount: number }
  | { action: 'pan'; dx: number; dy: number }
  | { action: 'north' }
  | { action: 'style'; mode: MapLayerMode };
export type MapProvider = 'google' | 'open';
export type MapSurfaceProps = {
  provider?: MapProvider;
  camera: Camera;
  mapLabel: string;
  locale?: import('../onboarding/copy').Locale;
  onReady: () => void;
  onFailure: () => void;
  onMoving: () => void;
  onRotate?: (bearing: number) => void;
  onMove: (camera: Camera, selected?: boolean) => void;
};
export const initialCamera: Camera = { x: 80.2707, y: 13.0827, zoom: 15 };
export const liveMinZoom = 5;
export const liveMaxZoom = 19;
export const streetMapStyle = 'https://tiles.openfreemap.org/styles/liberty';
export const satelliteMapStyle = {
  version: 8 as const,
  sources: {
    'esri-imagery': {
      type: 'raster' as const,
      tiles: ['https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}'],
      tileSize: 256,
      maxzoom: 19,
      attribution: '© Esri',
    },
    'esri-roads': {
      type: 'raster' as const,
      tiles: ['https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Transportation/MapServer/tile/{z}/{y}/{x}'],
      tileSize: 256,
      maxzoom: 19,
    },
    'esri-places': {
      type: 'raster' as const,
      tiles: ['https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}'],
      tileSize: 256,
      maxzoom: 19,
    },
  },
  layers: [
    { id: 'esri-imagery-layer', type: 'raster' as const, source: 'esri-imagery' },
    { id: 'esri-roads-layer', type: 'raster' as const, source: 'esri-roads', paint: { 'raster-opacity': 0.88 } },
    { id: 'esri-places-layer', type: 'raster' as const, source: 'esri-places' },
  ],
};
export const mapStyle = satelliteMapStyle;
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
  const seen = new Set<string>();
  const collected: Place[] = [];
  const pushPlace = (place: Place | null) => {
    if (!place) return;
    const key = `${place.label.toLocaleLowerCase()}:${place.latitude.toFixed(4)}:${place.longitude.toFixed(4)}`;
    if (seen.has(key)) return;
    seen.add(key);
    collected.push(place);
  };

  let photonFailed = false;
  try {
    const response = await fetch(url.toString(), { signal, headers: { Accept: 'application/json' }, credentials: 'omit' });
    if (response.ok) {
      const body = await response.json() as { features?: PhotonFeature[] };
      if (Array.isArray(body.features)) {
        for (const feature of body.features.slice(0, 12)) {
          pushPlace(feature ? parsePlace(feature) : null);
        }
      }
    } else {
      photonFailed = true;
    }
  } catch {
    if (signal.aborted) throw new Error('Location search aborted');
    photonFailed = true;
  }

  // Enrich search with OpenStreetMap Nominatim India when using default public endpoint and results are sparse.
  if (searchEndpoint === defaultSearch && collected.length < 4) {
    try {
      const nomUrl = new URL('https://nominatim.openstreetmap.org/search');
      nomUrl.searchParams.set('format', 'jsonv2');
      nomUrl.searchParams.set('q', query);
      nomUrl.searchParams.set('countrycodes', 'in');
      nomUrl.searchParams.set('addressdetails', '1');
      nomUrl.searchParams.set('limit', '6');
      const res = await fetch(nomUrl.toString(), { signal, headers: { Accept: 'application/json' }, credentials: 'omit' });
      if (res.ok) {
        const items = await res.json() as {
          name?: string;
          display_name?: string;
          lat?: string;
          lon?: string;
          address?: Record<string, string>;
        }[];
        for (const item of items) {
          const lat = Number(item.lat);
          const lon = Number(item.lon);
          if (!Number.isFinite(lat) || !Number.isFinite(lon) || lon < 67 || lon > 98 || lat < 6 || lat > 38) continue;
          const a = item.address ?? {};
          const road = [a.house_number, a.road || a.residential || a.pedestrian].filter(Boolean).join(' ');
          const locality = asString(a.suburb) || asString(a.neighbourhood) || asString(a.quarter) || asString(a.hamlet);
          const city = asString(a.city) || asString(a.town) || asString(a.village) || asString(a.municipality);
          const district = asString(a.state_district) || asString(a.county);
          const state = asString(a.state);
          const rawPostcode = asString(a.postcode).replace(/\s+/g, '');
          const postcode = /^[1-9][0-9]{5}$/.test(rawPostcode) ? rawPostcode : undefined;
          const label = asString(item.name) || road || locality || city || state;
          if (!label) continue;
          const detailSet = new Set([label.toLocaleLowerCase()]);
          const detail = [road, locality, city, district, state]
            .filter(v => {
              const k = v.toLocaleLowerCase();
              if (!k || detailSet.has(k)) return false;
              detailSet.add(k);
              return true;
            }).join(', ');
          pushPlace({
            label,
            detail,
            postcode,
            longitude: lon,
            latitude: lat,
            fields: { ...emptyAddress, line: [asString(item.name), road].filter(Boolean).join(', ') || locality || city, locality, city, district, state, postcode: postcode ?? '' },
          });
        }
      }
    } catch {
      if (photonFailed) throw new Error('Location search unavailable');
    }
  } else if (photonFailed && collected.length === 0) {
    throw new Error('Location search unavailable');
  }

  return collected.slice(0, 6);
}


export function cameraWithAddress(camera: Camera, place: Place): Camera {
  return {...camera, label:place.label, detail:place.detail, address:[place.label,place.detail,place.postcode].filter(Boolean).join(', '),
    postcode:place.postcode, fields:place.fields};
}

export async function reversePlace(camera: Camera, signal: AbortSignal): Promise<Place | null> {
  const configured = process.env.EXPO_PUBLIC_LOCATION_REVERSE_URL;
  // Never silently send coordinates to public services if a custom search provider was configured.
  if (!configured && searchEndpoint !== defaultSearch) return null;

  const fetchPhoton = async (): Promise<Place | null> => {
    try {
      const url = new URL(configured || 'https://photon.komoot.io/reverse');
      if (url.protocol !== 'https:') return null;
      url.searchParams.set('lat', camera.y.toFixed(6));
      url.searchParams.set('lon', camera.x.toFixed(6));
      url.searchParams.set('limit', '1');
      const response = await fetch(url.toString(), { signal, credentials: 'omit', headers: { Accept: 'application/json' } });
      if (!response.ok) return null;
      const body = await response.json() as { features?: PhotonFeature[] };
      const candidate = Array.isArray(body.features) && body.features[0] ? parsePlace(body.features[0]) : null;
      if (candidate && Math.hypot((candidate.longitude - camera.x) * Math.cos(camera.y * Math.PI / 180), candidate.latitude - camera.y) * 111_200 <= 500) {
        return candidate;
      }
      return null;
    } catch {
      return null;
    }
  };

  if (configured) return fetchPhoton();

  const fetchNominatim = async (): Promise<Place | null> => {
    try {
      const nomUrl = new URL('https://nominatim.openstreetmap.org/reverse');
      nomUrl.searchParams.set('format', 'jsonv2');
      nomUrl.searchParams.set('lat', camera.y.toFixed(6));
      nomUrl.searchParams.set('lon', camera.x.toFixed(6));
      nomUrl.searchParams.set('addressdetails', '1');
      nomUrl.searchParams.set('zoom', '18');
      const res = await fetch(nomUrl.toString(), {
        signal,
        credentials: 'omit',
        headers: { Accept: 'application/json' },
      });
      if (!res.ok) return null;
      const data = await res.json() as {
        name?: string;
        display_name?: string;
        lat?: string;
        lon?: string;
        address?: Record<string, string>;
      };
      const addr = data.address ?? {};
      if ((addr.country_code ?? '').toLowerCase() !== 'in') return null;
      const nomLat = Number(data.lat);
      const nomLon = Number(data.lon);
      const lat = Number.isFinite(nomLat) ? nomLat : camera.y;
      const lon = Number.isFinite(nomLon) ? nomLon : camera.x;

      const road = [addr.house_number, addr.road || addr.residential || addr.pedestrian || addr.footway].filter(Boolean).join(' ');
      const placeName = asString(data.name) || asString(addr.amenity) || asString(addr.shop) || asString(addr.building);
      const locality = asString(addr.suburb) || asString(addr.neighbourhood) || asString(addr.quarter) || asString(addr.hamlet) || asString(addr.city_district);
      const city = asString(addr.city) || asString(addr.town) || asString(addr.village) || asString(addr.municipality) || asString(addr.county);
      const district = asString(addr.state_district) || asString(addr.county);
      const state = asString(addr.state);
      const rawPostcode = asString(addr.postcode).replace(/\s+/g, '');
      const postcode = /^[1-9][0-9]{5}$/.test(rawPostcode) ? rawPostcode : undefined;

      const line = [placeName, road].filter((v, i, arr) => v && arr.indexOf(v) === i).join(', ') || locality || city;
      const label = placeName || road || locality || city || state;
      if (!label) return null;

      const seen = new Set([label.toLocaleLowerCase()]);
      const detail = [road, locality, city, district, state]
        .filter(v => {
          const key = v.toLocaleLowerCase();
          if (!key || seen.has(key)) return false;
          seen.add(key);
          return true;
        })
        .join(', ');

      return {
        label,
        detail,
        postcode,
        longitude: lon,
        latitude: lat,
        fields: {
          ...emptyAddress,
          line,
          locality,
          city,
          district,
          state,
          postcode: postcode ?? '',
        },
      };
    } catch {
      return null;
    }
  };

  // Query Nominatim and Photon in parallel with an independent 3.5s cap so a slow provider never stalls lookup.
  const withCap = (fn: () => Promise<Place | null>) =>
    Promise.race<Place | null>([
      fn(),
      new Promise<null>(resolve => { const t = setTimeout(() => resolve(null), 3500); signal.addEventListener('abort', () => clearTimeout(t), { once: true }); }),
    ]);
  const [nomRes, photonRes] = await Promise.allSettled([withCap(fetchNominatim), withCap(fetchPhoton)]);
  if (signal.aborted) return null;
  const nom = nomRes.status === 'fulfilled' ? nomRes.value : null;
  const photon = photonRes.status === 'fulfilled' ? photonRes.value : null;
  if (!nom) return photon;
  if (!photon) return nom;
  return {
    ...nom,
    postcode: nom.postcode ?? photon.postcode,
    fields: {
      line: nom.fields.line || photon.fields.line,
      locality: nom.fields.locality || photon.fields.locality,
      city: nom.fields.city || photon.fields.city,
      district: nom.fields.district || photon.fields.district,
      state: nom.fields.state || photon.fields.state,
      postcode: nom.fields.postcode || photon.fields.postcode,
    },
  };
}
