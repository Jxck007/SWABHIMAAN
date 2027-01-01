import { type ThemeColors, radius, size, space, type } from '../ui/tokens';
import { ThemedText as Text, useTheme, useThemedStyles, appearanceColor } from '../ui/theme';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Feather } from '@expo/vector-icons';
import * as Location from 'expo-location';
import { offlineMap, offlineCopy, offlineInitialCamera, offlineMinZoom, offlineMaxZoom, searchOfflinePlaces } from './BusinessMap-offline';
import { addressCopy } from './address-copy';
import { Keyboard, KeyboardAvoidingView, Linking, Modal, Platform, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { languageFonts, type Locale } from '../onboarding/copy';
import { useKeyboardViewport } from '../auth/useKeyboardViewport';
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
    clear: 'Clear search', locate: 'Use my location', locating: 'Finding your location…', moving: 'Move the pin to the exact spot…',
    loading: 'Loading map…', searching: 'Searching…', satellite: 'Satellite', street: 'Map' },
  ta: { title: 'இடத்தைத் தேடுங்கள்', field: 'பகுதி, சந்தை அல்லது அடையாள இடம்', search: 'தேடு',
    none: 'இடங்கள் கிடைக்கவில்லை. அருகிலுள்ள சந்தை அல்லது அடையாள இடத்தைத் தேடுங்கள்.',
    failed: 'தேடல் கிடைக்கவில்லை. மீண்டும் முயலவும் அல்லது முகவரியை உள்ளிடவும்.',
    clear: 'தேடலை அழி', locate: 'எனது இருப்பிடம்', locating: 'உங்கள் இடம் கண்டறியப்படுகிறது…', moving: 'சரியான இடத்திற்கு நகர்த்தவும்…',
    loading: 'வரைபடம் ஏற்றப்படுகிறது…', searching: 'தேடுகிறது…', satellite: 'செயற்கைக்கோள்', street: 'வரைபடம்' },
  hi: { title: 'जगह खोजें', field: 'इलाका, बाज़ार या पहचान वाली जगह', search: 'खोजें',
    none: 'कोई जगह नहीं मिली। पास का बाज़ार या कोई पहचान वाली जगह खोजें।',
    failed: 'खोज अभी उपलब्ध नहीं है। फिर कोशिश करें या पता डालें।',
    clear: 'खोज मिटाएँ', locate: 'मेरी लोकेशन', locating: 'आपकी लोकेशन ढूँढ रहे हैं…', moving: 'पिन को सही जगह ले जाएँ…',
    loading: 'नक्शा लोड हो रहा है…', searching: 'खोज रहे हैं…', satellite: 'सैटेलाइट', street: 'नक्शा' },
};

const directions = ['north', 'south', 'west', 'east'] as const;
type Direction = typeof directions[number];
const delta: Record<Direction, [number, number]> = { north: [0, -60], south: [0, 60], west: [-60, 0], east: [60, 0] };
function samePoint(a: Camera, b: Camera) {
  return Math.abs(a.x - b.x) < 0.000001 && Math.abs(a.y - b.y) < 0.000001;
}

export function BusinessMap({ locale, camera, onMove, onConfirm, onClose, onManual }: Props) {
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  const label = businessCopy[locale];
  const copy = mapSearchCopy[locale];
  const local = offlineCopy[locale];
  const fonts = languageFonts(locale, Platform.OS === 'web');
  const strong = { fontFamily: fonts.strong };
  const regular = { fontFamily: fonts.regular };
  const [status, setStatus] = useState<'loading' | 'ready' | 'failed'>('loading');
  const [layerMode, setLayerMode] = useState<MapLayerMode>('street');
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
  const { keyboardOpen, webHeight } = useKeyboardViewport(searchFocused);
  const searchInput = useRef<TextInput>(null);
  // A chosen Google suggestion whose position is still being fetched.
  const [picking, setPicking] = useState(false);
  const currentRequest = useRef<AbortController | null>(null);
  const cache = useRef(new Map<string, Place[]>());
  const lastSearch = useRef(0);
  const typingTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const searchSession = useRef('');
  const surface = useRef<MapHandle>(null);
  const live = useRef(camera);
  live.current = camera;
  const skipNextReverse = useRef<Camera | null>(null);
  // Raised whenever the pin really moves, so a slower GPS fix cannot replace a newer choice.
  const selectionTurn = useRef(0);

  useEffect(() => { mounted.current = true; return () => { mounted.current = false; clearTimeout(typingTimer.current); currentRequest.current?.abort(); reverseRequest.current?.abort(); }; }, []);

  function failMap() {
    setMoving(false);
    if (!google) { setStatus('failed'); return; }
    // A bad, restricted or used-up Google key must not block the form: use the open map and its own search.
    clearTimeout(typingTimer.current);
    currentRequest.current?.abort(); currentRequest.current = null;
    reverseRequest.current?.abort(); reverseRequest.current = null;
    setResults([]); setSearchStatus('idle'); setAddressStatus('idle'); setBearing(0); setLayerMode('street'); setPicking(false);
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
    setPicking(true);
    try {
      const place = await resolveGooglePlace(result, locale, searchSession.current, request.signal);
      if (currentRequest.current === request) select(place);
    } catch {
      if (currentRequest.current === request) setSearchStatus('failed');
    } finally {
      clearTimeout(timeout);
      searchSession.current = '';
      if (currentRequest.current === request) { currentRequest.current = null; setPicking(false); }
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
    selectionTurn.current++;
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
      if (Math.abs(point.x - target.x) < 0.00005 && Math.abs(point.y - target.y) < 0.00005) {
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
    selectionTurn.current++;
    // Moving the pin ends any open search: a late answer cannot replace the newer choice, and the bar never names an old place.
    clearTimeout(typingTimer.current);
    currentRequest.current?.abort(); currentRequest.current = null;
    setPicking(false); setResults([]); setSearchStatus('idle'); setQuery('');
    setHasSelection(true);
    setCamera(point);
    runReverseLookup(point, 420);
  }

  async function findMyLocation() {
    if (offlineMap || gpsStatus === 'loading') return;
    setGpsStatus('loading');
    const turn = selectionTurn.current;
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
      if (turn !== selectionTurn.current) { setGpsStatus('idle'); return; }
      const { latitude: y, longitude: x } = fix.coords;
      if (!(x >= 67 && x <= 98 && y >= 6 && y <= 38)) throw new Error('Outside the supported region');
      const target = { x, y, zoom: 16 };
      publishCamera(target);
      surface.current?.send({ action: 'center', camera: target });
      setHasSelection(true);
      setGpsStatus('idle');
    } catch { if (mounted.current) setGpsStatus(turn === selectionTurn.current ? 'failed' : 'idle'); }
    finally { clearTimeout(timer); }
  }

  function changeQuery(value: string) {
    currentRequest.current?.abort();
    currentRequest.current = null;
    setPicking(false);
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

  function clearSearch() {
    changeQuery('');
    searchInput.current?.focus();
  }

  const searchDisabled = query.trim().length < (offlineMap?2:3) || searchStatus === 'searching';
  const mapReady = status === 'ready';
  // Typing and choosing a result need the room; the address returns as soon as either ends.
  const searchOpen = results.length > 0 || (searchFocused && keyboardOpen);
  const compact = frameHeight < 300;
  const panelOpen = searchStatus !== 'idle' || results.length > 0;
  const search = <View style={styles.searchOverlay} testID="business-map-search-header" pointerEvents="box-none">
    <View style={[styles.searchBar, searchFocused && styles.focus]}>
      <IconButton id="business-map-back" label={label.closeMap} locale={locale} onPress={close}>
        <Feather name="arrow-left" size={22} color={colors.primary} aria-hidden />
      </IconButton>
      <TextInput ref={searchInput} testID="business-location-search" accessibilityLabel={offlineMap?local.search:copy.title} accessibilityLanguage={locale}
        placeholder={offlineMap?local.field:copy.field} value={query} maxLength={120} onChangeText={changeQuery}
        onSubmitEditing={() => void submitSearch()} returnKeyType="search" autoCorrect={false} autoComplete="off"
        placeholderTextColor={colors.secondary} style={[styles.searchField, regular]}
        onFocus={() => setSearchFocused(true)} onBlur={() => setSearchFocused(false)} />
      {!!query && <IconButton id="business-location-search-clear" label={copy.clear} locale={locale} onPress={clearSearch}>
        <Feather name="x" size={20} color={colors.secondary} aria-hidden />
      </IconButton>}
      <IconButton id="business-location-search-submit" label={copy.search} locale={locale} onPress={() => void submitSearch()}
        busy={searchStatus === 'searching'} disabled={searchDisabled}>
        {searchStatus === 'searching' ? <LoadingMotion /> : <Feather name="search" size={20} color={colors.primary} aria-hidden />}
      </IconButton>
    </View>
    {panelOpen && <View style={[styles.searchPanel, { maxHeight: Math.max(96, Math.min(288, frameHeight - searchBand)) }]}>
      {searchStatus !== 'idle' && <Text testID="business-location-search-status"
        accessibilityLiveRegion="polite" style={[styles.searchStatus, styles.message, regular]}>
        {searchStatus === 'empty' ? (offlineMap?local.none:copy.none) : searchStatus === 'failed' ? copy.failed : copy.searching}
      </Text>}
      {results.length > 0 && <ScrollView style={styles.results} testID="business-location-results"
        nestedScrollEnabled keyboardShouldPersistTaps="handled">
        {results.map(result => <PlaceRow key={result.placeId ?? `${result.longitude}:${result.latitude}:${result.label}`} result={result}
          locale={locale} onPress={() => void pick(result)} />)}
      </ScrollView>}
    </View>}
  </View>;
  const map = <View style={styles.frame} testID="business-map-surface" onLayout={event => setFrameHeight(event.nativeEvent.layout.height)}>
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
      {/* An open search panel would half cover these, so they wait until it closes. */}
      {!panelOpen && <View style={styles.tools} pointerEvents="box-none">
        <BusinessMapControls split={compact}
          zoomIn={{ label: label.zoomIn, disabled: camera.zoom >= (offlineMap ? offlineMaxZoom : liveMaxZoom), onPress: () => surface.current?.send({ action: 'zoom', amount: 1 }) }}
          zoomOut={{ label: label.zoomOut, disabled: camera.zoom <= (offlineMap ? offlineMinZoom : liveMinZoom), onPress: () => surface.current?.send({ action: 'zoom', amount: -1 }) }}
          compass={offlineMap ? undefined : { label: label.northUp, bearing, onPress: () => surface.current?.send({ action: 'north' }) }}
          locate={offlineMap ? undefined : { label: copy.locate, fontFamily: fonts.strong, language: locale, busy: gpsStatus === 'loading', onPress: () => void findMyLocation() }}>
          {Platform.OS !== 'web' && <Pressable style={styles.srPan} accessible accessibilityLabel={label.map}
            accessibilityRole="adjustable" accessibilityActions={directions.map(name => ({ name, label: label[name] }))}
            onAccessibilityAction={event => {
              const name = event.nativeEvent.actionName as Direction;
              if (!directions.includes(name)) return;
              const [dx, dy] = delta[name];
              surface.current?.send({ action: 'pan', dx, dy });
            }} />}
        </BusinessMapControls>
        {/* A short map keeps the pin clear; an active satellite view can always be left. */}
        {!offlineMap && (!compact || layerMode === 'satellite') && (
          <View style={styles.layerToggle} testID="business-map-layer-toggle">
            <View style={styles.layerTrack} pointerEvents="none" />
            {(['street', 'satellite'] as const).map(mode => {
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
      </View>}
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
    {status === 'failed' && <View style={[styles.cover, styles.failed]} accessibilityLiveRegion="polite">
      <Text style={[styles.message, styles.centerText, strong]}>{label.fallback}</Text>
      <SecondaryButton testID="business-map-retry" label={label.retry} labelFontFamily={fonts.strong}
        onPress={() => { setLayerMode('street'); setBearing(0); setStatus('loading'); setAttempt(value=>value+1); }} />
    </View>}
    {search}
  </View>;
  const looking = !moving && addressStatus === 'loading';
  const sheet = <View testID="business-map-sheet" style={[styles.sheet, google && styles.googleSheet]}>
    <ScrollView style={styles.sheetScroll} contentContainerStyle={styles.sheetBody} keyboardShouldPersistTaps="handled">
      {gpsStatus !== 'idle' && <Text accessibilityLiveRegion="polite" testID="business-map-gps-status" style={[styles.gpsStatusText, regular]}>{gpsStatus === 'loading' ? copy.locating : gpsStatus==='denied'?addressCopy[locale].denied:addressCopy[locale].gpsFailed}</Text>}
      {hasSelection ? <View style={styles.address} testID="business-location-preview" accessibilityLiveRegion="polite">
        <View style={styles.addressHeaderRow}>
          <Text accessibilityRole="header" style={[styles.addressHeading, strong]}>{label.picked}</Text>
          {looking ? <LoadingMotion /> : !moving && camera.postcode ? <View style={styles.pinCodePill}>
            <Text testID="business-location-preview-postcode" style={[styles.pinCodeText, strong]}>{camera.postcode}</Text>
          </View> : null}
        </View>
        <Text testID="business-location-preview-address" style={[styles.addressText, strong]} numberOfLines={2}>
          {moving ? copy.moving : looking ? label.locatingAddress
            : camera.label || (addressStatus === 'failed' ? addressCopy[locale].reverseFailed : label.pinOnly)}
        </Text>
        {!moving && !looking && !!camera.detail && <Text testID="business-location-preview-detail" style={[styles.message, regular]} numberOfLines={2}>
          {camera.detail}
        </Text>}
        {!moving && !looking && !offlineMap && !!camera.label && !camera.postcode && <Text testID="business-location-preview-postcode" style={[styles.postalHint, regular]}>
          {label.postalUnknown}
        </Text>}
      </View> : mapReady ? <Text style={[styles.message, regular]}>{offlineMap ? local.hint : label.pickHint}</Text> : null}
      {offlineMap && <Text testID="business-map-offline-scope" style={[styles.message, regular]}>{local.scope}</Text>}
    </ScrollView>
    <View style={styles.sheetActions}>
      {(mapReady || hasSelection) && <PrimaryButton freshTone testID="business-map-continue" label={addressCopy[locale].confirmLocation} labelFontFamily={fonts.strong} accessibilityLanguage={locale}
        onPress={() => { Keyboard.dismiss(); onConfirm(live.current); }}
        disabled={moving||addressStatus==='loading'||gpsStatus==='loading'||picking||!hasSelection} />}
      <Pressable accessibilityRole="button" accessibilityLanguage={locale} testID="business-map-manual" onPress={() => { Keyboard.dismiss(); onManual(hasSelection ? live.current : undefined); }}
        style={({ pressed }) => [styles.manualLink, pressed && styles.manualLinkPressed]}>
        <Text style={[styles.manualLinkText, strong]}>{label.manual}</Text>
      </Pressable>
    </View>
  </View>;
  return <Modal visible onRequestClose={() => { if (results.length) setResults([]); else close(); }} presentationStyle="fullScreen" animationType="none">
      <SafeAreaView style={styles.root} testID="business-map-fullscreen">
        <KeyboardAvoidingView style={[styles.root, webHeight !== undefined && { flex: undefined, height: webHeight }]} behavior={Platform.OS==='ios'?'padding':undefined}>
          {map}
          {!searchOpen && sheet}
        </KeyboardAvoidingView>
      </SafeAreaView>
    </Modal>;
}

function visibleFocus(target: unknown) {
  return Platform.OS !== 'web' || !!(target as HTMLElement)?.matches?.(':focus-visible');
}

function IconButton({ id, label, locale, busy = false, disabled = false, onPress, children }:
  { id: string; label: string; locale: Locale; busy?: boolean; disabled?: boolean; onPress: () => void; children: ReactNode }) {
  const styles = useThemedStyles(createStyles);
  const [focused, setFocused] = useState(false);
  return <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityLanguage={locale}
    accessibilityState={{ disabled, busy }} testID={id}
    disabled={disabled} onPress={onPress} onFocus={event => setFocused(visibleFocus(event.target))} onBlur={() => setFocused(false)}
    style={({ pressed }) => [styles.iconButton, disabled && !busy && styles.searchDisabled, pressed && styles.resultActive, focused && styles.iconFocus]}>
    {children}
  </Pressable>;
}

function PlaceRow({ result, locale, onPress }: { result: Place; locale: Locale; onPress: () => void }) {
  const styles = useThemedStyles(createStyles);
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
  const styles = useThemedStyles(createStyles);
  return <Text accessibilityRole="link" style={styles.credit} onPress={() => void Linking.openURL(url).catch(() => {})}>{title}</Text>;
}

const searchBand = size.touch + 2 * space.sm;
const shadow = { shadowColor: '#143624', shadowOffset: { width: 0, height: 2 }, shadowOpacity: .14, shadowRadius: 8, elevation: 4 } as const;
const createStyles = (colors: ThemeColors) => StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.canvas },
  frame: { flex: 1, minHeight: 160, width: '100%', backgroundColor: appearanceColor(colors, '#EDF0E7', 'primarySoft'), overflow: 'hidden' },
  // The search floats on the map, so everything else on the map starts below it.
  searchOverlay: { position: 'absolute', top: space.sm, left: space.sm, right: space.sm, maxWidth: 640, zIndex: 6, elevation: 6, gap: space.sm },
  searchBar: { flexDirection: 'row', alignItems: 'center', minHeight: size.touch + 2, borderRadius: radius.pill,
    borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface, overflow: 'hidden', ...shadow },
  searchField: { ...type.body, flex: 1, minWidth: 0, minHeight: size.touch, color: colors.text, paddingHorizontal: space.xs, paddingVertical: space.xs, outlineStyle: 'solid', outlineWidth: 0 },
  iconButton: { width: size.touch, height: size.touch, borderRadius: size.touch / 2, alignItems: 'center', justifyContent: 'center' },
  iconFocus: { outlineStyle: 'solid', outlineWidth: 2, outlineColor: colors.focus, outlineOffset: -3 },
  searchPanel: { borderRadius: radius.panel, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface, overflow: 'hidden', ...shadow },
  searchStatus: { paddingHorizontal: space.base, paddingVertical: space.md },
  results: { flexGrow: 0, flexShrink: 1 },
  tools: { position: 'absolute', left: 0, right: 0, top: searchBand, bottom: 0, zIndex: 4 },
  failed: { paddingTop: searchBand },
  sheet: { width: '100%', maxWidth: 650, maxHeight: '58%', flexShrink: 1, alignSelf: 'center', marginTop: -16, zIndex: 7, elevation: 8,
    borderTopLeftRadius: 24, borderTopRightRadius: 24, borderWidth: 1, borderBottomWidth: 0, borderColor: colors.border, backgroundColor: colors.canvas,
    shadowColor: '#143624', shadowOffset: { width: 0, height: -4 }, shadowOpacity: .08, shadowRadius: 12 },
  // Google's logo and credits must stay uncovered, so the sheet does not overlap its map.
  googleSheet: { marginTop: 0 },
  // Long addresses and large text scroll here; Continue never leaves the screen.
  sheetScroll: { flexGrow: 0, flexShrink: 1 },
  sheetBody: { paddingHorizontal: space.lg, paddingTop: space.base, paddingBottom: space.md, gap: space.sm },
  sheetActions: { flexShrink: 0, paddingHorizontal: space.lg, paddingBottom: space.xs, gap: space.xs },
  address: { gap: space.xs, minHeight: 72 },
  gpsStatusText: { ...type.caption, color: colors.primary },
  manualLink: { minHeight: size.touch, alignItems: 'center', justifyContent: 'center', borderRadius: radius.pill },
  addressHeaderRow:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:8},
  addressHeading:{flexShrink:1,fontSize:11,lineHeight:14,letterSpacing:.5,textTransform:'uppercase',color:colors.primary},
  addressText:{...type.body,fontSize:16,lineHeight:21,color:colors.text},
  pinCodePill:{backgroundColor:colors.primarySoft,borderWidth:1,borderColor:colors.border,borderRadius:radius.pill,paddingHorizontal:10,paddingVertical:2},
  pinCodeText:{fontSize:12,lineHeight:16,color:colors.primary,fontVariant:['tabular-nums']},
  postalHint:{fontSize:12,lineHeight:16,color:appearanceColor(colors, '#92400E', 'pendingText')},
  centerText:{textAlign:'center'},
  manualLinkPressed:{backgroundColor:colors.primarySoft},
  manualLinkText:{...type.caption,fontSize:14,color:colors.primary},
  message: { ...type.caption, color: colors.secondary },
  result: { minHeight: 48, paddingHorizontal: space.md, paddingVertical: space.sm, justifyContent: 'center',
    gap: 2, backgroundColor: colors.surface, borderBottomWidth: 1, borderColor: colors.border },
  resultActive: { backgroundColor: colors.primarySoft },
  resultName: { ...type.body, color: colors.text },
  searchDisabled: { opacity: 0.55 },
  layerToggle: { position: 'absolute', left: space.sm, top: 6, flexDirection: 'row', paddingHorizontal: 3, zIndex: 4 },
  layerTrack: { position: 'absolute', left: 0, right: 0, top: 6, bottom: 6, borderRadius: radius.pill,
    backgroundColor: appearanceColor(colors, 'rgba(255,254,247,0.95)', 'surfaceRaised'), borderWidth: 1, borderColor: colors.border,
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
  pinDot: { width: 10, height: 10, borderRadius: 5, backgroundColor: appearanceColor(colors, colors.action, 'onPrimary') },
  pinShadow: { position: 'absolute', left: -7, top: -2, width: 14, height: 6, borderRadius: 6, backgroundColor: appearanceColor(colors, '#14362452', 'scrim') },
  pinShadowLifted: { transform: [{ scale: 0.65 }], opacity: 0.45 },
  attribution: { position: 'absolute', right: 0, bottom: 20, flexDirection: 'row', flexWrap: 'wrap',
    justifyContent: 'flex-end', gap: 6, backgroundColor: appearanceColor(colors, 'rgba(255,254,247,0.88)', 'surfaceRaised'), paddingHorizontal: 6, paddingVertical: 2, borderTopLeftRadius: 8 },
  credit: { color: colors.secondary, fontSize: 11, lineHeight: 16, textDecorationLine: 'underline' },
  cover: { ...StyleSheet.absoluteFillObject, justifyContent: 'center', gap: space.md, alignItems: 'center',
    padding: space.base, backgroundColor: appearanceColor(colors, '#F4F6EE', 'primarySoft') },
});
