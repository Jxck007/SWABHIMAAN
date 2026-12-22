import AsyncStorage from '@react-native-async-storage/async-storage';
import { useRouter } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Image, Keyboard, Platform, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { BillingFlow, makeBillingController } from '../billing/BillingFlow';
import { useAuthDraft } from '../auth/state';
import { maskPhone } from '../auth/format';
import { useMarketJourney } from '../market/state';
import { languageFonts, languages, onboardingCopy, type Locale } from '../onboarding/copy';
import { useOnboardingPreferences } from '../onboarding/preferences';
import { ProfileRewards } from '../rewards/ProfileRewards';
import { rewardCopy } from '../rewards/reward-copy';
import { BusinessDetailsEditor } from '../setup/BusinessDetailsEditor';
import { AppBottomSheet } from '../ui/AppBottomSheet';
import { SetupField } from '../setup/SetupField';
import { PrimaryButton } from '../ui/PrimaryButton';
import { SecondaryButton } from '../ui/SecondaryButton';
import { colors, space, type } from '../ui/tokens';
import { previewBenefitsService, type Benefits } from './benefits';
import { AccountSecuritySheet } from './AccountSecuritySheet';
import { AccountActionDialog } from './AccountActionDialog';
import { SubscriptionManagementSheet, WalletManagementSheet } from './FinancialSheets';
import { SettingsSheets, type SettingsPanel } from './SettingsSheets';
import { profileCopy } from './copy';
import { settingsCopy } from './settings-copy';
import { BenefitCard } from './BenefitCard';

type Panel = 'edit'|'business'|'membership'|'wallet'|'security'|'signout'|SettingsPanel;
function Row({label, subtitle, detail, onPress, chosen, testID, locale}: {label:string;subtitle?:string;detail?:string;onPress:()=>void;chosen?:boolean;testID?:string;locale?:Locale}) {
  return <Pressable testID={testID} accessibilityRole={chosen === undefined ? 'button' : 'radio'}
    accessibilityLanguage={locale} accessibilityState={chosen === undefined ? undefined : {checked:chosen}}
    onPress={onPress} style={({pressed})=>[styles.row,(pressed||chosen)&&styles.pressed]}>
    <View style={styles.rowLabel}>
      <Text style={[styles.rowText,locale&&{fontFamily:languageFonts(locale).regular}]}>{label}</Text>
      {!!subtitle&&<Text style={[styles.rowSubtitle,locale&&{fontFamily:languageFonts(locale).regular}]}>{subtitle}</Text>}
    </View>
    {!!detail && <Text style={[styles.detail,locale&&{fontFamily:languageFonts(locale).regular}]}>{detail}</Text>}
    <Text importantForAccessibility="no" aria-hidden style={styles.arrow}>{chosen ? '✓' : chosen === false ? '' : '›'}</Text>
  </Pressable>;
}

export function ProfileExperience({fixture,onVerify,onOverlayChange,openAccountOnEntry=false}: {
  fixture?:string;onVerify:()=>void;onOverlayChange:(open:boolean)=>void;openAccountOnEntry?:boolean;
}) {
  const router=useRouter();
  const {locale,role,setLocale,setRole}=useOnboardingPreferences();
  const {phoneHint,marketReady,signOut}=useAuthDraft();
  const {journey,dispatch}=useMarketJourney();
  const c=profileCopy[locale], strong={fontFamily:languageFonts(locale).strong}, regular={fontFamily:languageFonts(locale).regular};
  const labels=settingsCopy[locale];
  const [billing,setBilling]=useState<'pricing'|'recharge'|null>(null);
  const [billingController]=useState(makeBillingController);
  const [panel,setPanel]=useState<Panel|null>(openAccountOnEntry?'security':null);
  const accountFocus=useRef<'profile-business-action'|undefined>(undefined);
  useEffect(()=>{onOverlayChange(!!panel);return ()=>onOverlayChange(false);},[panel,onOverlayChange]);
  const [name,setName]=useState('');
  const [editFocused,setEditFocused]=useState(false);
  const [account,setAccount]=useState<Benefits|null>(null),[error,setError]=useState(false),[attempt,setAttempt]=useState(0);
  const [prefs,setPrefs]=useState({trading:true,deals:true,renewals:true,optional:false});
  const latestPrefs=useRef(prefs);
  const preferencesKey = 'swabhimaan.preview.notifications.v1';
  const edited = useRef(false);
  useEffect(() => {
    let live = true;
    void AsyncStorage.getItem(preferencesKey).then(raw => {
      if (!live || edited.current || !raw) return;
      const saved = JSON.parse(raw) as Record<string, unknown>;
      const current=latestPrefs.current;
      const next={trading:typeof saved.trading==='boolean'?saved.trading:current.trading,
        deals:typeof saved.deals==='boolean'?saved.deals:current.deals,
        renewals:typeof saved.renewals==='boolean'?saved.renewals:current.renewals,
        optional:typeof saved.optional==='boolean'?saved.optional:current.optional};
      latestPrefs.current=next;
      setPrefs(next);
    }).catch(() => {});
    return () => {live=false;};
  }, []);
  const updates = useRef(Promise.resolve());
  function updatePreference(key:keyof typeof prefs,value:boolean) {
    edited.current=true;
    const next={...latestPrefs.current,[key]:value};
    latestPrefs.current=next;
    setPrefs(next);
    updates.current=updates.current.then(()=>AsyncStorage.setItem(preferencesKey,JSON.stringify(next))).catch(()=>{});
  }

  const service=useMemo(()=>previewBenefitsService(fixture),[fixture]);
  useEffect(()=>{let active = true; void service.read().then(value=>{if(active){setAccount(value);setError(false);}},()=>{if(active)setError(true);});return()=>{active=false;};},[service,attempt]);
  const actualName=journey.accountName || journey.businessProfile?.name || '';
  const initials=actualName.trim().split(/\s+/).slice(0,2).map(w=>Array.from(w)[0]).join('').toLocaleUpperCase();
  const businesses=journey.businessProfile;
  const open=(value:Panel)=>{Keyboard.dismiss();accountFocus.current=undefined;setName(actualName);setPanel(value);};
  const returnToAccount=(id:typeof accountFocus.current)=>{Keyboard.dismiss();accountFocus.current=id;setPanel('security');};
  const close=()=>{
    Keyboard.dismiss();
    const trigger=panel;
    const source='profile-'+trigger;
    setPanel(null);
    if(Platform.OS==='web' && trigger) requestAnimationFrame(()=>{
      if(matchMedia('(pointer:fine)').matches) document.querySelector<HTMLElement>('[data-testid="'+source+'"]')?.focus({preventScroll:true});
    });
  };
  const row=(label:string,p:Panel,detail?:string)=> <Row label={label} detail={detail} onPress={()=>open(p)} testID={'profile-'+p} locale={locale}/>;
  const header=(text:string)=> <Text accessibilityRole="header" style={[styles.heading,strong]}>{text}</Text>;
  const info=(text:string)=> <Text style={[styles.body,regular]}>{text}</Text>;
  const hasBusinessVerification=journey.businessVerified;
  const languageDetail=languages.find(item=>item.id===locale)?.label;
  const modeDetail=onboardingCopy[locale].roleLabels[role];
  const {width}=useWindowDimensions();
  const wide=width>=768;
  const settingsPanel=panel==='language'||panel==='mode'||panel==='notifications'||panel==='permissions'||panel==='about'?panel:null;
  return <View style={styles.root} testID="profile-experience">
    <View style={styles.settingsHeader}>
      <Text testID="settings-heading" accessibilityRole="header" style={[styles.screenTitle,strong]}>{rewardCopy[locale].profile}</Text>
    </View>
    <View style={styles.identityCard} testID="profile-identity">
      <View style={styles.avatar} testID="profile-avatar" aria-hidden>
        <Text style={[styles.initials,strong]}>{initials || '·'}</Text>
        {hasBusinessVerification&&<View aria-hidden testID="profile-business-tick" style={styles.avatarBadge}>
          <View style={styles.avatarTick}/>
        </View>}
      </View>
      <View style={styles.identityMeta}>
        <Text testID="profile-account-name" style={[styles.name,strong]}>{actualName || c.guest}</Text>
        <Text testID="profile-phone" style={[styles.phone,regular]}>{phoneHint ? maskPhone(phoneHint) : c.unverifiedPhone}</Text>
      </View>
      <Pressable accessibilityRole="button" accessibilityLabel={c.edit} accessibilityLanguage={locale}
        testID="profile-edit" onPress={()=>open('edit')} onFocus={event=>{
          const target=event.target as unknown as HTMLElement;
          setEditFocused(Platform.OS!=='web'||!!target?.matches?.(':focus-visible'));
        }} onBlur={()=>setEditFocused(false)}
        style={({pressed})=>[styles.editIconButton, pressed&&styles.pressed, editFocused&&styles.editFocus]}>
        <Image source={require('../../assets/profile/edit-pencil.png')} accessible={false} aria-hidden style={styles.editIcon}/>
      </Pressable>
    </View>
    {(!account||error||account.membership.status!=='none'||account.wallet.enabled)&&<View style={styles.primaryCard} testID="profile-primary-card">
      {error ? <>{info(c.failure)}<SecondaryButton label={c.retry} onPress={()=>{setError(false);setAttempt(x=>x+1);}}/></>
        : account ? <BenefitCard locale={locale} account={account}/>
        : info(c.working)}
    </View>}
    {(journey.reward!=='none')&&<ProfileRewards locale={locale} reward={journey.reward==='used'?'used':'available'} />}
    <View style={[styles.cardsGrid, wide && styles.cardsGridWide]}>
      <View style={[styles.sectionCard, wide && styles.sectionCardHalf]} testID="profile-manage">
        {header(labels.manage)}
        <View style={styles.cardList}>
          <Row label={c.account} subtitle={labels.accountSubtitle} onPress={()=>open('security')} testID="profile-security" locale={locale}/>
          <Row label={c.subscription} subtitle={labels.subscriptionSubtitle} onPress={()=>open('membership')} testID="profile-membership" locale={locale}/>
          <Row label={c.wallet} subtitle={labels.walletSubtitle} onPress={()=>open('wallet')} testID="profile-wallet" locale={locale}/>
        </View>
      </View>
      <View style={[styles.sectionCard, wide && styles.sectionCardHalf]}>{header(c.preferences)}
        <View style={styles.cardList}>
          {row(c.language,'language',languageDetail)}
          {row(c.mode,'mode',modeDetail)}
          {row(c.notifications,'notifications')}
        </View>
      </View>
      <View style={[styles.sectionCard, wide && styles.sectionCardHalf]}>{header(c.privacy)}
        <View style={styles.cardList}>{row(c.permissions,'permissions')}</View>
      </View>
      <View style={[styles.sectionCard, wide && styles.sectionCardHalf]}>{header(c.support)}
        <View style={styles.cardList}>{row(c.about,'about')}</View>
      </View>
    </View>
    <View style={styles.signoutWrap} testID="profile-account-actions">
      <SecondaryButton testID="profile-signout" label={c.signout} labelFontFamily={strong.fontFamily}
        accessibilityLanguage={locale} onPress={()=>open('signout')}/>
    </View>
    {panel==='edit' && <AppBottomSheet locale={locale} title={c.edit} closeLabel={c.cancel} lockPassiveDismiss={name!==actualName} onClose={close}
      footer={<PrimaryButton label={c.save} onPress={()=>{dispatch({type:'editAccount',name});close();}}
        disabled={!name.trim()} labelFontFamily={strong.fontFamily} accessibilityLanguage={locale}/>}>
      <SetupField id="profile-name" label={c.accountName} locale={locale} value={name} onChangeText={setName} autoComplete="name"/>
    </AppBottomSheet>}
    {panel==='business' && <BusinessDetailsEditor locale={locale} role={role} initial={businesses} profile onClose={()=>returnToAccount('profile-business-action')}
      onSave={profile=>{dispatch({type:'saveBusiness',profile});returnToAccount('profile-business-action');}}/>}
    {!billing && panel==='membership' && <SubscriptionManagementSheet locale={locale} account={account} error={error} onPricing={()=>setBilling('pricing')}
      onRetry={()=>{setError(false);setAttempt(x=>x+1);}} onClose={close}/>}
    {!billing && panel==='wallet' && <WalletManagementSheet locale={locale} account={account} error={error} onPricing={()=>setBilling('recharge')}
      onRetry={()=>{setError(false);setAttempt(x=>x+1);}} onClose={close}/>}
    {billing&&<BillingFlow locale={locale} entry={billing} controller={billingController}
      activeMonthly={account?.membership.status==='active'} onClose={()=>setBilling(null)}
      wallet={error?{state:'unavailable'}:!account?{state:'loading'}:account.wallet.enabled
        ?Number.isSafeInteger(account.wallet.availablePaise)&&account.wallet.availablePaise>=0
          ?{state:'confirmed',balancePaise:account.wallet.availablePaise}:{state:'unavailable'}
        :{state:'notEnabled'}}/>}
    {panel==='security' && <AccountSecuritySheet locale={locale} phoneHint={phoneHint} phoneVerified={marketReady} onClose={close}
      business={businesses} businessVerified={hasBusinessVerification} onEditBusiness={()=>setPanel('business')}
      onVerify={onVerify} identityConfirmed={journey.aadhaarIdentityConfirmed===true}
      onVerifyIdentity={()=>{setPanel(null);router.push('/setup/aadhaar');}} restoreFocus={accountFocus.current}/>}
    {settingsPanel&&<SettingsSheets key={settingsPanel} panel={settingsPanel} locale={locale} role={role}
      onSelectLanguage={value=>{setLocale(value);close();}} onSelectMode={value=>{setRole(value);close();}}
      preferences={prefs} onPreference={updatePreference} onClose={close}/>}
    {panel==='signout' && <AccountActionDialog locale={locale} onClose={close}
      onConfirm={()=>{Keyboard.dismiss();setPanel(null);dispatch({type:'reset'});signOut();router.dismissTo('/');}}/>}
  </View>;
}
const growerTheme = {
  bg: '#edfdf3',
  card: '#ffffff',
  cardBorder: '#dcece2',
  divider: '#e2f2e8',
  primary: '#005b3f',
  pillBg: '#a8f2d1',
  text: '#111e18',
  muted: '#3e4943',
  softHover: '#e7f7ed',
} as const;

const styles=StyleSheet.create({
  root:{gap:space.base},settingsHeader:{gap:space.xs,paddingHorizontal:space.xs},
  screenTitle:{...type.headline,fontSize:24,lineHeight:32,color:growerTheme.text},
  identityCard:{flexDirection:'row',alignItems:'center',gap:space.md,backgroundColor:growerTheme.card,borderRadius:16,borderWidth:1,borderColor:growerTheme.cardBorder,padding:space.base,
    shadowColor:'#142b22',shadowOpacity:0.05,shadowRadius:6,shadowOffset:{width:0,height:2},elevation:1},
  avatar:{width:56,height:56,borderRadius:28,flexShrink:0,
    alignItems:'center',justifyContent:'center',backgroundColor:growerTheme.pillBg,borderWidth:1,borderColor:growerTheme.cardBorder},
  initials:{...type.headline,color:growerTheme.primary},name:{...type.headline,fontSize:20,lineHeight:28,color:growerTheme.text,flexShrink:1},
  phone:{...type.caption,fontSize:14,lineHeight:21,color:growerTheme.muted},
  identityMeta:{flex:1,minWidth:0,gap:2},
  editIconButton:{width:44,height:44,flexShrink:0,borderRadius:22,backgroundColor:growerTheme.softHover,alignItems:'center',justifyContent:'center'},
  editIcon:{width:20,height:20,tintColor:growerTheme.primary},editFocus:{outlineColor:colors.focus,outlineStyle:'solid',outlineWidth:2,outlineOffset:1},
  primaryCard:{gap:space.sm},body:{...type.body,color:growerTheme.muted},
  avatarBadge:{position:'absolute',right:-1,bottom:-1,width:18,height:18,borderRadius:9,borderWidth:2,borderColor:growerTheme.card,backgroundColor:growerTheme.primary,alignItems:'center',justifyContent:'center'},
  avatarTick:{width:5,height:8,borderRightWidth:1.5,borderBottomWidth:1.5,borderColor:colors.onPrimary,transform:[{translateY:-.5},{rotate:'45deg'}]},
  cardsGrid:{gap:space.base},
  cardsGridWide:{flexDirection:'row',flexWrap:'wrap',alignItems:'stretch'},
  sectionCard:{backgroundColor:growerTheme.card,borderRadius:16,borderWidth:1,borderColor:growerTheme.cardBorder,paddingHorizontal:space.base,paddingTop:space.base,paddingBottom:space.xs,gap:space.xs,
    shadowColor:'#142b22',shadowOpacity:0.04,shadowRadius:5,shadowOffset:{width:0,height:1},elevation:1},
  sectionCardHalf:{flexBasis:'48.5%',flexGrow:1},
  cardList:{},
  signoutWrap:{paddingTop:space.xs},
  heading:{...type.caption,color:growerTheme.muted,fontSize:12,lineHeight:18,letterSpacing:0.5,textTransform:'uppercase',marginBottom:space.xs},
  row:{minHeight:52,flexDirection:'row',alignItems:'center',gap:space.sm,
    borderTopWidth:1,borderColor:growerTheme.divider,paddingVertical:space.sm},rowLabel:{flex:1,minWidth:0,gap:2},rowText:{...type.body,color:growerTheme.text},
  rowSubtitle:{...type.caption,fontSize:13,lineHeight:19,color:growerTheme.muted},
  detail:{...type.caption,fontSize:13,lineHeight:19,color:growerTheme.primary,flexShrink:1,maxWidth:'48%'},arrow:{...type.button,color:growerTheme.primary,minWidth:12,textAlign:'right'},
  pressed:{backgroundColor:growerTheme.softHover},
});
