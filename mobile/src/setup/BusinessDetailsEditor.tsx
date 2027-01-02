import { type ThemeColors, space, type } from '../ui/tokens';
import { ThemedText as Text, useThemedStyles } from '../ui/theme';
import { useIsFocused } from '@react-navigation/native';
import { useLocalBackHistory } from '../navigation/useLocalBackHistory';
import { useEffect, useRef, useState } from 'react';
import { Keyboard, Platform, StyleSheet, TextInput, View } from 'react-native';
import type { SavedBusiness } from '../market/journey';
import type { Workspace } from '../market/role-business';
import { languageFonts, type Locale } from '../onboarding/copy';
import { profileCopy } from '../profile/copy';
import { AppBottomSheet } from '../ui/AppBottomSheet';
import { OnboardingFooter } from '../ui/OnboardingFooter';
import { PrimaryButton } from '../ui/PrimaryButton';
import { emptyAddress, optionalAddressFields, requiredAddressFields, validAddress, type BusinessAddress } from './address';
import { AddressCompletionSheet } from './AddressCompletionSheet';
import { BusinessLocationPicker } from './BusinessLocationPicker';
import { businessCopy } from './business-copy';
import { businessReviewEnabled, type VerificationResult } from './business-verification';
import { identityReviewCopy } from './identity-review-copy';
import { BusinessMap, initialCamera, type Camera } from './BusinessMap';
import { offlineMap, offlineInitialCamera } from './BusinessMap-offline';
import { mapAccessEnabled } from './map-access';
import { setupCopy } from './copy';
import { roleBusinessCopy } from './role-business-copy';
import { KindChoice, ShareDetails } from './RoleDetails';
import { SetupField } from './SetupField';
import { SetupLayout } from './SetupLayout';

// Syntax only: never looks up, stores, or submits a GST number.
const gstFormat = /^\d{2}[A-Z]{5}\d{4}[A-Z][A-Z0-9]Z[A-Z0-9]$/;
const normalizeGst = (value: string) => value.toUpperCase().replace(/\s/g, '');

export function BusinessDetailsEditor({locale,workspace,shared,initial,profile=false,verification,onSave,onClose,onBackStateChange}:{
  locale:Locale;workspace:Workspace;initial?:SavedBusiness;
  /** Offered only when the account trades in both roles: whether the other role uses the same details. */
  shared?:boolean;profile?:boolean;
  verification?:{pending:boolean;error:Exclude<VerificationResult,'approved'>|null};
  onSave:(value:SavedBusiness,share?:boolean)=>void;onClose:()=>void;onBackStateChange?:(depth:number,back:()=>boolean)=>void;
}) {
  const styles = useThemedStyles(createStyles);
  const [name, setName] = useState(initial?.name ?? '');
  const [market, setMarket] = useState(initial?.market ?? '');
  const [gst, setGst] = useState(initial?.gst ?? '');
  const [kind, setKind] = useState(initial?.kind);
  const [share, setShare] = useState(shared);
  const [saved, setSaved] = useState(initial?.location ?? null);
  const [camera, setCamera] = useState<Camera>(saved?.pin ?? (offlineMap?offlineInitialCamera:initialCamera));
  type Draft = { mode:'manual'|'map'|'edit'; address:BusinessAddress; original:BusinessAddress; pin:Camera|null };
  const [overlay, setOverlay] = useState<'map'|'address'|null>(null);
  const [addressDraft, setAddressDraft] = useState<Draft|null>(null);
  const returnToAddress = useRef(false);
  const origin = useRef('business-map-expand');
  const [touched, setTouched] = useState({ name: false, market: false, gst: false, location: false });
  const [focused, setFocused] = useState(false);
  const [revealEnd,setRevealEnd]=useState(0);
  const first = useRef<TextInput>(null);
  const second = useRef<TextInput>(null);
  const third = useRef<TextInput>(null);

  const copy = setupCopy[locale];
  const details = { ...businessCopy[locale], ...roleBusinessCopy[locale][workspace] };
  const font = languageFonts(locale, Platform.OS === 'web');
  const locked=verification?.pending??false;
  const verificationError=verification?.error;
  const errors={
    en:{'not-confirmed':'We couldn’t verify your business. Check your details and try again.',unavailable:'Verification is unavailable right now. Try again later.'},
    ta:{'not-confirmed':'வணிகத்தைச் சரிபார்க்க முடியவில்லை. விவரங்களைச் சரிபார்த்து மீண்டும் முயலவும்.',unavailable:'இப்போது சரிபார்க்க முடியவில்லை. பின்னர் மீண்டும் முயலவும்.'},
    hi:{'not-confirmed':'व्यवसाय की पुष्टि नहीं हुई। जानकारी जाँचकर दोबारा कोशिश करें।',unavailable:'सत्यापन अभी उपलब्ध नहीं है। बाद में दोबारा कोशिश करें।'},
  };

  function restoreFocus(id: string) {
    if (Platform.OS === 'web') requestAnimationFrame(() => {
      const element=document.querySelector<HTMLElement>('[data-testid="'+id+'"]');
      if (element && matchMedia('(pointer:fine)').matches) element.focus({preventScroll:true});
    });
  }
  function openAddress(point?: Camera, mode:'manual'|'map'|'edit'='manual') {
    setAddressDraft(previous=>{
      if (mode==='manual' && previous && previous.mode!=='edit') return previous;
      if (mode==='edit' && previous?.mode==='edit') return previous;
      const address=mode==='edit' && saved ? saved.address : point?.fields ?? emptyAddress;
      return {mode,address,original:address,pin:mode==='edit'?saved?.pin??null:point??null};
    });
    setOverlay('address');
  }
  function commitAddress(address: BusinessAddress, pin?: Camera | null) {
    setSaved({ address, pin: pin ? { x:pin.x,y:pin.y,zoom:pin.zoom } : null });
    setOverlay(null); setAddressDraft(null); returnToAddress.current=false;
    restoreFocus('business-location-edit');
  }
  function showMap(fromAddress=false) {
    if (!mapAccessEnabled) return;
    Keyboard.dismiss();
    returnToAddress.current=fromAddress;
    const pin=fromAddress ? addressDraft?.pin : saved?.pin;
    const fields=fromAddress ? addressDraft?.original : saved?.address;
    // Restore known address fields only for a pin still associated with them.
    setCamera(pin ? {...pin,fields,label:fields?.line,postcode:fields?.postcode} : (offlineMap?offlineInitialCamera:initialCamera));
    setOverlay('map');
  }
  function closeMap() {
    if(returnToAddress.current){setOverlay('address');returnToAddress.current=false;}
    else {setOverlay(null);restoreFocus(origin.current);}
  }
  function confirmMap(point:Camera) {
    if(returnToAddress.current && addressDraft) {
      // Confirming the pin explicitly re-associates the address being edited with that pin.
      // Populate only missing fields so opening the map never erases the user's draft.
      const address={...addressDraft.address};
      for(const field of [...requiredAddressFields,...optionalAddressFields]) {
        const value=point.fields?.[field];
        if(!address[field]?.trim() && value) address[field]=value;
      }
      setAddressDraft({...addressDraft,address,original:address,pin:point});
      returnToAddress.current=false;
      setOverlay('address');
    } else if(point.fields && validAddress(point.fields)) commitAddress(point.fields,point);
    else openAddress(point,'map');
  }
  const labelFont = { fontFamily: font.strong };
  const bodyFont = { fontFamily: font.regular };
  const gstValid = !normalizeGst(gst) || gstFormat.test(normalizeGst(gst));
  const locationValid = !!saved && validAddress(saved.address);

  function touch(field: keyof typeof touched) {
    setTouched(value => ({ ...value, [field]: true }));
  }

  function submit() {
    if(locked)return;
    setTouched({ name: true, market: true, gst: true, location: true });
    if (!name.trim()) { first.current?.focus(); return; }
    if (!market.trim()) { second.current?.focus(); return; }
    if (!gstValid) { third.current?.focus(); return; }
    if (!locationValid || !saved) {
      Keyboard.dismiss();
      setRevealEnd(value=>value+1);
      if(profile && Platform.OS==='web') requestAnimationFrame(()=>document.querySelector('[data-testid="business-location-error"]')?.scrollIntoView({block:'nearest'}));
      return;
    }
    Keyboard.dismiss();
    onSave({name:name.trim(),market:market.trim(),gst:normalizeGst(gst),location:saved,...(kind?{kind}:{})},share);
  }

  function moveMap(value: Camera) {
    setCamera(value);
    // Map interactions are drafts; only Confirm pin replaces the committed form value.
  }

  const overlayOpen = overlay !== null;
  const primary=<PrimaryButton label={profile?profileCopy[locale].save:locked?copy.checking:profileCopy[locale].verifyBusiness}
      onPress={submit} disabled={locked} loading={locked}
      labelFontFamily={font.strong} accessibilityLanguage={locale} />;
  const dirty=name!==(initial?.name??'') || market!==(initial?.market??'') || gst!==(initial?.gst??'') || saved!== (initial?.location??null) || kind!==initial?.kind || share!==shared;
  const dismissOverlay=()=>{
    if(overlay==='map'){closeMap();return true;}
    if(overlay==='address'){setOverlay(null);restoreFocus(origin.current);return true;}
    return false;
  };
  const overlayDepth=overlay?1+(overlay==='map'&&returnToAddress.current?1:0):0;
  const editorFocused=useIsFocused();
  useLocalBackHistory(editorFocused&&!profile,overlayDepth,dismissOverlay);
  useEffect(()=>{onBackStateChange?.(overlayDepth,dismissOverlay);});
  const form=<View style={styles.form}>
      {!profile && businessReviewEnabled && <Text testID="business-review-notice" style={[styles.caption,bodyFont]}>{identityReviewCopy[locale].businessReview}</Text>}
      <SetupField ref={first} id="business-full-name" locale={locale} autoComplete="name" editable={!locked} label={copy.yourName} value={name}
        onChangeText={setName} error={touched.name && !name.trim() ? copy.required : undefined}
        onFocus={() => setFocused(true)} onBlur={() => { setFocused(false); touch('name'); }}
        returnKeyType="next" onSubmitEditing={() => second.current?.focus()} />
      <SetupField ref={second} id="business-market-name" locale={locale} editable={!locked} label={details.businessName} value={market}
        onChangeText={setMarket}
        error={touched.market && !market.trim() ? details.businessRequired : undefined}
        onFocus={() => setFocused(true)} onBlur={() => { setFocused(false); touch('market'); }}
        returnKeyType="next" onSubmitEditing={() => third.current?.focus()} />
      <View style={styles.fieldGroup}>
        <SetupField ref={third} id="business-gst-number" locale={locale} editable={!locked} label={details.gst} value={gst}
          placeholder={details.gstPlaceholder} onChangeText={value => setGst(normalizeGst(value))}
          error={touched.gst && !gstValid ? details.gstInvalid : undefined}
          autoCapitalize="characters" onFocus={() => setFocused(true)} onBlur={() => { setFocused(false); touch('gst'); }}
          returnKeyType="done" onSubmitEditing={() => Keyboard.dismiss()} />
      </View>
      <View style={styles.fieldGroup}>
        <Text accessibilityRole="header" style={[styles.label, labelFont]}>{details.location}</Text>
        <BusinessLocationPicker locale={locale} address={saved?.address} disabled={locked}
          openMap={mapAccessEnabled ? ()=>{if(locked)return;origin.current='business-map-expand'; showMap();} : undefined}
          openManual={()=>{if(locked)return;Keyboard.dismiss();origin.current=saved?'business-location-edit':'business-location-manual';openAddress(undefined,saved?'edit':'manual');}}/>
        {touched.location && !locationValid && <Text testID="business-location-error" accessibilityRole="alert"
          accessibilityLiveRegion="polite" style={[styles.error, bodyFont]}>{mapAccessEnabled?details.required:details.requiredManual}</Text>}
      </View>
      <KindChoice locale={locale} workspace={workspace} value={kind} onChange={setKind} disabled={locked}/>
      {share!==undefined&&<ShareDetails locale={locale} workspace={workspace} checked={share} onChange={setShare} disabled={locked}/>}
    </View>;
  return <>
  {profile ? (overlayOpen ? null : <AppBottomSheet locale={locale} title={details.title}
      closeLabel={profileCopy[locale].cancel} lockPassiveDismiss={dirty} onClose={()=>{Keyboard.dismiss();onClose();}} footer={primary}>
      {form}
    </AppBottomSheet>) :
  <View style={{flex:1}} aria-hidden={overlayOpen} accessibilityElementsHidden={overlayOpen}
    importantForAccessibility={overlayOpen?'no-hide-descendants':'auto'} pointerEvents={overlayOpen?'none':'auto'}>
    <SetupLayout locale={locale} step={1} showProgress={false} title={details.title} backLabel={copy.backMarket}
      onBack={()=>{Keyboard.dismiss();onClose();}} inputFocused={focused} revealEnd={revealEnd} footer={<OnboardingFooter>{!!verificationError&&<Text testID="business-verification-error" accessibilityRole="alert"
        accessibilityLiveRegion="polite" style={[styles.error,bodyFont]}>{errors[locale][verificationError]}</Text>}{primary}</OnboardingFooter>}>
      {form}
    </SetupLayout>
  </View>}
        {mapAccessEnabled && overlay === 'map' && <BusinessMap locale={locale} camera={camera} onMove={moveMap}
          onClose={closeMap}
          onManual={point => {
            if(returnToAddress.current){if(point) confirmMap(point); else closeMap();return;}
            openAddress(point,point?'map':'manual');
          }}
          onConfirm={confirmMap} />}
        {overlay === 'address' && addressDraft && <AddressCompletionSheet
          locale={locale} mode={addressDraft.mode} address={addressDraft.address} original={addressDraft.original} hasPin={!!addressDraft.pin}
          onChange={address=>setAddressDraft({...addressDraft,address})}
          onClose={()=>{setOverlay(null);restoreFocus(origin.current);}}
          onSave={address=>commitAddress(address,addressDraft.pin)}
          onClear={()=>setAddressDraft({...addressDraft,pin:null})}
          onMap={mapAccessEnabled ? ()=>showMap(true) : undefined}/> }
  </>;
}

const createStyles = (colors: ThemeColors) => StyleSheet.create({
  form: { gap: space.base },
  caption: { ...type.caption, color: colors.secondary },
  error: { ...type.caption, color: colors.danger },
  label: { ...type.button, color: colors.text },
  fieldGroup: { gap: space.sm },
});
