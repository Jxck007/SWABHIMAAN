import { type ThemeColors, radius, space, type } from '../ui/tokens';
import { ThemedText as Text, useThemedStyles } from '../ui/theme';
import { useRef, useState } from 'react';
import { Keyboard, Platform, Pressable, StyleSheet, TextInput, View } from 'react-native';
import { languageFonts, type Locale } from '../onboarding/copy';
import { AppBottomSheet } from '../ui/AppBottomSheet';
import { PrimaryButton } from '../ui/PrimaryButton';
import { addressCopy } from './address-copy';
import { cleanAddress, editPinCode, missingAddressFields, optionalAddressFields, requiredAddressFields, type AddressField, type BusinessAddress } from './address';
import { businessCopy } from './business-copy';
import { SetupField } from './SetupField';

export function AddressCompletionSheet({locale,mode,address,original,hasPin,onChange,onClose,onSave,onMap,onClear}:{
  locale:Locale;mode:'manual'|'map'|'edit';address:BusinessAddress;original:BusinessAddress;hasPin:boolean;
  onChange:(address:BusinessAddress)=>void;onClose:()=>void;onSave:(address:BusinessAddress)=>void;
  onMap?:()=>void;onClear:()=>void;
}) {
  const styles = useThemedStyles(createStyles);
  const copy=addressCopy[locale], details=businessCopy[locale], font=languageFonts(locale, Platform.OS === 'web');
  const missing=missingAddressFields(address);
  const initialMissing=useRef(missing);
  const [attempted,setAttempted]=useState(false);
  const [expanded,setExpanded]=useState(false);
  const [cleared,setCleared]=useState(false);
  const refs=useRef<Partial<Record<AddressField,TextInput|null>>>({});
  const mismatch=hasPin && (['line','city','state','postcode','locality','district'] as const)
    .some(k=>!!original[k]?.trim() && original[k]?.trim()!==address[k]?.trim());
  const label=(field:AddressField)=>field==='postcode'?details.postalCode:copy[field];
  const focusMissing=()=>{const key=missing[0];if(key) refs.current[key]?.focus();};
  function renderField(field:AddressField){
    const show=(attempted || (mode==='map' && initialMissing.current.includes(field as typeof requiredAddressFields[number]))) &&
      missing.includes(field as typeof requiredAddressFields[number]);
    return <SetupField key={field} ref={ref=>{refs.current[field]=ref;}}
      id={field==='line'?'business-location-address':'business-location-'+field}
      locale={locale} label={label(field)} value={address[field]??''} keyboardType={field==='postcode'?'number-pad':'default'}
      autoComplete={field==='postcode'?'postal-code':field==='line'?'address-line1':undefined}
      onChangeText={value=>onChange({...address,[field]:field==='postcode'?editPinCode(value):value})}
      error={show?(field==='postcode' && !!address.postcode?copy.pinInvalid:copy.fieldRequired):undefined}/>;
  }
  return <AppBottomSheet locale={locale} title={mode==='map'?copy.complete:details.manualTitle}
    closeLabel={copy.cancel} onClose={()=>{Keyboard.dismiss();onClose();}}
    onShow={()=>{if(mode==='map' && Platform.OS==='web' && window.matchMedia('(pointer:fine)').matches) requestAnimationFrame(focusMissing);}}
    footer={<PrimaryButton label={copy.save} accessibilityLanguage={locale} labelFontFamily={font.strong}
      disabled={mismatch} onPress={()=>{
        setAttempted(true);
        if (missing.length){focusMissing();return;}
        Keyboard.dismiss();onSave(cleanAddress(address));
      }}/>}>
    {mode==='map' && <Text style={[styles.copy,{fontFamily:font.regular}]}>{copy.missing}</Text>}
    {requiredAddressFields.map(renderField)}
    <Pressable accessibilityRole="button" accessibilityState={{expanded}} accessibilityLanguage={locale}
      testID="address-extras" onPress={()=>setExpanded(value=>!value)} style={styles.action}>
      <Text style={[styles.link,{fontFamily:font.strong}]}>{expanded?copy.hideExtras:copy.extras}</Text>
    </Pressable>
    {expanded && optionalAddressFields.map(renderField)}
    {(hasPin || cleared) && <View style={styles.pinNote}>
      <Text accessibilityLiveRegion="polite" testID="address-pin-status" style={[styles.copy,{fontFamily:font.regular}]}>
        {hasPin ? (mismatch?copy.pinChanged:copy.pinRetained) : copy.cleared}
      </Text>
      {hasPin && <Pressable accessibilityRole="button" testID="address-clear-pin" onPress={()=>{onClear();setCleared(true);}} style={styles.action}>
        <Text style={[styles.link,{fontFamily:font.strong}]}>{copy.clearPin}</Text>
      </Pressable>}
    </View>}
    {!!onMap && <Pressable testID="business-location-choose" accessibilityRole="button" onPress={()=>{Keyboard.dismiss();onMap();}} style={styles.action}>
      <Text style={[styles.link,{fontFamily:font.strong}]}>{hasPin?copy.adjust:details.backToChooser}</Text>
    </Pressable>}
  </AppBottomSheet>;
}
const createStyles=(colors: ThemeColors) => StyleSheet.create({
  copy:{...type.caption,color:colors.secondary},
  action:{minHeight:48,justifyContent:'center',alignSelf:'flex-start'},
  link:{...type.caption,color:colors.primary,textDecorationLine:'underline'},
  pinNote:{backgroundColor:colors.primarySoft,padding:space.md,borderRadius:radius.control},
});
