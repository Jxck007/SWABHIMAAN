import { useEffect, useRef, useState } from 'react';
import * as Location from 'expo-location';
import { offlineMap, offlineCopy, offlineInitialCamera, offlineMinZoom, offlineMaxZoom, searchOfflinePlaces } from './BusinessMap-offline';
import { addressCopy } from './address-copy';
import { Keyboard, KeyboardAvoidingView, Linking, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View, useWindowDimensions } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { languageFonts, type Locale } from '../onboarding/copy';
import { colors, radius, space, type } from '../ui/tokens';
import { OnboardingHeader } from '../onboarding/OnboardingHeader';
import { LoadingMotion } from '../ui/LoadingMotion';
import { Bone } from '../ui/Skeleton';
import { PrimaryButton } from '../ui/PrimaryButton';
import { SecondaryButton } from '../ui/SecondaryButton';
import { businessCopy } from './business-copy';
import { BusinessMapControls } from './BusinessMapControls';
import { MapSurface, type MapHandle } from './BusinessMapSurface';
import { googleMapsEnabled, newSearchSession, resolveGooglePlace, reverseGooglePlace, suggestGooglePlaces } from './BusinessMap-google';
import { cameraWithAddress, liveMaxZoom, liveMinZoom, reversePlace, searchPlaces, type Camera, type MapLayerMode, type MapProvider, type Place } from './BusinessMap-provider';

export { initialCamera, pinCoordinates, type Camera } from './BusinessMap-provider';

type Props = {
  locale: Locale;
  camera: Camera;
  onMove: (camera: Camera, selected?: boolean) => void;
  onConfirm: (camera: Camera) => void;
  onClose: () => void;
  onManual: (camera?: Camera) => void;
};

const mapSearchCopy = {
  en: { title: 'Find a place', field: 'Area, market or landmark', search: 'Search',
    none: 'No places found. Try a nearby landmark or market.', failed: 'Search is unavailable. Try again or enter your address.',
    loading: 'Loading map…', searching: 'Searching…', satellite: 'Satellite', street: 'Map' },
  ta: { title: 'இடத்தைத் தேடுங்கள்', field: 'பகுதி, சந்தை அல்லது அடையாள இடம்', search: 'தேடு',
    none: 'இடங்கள் கிடைக்கவில்லை. அருகிலுள்ள சந்தை அல்லது அடையாள இடத்தைத் தேடுங்கள்.',
    failed: 'தேடல் கிடைக்கவில்லை. மீண்டும் முயலவும் அல்லது முகவரியை உள்ளிடவும்.',
    loading: 'வரைபடம் ஏற்றப்படுகிறது…', searching: 'தேடுகிறது…', satellite: 'செயற்கைக்கோள்', street: 'வரைபடம்' },
  hi: { title: 'जगह खोजें', field: 'इलाका, बाज़ार या पहचान वाली जगह', search: 'खोजें',
    none: 'कोई जगह नहीं मिली। पास का बाज़ार या कोई पहचान वाली जगह खोजें।',
    failed: 'खोज अभी उपलब्ध नहीं है। फिर कोशिश करें या पता डालें।',
    loading: 'नक्शा लोड हो रहा है…', searching: 'खोज रहे हैं…', satellite: 'सैटेलाइट', street: 'नक्शा' },
};

const directions = ['north', 'south', 'west', 'east'] as const;
type Direction = typeof directions[number];
const delta: Record<Direction, [number, number]> = { north: [0, -60], south: [0, 60], west: [-60, 0], east: [60, 0] };
function samePoint(a: Camera, b: Camera) {
  return Math.abs(a.x - b.x) < 0.000001 && Math.abs(a.y - b.y) < 0.000001;
}

export function BusinessMap({ locale, camera, onMove, onConfirm, onClose, onManual }: Props) {
  const label = businessCopy[locale];
  const {width:screenWidth,height:screenHeight}=useWindowDimensions();
  const offlineMapHeight=Math.max(screenWidth>=600&&screenHeight>=480?260:screenHeight>=480?180:130,Math.min(580,screenHeight-(screenWidth<=360?390:350)));
  const copy = mapSearchCopy[locale];
  const local = offlineCopy[locale];
  const fonts = languageFonts(locale, Platform.OS === 'web');
  const strong = { fontFamily: fonts.strong };
  const regular = { fontFamily: fonts.regular };
  const [status, setStatus] = useState<'loading' | 'ready' | 'failed'>('loading');
  const [layerMode, setLayerMode] = useState<MapLayerMode>('satellite');
  const [attempt, setAttempt] = useState(1);
  const [provider, setProvider] = useState<MapProvider>(googleMapsEnabled ? 'google' : 'open');
  const google = provider === 'google';
  // A tile/style failure may never emit a usable error event. Bound each map attempt
  // so the address fallback remains reachable on weak or offline connections.
  useEffect(() => {
    if (status !== 'loading') return;
    const timeout = setTimeout(failMap, 10000);
    return () => clearTimeout(timeout);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status, attempt]);
  const [hasSelection,setHasSelection] = useState(!!camera.address || !!camera.fields);
  const [addressStatus,setAddressStatus] = useState<'idle'|'loading'|'failed'>('idle');
  const reverseRequest=useRef<AbortController|null>(null);
  const [gpsStatus,setGpsStatus] = useState<'idle' | 'loading' | 'failed' | 'denied'>('idle');
  const mounted = useRef(true);
  const [moving, setMoving] = useState(false);
  const [bearing, setBearing] = useState(0);
  const [frameHeight, setFrameHeight] = useState(0);
  // A lookup stopped by zooming or turning the map restarts if the pin never moved.
  const lookupInterrupted = useRef(false);
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<Place[]>([]);
  const [searchStatus, setSearchStatus] = useState<'idle' | 'searching' | 'failed' | 'empty'>('idle');
  const [searchFocused, setSearchFocused] = useState(false);
  const currentRequest = useRef<AbortController | null>(null);
  const cache = useRef(new Map<string, Place[]>());
  const lastSearch = useRef(0);
  const typingTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const searchSession = useRef('');
  const surface = useRef<MapHandle>(null);
  const live = useRef(camera);
  live.current = camera;
  const skipNextReverse = useRef<Camera | null>(null);

  useEffect(() => { mounted.current = true; return () => { mounted.current = false; clearTimeout(typingTimer.current); currentRequest.current?.abort(); reverseRequest.current?.abort(); }; }, []);

  function failMap() {
    setMoving(false);
    if (!google) { setStatus('failed'); return; }
    // A bad, restricted or used-up Google key must not block the form: use the open map and its own search.
    clearTimeout(typingTimer.current);
    currentRequest.current?.abort(); currentRequest.current = null;
    reverseRequest.current?.abort(); reverseRequest.current = null;
    setResults([]); setSearchStatus('idle'); setAddressStatus('idle'); setBearing(0); setLayerMode('satellite');
    setProvider('open'); setStatus('loading'); setAttempt(value => value + 1);
  }

  function setCamera(point:Camera) {
    live.current=point;
    onMove(point);
  }

  function close() { Keyboard.dismiss(); onClose(); }

  async function pick(result: Place) {
    if (!result.placeId) { select(result); return; }
    Keyboard.dismiss();
    clearTimeout(typingTimer.current);
    currentRequest.current?.abort();
    const request = new AbortController();
    currentRequest.current = request;
    const timeout = setTimeout(() => request.abort(), 8000);
    setSearchStatus('searching');
    try {
      const place = await resolveGooglePlace(result, locale, searchSession.current, request.signal);
      if (currentRequest.current === request) select(place);
    } catch {
      if (currentRequest.current === request) setSearchStatus('failed');
    } finally {
      clearTimeout(timeout);
      searchSession.current = '';
      if (currentRequest.current === request) currentRequest.current = null;
    }
  }

  /** Google suggests while typing; the open providers' shared servers only allow explicit searches. */
  async function suggest(value: string) {
    clearTimeout(typingTimer.current);
    currentRequest.current?.abort();
    const request = new AbortController();
    currentRequest.current = request;
    const timeout = setTimeout(() => request.abort(), 8000);
    searchSession.current ||= newSearchSession();
    setSearchStatus('searching');
    try {
      const matches = await suggestGooglePlaces(value, live.current, locale, searchSession.current, request.signal);
      if (currentRequest.current !== request) return;
      setResults(matches);
      setSearchStatus(matches.length ? 'idle' : 'empty');
    } catch {
      if (currentRequest.current === request) setSearchStatus('failed');
    } finally {
      clearTimeout(timeout);
      if (currentRequest.current === request) currentRequest.current = null;
    }
  }

  function select(result: Place) {
    Keyboard.dismiss();
    reverseRequest.current?.abort();reverseRequest.current=null;setAddressStatus('idle');
    const target = cameraWithAddress({ x:result.longitude, y:result.latitude, zoom:offlineMap?offlineInitialCamera.zoom:16 },result);
    skipNextReverse.current = target;
    setHasSelection(true);
    setGpsStatus('idle');
    setCamera(target);
    surface.current?.send({ action:'center', camera:target });
    setQuery(result.label);
    setResults([]);
    setSearchStatus('idle');
  }

  function runReverseLookup(point: Camera, delayMs = 420) {
    if (offlineMap) { setAddressStatus('idle'); return; }
    lookupInterrupted.current = false;
    reverseRequest.current?.abort();
    const request = new AbortController();
    reverseRequest.current = request;
    setAddressStatus('loading');
    const timer = setTimeout(() => {
      const timeout = setTimeout(() => request.abort(), 7000);
      void (google ? reverseGooglePlace(point, locale, request.signal) : reversePlace(point, request.signal)).then(place => {
        if (reverseRequest.current !== request || !samePoint(point, live.current)) return;
        if (place) {
          setHasSelection(true);
          setCamera(cameraWithAddress(live.current, place));
        }
        setAddressStatus(place ? 'idle' : 'failed');
      }).catch(() => {
        if (reverseRequest.current === request) setAddressStatus('failed');
      }).finally(() => {
        clearTimeout(timeout);
        if (reverseRequest.current === request) reverseRequest.current = null;
      });
    }, delayMs);
    request.signal.addEventListener('abort', () => clearTimeout(timer), { once: true });
  }

  // Auto-identify the initial pin once the live map becomes ready so details populate immediately.
  const autoLookedUp = useRef(false);
  useEffect(() => {
    if (status === 'ready' && !offlineMap && !autoLookedUp.current && !camera.fields?.postcode) {
      autoLookedUp.current = true;
      runReverseLookup(live.current, 120);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status]);

  function publishCamera(point: Camera, selected=false) {
    setMoving(false);
    const before = live.current;
    // If this moveend came from our own search easeTo animation, keep the exact selected place details.
    if (skipNextReverse.current) {
      const target = skipNextReverse.current;
      skipNextReverse.current = null;
      if (Math.abs(point.x - target.x) < 0.001 && Math.abs(point.y - target.y) < 0.001) {
        if (Math.abs(before.zoom - point.zoom) > 0.01) setCamera({ ...before, zoom: point.zoom });
        // Only enrich via reverse lookup if the search result was missing a postcode.
        if (!before.postcode && !offlineMap) runReverseLookup(point, 120);
        return;
      }
    }
    if(samePoint(point,before)) {
      if(selected)setHasSelection(true);
      if(Math.abs(before.zoom-point.zoom)>.01)setCamera({...before,zoom:point.zoom});
      if(lookupInterrupted.current)runReverseLookup(live.current,120);
      return;
    }
    setHasSelection(true);
    setCamera(point);
    runReverseLookup(point, 420);
  }

  async function findMyLocation() {
    if (offlineMap || gpsStatus === 'loading') return;
    setGpsStatus('loading');
    let timer: ReturnType<typeof setTimeout> | undefined;
    try {
      const permission = await Location.requestForegroundPermissionsAsync();
      if (!mounted.current) return;
      if (!permission.granted) { setGpsStatus('denied'); return; }
      const fix = await Promise.race([
        Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced }),
        new Promise<never>((_, reject) => { timer = setTimeout(() => reject(new Error('Location timed out')), 10000); }),
      ]);
      if (!mounted.current) return;
      const { latitude: y, longitude: x } = fix.coords;
      if (!(x >= 67 && x <= 98 && y >= 6 && y <= 38)) throw new Error('Outside the supported region');
      const target = { x, y, zoom: 16 };
      publishCamera(target);
      surface.current?.send({ action: 'center', camera: target });
      setHasSelection(true);
      setGpsStatus('idle');
    } catch { if (mounted.current) setGpsStatus('failed'); }
    finally { clearTimeout(timer); }
  }

  function changeQuery(value: string) {
    currentRequest.current?.abort();
    currentRequest.current = null;
    setQuery(value);
    setSearchStatus('idle');
    clearTimeout(typingTimer.current);
    const term = value.trim().replace(/\s+/g, ' ');
    if (google && term.length >= 3) { typingTimer.current = setTimeout(() => void suggest(term), 350); return; }
    setResults([]);
  }

  async function submitSearch() {
    const value = query.trim().replace(/\s+/g, ' ');
    if (value.length < (offlineMap?2:3)) return;
    if (google) { Keyboard.dismiss(); if (!currentRequest.current) await suggest(value); return; }
    if (currentRequest.current) return;
    if(offlineMap){Keyboard.dismiss();const matches=searchOfflinePlaces(value,locale);setResults(matches);setSearchStatus(matches.length?'idle':'empty');return;}
    Keyboard.dismiss();
    const key = value.toLocaleLowerCase();
    const memorized = cache.current.get(key);
    if (memorized) {
      setResults(memorized);
      setSearchStatus(memorized.length ? 'idle' : 'empty');
      return;
    }
    if (Date.now() - lastSearch.current < 1000) return;
    lastSearch.current = Date.now();
    const request = new AbortController();
    currentRequest.current = request;
    const timeout = setTimeout(() => request.abort(), 18000);
    setResults([]);
    setSearchStatus('searching');
    try {
      const matches = await searchPlaces(value, request.signal);
      if (currentRequest.current !== request) return;
      if (cache.current.size >= 20) cache.current.clear();
      cache.current.set(key, matches);
      setResults(matches);
      setSearchStatus(matches.length ? 'idle' : 'empty');
    } catch {
      if (currentRequest.current === request) setSearchStatus('failed');
    } finally {
      clearTimeout(timeout);
      if (currentRequest.current === request) currentRequest.current = null;
    }
  }

  const searchDisabled = query.trim().length < (offlineMap?2:3) || searchStatus === 'searching';
  const mapReady = status === 'ready';
  const search = <>
      <View style={[styles.searchHeader,styles.fullSearch,offlineMap&&styles.offlineSearch]} testID="business-map-search-header">
        <View style={[styles.searchBar, searchFocused && styles.focus]}>
          <TextInput testID="business-location-search" accessibilityLabel={offlineMap?local.search:copy.title} accessibilityLanguage={locale}
            placeholder={offlineMap?local.field:copy.field} value={query} maxLength={120} onChangeText={changeQuery}
            onSubmitEditing={() => void submitSearch()} returnKeyType="search" autoCorrect={false} autoComplete="off"
            placeholderTextColor={colors.secondary} style={[styles.searchField, regular]}
            onFocus={event => setSearchFocused(visibleFocus(event.target))}
            onBlur={() => setSearchFocused(false)} />
          <SearchButton label={copy.search} locale={locale} onPress={() => void submitSearch()}
            pending={searchStatus === 'searching'} disabled={searchDisabled} />
        </View>
      </View>
      {searchStatus !== 'idle' && <Text testID="business-location-search-status"
        accessibilityLiveRegion="polite" style={[styles.searchStatus, styles.message, regular]}>
        {searchStatus === 'empty' ? (offlineMap?local.none:copy.none) : searchStatus === 'failed' ? copy.failed : copy.searching}
      </Text>}
      {results.length > 0 && <ScrollView style={styles.results} testID="business-location-results"
        nestedScrollEnabled keyboardShouldPersistTaps="handled">
        {results.map(result => <PlaceRow key={result.placeId ?? `${result.longitude}:${result.latitude}:${result.label}`} result={result}
          locale={locale} onPress={() => void pick(result)} />)}
      </ScrollView>}
    </>;
  const editor = <View style={[styles.mapCard,styles.fullCard]} testID="business-map-widget">
      <View style={[styles.frame,styles.fullFrame]} testID="business-map-surface" onLayout={event => setFrameHeight(event.nativeEvent.layout.height)}>
        {status !== 'failed' && <MapSurface key={attempt} ref={surface} provider={provider} camera={camera} locale={locale} mapLabel={label.map}
          onReady={() => setStatus(state => state === 'loading' ? 'ready' : state)}
          onFailure={failMap}
          onRotate={value => setBearing(Math.round(value))}
          onMoving={() => {
            if (reverseRequest.current) lookupInterrupted.current = true;
            reverseRequest.current?.abort();
            reverseRequest.current = null;
            setAddressStatus('idle');
            setMoving(true);
          }}
          onMove={publishCamera} />}
        {status === 'loading' && <View style={styles.cover}><Bone height="100%" round={0} style={StyleSheet.absoluteFill} /><LoadingMotion /><Text accessibilityLiveRegion="polite" style={[styles.message, regular]}>{copy.loading}</Text></View>}
        {mapReady && <>
          <View style={styles.pinAnchor} pointerEvents="none" aria-hidden importantForAccessibility="no-hide-descendants">
            <View style={[styles.pinShadow, moving && styles.pinShadowLifted]} />
            <View style={[styles.pin, moving && styles.pinLifted]}><View style={styles.pinDot} /></View>
          </View>
          <BusinessMapControls split={frameHeight < 204}
            zoomIn={{ label: label.zoomIn, disabled: camera.zoom >= (offlineMap ? offlineMaxZoom : liveMaxZoom), onPress: () => surface.current?.send({ action: 'zoom', amount: 1 }) }}
            zoomOut={{ label: label.zoomOut, disabled: camera.zoom <= (offlineMap ? offlineMinZoom : liveMinZoom), onPress: () => surface.current?.send({ action: 'zoom', amount: -1 }) }}
            compass={offlineMap ? undefined : { label: label.northUp, bearing, onPress: () => surface.current?.send({ action: 'north' }) }}
            locate={offlineMap ? undefined : { label: addressCopy[locale].gps, busy: gpsStatus === 'loading', onPress: () => void findMyLocation() }}>
            {Platform.OS !== 'web' && <Pressable style={styles.srPan} accessible accessibilityLabel={label.map}
              accessibilityRole="adjustable" accessibilityActions={directions.map(name => ({ name, label: label[name] }))}
              onAccessibilityAction={event => {
                const name = event.nativeEvent.actionName as Direction;
                if (!directions.includes(name)) return;
                const [dx, dy] = delta[name];
                surface.current?.send({ action: 'pan', dx, dy });
              }} />}
          </BusinessMapControls>
          {!offlineMap && (
            <View style={styles.layerToggle} testID="business-map-layer-toggle">
              <View style={styles.layerTrack} pointerEvents="none" />
              {(['satellite', 'street'] as const).map(mode => {
                const active = layerMode === mode;
                return (
                  <Pressable
                    key={mode}
                    testID={`business-map-layer-${mode}`}
                    accessibilityRole="button"
                    accessibilityState={{ selected: active }}
                    aria-pressed={active}
                    onPress={() => {
                      if (active) return;
                      setLayerMode(mode);
                      surface.current?.send({ action: 'style', mode });
                    }}
                    style={styles.layerBtn}
                  >
                    <View style={[styles.layerFace, active && styles.layerFaceActive]}>
                      <Text style={[styles.layerText, strong, active && styles.layerTextActive]}>
                        {copy[mode]}
                      </Text>
                    </View>
                  </Pressable>
                );
              })}
            </View>
          )}
          {/* Google draws its own logo and data credits inside the map. */}
          {!google && <View style={styles.attribution}>
            {offlineMap ? <Text style={styles.credit}>{local.name}</Text> : layerMode === 'satellite' ? <>
              <Credit title="© Esri" url="https://www.esri.com/" />
              <Credit title="© OpenStreetMap" url="https://www.openstreetmap.org/copyright" />
            </> : <>
              <Credit title="© OpenMapTiles" url="https://openmaptiles.org/" />
              <Credit title="© OpenStreetMap" url="https://www.openstreetmap.org/copyright" />
            </>}
          </View>}
        </>}
        {status === 'failed' && <View style={styles.cover} accessibilityLiveRegion="polite">
          <Text style={[styles.message, strong]}>{label.fallback}</Text>
          <SecondaryButton label={label.retry} labelFontFamily={fonts.strong}
            onPress={() => { setStatus('loading'); setAttempt(value=>value+1); }} />
        </View>}
      </View>
    </View>;
  const coordsLabel = `${camera.y.toFixed(4)}° N, ${camera.x.toFixed(4)}° E`;
  const confirmation = <>
    {!offlineMap && <View style={styles.sheetHandle} aria-hidden />}
    {gpsStatus !== 'idle' && <Text accessibilityLiveRegion="polite" testID="business-map-gps-status" style={[styles.gpsStatusText, regular]}>{gpsStatus === 'loading' ? label.locatingAddress : gpsStatus==='denied'?addressCopy[locale].denied:addressCopy[locale].gpsFailed}</Text>}
    {hasSelection ? (
      <View style={[styles.address, offlineMap && styles.offlineAddress]} testID="business-location-preview" accessibilityLiveRegion="polite">
        <View style={styles.addressHeaderRow}>
          <Text style={[styles.addressHeading, strong]}>{label.picked}</Text>
          {!offlineMap && (
            addressStatus === 'loading' ? (
              <LoadingMotion />
            ) : camera.postcode ? (
              <View style={styles.pinCodePill}>
                <Text testID="business-location-preview-postcode" style={[styles.pinCodeText, strong]}>{camera.postcode}</Text>
              </View>
            ) : null
          )}
        </View>
        <Text testID="business-location-preview-address" style={[styles.addressText, strong]} numberOfLines={2}>
          {moving
            ? { en: 'Move pin to exact spot…', ta: 'சரியான இடத்திற்கு நகர்த்தவும்…', hi: 'पिन को सही जगह ले जाएँ…' }[locale]
            : addressStatus === 'loading'
              ? label.locatingAddress
              : camera.label || (addressStatus === 'failed' ? addressCopy[locale].reverseFailed : label.pinOnly)}
        </Text>
        {!moving && addressStatus !== 'loading' && (
          <>
            {!!camera.detail && (
              <Text testID="business-location-preview-detail" style={[styles.addressDetail, regular]} numberOfLines={2}>
                {camera.detail}
              </Text>
            )}
            {!offlineMap && (
              <View style={styles.metaChipsRow}>
                {!!camera.fields?.city && (
                  <View style={styles.metaChip}><Text style={[styles.metaChipText, regular]}>{camera.fields.city}</Text></View>
                )}
                {!!camera.fields?.district && camera.fields.district !== camera.fields.city && (
                  <View style={styles.metaChip}><Text style={[styles.metaChipText, regular]}>{camera.fields.district}</Text></View>
                )}
                <Text style={[styles.coordsText, regular]}>{coordsLabel}</Text>
              </View>
            )}
            {!offlineMap && !camera.postcode && (
              <Text testID="business-location-preview-postcode" style={[styles.postalHint, regular]}>
                {label.postalUnknown}
              </Text>
            )}
          </>
        )}
      </View>
    ) : mapReady ? (
      <View style={[styles.address, styles.addressHintCard, offlineMap && styles.offlineAddress]}>
        <Text style={[styles.message, regular, styles.centerText]}>{offlineMap ? local.hint : label.pickHint}</Text>
      </View>
    ) : null}
    {(mapReady || hasSelection) && <PrimaryButton freshTone label={addressCopy[locale].confirmLocation} labelFontFamily={fonts.strong} accessibilityLanguage={locale}
      onPress={() => { Keyboard.dismiss(); onConfirm(live.current); }}
      disabled={moving||addressStatus==='loading'||!hasSelection} />}
    <Pressable accessibilityRole="button" onPress={() => { Keyboard.dismiss(); onManual(hasSelection ? live.current : undefined); }}
      style={({ pressed }) => [styles.manualLink, pressed && styles.manualLinkPressed]}>
      <Text style={[styles.manualLinkText, strong]}>{label.manual}</Text>
    </Pressable>
  </>;
  const header=<View style={[styles.fullTop,offlineMap&&styles.offlineTop]}>
            <View style={styles.fullBrand}><OnboardingHeader locale={locale} backLabel={label.closeMap} onBack={close} focusOnlyKeyboard /></View>
            <Text accessibilityRole="header" style={[styles.fullTitle,strong]}>{label.location}</Text>
            {search}
            {offlineMap && <Text testID="business-map-offline-scope" style={[styles.offlineScope,regular]}>{local.scope}</Text>}
          </View>;
  return <Modal visible onRequestClose={close} presentationStyle="fullScreen" animationType="none">
      <SafeAreaView style={styles.fullRoot} testID="business-map-fullscreen">
        <KeyboardAvoidingView style={styles.fullRoot} behavior={Platform.OS==='ios'?'padding':undefined}>
          {offlineMap ? <ScrollView testID="business-map-scroll" style={styles.fullRoot} contentContainerStyle={styles.offlineScrollContent}
            keyboardShouldPersistTaps="handled" nestedScrollEnabled>
            {header}
            <View style={[styles.fullBody,styles.offlineBody,{height:offlineMapHeight}]}>{editor}</View>
            <View style={[styles.fullFooter,styles.offlineFooterFrame,styles.footerContent,styles.offlineFooter]}>{confirmation}</View>
          </ScrollView> : <>
            {header}
            <View style={styles.fullBody}>{editor}</View>
            <ScrollView style={[styles.fullFooter, google && styles.googleFooter]} contentContainerStyle={styles.footerContent}
              keyboardShouldPersistTaps="handled">{confirmation}</ScrollView>
          </>}
        </KeyboardAvoidingView>
      </SafeAreaView>
    </Modal>;
}

function visibleFocus(target: unknown) {
  return Platform.OS !== 'web' || !!(target as HTMLElement)?.matches?.(':focus-visible');
}

function SearchButton({ label, locale, pending, disabled, onPress }:
  { label: string; locale: Locale; pending: boolean; disabled: boolean; onPress: () => void }) {
  const [focused, setFocused] = useState(false);
  return <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityLanguage={locale}
    accessibilityState={{ disabled, busy: pending }} testID="business-location-search-submit"
    disabled={disabled} onPress={onPress} onFocus={event => setFocused(visibleFocus(event.target))} onBlur={() => setFocused(false)}
    style={({ pressed }) => [styles.searchButton, disabled && styles.searchDisabled, pressed && styles.resultActive, focused && styles.focus]}>
    {pending ? <LoadingMotion /> :
      <View style={styles.searchIcon} pointerEvents="none" aria-hidden>
        <View style={styles.searchLoop} /><View style={styles.searchHandle} />
      </View>}
  </Pressable>;
}

function PlaceRow({ result, locale, onPress }: { result: Place; locale: Locale; onPress: () => void }) {
  const [focused, setFocused] = useState(false);
  const font = languageFonts(locale, Platform.OS === 'web');
  return <Pressable accessibilityRole="button" accessibilityLanguage={locale} testID="business-location-result"
    onPress={onPress} onFocus={event => setFocused(visibleFocus(event.target))} onBlur={() => setFocused(false)}
    style={({ pressed }) => [styles.result, (pressed || focused) && styles.resultActive, focused && styles.focus]}>
    <Text style={[styles.resultName, { fontFamily: font.strong }]}>{result.label}</Text>
    {!!result.detail && <Text style={[styles.message, { fontFamily: font.regular }]}>{[result.detail,result.postcode].filter(Boolean).join(', ')}</Text>}
  </Pressable>;
}

function Credit({ title, url }: { title: string; url: string }) {
  return <Text accessibilityRole="link" style={styles.credit} onPress={() => void Linking.openURL(url).catch(() => {})}>{title}</Text>;
}

const styles = StyleSheet.create({
  offlineScrollContent:{flexGrow:1},
  offlineTop:{flexShrink:0},
  offlineBody:{flexGrow:0,flexShrink:0,flexBasis:'auto',minHeight:130},
  offlineFooterFrame:{maxHeight:undefined,flexShrink:0},
  offlineScope:{...type.caption,color:colors.secondary,paddingHorizontal:space.xl,paddingVertical:space.xs},
  offlineSearch:{paddingBottom:space.xs},
  offlineFooter:{paddingVertical:space.sm,gap:space.xs},
  offlineAddress:{minHeight:0,padding:space.sm,gap:2},
  sheetHandle:{alignSelf:'center',width:40,height:4,borderRadius:2,backgroundColor:colors.controlBorder,opacity:.55,marginBottom:2},
  address:{gap:6,minHeight:112,padding:space.md,borderRadius:18,backgroundColor:colors.surface,borderWidth:1,borderColor:colors.border},
  addressHintCard:{justifyContent:'center'},
  addressHeaderRow:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:8},
  addressHeading:{fontSize:11,lineHeight:14,letterSpacing:.5,textTransform:'uppercase',color:colors.primary},
  addressText:{...type.body,fontSize:16,lineHeight:21,color:colors.text},
  addressDetail:{...type.caption,fontSize:13,lineHeight:18,color:colors.secondary},
  pinCodePill:{backgroundColor:colors.primarySoft,borderWidth:1,borderColor:colors.border,borderRadius:radius.pill,paddingHorizontal:10,paddingVertical:2},
  pinCodeText:{fontSize:12,lineHeight:16,color:colors.primary,fontVariant:['tabular-nums']},
  metaChipsRow:{flexDirection:'row',flexWrap:'wrap',alignItems:'center',gap:6,paddingTop:2},
  metaChip:{backgroundColor:colors.primarySoft,borderRadius:8,paddingHorizontal:8,paddingVertical:2},
  metaChipText:{fontSize:11,lineHeight:15,color:colors.primary},
  coordsText:{fontSize:11,lineHeight:15,color:colors.secondary,fontVariant:['tabular-nums'],marginLeft:'auto'},
  postalHint:{fontSize:12,lineHeight:16,color:'#92400E'},
  gpsStatusText:{...type.caption,color:colors.primary,textAlign:'center'},
  centerText:{textAlign:'center'},
  manualLink:{minHeight:44,alignItems:'center',justifyContent:'center',borderRadius:radius.pill},
  manualLinkPressed:{backgroundColor:colors.primarySoft},
  manualLinkText:{...type.caption,fontSize:14,color:colors.primary},
  fullRoot:{flex:1,backgroundColor:colors.canvas},
  fullTop:{width:"100%",maxWidth:720,alignSelf:"center",flexShrink:1,zIndex:2,backgroundColor:colors.canvas,paddingBottom:space.xs},
  fullBrand:{paddingHorizontal:space.base},
  fullBody:{flex:1,minHeight:0,width:'100%',maxWidth:720,alignSelf:'center'},
  fullTitle:{...type.headline,fontSize:22,lineHeight:28,color:colors.text,paddingHorizontal:space.base,marginTop:2},
  fullCard:{flex:1,minHeight:0,width:'100%',borderWidth:0,borderRadius:0,backgroundColor:colors.canvas},
  fullFrame:{flex:1,height:undefined,minHeight:0},
  fullSearch:{paddingHorizontal:space.base,paddingTop:space.xs,paddingBottom:space.xs,backgroundColor:colors.canvas,borderBottomWidth:0},
  fullFooter:{width:'100%',maxWidth:650,maxHeight:'54%',flexGrow:0,alignSelf:'center',
    borderTopLeftRadius:24,borderTopRightRadius:24,marginTop:-16,zIndex:3,
    borderTopWidth:1,borderLeftWidth:1,borderRightWidth:1,borderColor:colors.border,backgroundColor:colors.canvas,
    shadowColor:'#143624',shadowOffset:{width:0,height:-4},shadowOpacity:.08,shadowRadius:12,elevation:6},
  // Google's logo and credits must stay uncovered, so the sheet does not overlap its map.
  googleFooter:{marginTop:0},
  footerContent:{paddingHorizontal:space.base,paddingTop:space.sm,paddingBottom:space.md,gap:space.sm},
  mapCard: { borderRadius: radius.panel, borderWidth: 1, borderColor: colors.controlBorder,
    overflow: 'hidden', backgroundColor: colors.surface },
  searchHeader: { padding: space.sm, borderBottomWidth: 1, borderColor: colors.border, backgroundColor: colors.surface },
  searchBar: { flexDirection: 'row', alignItems: 'center', minHeight: 46, borderRadius: radius.pill,
    borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface,
    shadowColor:'#143624',shadowOffset:{width:0,height:2},shadowOpacity:.05,shadowRadius:6,elevation:2 },
  searchField: { ...type.body, flex: 1, minWidth: 0, minHeight: 46, color: colors.text,
    paddingHorizontal: space.base, paddingVertical: space.xs },
  searchButton: { width: 46, height: 46, borderRadius: 23, alignItems: 'center', justifyContent: 'center' },
  searchDisabled: { opacity: 0.55 },
  searchIcon: { width: 24, height: 24, position: 'relative' },
  searchLoop: { width: 14, height: 14, position: 'absolute', top: 3, left: 3, borderWidth: 2,
    borderColor: colors.primary, borderRadius: 7 },
  searchHandle: { width: 8, height: 2, position: 'absolute', top: 17, left: 13,
    borderRadius: 1, backgroundColor: colors.primary, transform: [{ rotate: '45deg' }] },
  searchStatus: { paddingHorizontal: space.md, paddingVertical: space.sm, borderBottomWidth: 1, borderColor: colors.border },
  message: { ...type.caption, color: colors.secondary },
  results: { maxHeight: 186, flexGrow:0, flexShrink:1, borderBottomWidth: 1, borderColor: colors.border, backgroundColor: colors.surface },
  result: { minHeight: 48, paddingHorizontal: space.md, paddingVertical: space.sm, justifyContent: 'center',
    gap: 2, backgroundColor: colors.surface, borderBottomWidth: 1, borderColor: colors.border },
  resultActive: { backgroundColor: colors.primarySoft },
  resultName: { ...type.body, color: colors.text },
  frame: { height: 250, position: 'relative', backgroundColor: '#EDF0E7', overflow: 'hidden' },
  // A 36 dp track inside 48 dp touch targets, level with the zoom buttons.
  layerToggle: { position: 'absolute', left: space.sm, top: 6, flexDirection: 'row', paddingHorizontal: 3, zIndex: 4 },
  layerTrack: { position: 'absolute', left: 0, right: 0, top: 6, bottom: 6, borderRadius: radius.pill,
    backgroundColor: 'rgba(255,254,247,0.95)', borderWidth: 1, borderColor: colors.border,
    shadowColor: '#143624', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.14, shadowRadius: 6, elevation: 4 },
  layerBtn: { minHeight: 48, minWidth: 48, justifyContent: 'center', elevation: 4 },
  layerFace: { height: 30, minWidth: 48, paddingHorizontal: 10, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  layerFaceActive: { backgroundColor: colors.primary },
  layerText: { fontSize: 12, lineHeight: 16, color: colors.primary },
  layerTextActive: { color: colors.onPrimary },
  focus: { borderColor: colors.focus, borderWidth: 2 },
  srPan: { width: 44, height: 12 },
  pinAnchor: { position: 'absolute', left: '50%', top: '50%' },
  pin: { position: 'absolute', width: 32, height: 32, left: -16, top: -38, transform: [{ rotate: '45deg' }],
    borderTopLeftRadius: 18, borderTopRightRadius: 18, borderBottomLeftRadius: 18, borderBottomRightRadius: 3,
    backgroundColor: colors.primary, borderColor: colors.surface, borderWidth: 2.5, alignItems: 'center', justifyContent: 'center',
    shadowColor:'#143624',shadowOffset:{width:0,height:4},shadowOpacity:.28,shadowRadius:6,elevation:5 },
  pinLifted: { transform: [{ translateY: -10 }, { rotate: '45deg' }] },
  pinDot: { width: 10, height: 10, borderRadius: 5, backgroundColor: colors.action },
  pinShadow: { position: 'absolute', left: -7, top: -2, width: 14, height: 6, borderRadius: 6, backgroundColor: '#14362452' },
  pinShadowLifted: { transform: [{ scale: 0.65 }], opacity: 0.45 },
  attribution: { position: 'absolute', right: 0, bottom: 20, flexDirection: 'row', flexWrap: 'wrap',
    justifyContent: 'flex-end', gap: 6, backgroundColor: 'rgba(255,254,247,0.88)', paddingHorizontal: 6, paddingVertical: 2, borderTopLeftRadius: 8 },
  credit: { color: colors.secondary, fontSize: 11, lineHeight: 16, textDecorationLine: 'underline' },
  cover: { ...StyleSheet.absoluteFillObject, justifyContent: 'center', gap: space.md, alignItems: 'center',
    padding: space.base, backgroundColor: '#F4F6EE' },
});
