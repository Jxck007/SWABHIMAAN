import AsyncStorage from '@react-native-async-storage/async-storage';
import { useRouter } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Image, Keyboard, Platform, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { BillingFlow, makeBillingController } from '../billing/BillingFlow';
import { useAuthDraft } from '../auth/state';
import { maskPhone } from '../auth/format';
import { useMarketJourney } from '../market/state';
import { languageFonts, languages, onboardingCopy, type Locale } from '../onboarding/copy';
import { useOnboardingPreferences } from '../onboarding/preferences';
import { ProfileRewards } from '../rewards/ProfileRewards';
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
  const [query,setQuery]=useState('');
  const searchRef=useRef<TextInput>(null);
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
  const words=query.normalize('NFKC').toLocaleLowerCase(locale).trim().split(/\s+/).filter(Boolean);
  const match=(...terms:string[])=>{
    const haystack=terms.join(' ').normalize('NFKC').toLocaleLowerCase(locale);
    return words.every(word=>haystack.includes(word));
  };
  const languageDetail=languages.find(item=>item.id===locale)?.label;
  const modeDetail=onboardingCopy[locale].roleLabels[role];
  const matches={
    account:match(labels.manage,c.account,labels.accountSubtitle,c.security,c.mobileNumber,c.business,c.address,c.verifyBusiness,'OTP','GST'),
    language:match(c.language,languageDetail??''),
    mode:match(c.mode,modeDetail),
    notifications:match(c.notifications,c.trading,c.deals,c.renewals,c.optional),
    permissions:match(c.permissions,labels.location,labels.photos,labels.notificationPermission),
    about:match(c.about,c.support,labels.mapCredits,labels.licenses,labels.version),
    signout:match(c.signout),
    membership:match(labels.manage,c.subscription,c.membership,c.subscriptionDetails,c.renewal,labels.subscriptionSubtitle),
    wallet:match(labels.manage,c.wallet,c.walletDetails,c.balance,c.recharge,labels.walletSubtitle),
  };
  const settingsPanel=panel==='language'||panel==='mode'||panel==='notifications'||panel==='permissions'||panel==='about'?panel:null;
  return <View style={styles.root} testID="profile-experience">
    <View style={styles.settingsHeader}>
      <Text testID="settings-heading" accessibilityRole="header" style={[styles.screenTitle,strong]}>{labels.title}</Text>
      <View style={styles.search}>
        <View aria-hidden pointerEvents="none" style={styles.searchIcon}>
          <View style={styles.searchLens}/><View style={styles.searchHandle}/>
        </View>
        <TextInput ref={searchRef} testID="settings-search" value={query} onChangeText={setQuery}
          accessibilityLabel={labels.search} accessibilityLanguage={locale} placeholder={labels.search}
          placeholderTextColor={colors.secondary} autoCorrect={false} autoCapitalize="none" returnKeyType="search"
          maxLength={80} onSubmitEditing={()=>Keyboard.dismiss()} style={[styles.searchInput,regular]}/>
        {!!query&&<Pressable testID="settings-search-clear" accessibilityRole="button" accessibilityLabel={labels.clearSearch}
          onPress={()=>{setQuery('');searchRef.current?.focus();}} style={({pressed})=>[styles.searchClear,pressed&&styles.pressed]}>
          <Text aria-hidden style={styles.clearGlyph}>×</Text>
        </Pressable>}
      </View>
    </View>
    <View style={styles.identity} testID="profile-identity">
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
    {journey.reward!=='none'&&<ProfileRewards locale={locale} reward={journey.reward} />}
    {(matches.account||matches.membership||matches.wallet)&&<View style={styles.section} testID="profile-manage">
      {header(labels.manage)}
      <View>
        {matches.account&&<Row label={c.account} subtitle={labels.accountSubtitle} onPress={()=>open('security')} testID="profile-security" locale={locale}/>}
        {matches.membership&&<Row label={c.subscription} subtitle={labels.subscriptionSubtitle} onPress={()=>open('membership')} testID="profile-membership" locale={locale}/>}
        {matches.wallet&&<Row label={c.wallet} subtitle={labels.walletSubtitle} onPress={()=>open('wallet')} testID="profile-wallet" locale={locale}/>}
      </View>
    </View>}
    {(matches.language||matches.mode||matches.notifications)&&<View style={styles.section}>{header(c.preferences)}
      {matches.language&&row(c.language,'language',languageDetail)}
      {matches.mode&&row(c.mode,'mode',modeDetail)}{matches.notifications&&row(c.notifications,'notifications')}
    </View>}
    {matches.permissions&&<View style={styles.section}>{header(c.privacy)}{row(c.permissions,'permissions')}</View>}
    {matches.about&&<View style={styles.section}>{header(c.support)}{row(c.about,'about')}</View>}
    {matches.signout&&<View style={styles.section} testID="profile-account-actions">
      <SecondaryButton testID="profile-signout" label={c.signout} labelFontFamily={strong.fontFamily}
        accessibilityLanguage={locale} onPress={()=>open('signout')}/>
    </View>}
    {!Object.values(matches).some(Boolean)&&<Text accessibilityLiveRegion="polite" style={[styles.body,regular]}>{labels.noResults}</Text>}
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
      onVerify={onVerify} restoreFocus={accountFocus.current}/>}
    {settingsPanel&&<SettingsSheets key={settingsPanel} panel={settingsPanel} locale={locale} role={role}
      onSelectLanguage={value=>{setLocale(value);close();}} onSelectMode={value=>{setRole(value);close();}}
      preferences={prefs} onPreference={updatePreference} onClose={close}/>}
    {panel==='signout' && <AccountActionDialog locale={locale} onClose={close}
      onConfirm={()=>{Keyboard.dismiss();setPanel(null);dispatch({type:'reset'});signOut();router.dismissTo('/');}}/>}
  </View>;
}
const styles=StyleSheet.create({
  root:{gap:space.lg},settingsHeader:{gap:space.sm},
  screenTitle:{...type.button,fontSize:22,lineHeight:30,color:colors.text},identity:{flexDirection:'row',alignItems:'flex-start',gap:space.md},avatar:{width:56,height:56,borderRadius:28,flexShrink:0,
    alignItems:'center',justifyContent:'center',backgroundColor:colors.primarySoft,borderWidth:1,borderColor:colors.border},
  initials:{...type.headline,color:colors.primary},name:{...type.headline,fontSize:22,lineHeight:30,color:colors.text,flexShrink:1},
  phone:{...type.caption,fontSize:14,lineHeight:21,color:colors.secondary},
  identityMeta:{flex:1,minWidth:0,gap:space.xs},
  editIconButton:{width:48,height:48,flexShrink:0,borderRadius:24,alignItems:'center',justifyContent:'center'},
  editIcon:{width:22,height:22,tintColor:colors.primary},editFocus:{outlineColor:colors.focus,outlineStyle:'solid',outlineWidth:2,outlineOffset:1},
  search:{flexDirection:'row',alignItems:'center',minHeight:50,borderWidth:1,borderColor:colors.border,borderRadius:12,backgroundColor:colors.surface},
  searchInput:{...type.body,flex:1,minWidth:0,minHeight:48,paddingLeft:space.sm,paddingRight:space.md,color:colors.text},
  searchIcon:{marginLeft:space.md,width:20,height:20,position:'relative'},
  searchLens:{position:'absolute',top:2,left:2,width:12,height:12,borderRadius:6,borderWidth:1.7,borderColor:colors.secondary},
  searchHandle:{position:'absolute',top:13,left:12,width:7,height:2,borderRadius:1,backgroundColor:colors.secondary,transform:[{rotate:'45deg'}]},
  searchClear:{width:44,height:44,borderRadius:22,alignItems:'center',justifyContent:'center'},
  clearGlyph:{fontSize:23,lineHeight:25,color:colors.primary},
  primaryCard:{gap:space.sm},body:{...type.body,color:colors.secondary},
  avatarBadge:{position:'absolute',right:-1,bottom:-1,width:18,height:18,borderRadius:9,borderWidth:2,borderColor:colors.canvas,backgroundColor:colors.primary,alignItems:'center',justifyContent:'center'},
  avatarTick:{width:5,height:8,borderRightWidth:1.5,borderBottomWidth:1.5,borderColor:colors.onPrimary,transform:[{translateY:-.5},{rotate:'45deg'}]},
  section:{gap:space.sm,borderTopWidth:1,borderColor:colors.border,paddingTop:space.md},
  heading:{...type.button,color:colors.text,fontSize:18,lineHeight:26},row:{minHeight:52,flexDirection:'row',alignItems:'center',gap:space.sm,
    borderBottomWidth:1,borderColor:colors.border,paddingVertical:space.sm},rowLabel:{flex:1,minWidth:0,gap:2},rowText:{...type.body,color:colors.text},
  rowSubtitle:{...type.caption,fontSize:14,lineHeight:21,color:colors.secondary},
  detail:{...type.caption,fontSize:14,lineHeight:21,color:colors.secondary,flexShrink:1,maxWidth:'48%'},arrow:{...type.button,color:colors.primary,minWidth:12,textAlign:'right'},
  pressed:{backgroundColor:colors.primarySoft},
});
