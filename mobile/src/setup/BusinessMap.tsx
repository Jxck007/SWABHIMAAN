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
import { PrimaryButton } from '../ui/PrimaryButton';
import { SecondaryButton } from '../ui/SecondaryButton';
import { businessCopy } from './business-copy';
import { MapSurface, type MapHandle } from './BusinessMapSurface';
import { cameraWithAddress, reversePlace, searchPlaces, type Camera, type Place } from './BusinessMap-provider';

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
    loading: 'Loading map…', searching: 'Searching…' },
  ta: { title: 'இடத்தைத் தேடுங்கள்', field: 'பகுதி, சந்தை அல்லது அடையாள இடம்', search: 'தேடு',
    none: 'இடங்கள் கிடைக்கவில்லை. அருகிலுள்ள சந்தை அல்லது அடையாள இடத்தைத் தேடுங்கள்.',
    failed: 'தேடல் கிடைக்கவில்லை. மீண்டும் முயலவும் அல்லது முகவரியை உள்ளிடவும்.',
    loading: 'வரைபடம் ஏற்றப்படுகிறது…', searching: 'தேடுகிறது…' },
  hi: { title: 'जगह खोजें', field: 'इलाका, बाज़ार या पहचान वाली जगह', search: 'खोजें',
    none: 'कोई जगह नहीं मिली। पास का बाज़ार या कोई पहचान वाली जगह खोजें।',
    failed: 'खोज अभी उपलब्ध नहीं है। फिर कोशिश करें या पता डालें।',
    loading: 'नक्शा लोड हो रहा है…', searching: 'खोज रहे हैं…' },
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
  const [attempt, setAttempt] = useState(1);
  // A tile/style failure may never emit a usable error event. Bound each map attempt
  // so the address fallback remains reachable on weak or offline connections.
  useEffect(() => {
    if (status !== 'loading') return;
    const timeout = setTimeout(() => setStatus(current => current === 'loading' ? 'failed' : current), 10000);
    return () => clearTimeout(timeout);
  }, [status, attempt]);
  const [hasSelection,setHasSelection] = useState(!!camera.address || !!camera.fields);
  const [addressStatus,setAddressStatus] = useState<'idle'|'loading'|'failed'>('idle');
  const reverseRequest=useRef<AbortController|null>(null);
  const [gpsStatus,setGpsStatus] = useState<'idle' | 'loading' | 'failed' | 'denied'>('idle');
  const mounted = useRef(true);
  const [moving, setMoving] = useState(false);
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<Place[]>([]);
  const [searchStatus, setSearchStatus] = useState<'idle' | 'searching' | 'failed' | 'empty'>('idle');
  const [searchFocused, setSearchFocused] = useState(false);
  const currentRequest = useRef<AbortController | null>(null);
  const cache = useRef(new Map<string, Place[]>());
  const lastSearch = useRef(0);
  const surface = useRef<MapHandle>(null);
  const live = useRef(camera);
  live.current = camera;

  useEffect(() => { mounted.current = true; return () => { mounted.current = false; currentRequest.current?.abort(); reverseRequest.current?.abort(); }; }, []);

  function setCamera(point:Camera) {
    live.current=point;
    onMove(point);
  }

  function close() { Keyboard.dismiss(); onClose(); }

  function select(result: Place) {
    Keyboard.dismiss();
    reverseRequest.current?.abort();reverseRequest.current=null;setAddressStatus('idle');
    const target = cameraWithAddress({ x:result.longitude, y:result.latitude, zoom:offlineMap?offlineInitialCamera.zoom:16 },result);
    setHasSelection(true);
    setGpsStatus('idle');
    setCamera(target);
    surface.current?.send({ action:'center', camera:target });
    setQuery(result.label);
    setResults([]);
    setSearchStatus('idle');
  }

  function publishCamera(point: Camera, selected=false) {
    setMoving(false);
    const before = live.current;
    if(samePoint(point,before)) {
      if(selected)setHasSelection(true);
      if(Math.abs(before.zoom-point.zoom)>.01)setCamera({...before,zoom:point.zoom});
      return;
    }
    setHasSelection(true);
    setCamera(point);
    reverseRequest.current?.abort();
    if(offlineMap){setAddressStatus('idle');return;}
    const request = new AbortController();
    reverseRequest.current=request;
    setAddressStatus('loading');
    // Debounce rapid pan/zoom changes; only look up a new, settled pin.
    const timer=setTimeout(()=>{
      const timeout=setTimeout(()=>request.abort(),5500);
      void reversePlace(point,request.signal).then(place=>{
        if(reverseRequest.current!==request || !samePoint(point,live.current)) return;
        if(place) setCamera(cameraWithAddress(live.current,place));
        setAddressStatus(place?'idle':'failed');
      }).catch(()=>{if(reverseRequest.current===request)setAddressStatus('failed');}).finally(()=>{
        clearTimeout(timeout);
        if(reverseRequest.current===request) reverseRequest.current=null;
      });
    },480);
    request.signal.addEventListener('abort',()=>clearTimeout(timer),{once:true});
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
    setResults([]);
  }

  async function submitSearch() {
    const value = query.trim().replace(/\s+/g, ' ');
    if (value.length < (offlineMap?2:3) || currentRequest.current) return;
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
        {results.map(result => <PlaceRow key={`${result.longitude}:${result.latitude}:${result.label}`} result={result}
          locale={locale} onPress={() => select(result)} />)}
      </ScrollView>}
    </>;
  const editor = <View style={[styles.mapCard,styles.fullCard]} testID="business-map-widget">
      <View style={[styles.frame,styles.fullFrame]} testID="business-map-surface">
        {status !== 'failed' && <MapSurface key={attempt} ref={surface} camera={camera} locale={locale} mapLabel={label.map}
          onReady={() => setStatus(state => state === 'loading' ? 'ready' : state)}
          onFailure={() => { setMoving(false); setStatus('failed'); }} onMoving={() => setMoving(true)} onMove={publishCamera} />}
        {status === 'loading' && <View style={styles.cover}><LoadingMotion /><Text accessibilityLiveRegion="polite" style={[styles.message, regular]}>{copy.loading}</Text></View>}
        {mapReady && <>
          <View style={styles.pinAnchor} pointerEvents="none" aria-hidden importantForAccessibility="no-hide-descendants">
            <View style={styles.pinShadow} /><View style={styles.pin}><View style={styles.pinDot} /></View>
          </View>
          <View style={styles.controls}>
            <MapControl kind="plus" disabled={offlineMap&&camera.zoom>=offlineMaxZoom} label={label.zoomIn} id="business-map-zoom-in" onPress={() => surface.current?.send({ action: 'zoom', amount: 1 })} />
            <MapControl kind="minus" disabled={offlineMap&&camera.zoom<=offlineMinZoom} label={label.zoomOut} id="business-map-zoom-out" onPress={() => surface.current?.send({ action: 'zoom', amount: -1 })} />
            {Platform.OS !== 'web' && <Pressable style={styles.srPan} accessible accessibilityLabel={label.map}
              accessibilityRole="adjustable" accessibilityActions={directions.map(name => ({ name, label: label[name] }))}
              onAccessibilityAction={event => {
                const name = event.nativeEvent.actionName as Direction;
                if (!directions.includes(name)) return;
                const [dx, dy] = delta[name];
                surface.current?.send({ action: 'pan', dx, dy });
              }} />}
          </View>
          <View style={styles.attribution}>
            {offlineMap ? <Text style={styles.credit}>{local.name}</Text> : <>
              <Credit title="© OpenMapTiles" url="https://openmaptiles.org/" />
              <Credit title="© OpenStreetMap" url="https://www.openstreetmap.org/copyright" />
            </>}
          </View>
        </>}
        {mapReady && !offlineMap && <View style={styles.gps}><MapControl kind="location" label={addressCopy[locale].gps} id="business-map-recenter" onPress={() => void findMyLocation()} /></View>}
        {status === 'failed' && <View style={styles.cover} accessibilityLiveRegion="polite">
          <Text style={[styles.message, strong]}>{label.fallback}</Text>
          <SecondaryButton label={label.retry} labelFontFamily={fonts.strong}
            onPress={() => { setStatus('loading'); setAttempt(value=>value+1); }} />
        </View>}
      </View>
    </View>;
  const confirmation = <>
    {gpsStatus !== 'idle' && <Text accessibilityLiveRegion="polite" testID="business-map-gps-status" style={[styles.message, regular]}>{gpsStatus === 'loading' ? label.locatingAddress : gpsStatus==='denied'?addressCopy[locale].denied:addressCopy[locale].gpsFailed}</Text>}
    {hasSelection && <View style={[styles.address,offlineMap&&styles.offlineAddress]} testID="business-location-preview" accessibilityLiveRegion="polite">
      {!offlineMap&&<Text style={[styles.addressHeading,strong]}>{label.picked}</Text>}
      <Text testID="business-location-preview-address" style={[styles.addressText,strong]}>
        {addressStatus === 'loading' ? label.locatingAddress : camera.label || (addressStatus==='failed'?addressCopy[locale].reverseFailed:label.pinOnly)}
      </Text>
      {addressStatus !== 'loading' && !!camera.detail && <Text testID="business-location-preview-detail" style={[styles.message,regular]}>{camera.detail}</Text>}
      {!offlineMap && addressStatus !== 'loading' && <Text testID="business-location-preview-postcode" style={[styles.message,regular]}>
        {camera.postcode ? `${label.postalCode} ${camera.postcode}` : label.postalUnknown}
      </Text>}
    </View>}
    {mapReady && !hasSelection && <Text style={[styles.message,regular]}>{offlineMap?local.hint:label.pickHint}</Text>}
    {(mapReady || hasSelection) && <PrimaryButton label={addressCopy[locale].confirmLocation} labelFontFamily={fonts.strong} accessibilityLanguage={locale}
      onPress={() => { Keyboard.dismiss(); onConfirm(live.current); }}
      disabled={moving||addressStatus==='loading'||!hasSelection} />}
    <SecondaryButton label={label.manual} labelFontFamily={fonts.strong}
      onPress={() => {Keyboard.dismiss();onManual(hasSelection ? live.current : undefined);}} />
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
            <ScrollView style={styles.fullFooter} contentContainerStyle={styles.footerContent}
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

function MapControl({ kind, label, id, onPress, disabled=false }: { kind:'plus'|'minus'|'location'; label: string; id: string; onPress: () => void; disabled?:boolean }) {
  const [focused, setFocused] = useState(false);
  return <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{disabled}} testID={id}
    disabled={disabled} onPress={onPress} onFocus={event => setFocused(visibleFocus(event.target))} onBlur={() => setFocused(false)}
    style={({pressed})=>[styles.control,focused&&styles.focus,pressed&&styles.controlPressed,disabled&&styles.controlDisabled]}>
    <View pointerEvents="none" aria-hidden accessible={false} style={styles.controlSymbol}>
      {kind==='location'?<View style={styles.locationRing}><View style={styles.locationDot}/></View>:<>
        <View style={styles.symbolHorizontal}/>
        {kind==='plus'&&<View style={styles.symbolVertical}/>}
      </>}
    </View>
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
  offlineAddress:{padding:space.sm,gap:2},
  address:{gap:space.xs,padding:space.md,borderRadius:radius.control,backgroundColor:colors.primarySoft},
  addressHeading:{...type.caption,color:colors.primary},
  addressText:{...type.body,color:colors.text},
  fullRoot:{flex:1,backgroundColor:colors.canvas},
  fullTop:{width:"100%",maxWidth:720,alignSelf:"center",flexShrink:1,zIndex:1},
  fullBrand:{paddingHorizontal:space.xl},
  fullBody:{flex:1,minHeight:0,width:'100%',maxWidth:720,alignSelf:'center'},
  fullTitle:{...type.headline,color:colors.text,paddingHorizontal:space.xl,marginTop:space.xs},
  fullCard:{flex:1,minHeight:0,width:'100%',borderWidth:0,borderRadius:0,backgroundColor:colors.canvas},
  fullFrame:{flex:1,height:undefined,minHeight:0},
  fullSearch:{paddingHorizontal:space.xl,paddingBottom:space.md,backgroundColor:colors.canvas},
  fullFooter:{width:'100%',maxWidth:650,maxHeight:'54%',flexGrow:0,alignSelf:'center',
    borderTopWidth:1,borderColor:colors.border,backgroundColor:colors.canvas},
  footerContent:{paddingHorizontal:space.xl,paddingVertical:space.md,gap:space.sm},
  mapCard: { borderRadius: radius.panel, borderWidth: 1, borderColor: colors.controlBorder,
    overflow: 'hidden', backgroundColor: colors.surface },
  searchHeader: { padding: space.sm, borderBottomWidth: 1, borderColor: colors.border, backgroundColor: colors.surface },
  searchBar: { flexDirection: 'row', alignItems: 'center', minHeight: 48, borderRadius: radius.control,
    borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface },
  searchField: { ...type.body, flex: 1, minWidth: 0, minHeight: 48, color: colors.text,
    paddingHorizontal: space.md, paddingVertical: space.sm },
  searchButton: { width: 48, height: 48, borderRadius: radius.control, alignItems: 'center', justifyContent: 'center' },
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
  controls: { position: 'absolute', right: space.sm, top: space.sm, gap: space.xs, zIndex:4 },
  gps:{position:'absolute',right:space.sm,bottom:24,zIndex:3},
  control: { width: 48, height: 48, borderRadius: 10, borderWidth: 1, borderColor: colors.border,
    backgroundColor: colors.surface, justifyContent: 'center', alignItems: 'center' },
  controlPressed:{backgroundColor:colors.primarySoft},
  controlDisabled:{opacity:.45},
  controlSymbol:{width:22,height:22,alignItems:'center',justifyContent:'center'},
  symbolHorizontal:{width:18,height:2.5,borderRadius:2,backgroundColor:colors.primary,position:'absolute'},
  symbolVertical:{width:2.5,height:18,borderRadius:2,backgroundColor:colors.primary,position:'absolute'},
  locationRing:{width:18,height:18,borderRadius:9,borderWidth:2,borderColor:colors.primary,alignItems:'center',justifyContent:'center'},
  locationDot:{width:6,height:6,borderRadius:3,backgroundColor:colors.primary},
  focus: { borderColor: colors.focus, borderWidth: 2 },
  srPan: { width: 44, height: 12 },
  pinAnchor: { position: 'absolute', left: '50%', top: '50%' },
  pin: { position: 'absolute', width: 28, height: 28, left: -14, top: -32, transform: [{ rotate: '45deg' }],
    borderTopLeftRadius: 16, borderTopRightRadius: 16, borderBottomLeftRadius: 16, borderBottomRightRadius: 3,
    backgroundColor: colors.primary, borderColor: colors.surface, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  pinDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.surface },
  pinShadow: { position: 'absolute', left: -6, top: -1, width: 12, height: 5, borderRadius: 6, backgroundColor: '#17251E48' },
  attribution: { position: 'absolute', right: 0, bottom: 0, flexDirection: 'row', flexWrap: 'wrap',
    justifyContent: 'flex-end', gap: 6, backgroundColor: colors.surface, paddingHorizontal: 5, paddingVertical: 2 },
  credit: { color: colors.secondary, fontSize: 11, lineHeight: 16, textDecorationLine: 'underline' },
  cover: { ...StyleSheet.absoluteFillObject, justifyContent: 'center', gap: space.md, alignItems: 'center',
    padding: space.base, backgroundColor: '#F4F6EE' },
});
