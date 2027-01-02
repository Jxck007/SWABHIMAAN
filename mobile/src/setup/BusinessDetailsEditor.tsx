import { type ThemeColors, space, type } from '../ui/tokens';
import { ThemedText as Text, useThemedStyles } from '../ui/theme';
import { useIsFocused } from '@react-navigation/native';
import { useLocalBackHistory } from '../navigation/useLocalBackHistory';
import { useEffect, useRef, useState } from 'react';
import { Keyboard, Platform, StyleSheet, TextInput, View } from 'react-native';
import type { SavedBusiness } from '../market/journey';
import { otherWorkspace, sharedDetails, type BusinessKind, type Workspace } from '../market/role-business';
import { languageFonts, onboardingCopy, type Locale } from '../onboarding/copy';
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

type Who = 'own' | 'other';
type Section = { name:string; market:string; gst:string; kind?:BusinessKind; saved:SavedBusiness['location']|null;
  touched:{ name:boolean; market:boolean; gst:boolean; location:boolean } };
const untouched = { name: false, market: false, gst: false, location: false };
const sectionOf = (value?: SavedBusiness): Section => ({ name:value?.name ?? '', market:value?.market ?? '', gst:value?.gst ?? '',
  kind:value?.kind, saved:value?.location ?? null, touched:untouched });
const profileOf = (section: Section, location: SavedBusiness['location']): SavedBusiness => ({ name:section.name.trim(), market:section.market.trim(),
  gst:normalizeGst(section.gst), location, ...(section.kind?{kind:section.kind}:{}) });

export function BusinessDetailsEditor({locale,workspace,shared,unified,initial,profile=false,verification,onSave,onClose,onBackStateChange}:{
  locale:Locale;workspace:Workspace;initial?:SavedBusiness;
  /** Offered only when the account trades in both roles: whether the other role uses the same details. */
  shared?:boolean;profile?:boolean;
  /** One check for Buyer and Grower together. `shared` then says whether one set of details serves both. */
  unified?:{other?:SavedBusiness};
  verification?:{pending:boolean;error:Exclude<VerificationResult,'approved'>|null};
  onSave:(value:SavedBusiness,share?:boolean,other?:SavedBusiness)=>void;onClose:()=>void;onBackStateChange?:(depth:number,back:()=>boolean)=>void;
}) {
  const styles = useThemedStyles(createStyles);
  const [sections, setSections] = useState<Record<Who,Section>>(() => ({ own:sectionOf(initial), other:sectionOf(unified?.other) }));
  const [share, setShare] = useState(shared);
  const update = (who:Who, next:Partial<Section>) => setSections(value => ({ ...value, [who]: { ...value[who], ...next } }));
  const separate = !!unified && share === false;
  /** Which section the open map or address sheet belongs to. */
  const editing = useRef<Who>('own');
  /** A half-typed address never moves from one section to the other. */
  const aim = (who:Who) => { if (editing.current!==who) { editing.current=who; setAddressDraft(null); } };
  const [camera, setCamera] = useState<Camera>(sections.own.saved?.pin ?? (offlineMap?offlineInitialCamera:initialCamera));
  type Draft = { mode:'manual'|'map'|'edit'; address:BusinessAddress; original:BusinessAddress; pin:Camera|null };
  const [overlay, setOverlay] = useState<'map'|'address'|null>(null);
  const [addressDraft, setAddressDraft] = useState<Draft|null>(null);
  const returnToAddress = useRef(false);
  const origin = useRef('business-map-expand');
  const [focused, setFocused] = useState(false);
  const [revealEnd,setRevealEnd]=useState(0);
  const inputs = useRef<Record<string,TextInput|null>>({});

  const copy = setupCopy[locale];
  const detailsFor = (role:Workspace) => ({ ...businessCopy[locale], ...roleBusinessCopy[locale][role] });
  const details = detailsFor(workspace);
  const roleOf = (who:Who) => who==='own' ? workspace : otherWorkspace(workspace);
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
    const saved=sections[editing.current].saved;
    setAddressDraft(previous=>{
      if (mode==='manual' && previous && previous.mode!=='edit') return previous;
      if (mode==='edit' && previous?.mode==='edit') return previous;
      const address=mode==='edit' && saved ? saved.address : point?.fields ?? emptyAddress;
      return {mode,address,original:address,pin:mode==='edit'?saved?.pin??null:point??null};
    });
    setOverlay('address');
  }
  function commitAddress(address: BusinessAddress, pin?: Camera | null) {
    update(editing.current, { saved: { address, pin: pin ? { x:pin.x,y:pin.y,zoom:pin.zoom } : null } });
    setOverlay(null); setAddressDraft(null); returnToAddress.current=false;
    restoreFocus('business-location-edit');
  }
  function showMap(fromAddress=false) {
    if (!mapAccessEnabled) return;
    Keyboard.dismiss();
    returnToAddress.current=fromAddress;
    const saved=sections[editing.current].saved;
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
  const gstValid = (gst:string) => !normalizeGst(gst) || gstFormat.test(normalizeGst(gst));
  const locationValid = (section:Section) => !!section.saved && validAddress(section.saved.address);

  function touch(who:Who, field: keyof Section['touched']) {
    setSections(value => ({ ...value, [who]: { ...value[who], touched: { ...value[who].touched, [field]: true } } }));
  }

  /** The order on screen: one shared form, or Buyer above Grower. */
  const shown:Who[] = !separate ? ['own'] : workspace==='buyer' ? ['own','other'] : ['other','own'];

  function submit() {
    if(locked)return;
    const all = { name: true, market: true, gst: true, location: true };
    setSections(value => ({ own:{ ...value.own, touched:all }, other:{ ...value.other, touched:all } }));
    // Optional fields never hold anything back: only a GST number that was typed must look like one.
    for (const who of shown) {
      const section = sections[who];
      const field = !section.name.trim() ? 'name' : !section.market.trim() ? 'market' : !gstValid(section.gst) ? 'gst' : null;
      if (field) { inputs.current[who+field]?.focus(); return; }
      if (!locationValid(section)) {
        Keyboard.dismiss();
        setRevealEnd(value=>value+1);
        if(profile && Platform.OS==='web') requestAnimationFrame(()=>document.querySelector('[data-testid="business-location-error"]')?.scrollIntoView({block:'nearest'}));
        return;
      }
    }
    Keyboard.dismiss();
    const own = profileOf(sections.own, sections.own.saved!);
    const other = !unified ? undefined : separate ? profileOf(sections.other, sections.other.saved!)
      : { ...sharedDetails(own), ...(sections.other.kind?{kind:sections.other.kind}:{}) };
    onSave(own,share,other);
  }

  function moveMap(value: Camera) {
    setCamera(value);
    // Map interactions are drafts; only Confirm pin replaces the committed form value.
  }

  const overlayOpen = overlay !== null;
  const primary=<PrimaryButton label={profile?profileCopy[locale].save:locked?copy.checking:profileCopy[locale].verifyBusiness}
      onPress={submit} disabled={locked} loading={locked}
      labelFontFamily={font.strong} accessibilityLanguage={locale} />;
  const own=sections.own;
  const dirty=own.name!==(initial?.name??'') || own.market!==(initial?.market??'') || own.gst!==(initial?.gst??'') || own.saved!==(initial?.location??null) || own.kind!==initial?.kind || share!==shared;
  const dismissOverlay=()=>{
    if(overlay==='map'){closeMap();return true;}
    if(overlay==='address'){setOverlay(null);restoreFocus(origin.current);return true;}
    return false;
  };
  const overlayDepth=overlay?1+(overlay==='map'&&returnToAddress.current?1:0):0;
  const editorFocused=useIsFocused();
  useLocalBackHistory(editorFocused&&!profile,overlayDepth,dismissOverlay);
  useEffect(()=>{onBackStateChange?.(overlayDepth,dismissOverlay);});
  const fields = (who:Who) => {
    const section = sections[who], words = detailsFor(roleOf(who)), id = who==='own' ? '' : 'other-';
    const next = (field:string) => inputs.current[who+field]?.focus();
    return <View key={who} testID={'business-section-'+roleOf(who)} style={styles.form}>
      {separate && <Text accessibilityRole="header" accessibilityLanguage={locale} style={[styles.section, labelFont]}>{onboardingCopy[locale].roleLabels[roleOf(who)]}</Text>}
      <SetupField ref={input => { inputs.current[who+'name']=input; }} id={id+'business-full-name'} locale={locale} autoComplete="name" editable={!locked} label={copy.yourName} value={section.name}
        onChangeText={name => update(who,{name})} error={section.touched.name && !section.name.trim() ? copy.required : undefined}
        onFocus={() => setFocused(true)} onBlur={() => { setFocused(false); touch(who,'name'); }}
        returnKeyType="next" onSubmitEditing={() => next('market')} />
      <SetupField ref={input => { inputs.current[who+'market']=input; }} id={id+'business-market-name'} locale={locale} editable={!locked} label={words.businessName} value={section.market}
        onChangeText={market => update(who,{market})}
        error={section.touched.market && !section.market.trim() ? words.businessRequired : undefined}
        onFocus={() => setFocused(true)} onBlur={() => { setFocused(false); touch(who,'market'); }}
        returnKeyType="next" onSubmitEditing={() => next('gst')} />
      <View style={styles.fieldGroup}>
        <SetupField ref={input => { inputs.current[who+'gst']=input; }} id={id+'business-gst-number'} locale={locale} editable={!locked} label={words.gst} value={section.gst}
          placeholder={words.gstPlaceholder} onChangeText={value => update(who,{gst:normalizeGst(value)})}
          error={section.touched.gst && !gstValid(section.gst) ? words.gstInvalid : undefined}
          autoCapitalize="characters" onFocus={() => setFocused(true)} onBlur={() => { setFocused(false); touch(who,'gst'); }}
          returnKeyType="done" onSubmitEditing={() => Keyboard.dismiss()} />
      </View>
      <View style={styles.fieldGroup}>
        <Text accessibilityRole="header" style={[styles.label, labelFont]}>{words.location}</Text>
        <BusinessLocationPicker locale={locale} address={section.saved?.address} disabled={locked}
          openMap={mapAccessEnabled ? ()=>{if(locked)return;aim(who);origin.current='business-map-expand'; showMap();} : undefined}
          openManual={()=>{if(locked)return;Keyboard.dismiss();aim(who);origin.current=section.saved?'business-location-edit':'business-location-manual';openAddress(undefined,section.saved?'edit':'manual');}}/>
        {section.touched.location && !locationValid(section) && <Text testID="business-location-error" accessibilityRole="alert"
          accessibilityLiveRegion="polite" style={[styles.error, bodyFont]}>{mapAccessEnabled?words.required:words.requiredManual}</Text>}
      </View>
      <KindChoice locale={locale} workspace={roleOf(who)} value={section.kind} onChange={kind => update(who,{kind})} disabled={locked}/>
    </View>;
  };
  const shareBox = share!==undefined && <ShareDetails locale={locale} workspace={workspace} both={!!unified} checked={share}
    onChange={value => { setShare(value); aim('own'); }} disabled={locked}/>;
  const form=<View style={styles.form}>
      {!profile && businessReviewEnabled && <Text testID="business-review-notice" style={[styles.caption,bodyFont]}>{identityReviewCopy[locale].businessReview}</Text>}
      {unified && shareBox}
      {shown.map(fields)}
      {unified && !separate && <KindChoice locale={locale} workspace={otherWorkspace(workspace)} title={onboardingCopy[locale].roleLabels[otherWorkspace(workspace)]}
        value={sections.other.kind} onChange={kind => update('other',{kind})} disabled={locked}/>}
      {!unified && shareBox}
    </View>;
  return <>
  {profile ? (overlayOpen ? null : <AppBottomSheet locale={locale} title={details.title}
      closeLabel={profileCopy[locale].cancel} lockPassiveDismiss={dirty} onClose={()=>{Keyboard.dismiss();onClose();}} footer={primary}>
      {form}
    </AppBottomSheet>) :
  <View style={{flex:1}} aria-hidden={overlayOpen} accessibilityElementsHidden={overlayOpen}
    importantForAccessibility={overlayOpen?'no-hide-descendants':'auto'} pointerEvents={overlayOpen?'none':'auto'}>
    <SetupLayout locale={locale} step={1} showProgress={false} title={unified?roleBusinessCopy[locale].bothTitle:details.title} backLabel={copy.backMarket}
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
  section: { ...type.button, fontSize: 18, color: colors.text, paddingTop: space.sm },
  fieldGroup: { gap: space.sm },
});
