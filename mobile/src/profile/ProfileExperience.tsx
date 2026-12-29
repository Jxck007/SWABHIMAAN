import AsyncStorage from '@react-native-async-storage/async-storage';
import { useIsFocused } from '@react-navigation/native';
import { useRouter } from 'expo-router';
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { Image, Keyboard, Platform, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { WalletCoin } from '../billing/WalletCoin';
import { BillingFlow, clearBillingReviewController, makeBillingController } from '../billing/BillingFlow';
import { clearReviewLedger, getReviewLedger, mergeReviewLedger, subscribeReviewLedger } from '../billing/review-ledger';
import { useAuthDraft } from '../auth/state';
import { maskPhone } from '../auth/format';
import { addressSummary } from '../setup/address';
import { useMarketJourney } from '../market/state';
import { languageFonts, languages, onboardingCopy, type Locale } from '../onboarding/copy';
import { useOnboardingPreferences } from '../onboarding/preferences';
import { ProfileRewards } from '../rewards/ProfileRewards';
import { rewardCopy } from '../rewards/reward-copy';
import { businessReviewEnabled } from '../setup/business-verification';
import { identityReviewCopy } from '../setup/identity-review-copy';
import { BusinessDetailsEditor } from '../setup/BusinessDetailsEditor';
import { SecondaryButton } from '../ui/SecondaryButton';
import { colors, radius, space, type } from '../ui/tokens';
import { previewBenefitsService, type Benefits } from './benefits';
import { AccountSecuritySheet } from './AccountSecuritySheet';
import { AccountActionDialog } from './AccountActionDialog';
import { SubscriptionManagementSheet, WalletManagementSheet } from './FinancialSheets';
import { SettingsSheets, type SettingsPanel } from './SettingsSheets';
import { profileCopy } from './copy';
import { settingsCopy } from './settings-copy';
import { BenefitCard } from './BenefitCard';
import { AccountAvatar, EditProfileSheet } from './EditProfileSheet';

type Panel = 'edit'|'business'|'membership'|'wallet'|'security'|'signout'|SettingsPanel;
function Row({label, subtitle, detail, onPress, chosen, first=false, verification=false, coin=false, testID, locale}: {label:string;subtitle?:string;detail?:string;onPress:()=>void;chosen?:boolean;first?:boolean;verification?:boolean;coin?:boolean;testID?:string;locale?:Locale}) {
  const [focused,setFocused]=useState(false);
  return <Pressable testID={testID} accessibilityRole={chosen === undefined ? 'button' : 'radio'}
    accessibilityLanguage={locale} accessibilityState={chosen === undefined ? undefined : {checked:chosen}}
    onPress={onPress} onFocus={e=>setFocused(Platform.OS!=='web'||!!(e.target as unknown as HTMLElement)?.matches?.(':focus-visible'))} onBlur={()=>setFocused(false)} style={({pressed})=>[styles.row,first&&styles.rowFirst,verification&&styles.verification, (pressed||chosen)&&styles.pressed,focused&&styles.editFocus]}>
    {coin&&<WalletCoin size={32} testID="wallet-coin-settings"/>}
    <View style={styles.rowLabel}>
      <Text style={[styles.rowText,locale&&{fontFamily:languageFonts(locale).strong}]}>{label}</Text>
      {!!subtitle&&<Text style={[styles.rowSubtitle,locale&&{fontFamily:languageFonts(locale).regular}]}>{subtitle}</Text>}
    </View>
    {!!detail && <Text style={[styles.detail,locale&&{fontFamily:languageFonts(locale).regular}]}>{detail}</Text>}
    {chosen === undefined ? <View aria-hidden style={styles.chevron}/> : <Text importantForAccessibility="no" aria-hidden style={styles.arrow}>{chosen ? '✓' : ''}</Text>}
  </Pressable>;
}

export function ProfileExperience({fixture,onVerify,onOverlayChange,openAccountOnEntry=false,onPreviewReward,onBackStateChange,titleInParent=false}: {
  fixture?:string;onVerify:()=>void;onOverlayChange:(open:boolean)=>void;openAccountOnEntry?:boolean;onPreviewReward?:()=>void;onBackStateChange?:(depth:number,back:()=>boolean)=>void;titleInParent?:boolean;
}) {
  const router=useRouter();
  const routeFocused=useIsFocused();
  const identityNavigation=useRef(false);
  useEffect(()=>{if(!routeFocused)identityNavigation.current=false;},[routeFocused]);
  const {locale,role,setLocale,setRole}=useOnboardingPreferences();
  const {phoneHint,marketReady,signOut}=useAuthDraft();
  const {journey,dispatch}=useMarketJourney();
  const c=profileCopy[locale], strong={fontFamily:languageFonts(locale).strong}, regular={fontFamily:languageFonts(locale).regular};
  const labels=settingsCopy[locale];
  const [billing,setBilling]=useState<'pricing'|'recharge'|null>(null);
  const billingController=useMemo(()=>makeBillingController(role),[role]);
  const [panel,setPanel]=useState<Panel|null>(openAccountOnEntry?'security':null);
  const triggerRef=useRef<string|null>(null);
  const walletFromMembership=useRef(false);
  const accountFocus=useRef<'profile-business-action'|undefined>(undefined);
  useEffect(()=>{onOverlayChange(!!panel);return ()=>onOverlayChange(false);},[panel,onOverlayChange]);
  const [editFocused,setEditFocused]=useState(false);
  const [signoutFocused,setSignoutFocused]=useState(false);
  const getScopedLedger=useCallback(()=>getReviewLedger(role),[role]);
  const ledger=useSyncExternalStore(subscribeReviewLedger,getScopedLedger,getScopedLedger);
  const [baseAccount,setAccount]=useState<Benefits|null>(null),[error,setError]=useState(false),[attempt,setAttempt]=useState(0);
  const account=baseAccount?mergeReviewLedger(baseAccount,ledger):null;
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
  const businesses=journey.businessProfile;
  const open=(value:Panel,source?:string)=>{walletFromMembership.current=false;triggerRef.current=source??'profile-'+value;Keyboard.dismiss();accountFocus.current=undefined;setPanel(value);};
  const returnToAccount=(id:typeof accountFocus.current)=>{Keyboard.dismiss();accountFocus.current=id;setPanel('security');};
  const close=()=>{
    Keyboard.dismiss();
    if(panel==='wallet'&&walletFromMembership.current){walletFromMembership.current=false;setPanel('membership');return;}
    const trigger=panel;
    const source=triggerRef.current??'profile-'+trigger;
    triggerRef.current=null;
    setPanel(null);
    if(Platform.OS==='web' && trigger) requestAnimationFrame(()=>{
      if(matchMedia('(pointer:fine)').matches) document.querySelector<HTMLElement>('[data-testid="'+source+'"]')?.focus({preventScroll:true});
    });
  };
  const billingBack=useRef<(()=>void)|null>(null);
  const businessBack=useRef<(()=>boolean)|null>(null);
  const [businessDepth,setBusinessDepth]=useState(0);
  const updateBusinessBack=useCallback((depth:number,back:()=>boolean)=>{businessBack.current=back;setBusinessDepth(depth);},[]);
  const updateBillingBack=useCallback((back:()=>void)=>{billingBack.current=back;},[]);
  useLayoutEffect(()=>{
    if(!onBackStateChange)return;
    const depth=(panel?1:0)+(panel==='business'?1+businessDepth:0)+(billing?1:0);
    onBackStateChange(depth,()=>{
      if(billing){billingBack.current?.();return true;}
      if(panel==='business'){if(businessDepth>0&&businessBack.current?.())return true;returnToAccount('profile-business-action');return true;}
      if(panel){close();return true;}
      return false;
    });
  });
  const sampleBenefits=Boolean((fixture||ledger.transactions.length)&&account&&(account.membership.status!=='none'||account.wallet.enabled||account.transactions.length));
  const row=(label:string,p:Panel,detail?:string,first=false)=> <Row label={label} detail={detail} first={first} onPress={()=>open(p)} testID={'profile-'+p} locale={locale}/>;
  const header=(text:string)=> <Text accessibilityRole="header" aria-level={2} style={[styles.heading,strong]}>{text}</Text>;
  const info=(text:string)=> <Text style={[styles.body,regular]}>{text}</Text>;
  const hasBusinessVerification=journey.businessVerified;
  const businessStatus=hasBusinessVerification?(businessReviewEnabled?identityReviewCopy[locale].businessSample:c.businessVerified):c.verifyBusiness;
  const languageDetail=languages.find(item=>item.id===locale)?.label;
  const modeDetail=onboardingCopy[locale].roleLabels[role];
  const {width}=useWindowDimensions();
  const wide=width>=768;
  const settingsPanel=panel==='language'||panel==='mode'||panel==='notifications'||panel==='permissions'||panel==='about'?panel:null;
  return <View style={styles.root} testID="profile-experience">
    {!titleInParent&&<View style={styles.settingsHeader}>
      <Text testID="settings-heading" accessibilityRole="header" aria-level={1} style={[styles.screenTitle,strong]}>{rewardCopy[locale].profile}</Text>
    </View>}
    <View style={styles.identityCard} testID="profile-identity">
      <View style={styles.identityTop}>
      <View style={styles.avatarSlot} testID="profile-avatar" aria-hidden>
        <AccountAvatar name={actualName} photo={journey.accountPhoto} locale={locale}/>
        {hasBusinessVerification&&<View aria-hidden testID="profile-business-tick" style={[styles.avatarBadge,businessReviewEnabled&&{backgroundColor:colors.secondary}]}>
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
      <Row label={c.businessVerification} detail={hasBusinessVerification?businessStatus:c.verifyShort} first verification onPress={()=>open('security','profile-verification-status')} testID="profile-verification-status" locale={locale}/>
    </View>
    <View style={styles.primaryCard} testID="profile-primary-card">
      {error ? <>{info(c.failure)}<SecondaryButton label={c.retry} onPress={()=>{setError(false);setAttempt(x=>x+1);}}/></>
        : account ? <BenefitCard locale={locale} account={account} sample={sampleBenefits}/>
        : <View testID="profile-benefit-skeleton" accessible accessibilityLabel={c.working} style={styles.benefitSkeleton}><View style={styles.skeletonBrand}/><View style={styles.skeletonTitle}/><View style={styles.skeletonCaption}/><View style={styles.skeletonFooter}/></View>}
    </View>
    {(journey.reward!=='none')&&<ProfileRewards locale={locale} reward={journey.reward==='used'?'used':'available'} />}
    {onPreviewReward&&<Pressable testID="profile-replay-gift" accessibilityRole="button" accessibilityLanguage={locale}
      onPress={onPreviewReward} style={({pressed})=>[styles.replay,pressed&&styles.pressed]}>
      <Text style={[styles.replayText,strong]}>{journey.reward==='none'?c.previewGift:c.replayGift}</Text>
      <Text aria-hidden style={styles.arrow}>›</Text>
    </Pressable>}
    <View style={[styles.cardsGrid, wide && styles.cardsGridWide]}>
      <View style={[styles.sectionCard, wide && styles.sectionCardHalf]} testID="profile-manage">
        {header(labels.manage)}
        <View style={styles.cardList}>
        <View testID="profile-business-summary">
          <Row first label={c.business} subtitle={businesses?businesses.market+' · '+addressSummary(businesses.location.address):undefined} onPress={()=>open('security','profile-business-summary-action')} testID="profile-business-summary-action" locale={locale}/>
        </View>
          <Row label={c.accountSecurity} onPress={()=>open('security')} testID="profile-security" locale={locale}/>
          <Row label={c.membershipAndWallet} onPress={()=>open('membership')} testID="profile-membership" locale={locale}/>
        </View>
      </View>
      <View style={[styles.sectionCard, wide && styles.sectionCardHalf]}>{header(c.preferences)}
        <View style={styles.cardList}>
          {row(c.language,'language',languageDetail,true)}
          {row(c.mode,'mode',modeDetail)}
          {row(c.notifications,'notifications')}
        </View>
      </View>
      <View style={[styles.sectionCard, wide && styles.sectionCardHalf]}>{header(c.privacy)}
        <View style={styles.cardList}>{row(c.permissions,'permissions',undefined,true)}</View>
      </View>
      <View style={[styles.sectionCard, wide && styles.sectionCardHalf]}>{header(c.support)}
        <View style={styles.cardList}>{row(c.about,'about',undefined,true)}</View>
      </View>
    </View>
    <View style={styles.signoutWrap} testID="profile-account-actions">
      <Pressable testID="profile-signout" accessibilityRole="button" accessibilityLabel={c.signout}
        accessibilityLanguage={locale} onPress={()=>open('signout')}
        onFocus={event=>setSignoutFocused(Platform.OS!=='web'||!!(event.target as unknown as HTMLElement)?.matches?.(':focus-visible'))}
        onBlur={()=>setSignoutFocused(false)}
        style={({pressed})=>[styles.signout,pressed&&styles.signoutPressed,signoutFocused&&styles.editFocus]}>
        <Text style={[styles.signoutText,strong]}>{c.signout}</Text>
      </Pressable>
    </View>
    {panel==='edit'&&<EditProfileSheet locale={locale} accountName={actualName} accountPhoto={journey.accountPhoto}
      onSave={(name,photo)=>{dispatch({type:'editAccount',name,photo});close();}} onClose={close}/>}
    {panel==='business' && <BusinessDetailsEditor locale={locale} role={role} initial={businesses} profile onBackStateChange={updateBusinessBack} onClose={()=>returnToAccount('profile-business-action')}
      onSave={profile=>{dispatch({type:'saveBusiness',profile});returnToAccount('profile-business-action');}}/>}
    {!billing && panel==='membership' && <SubscriptionManagementSheet locale={locale} scope={role} account={account} sample={sampleBenefits} error={error} onPricing={()=>setBilling('pricing')}
      onRetry={()=>{setError(false);setAttempt(x=>x+1);}} onWallet={()=>{walletFromMembership.current=true;setPanel('wallet');}} onClose={close}/>}
    {!billing && panel==='wallet' && <WalletManagementSheet locale={locale} scope={role} account={account} sample={sampleBenefits} error={error} onPricing={()=>setBilling('recharge')}
      onRetry={()=>{setError(false);setAttempt(x=>x+1);}} onClose={close}/>}
    {billing&&<BillingFlow locale={locale} scope={role} entry={billing} controller={billingController}
      activeMonthly={account?.membership.status==='active'} onBackRequest={updateBillingBack} onEntitlementSaved={kind=>setPanel(kind==='monthly'?'membership':'wallet')} onClose={()=>setBilling(null)}
      wallet={error?{state:'unavailable'}:!account?{state:'loading'}:account.wallet.enabled
        ?Number.isSafeInteger(account.wallet.availablePaise)&&account.wallet.availablePaise>=0
          ?{state:'confirmed',balancePaise:account.wallet.availablePaise}:{state:'unavailable'}
        :{state:'notEnabled'}}/>}
    {routeFocused && panel==='security' && <AccountSecuritySheet locale={locale} phoneHint={phoneHint} phoneVerified={marketReady} onClose={close}
      business={businesses} businessVerified={hasBusinessVerification} onEditBusiness={()=>setPanel('business')}
      onVerify={onVerify} identityConfirmed={journey.aadhaarIdentityConfirmed===true}
      onVerifyIdentity={()=>{if(identityNavigation.current)return;identityNavigation.current=true;router.push('/setup/aadhaar');}} restoreFocus={accountFocus.current}/>}
    {settingsPanel&&<SettingsSheets key={settingsPanel} panel={settingsPanel} locale={locale} role={role}
      onSelectLanguage={value=>{setLocale(value);close();}} onSelectMode={value=>{setRole(value);close();}}
      preferences={prefs} onPreference={updatePreference} onClose={close}/>}
    {panel==='signout' && <AccountActionDialog locale={locale} onClose={close}
      onConfirm={()=>{Keyboard.dismiss();setPanel(null);dispatch({type:'reset'});clearReviewLedger();clearBillingReviewController();signOut();router.dismissTo('/');}}/>}
  </View>;
}
const growerTheme = {
  bg: colors.canvas,
  card: colors.surface,
  cardBorder: colors.border,
  divider: colors.border,
  primary: colors.primary,
  pillBg: colors.primarySoft,
  text: colors.text,
  muted: colors.secondary,
  softHover: colors.primarySoft,
} as const;

const styles=StyleSheet.create({
  root:{gap:space.md},settingsHeader:{gap:space.sm,flexDirection:'row',justifyContent:'space-between',alignItems:'center'},
  screenTitle:{...type.headline,fontSize:24,lineHeight:32,color:growerTheme.text},
  identityCard:{gap:space.md},
  identityTop:{flexDirection:'row',alignItems:'center',gap:space.md,minHeight:56},
  avatarSlot:{width:56,height:56,flexShrink:0,position:'relative'},
  name:{...type.headline,fontSize:17,lineHeight:24,color:growerTheme.text,flexShrink:1},
  phone:{...type.caption,fontSize:14,lineHeight:21,color:growerTheme.muted},
  identityMeta:{flex:1,minWidth:0,gap:2},
  editIconButton:{width:48,height:48,flexShrink:0,borderRadius:24,backgroundColor:growerTheme.softHover,alignItems:'center',justifyContent:'center'},
  editIcon:{width:20,height:20,tintColor:growerTheme.primary},editFocus:{outlineColor:colors.focus,outlineStyle:'solid',outlineWidth:2,outlineOffset:1},
  primaryCard:{gap:space.sm},benefitSkeleton:{height:190,borderRadius:radius.panel,backgroundColor:colors.primarySoft,padding:space.base,gap:space.md},skeletonBrand:{height:12,width:106,borderRadius:6,backgroundColor:colors.border},skeletonTitle:{height:28,width:'65%',borderRadius:8,backgroundColor:colors.border},skeletonCaption:{height:14,width:'80%',borderRadius:6,backgroundColor:colors.border},skeletonFooter:{marginTop:'auto',height:1,width:'100%',backgroundColor:colors.border},replay:{minHeight:48,flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:space.sm,paddingHorizontal:space.md,borderRadius:12,backgroundColor:colors.surface,borderColor:colors.border,borderWidth:1},
  replayText:{...type.body,color:colors.primary,flexShrink:1},body:{...type.body,color:growerTheme.muted},
  avatarBadge:{position:'absolute',right:-1,bottom:-1,width:18,height:18,borderRadius:9,borderWidth:2,borderColor:growerTheme.card,backgroundColor:growerTheme.primary,alignItems:'center',justifyContent:'center'},
  avatarTick:{width:5,height:8,borderRightWidth:1.5,borderBottomWidth:1.5,borderColor:colors.onPrimary,transform:[{translateY:-.5},{rotate:'45deg'}]},
  cardsGrid:{gap:space.md},
  cardsGridWide:{flexDirection:'row',flexWrap:'wrap',alignItems:'stretch'},
  sectionCard:{gap:space.sm},
  sectionCardHalf:{flexBasis:'48.5%',flexGrow:1},
  cardList:{backgroundColor:growerTheme.card,borderRadius:radius.panel,borderWidth:1,borderColor:growerTheme.cardBorder,paddingHorizontal:space.md},
  signoutWrap:{paddingTop:space.xs},signout:{minHeight:56,borderWidth:1,borderColor:colors.danger,borderRadius:12,justifyContent:'center',alignItems:'center',paddingHorizontal:space.md,paddingVertical:space.sm},
  signoutPressed:{backgroundColor:colors.dangerSoft},signoutText:{...type.button,color:colors.danger,textAlign:'center'},
  heading:{...type.headline,color:growerTheme.text,fontSize:17,lineHeight:24},
  row:{minHeight:48,flexDirection:'row',alignItems:'center',gap:space.sm,
    borderTopWidth:1,borderColor:growerTheme.divider,paddingVertical:space.sm},rowFirst:{borderTopWidth:0},verification:{minHeight:64,paddingHorizontal:space.md,borderWidth:1,borderTopWidth:1,borderRadius:radius.control,borderColor:colors.border,backgroundColor:colors.surface},chevron:{height:8,width:8,borderTopWidth:1.5,borderRightWidth:1.5,borderColor:colors.primary,transform:[{rotate:'45deg'}],marginRight:3},rowLabel:{flex:1,minWidth:0,gap:2},rowText:{...type.body,fontSize:14,lineHeight:20,color:growerTheme.text},
  rowSubtitle:{...type.caption,fontSize:13,lineHeight:19,color:growerTheme.muted},
  detail:{...type.caption,fontSize:13,lineHeight:19,color:growerTheme.primary,flexShrink:1,maxWidth:'48%'},arrow:{...type.button,color:growerTheme.primary,minWidth:12,textAlign:'right'},
  pressed:{backgroundColor:growerTheme.softHover},
});
