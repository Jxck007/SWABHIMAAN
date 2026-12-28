import Constants from 'expo-constants';
import * as Location from 'expo-location';
import { useEffect, useState } from 'react';
import { AppState, Linking, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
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

const notifMeta: Record<Locale, {
  alwaysOn: string;
  desc: Record<NotificationKey, string>;
}> = {
  en: {
    alwaysOn: 'Always on',
    desc: {
      trading: 'New bids, counteroffers, and market activity',
      deals: 'Accepted deals and status changes',
      renewals: 'Membership expiry and renewal alerts',
      optional: 'Tips, announcements, and feature news',
    },
  },
  ta: {
    alwaysOn: 'எப்போதும் இயக்கத்தில்',
    desc: {
      trading: 'புதிய ஏலங்கள், எதிர் விலைகள் மற்றும் சந்தை நகர்வுகள்',
      deals: 'ஏற்றுக்கொண்ட ஒப்பந்தங்கள் மற்றும் நிலை மாற்றங்கள்',
      renewals: 'உறுப்பினர் திட்டக் காலாவதி நினைவூட்டல்கள்',
      optional: 'குறிப்புகள் மற்றும் புதிய வசதி அறிவிப்புகள்',
    },
  },
  hi: {
    alwaysOn: 'हमेशा चालू',
    desc: {
      trading: 'नई बोलियाँ, नई दरें और बाज़ार गतिविधि',
      deals: 'स्वीकार किए गए सौदे और स्थिति बदलाव',
      renewals: 'सदस्यता समाप्ति और नवीनीकरण की याद',
      optional: 'सुझाव, घोषणाएँ और नए फ़ीचर समाचार',
    },
  },
};

function BrandSwitch({ checked, label, locale, testID, onToggle }: {
  checked: boolean; label: string; locale: Locale; testID: string; onToggle: (next: boolean) => void;
}) {
  return (
    <Pressable
      testID={testID}
      accessibilityRole="switch"
      accessibilityLabel={label}
      accessibilityLanguage={locale}
      accessibilityState={{ checked }}
      aria-checked={checked}
      onPress={() => onToggle(!checked)}
      style={({ pressed }) => [styles.switchHit, pressed && styles.switchPressed]}
    >
      <View style={[styles.switchTrack, checked ? styles.switchTrackOn : styles.switchTrackOff]}>
        <View style={[styles.switchThumb, checked ? styles.switchThumbOn : styles.switchThumbOff]} />
      </View>
    </Pressable>
  );
}

function PrefIcon({ kind }: { kind: NotificationKey | 'security' }) {
  const palette = kind === 'security'
    ? { bg: '#EDF5CC', fg: colors.primary, glyph: '🛡' }
    : kind === 'trading'
      ? { bg: '#F8EDD3', fg: '#684B0B', glyph: '⇄' }
      : kind === 'deals'
        ? { bg: '#DCF0D9', fg: colors.primary, glyph: '✓' }
        : kind === 'renewals'
          ? { bg: '#EEF1E6', fg: '#354F3B', glyph: '◷' }
          : { bg: '#F3EFE4', fg: '#5D6150', glyph: '✦' };
  return (
    <View style={[styles.prefIcon, { backgroundColor: palette.bg }]} aria-hidden importantForAccessibility="no-hide-descendants">
      <Text style={[styles.prefGlyph, { color: palette.fg }]}>{palette.glyph}</Text>
    </View>
  );
}

export function SettingsSheets({panel,locale,role,onSelectLanguage,onSelectMode,preferences,onPreference,onClose}:{
  panel:SettingsPanel; locale:Locale; role:TradingRole; onSelectLanguage:(value:Locale)=>void; onSelectMode:(value:TradingRole)=>void;
  preferences:Record<NotificationKey,boolean>; onPreference:(key:NotificationKey,value:boolean)=>void; onClose:()=>void;
}) {
  const c=profileCopy[locale],s=settingsCopy[locale],meta=notifMeta[locale],font=languageFonts(locale);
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
        <View style={styles.essentialCard}>
          <PrefIcon kind="security" />
          <View style={styles.essentialBody}>
            <View style={styles.essentialTop}>
              <Text accessibilityRole="header" style={[styles.essentialTitle, strong]}>{s.essentialNotices}</Text>
              <View style={styles.alwaysPill}>
                <Text style={[styles.alwaysText, strong]}>{meta.alwaysOn}</Text>
              </View>
            </View>
            <Text style={[styles.rowDesc, regular]}>{s.essentialHelp}</Text>
          </View>
        </View>

        <View style={styles.prefGroup}>
          <Text accessibilityRole="header" style={[styles.sectionEyebrow, strong]}>{s.optionalUpdates}</Text>
          {notificationKeys.map((key, idx) => (
            <View key={key} style={[styles.prefRow, idx === notificationKeys.length - 1 && styles.prefRowLast]}>
              <PrefIcon kind={key} />
              <View style={styles.prefTextCol}>
                <Text style={[styles.prefTitle, strong]}>{c[key]}</Text>
                <Text style={[styles.rowDesc, regular]}>{meta.desc[key]}</Text>
              </View>
              <BrandSwitch
                testID={'profile-notification-' + key}
                label={c[key]}
                locale={locale}
                checked={preferences[key]}
                onToggle={value => onPreference(key, value)}
              />
            </View>
          ))}
        </View>

        <Text style={[styles.footnote, regular]}>{c.notificationHelp}</Text>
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
  content:{gap:space.md,paddingBottom:space.sm},
  group:{paddingHorizontal:space.base,paddingVertical:space.sm,borderWidth:1,borderColor:colors.border,borderRadius:radius.panel,backgroundColor:colors.surface},
  heading:{...type.button,color:colors.text,marginVertical:space.xs},
  row:{minHeight:48,paddingVertical:space.xs,flexDirection:'row',flexWrap:'wrap',gap:space.sm,justifyContent:'space-between',alignItems:'center',borderBottomWidth:1,borderBottomColor:colors.border},
  label:{...type.body,color:colors.text,flexShrink:1},
  detail:{...type.caption,color:colors.secondary,flexShrink:1,marginVertical:space.xs},
  link:{paddingVertical:space.sm,minHeight:48,justifyContent:'center'},
  linkText:{...type.body,color:colors.primary,textDecorationLine:'underline'},
  essentialCard:{
    flexDirection:'row',
    alignItems:'flex-start',
    gap:12,
    padding:14,
    borderWidth:1,
    borderColor:'rgba(22, 74, 49, 0.16)',
    borderRadius:radius.panel,
    backgroundColor:'#F5F9E8',
  },
  essentialBody:{flex:1,minWidth:0,gap:4},
  essentialTop:{flexDirection:'row',alignItems:'flex-start',justifyContent:'space-between',gap:8,flexWrap:'wrap'},
  essentialTitle:{fontSize:15,lineHeight:21,color:colors.text,flexShrink:1},
  alwaysPill:{backgroundColor:colors.primarySoft,borderWidth:1,borderColor:'rgba(22, 74, 49, 0.14)',borderRadius:radius.pill,paddingHorizontal:8,paddingVertical:2},
  alwaysText:{fontSize:11,lineHeight:15,color:colors.primary},
  prefGroup:{
    borderWidth:1,
    borderColor:colors.border,
    borderRadius:radius.panel,
    backgroundColor:colors.surface,
    paddingHorizontal:14,
    paddingTop:12,
    paddingBottom:4,
  },
  sectionEyebrow:{fontSize:13,lineHeight:18,color:colors.secondary,marginBottom:6},
  prefRow:{
    flexDirection:'row',
    alignItems:'center',
    gap:12,
    minHeight:64,
    paddingVertical:12,
    borderBottomWidth:1,
    borderBottomColor:colors.border,
  },
  prefRowLast:{borderBottomWidth:0},
  prefIcon:{width:34,height:34,borderRadius:17,alignItems:'center',justifyContent:'center',flexShrink:0},
  prefGlyph:{fontSize:15,lineHeight:18,fontWeight:'700'},
  prefTextCol:{flex:1,minWidth:0,gap:2},
  prefTitle:{fontSize:15,lineHeight:20,color:colors.text},
  rowDesc:{fontSize:12.5,lineHeight:17,color:colors.secondary},
  footnote:{fontSize:12.5,lineHeight:18,color:colors.secondary,paddingHorizontal:4},
  switchHit:{minWidth:48,minHeight:44,alignItems:'flex-end',justifyContent:'center',flexShrink:0},
  switchPressed:{opacity:0.85},
  switchTrack:{width:46,height:26,borderRadius:13,padding:3,justifyContent:'center'},
  switchTrackOn:{backgroundColor:colors.primary},
  switchTrackOff:{backgroundColor:'#CFD2B4'},
  switchThumb:{width:20,height:20,borderRadius:10,backgroundColor:colors.onPrimary,shadowColor:'#143624',shadowOffset:{width:0,height:1},shadowOpacity:0.2,shadowRadius:2,elevation:2},
  switchThumbOn:{alignSelf:'flex-end'},
  switchThumbOff:{alignSelf:'flex-start'},
});
