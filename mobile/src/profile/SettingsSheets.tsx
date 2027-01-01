import { type ThemeColors, motion, radius, space, type } from '../ui/tokens';
import { ThemedText as Text, useTheme, useThemedStyles, appearanceColor } from '../ui/theme';
import Constants from 'expo-constants';
import * as Location from 'expo-location';
import { useEffect, useRef, useState } from 'react';
import { AppState, Linking, Platform, Pressable, StyleSheet, View } from 'react-native';
import { MarketLineIcon } from '../market/MarketLineIcon';
import { ChoiceGroup } from '../onboarding/ChoiceGroup';
import { languageOptions, tradingOptions } from '../onboarding/choice-options';
import { languageFonts, type Locale, type TradingRole } from '../onboarding/copy';
import { AppBottomSheet } from '../ui/AppBottomSheet';
import { AnimatedSwitch } from '../ui/AnimatedSwitch';
import { SavingButton } from '../ui/SavingButton';
import { SecondaryButton } from '../ui/SecondaryButton';
import { billingCopy } from '../billing/copy';
import { profileCopy } from './copy';
import { appearanceCopy, settingsCopy } from './settings-copy';
import { AppearanceSettings } from './AppearanceSettings';
import { helpCopy, readSupportContact } from './help-copy';

export const settingsPanels=['appearance','language','mode','notifications','permissions','about','faq','contact','terms','privacy'] as const;
export type SettingsPanel=typeof settingsPanels[number];
type HelpPanel='faq'|'contact'|'terms'|'privacy';
const helpPanels:readonly SettingsPanel[]=['faq','contact','terms','privacy'];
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

const prefIcons=(colors: ThemeColors)=>({
  security:{bg:colors.primarySoft,fg:colors.primary,icon:'shield'},
  trading:{bg:colors.pendingSurface,fg:colors.pendingText,icon:'gavel'},
  deals:{bg:appearanceColor(colors, '#DCF0D9', 'primarySoft'),fg:colors.primary,icon:'circle-check'},
  renewals:{bg:appearanceColor(colors, '#EEF1E6', 'primarySoft'),fg:appearanceColor(colors, '#354F3B', 'secondary'),icon:'clock'},
  optional:{bg:appearanceColor(colors, '#F3EFE4', 'primarySoft'),fg:appearanceColor(colors, '#5D6150', 'secondary'),icon:'info'},
} as const);
function PrefIcon({ kind }: { kind: keyof ReturnType<typeof prefIcons> }) {
  const styles = useThemedStyles(createStyles);
  const { colors } = useTheme();
  const {bg,fg,icon}=prefIcons(colors)[kind];
  return <View style={[styles.prefIcon,{backgroundColor:bg}]}><MarketLineIcon name={icon} size={18} color={fg}/></View>;
}

export function SettingsSheets({panel,locale,role,onSelectLanguage,onSelectMode,preferences,onPreference,preferenceError,onClose}:{
  panel:SettingsPanel; locale:Locale; role:TradingRole; onSelectLanguage:(value:Locale)=>void; onSelectMode:(value:TradingRole)=>void;
  preferences:Record<NotificationKey,boolean>; onPreference:(key:NotificationKey,value:boolean)=>void; preferenceError:boolean; onClose:()=>void;
}) {
  const styles = useThemedStyles(createStyles);
  const { colors } = useTheme();
  const c=profileCopy[locale],s=settingsCopy[locale],meta=notifMeta[locale],font=languageFonts(locale,Platform.OS==='web');
  const strong={fontFamily:font.strong},regular={fontFamily:font.regular},button={labelFontFamily:font.strong,accessibilityLanguage:locale};
  const [draftLocale,setDraftLocale]=useState(locale),[draftRole,setDraftRole]=useState(role);
  const [loc,setLoc]=useState<LocationStatus>('unknown');
  const [error,setError]=useState(false);
  const [saved,setSaved]=useState(false),[leaving,setLeaving]=useState(false);
  const savedTimer=useRef<ReturnType<typeof setTimeout>|undefined>(undefined);
  useEffect(()=>()=>clearTimeout(savedTimer.current),[]);
  // The choice applies at once; the check stays just long enough to be read.
  const apply=(changed:boolean,commit:()=>void)=>{
    if(saved||leaving)return;
    if(!changed){setLeaving(true);return;}
    commit();setSaved(true);
    savedTimer.current=setTimeout(()=>setLeaving(true),motion.savedHold);
  };
  const h=helpCopy[locale];
  const title=panel==='appearance'?appearanceCopy[locale].title:helpPanels.includes(panel)?h[panel as HelpPanel]:c[panel as Exclude<SettingsPanel,HelpPanel|'appearance'>];
  const [openFaq,setOpenFaq]=useState<number|null>(0);
  const support=readSupportContact(Constants.expoConfig?.extra);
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
  const line=(label:string,value:string,last=false)=><View style={[styles.row,last&&styles.rowLast]}><Text style={[styles.label,strong]}>{label}</Text><Text style={[styles.detail,regular]}>{value}</Text></View>;
  const links=(items:readonly (readonly [string,string])[])=>items.map(([label,url])=>
    <Pressable key={url} accessibilityRole="link" accessibilityLabel={label} style={styles.link}
      onPress={()=>{if(Platform.OS!=='web'){setError(false);void Linking.openURL(url).catch(()=>setError(true));}}}
      {...(Platform.OS==='web'?{href:url,hrefAttrs:{target:'_blank',rel:'noopener noreferrer'}}:{})}>
      <Text style={[styles.linkText,strong]}>{label}</Text>
    </Pressable>);
  const contactRow=(id:string,icon:'phone'|'reply'|'file-text',label:string,value:string,url:string)=>
    <Pressable key={id} testID={id} accessibilityRole="link" accessibilityLanguage={locale} accessibilityLabel={label+', '+value} style={({pressed})=>[styles.contactRow,pressed&&styles.faqPressed]}
      onPress={()=>{if(Platform.OS!=='web'){setError(false);void Linking.openURL(url).catch(()=>setError(true));}}}
      {...(Platform.OS==='web'?{href:url,hrefAttrs:{target:'_blank',rel:'noopener noreferrer'}}:{})}>
      <MarketLineIcon name={icon} size={20} color={colors.primary}/>
      <View style={styles.contactText}><Text style={[styles.label,strong]}>{label}</Text><Text style={[styles.linkText,regular]}>{value}</Text></View>
    </Pressable>;
  const footer=panel==='language'?<SavingButton {...button} label={s.apply} savedLabel={s.saved} saved={saved} onPress={()=>apply(draftLocale!==locale,()=>onSelectLanguage(draftLocale))}/>:
    panel==='mode'?<SavingButton {...button} label={s.apply} savedLabel={s.saved} saved={saved} onPress={()=>apply(draftRole!==role,()=>onSelectMode(draftRole))}/>:undefined;
  return <AppBottomSheet locale={locale} title={title} closeLabel={c.closeSheet} onClose={onClose} slide closeRequested={leaving} footer={footer}>
    <View testID={'profile-panel-'+panel} accessibilityLanguage={locale} style={styles.content}>
      {panel==='appearance'&&<AppearanceSettings locale={locale}/>}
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
              <AnimatedSwitch
                testID={'profile-notification-' + key}
                label={c[key]}
                locale={locale}
                checked={preferences[key]}
                onToggle={value => onPreference(key, value)}
              />
            </View>
          ))}
        </View>

        {preferenceError&&<Text testID="notification-save-error" accessibilityRole="alert" style={[styles.saveError,regular]}>{s.saveFailed}</Text>}
        <Text style={[styles.footnote, regular]}>{c.notificationHelp}</Text>
      </>}
      {panel==='permissions'&&<>
        <View style={styles.group}>{line(s.location,s[loc])}{line(s.notificationPermission,s.notUsed)}{line(s.photos,Platform.OS==='web'?s.photoFilePicker:s.notUsed,true)}</View>
        <Text style={[styles.detail,regular]}>{c.permissionHelp}</Text>
        {Platform.OS==='web'?<Text style={[styles.detail,regular]}>{s.browserHelp}</Text>:
          <SecondaryButton {...button} label={s.settings} onPress={()=>{setError(false);void Linking.openSettings().catch(()=>setError(true));}}/>}
        {error&&<Text accessibilityRole="alert" style={[styles.detail,regular]}>{s.settingsFailed}</Text>}
      </>}
      {panel==='about'&&<>
        <View style={styles.group}>{line(s.version,Constants.expoConfig?.version??s.unknown,true)}</View>
        <View style={styles.group}>{heading(s.mapCredits)}{links(maps)}</View>
        <View style={styles.group}>{heading(s.licenses)}{links(fontsUsed)}</View>
        {error&&<Text accessibilityRole="alert" style={[styles.detail,regular]}>{s.linkFailed}</Text>}
      </>}
      {panel==='faq'&&<View style={styles.group} testID="help-faq">
        {h.questions.map((item,index)=>{const expanded=openFaq===index,last=index===h.questions.length-1;return <View key={item.q} style={[styles.faqItem,last&&styles.rowLast]}>
          <Pressable testID={'help-faq-'+index} accessibilityRole="button" accessibilityLanguage={locale} accessibilityState={{expanded}}
            onPress={()=>setOpenFaq(expanded?null:index)} style={({pressed})=>[styles.faqQuestion,pressed&&styles.faqPressed]}>
            <Text style={[styles.label,styles.faqText,strong]}>{item.q}</Text>
            <View aria-hidden style={[styles.faqChevron,expanded&&styles.faqChevronOpen]}/>
          </Pressable>
          {expanded&&<Text testID={'help-faq-answer-'+index} style={[styles.detail,styles.faqAnswer,regular]}>{item.a}</Text>}
        </View>;})}
      </View>}
      {panel==='contact'&&<>
        {support.email||support.phone||support.whatsapp?<View style={styles.group} testID="help-contact">
          {support.phone&&contactRow('help-contact-phone','phone',h.call,support.phone,'tel:'+support.phone.replace(/[^+0-9]/g,''))}
          {support.whatsapp&&contactRow('help-contact-whatsapp','reply',h.whatsapp,support.whatsapp,'https://wa.me/'+support.whatsapp.replace(/[^0-9]/g,''))}
          {support.email&&contactRow('help-contact-email','file-text',h.email,support.email,'mailto:'+support.email)}
          {support.hours&&line(h.hours,support.hours,true)}
        </View>:<View style={styles.group} testID="help-contact-empty"><Text style={[styles.detail,regular]}>{h.noContact}</Text></View>}
        {error&&<Text accessibilityRole="alert" style={[styles.detail,regular]}>{s.linkFailed}</Text>}
      </>}
      {panel==='terms'&&<View style={styles.group} testID="help-terms">
        <Text style={[styles.detail,regular]}>{billingCopy[locale].planTerms}</Text>
        <Text style={[styles.detail,regular]}>{billingCopy[locale].rechargeTerms}</Text>
      </View>}
      {panel==='privacy'&&<View style={styles.group} testID="help-privacy">
        <Text style={[styles.detail,regular]}>{c.permissionHelp}</Text>
        <Text style={[styles.detail,regular]}>{c.localPhoto}</Text>
        <Text style={[styles.detail,regular]}>{c.notificationHelp}</Text>
      </View>}
    </View>
  </AppBottomSheet>;
}

const createStyles=(colors: ThemeColors) => StyleSheet.create({
  content:{gap:space.md,paddingBottom:space.sm},
  group:{paddingHorizontal:space.base,paddingVertical:space.sm,borderWidth:1,borderColor:colors.border,borderRadius:radius.panel,backgroundColor:colors.surface},
  heading:{...type.button,color:colors.text,marginVertical:space.xs},
  row:{minHeight:48,paddingVertical:space.xs,flexDirection:'row',flexWrap:'wrap',gap:space.sm,justifyContent:'space-between',alignItems:'center',borderBottomWidth:1,borderBottomColor:colors.border},
  rowLast:{borderBottomWidth:0},saveError:{fontSize:14,lineHeight:20,color:colors.danger,paddingHorizontal:4},
  label:{...type.body,color:colors.text,flexShrink:1},
  detail:{...type.caption,color:colors.secondary,flexShrink:1,marginVertical:space.xs},
  link:{paddingVertical:space.sm,minHeight:48,justifyContent:'center'},
  faqItem:{borderBottomWidth:1,borderBottomColor:colors.border},
  faqQuestion:{minHeight:52,paddingVertical:space.sm,flexDirection:'row',alignItems:'center',gap:space.sm,borderRadius:radius.control},
  faqPressed:{backgroundColor:colors.primarySoft},faqText:{flex:1,minWidth:0},faqAnswer:{marginTop:0,paddingBottom:space.sm},
  faqChevron:{width:8,height:8,borderRightWidth:1.5,borderBottomWidth:1.5,borderColor:colors.primary,transform:[{rotate:'45deg'}],marginRight:4,marginTop:-3,flexShrink:0},
  faqChevronOpen:{transform:[{rotate:'-135deg'}],marginTop:3},
  contactRow:{minHeight:56,paddingVertical:space.sm,flexDirection:'row',alignItems:'center',gap:space.md,borderBottomWidth:1,borderBottomColor:colors.border,borderRadius:radius.control},
  contactText:{flex:1,minWidth:0,gap:2},
  linkText:{...type.body,color:colors.primary,textDecorationLine:'underline'},
  essentialCard:{
    flexDirection:'row',
    alignItems:'flex-start',
    gap:12,
    padding:14,
    borderWidth:1,
    borderColor:appearanceColor(colors, 'rgba(22, 74, 49, 0.16)', 'controlBorder'),
    borderRadius:radius.panel,
    backgroundColor:appearanceColor(colors, '#F5F9E8', 'primarySoft'),
  },
  essentialBody:{flex:1,minWidth:0,gap:4},
  essentialTop:{flexDirection:'row',alignItems:'flex-start',justifyContent:'space-between',gap:8,flexWrap:'wrap'},
  essentialTitle:{fontSize:15,lineHeight:21,color:colors.text,flexShrink:1},
  alwaysPill:{backgroundColor:colors.primarySoft,borderWidth:1,borderColor:appearanceColor(colors, 'rgba(22, 74, 49, 0.14)', 'controlBorder'),borderRadius:radius.pill,paddingHorizontal:8,paddingVertical:2},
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
  prefTextCol:{flex:1,minWidth:0,gap:2},
  prefTitle:{fontSize:15,lineHeight:20,color:colors.text},
  rowDesc:{fontSize:12.5,lineHeight:17,color:colors.secondary},
  footnote:{fontSize:12.5,lineHeight:18,color:colors.secondary,paddingHorizontal:4},
});
