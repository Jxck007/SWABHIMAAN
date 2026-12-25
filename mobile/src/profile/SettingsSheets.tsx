import Constants from 'expo-constants';
import * as Location from 'expo-location';
import { useEffect, useState } from 'react';
import { AppState, Linking, Platform, Pressable, StyleSheet, Switch, Text, View } from 'react-native';
import { ChoiceGroup } from '../onboarding/ChoiceGroup';
import { languageOptions, tradingOptions } from '../onboarding/choice-options';
import { languageFonts, type Locale, type TradingRole } from '../onboarding/copy';
import { AppBottomSheet } from '../ui/AppBottomSheet';
import { PrimaryButton } from '../ui/PrimaryButton';
import { SecondaryButton } from '../ui/SecondaryButton';
import { colors, radius, space, type } from '../ui/tokens';
import { profileCopy } from './copy';
import { settingsCopy } from './settings-copy';

export type SettingsPanel='language'|'mode'|'notifications'|'permissions'|'about';
const notificationKeys=['trading','deals','renewals','optional'] as const;
type NotificationKey=typeof notificationKeys[number];
type LocationStatus='granted'|'denied'|'prompt'|'unknown';
const maps=[['© OpenStreetMap','https://www.openstreetmap.org/copyright'],['© OpenMapTiles','https://openmaptiles.org/']] as const;
const fontsUsed=[['Noto Sans','https://github.com/notofonts/noto-fonts/blob/main/LICENSE'],['Manrope','https://github.com/google/fonts/blob/main/ofl/manrope/OFL.txt']] as const;

export function SettingsSheets({panel,locale,role,onSelectLanguage,onSelectMode,preferences,onPreference,onClose}:{
  panel:SettingsPanel; locale:Locale; role:TradingRole; onSelectLanguage:(value:Locale)=>void; onSelectMode:(value:TradingRole)=>void;
  preferences:Record<NotificationKey,boolean>; onPreference:(key:NotificationKey,value:boolean)=>void; onClose:()=>void;
}) {
  const c=profileCopy[locale],s=settingsCopy[locale],font=languageFonts(locale);
  const strong={fontFamily:font.strong},regular={fontFamily:font.regular},button={labelFontFamily:font.strong,accessibilityLanguage:locale};
  const [draftLocale,setDraftLocale]=useState(locale),[draftRole,setDraftRole]=useState(role);
  const [loc,setLoc]=useState<LocationStatus>('unknown');
  const [error,setError]=useState(false);
  const title=c[panel];
  useEffect(()=>{
    if(panel!=='permissions')return;
    let live=true;
    let webPermission:PermissionStatus|undefined;
    const commit=(value:LocationStatus)=>{ if(live)setLoc(value); };
    const webChange=()=>{if(webPermission)commit(webPermission.state);};
    async function read(){
      try {
        if(Platform.OS==='web'){
          webPermission?.removeEventListener('change',webChange);
          if(!navigator.permissions){commit('unknown');return;}
          const status=await navigator.permissions.query({name:'geolocation'});
          if(!live)return;
          webPermission=status;
          status.addEventListener('change',webChange);
          webChange();
        }else{
          const permission=await Location.getForegroundPermissionsAsync();
          commit(permission.status==='undetermined'?'prompt':permission.status==='granted'?'granted':'denied');
        }
      }catch{commit('unknown');}
    }
    void read();
    const listener=Platform.OS==='web'?undefined:AppState.addEventListener('change',state=>{if(state==='active')void read();});
    return ()=>{live=false;listener?.remove();webPermission?.removeEventListener('change',webChange);};
  },[panel]);

  const heading=(label:string)=><Text accessibilityRole="header" style={[styles.heading,strong]}>{label}</Text>;
  const line=(label:string,value:string)=><View style={styles.row}><Text style={[styles.label,strong]}>{label}</Text><Text style={[styles.detail,regular]}>{value}</Text></View>;
  const links=(items:readonly (readonly [string,string])[])=>items.map(([label,url])=>
    <Pressable key={url} accessibilityRole="link" accessibilityLabel={label} style={styles.link}
      onPress={()=>{if(Platform.OS!=='web'){setError(false);void Linking.openURL(url).catch(()=>setError(true));}}}
      {...(Platform.OS==='web'?{href:url,hrefAttrs:{target:'_blank',rel:'noopener noreferrer'}}:{})}>
      <Text style={[styles.linkText,strong]}>{label}</Text>
    </Pressable>);
  const footer=panel==='language'?<PrimaryButton {...button} label={s.apply} onPress={()=>onSelectLanguage(draftLocale)}/>:
    panel==='mode'?<PrimaryButton {...button} label={s.apply} onPress={()=>onSelectMode(draftRole)}/>:undefined;
  return <AppBottomSheet locale={locale} title={title} closeLabel={c.closeSheet} onClose={onClose} footer={footer}>
    <View testID={'profile-panel-'+panel} accessibilityLanguage={locale} style={styles.content}>
      {panel==='language'&&<ChoiceGroup label={title} options={languageOptions} selected={draftLocale} onSelect={setDraftLocale}/>}
      {panel==='mode'&&<ChoiceGroup label={title} options={tradingOptions(locale)} selected={draftRole} onSelect={setDraftRole}/>}
      {panel==='notifications'&&<>
        <View style={styles.group}>{heading(s.essentialNotices)}<Text style={[styles.detail,regular]}>{s.essentialHelp}</Text></View>
        <View style={styles.group}>{heading(s.optionalUpdates)}
          {notificationKeys.map(key=><View key={key} style={styles.row}>
            <Text style={[styles.label,regular]}>{c[key]}</Text>
            <Switch testID={'profile-notification-'+key} accessibilityLabel={c[key]} accessibilityLanguage={locale}
              thumbColor={colors.onPrimary} value={preferences[key]} onValueChange={value=>onPreference(key,value)} trackColor={{true:colors.primary,false:colors.controlBorder}}/>
          </View>)}
          <Text style={[styles.detail,regular]}>{c.notificationHelp}</Text>
        </View>
      </>}
      {panel==='permissions'&&<>
        <View style={styles.group}>{line(s.location,s[loc])}{line(s.notificationPermission,s.notUsed)}{line(s.photos,Platform.OS==='web'?s.photoFilePicker:s.notUsed)}</View>
        <Text style={[styles.detail,regular]}>{c.permissionHelp}</Text>
        {Platform.OS==='web'?<Text style={[styles.detail,regular]}>{s.browserHelp}</Text>:
          <SecondaryButton {...button} label={s.settings} onPress={()=>{setError(false);void Linking.openSettings().catch(()=>setError(true));}}/>}
        {error&&<Text accessibilityRole="alert" style={[styles.detail,regular]}>{s.settingsFailed}</Text>}
      </>}
      {panel==='about'&&<>
        <View style={styles.group}>{line(s.version,Constants.expoConfig?.version??s.unknown)}</View>
        <View style={styles.group}>{heading(s.mapCredits)}{links(maps)}</View>
        <View style={styles.group}>{heading(s.licenses)}{links(fontsUsed)}</View>
        {error&&<Text accessibilityRole="alert" style={[styles.detail,regular]}>{s.linkFailed}</Text>}
      </>}
    </View>
  </AppBottomSheet>;
}

const styles=StyleSheet.create({
  content:{gap:space.md},
  group:{paddingHorizontal:space.base,paddingVertical:space.sm,borderWidth:1,borderColor:colors.border,borderRadius:radius.panel,backgroundColor:colors.surface},
  heading:{...type.button,color:colors.text,marginVertical:space.xs},
  row:{minHeight:48,paddingVertical:space.xs,flexDirection:'row',flexWrap:'wrap',gap:space.sm,justifyContent:'space-between',alignItems:'center',borderBottomWidth:1,borderBottomColor:colors.border},
  label:{...type.body,color:colors.text,flexShrink:1},
  detail:{...type.caption,color:colors.secondary,flexShrink:1,marginVertical:space.xs},
  link:{paddingVertical:space.sm,minHeight:48,justifyContent:'center'},
  linkText:{...type.body,color:colors.primary,textDecorationLine:'underline'},
});
