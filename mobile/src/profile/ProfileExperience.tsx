import { type ThemeColors, colors, radius, space, type } from '../ui/tokens';
import { ThemedText as Text, useTheme, appearanceColor, useThemedStyles } from '../ui/theme';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useIsFocused } from '@react-navigation/native';
import { useRouter } from 'expo-router';
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { Image, Keyboard, Platform, Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import { getBillingConfig, type WalletBalance } from '../billing/domain';
import { billingLocale } from '../billing/copy';
import { entitlements } from '../billing/entitlements';
import { useEntitlementNow } from '../billing/useEntitlementNow';
import { BillingFlow, clearBillingReviewController, makeBillingController } from '../billing/BillingFlow';
import { checkoutCopy } from '../billing/checkout-copy';
import { clearReviewLedger, getReviewLedger, mergeReviewLedger, subscribeReviewLedger } from '../billing/review-ledger';
import { useAuthDraft } from '../auth/state';
import { maskPhone } from '../auth/format';
import { useMarketJourney } from '../market/state';
import { languageFonts, languages, onboardingCopy } from '../onboarding/copy';
import { useOnboardingPreferences } from '../onboarding/preferences';
import { rewardCopy } from '../rewards/reward-copy';
import { otherWorkspace } from '../market/role-business';
import { roleStatusLabel } from '../setup/role-business-copy';
import { RoleChecks } from './RoleChecks';
import { businessReviewEnabled } from '../setup/business-verification';
import { identityReviewEnabled } from '../setup/identity-verification';
import { BusinessDetailsEditor } from '../setup/BusinessDetailsEditor';
import { Enter } from '../ui/Enter';
import { SettingsItem, SettingsItemGroup } from '../ui/SettingsItem';
import { narrowWidth } from '../ui/useNarrow';
import { previewBenefitsService, type Benefits } from './benefits';
import { AccountSecuritySheet, type AccountSection } from './AccountSecuritySheet';
import { AccountActionDialog } from './AccountActionDialog';
import { MembershipWalletSheet, type PassesTarget } from './FinancialSheets';
import { PassWalletSection } from './PassWalletSection';
import { SettingsSheets, settingsPanels, type SettingsPanel } from './SettingsSheets';
import { helpCopy } from './help-copy';
import { Crown } from './MembershipBanner';
import { AppBottomSheet } from '../ui/AppBottomSheet';
import { profileCopy } from './copy';
import { appearanceCopy, settingsCopy } from './settings-copy';
import Constants from 'expo-constants';
import { AccountAvatar, EditProfileSheet } from './EditProfileSheet';

const tileArt = { business: require('../../assets/market/stitch_tomatoes.png'), security: require('../../assets/profile/aadhaar-shield.png'), fields: require('../../assets/onboarding-fresh/layers/harvest-base.webp') };

const unchainKey='swabhimaan.voucher.unchained.v1';
type Panel = 'edit'|'business'|'membership'|'security'|'signout'|'legal'|SettingsPanel;
export function ProfileExperience({fixture,onVerify,onOverlayChange,openAccountOnEntry=false,onPreviewReward,onBackStateChange,titleInParent=false,celebrateVoucher=false,onVoucherCelebrated}: {
  /** Set after the gift flies into Profile: the voucher's chains break once more even if seen before. */
  celebrateVoucher?:boolean;onVoucherCelebrated?:()=>void;
  fixture?:string;onVerify:()=>void;onOverlayChange:(open:boolean)=>void;openAccountOnEntry?:boolean;onPreviewReward?:()=>void;onBackStateChange?:(depth:number,back:()=>boolean)=>void;titleInParent?:boolean;
}) {
  const { colors, preference, textSize } = useTheme();
  const router=useRouter();
  const routeFocused=useIsFocused();
  const identityNavigation=useRef(false);
  useEffect(()=>{if(!routeFocused)identityNavigation.current=false;},[routeFocused]);
  const {locale,role,activeMode,setLocale,setRole}=useOnboardingPreferences();
  const styles=useThemedStyles(createBaseStyles, locale);
  const {phoneHint,marketReady,signOut}=useAuthDraft();
  const {journey,dispatch}=useMarketJourney();
  const c=profileCopy[locale], h=helpCopy[locale], s=settingsCopy[locale], fonts=languageFonts(locale,Platform.OS==='web'), strong={fontFamily:fonts.strong}, regular={fontFamily:fonts.regular};
  const [billing,setBilling]=useState<'pricing'|'recharge'|null>(null);
  const billingController=useMemo(()=>makeBillingController(role),[role]);
  const [panel,setPanel]=useState<Panel|null>(openAccountOnEntry?'security':null);
  const [photoFirst,setPhotoFirst]=useState(false);
  const [accountSection,setAccountSection]=useState<AccountSection>('details');
  const triggerRef=useRef<string|null>(null);
  const [walletTarget,setWalletTarget]=useState<PassesTarget>('overview');
  const accountFocus=useRef<'profile-business-action'|undefined>(undefined);
  useEffect(()=>{onOverlayChange(!!panel);return ()=>onOverlayChange(false);},[panel,onOverlayChange]);
  const [editFocused,setEditFocused]=useState(false);
  const [signoutFocused,setSignoutFocused]=useState(false);
  const getScopedLedger=useCallback(()=>getReviewLedger(role),[role]);
  const ledger=useSyncExternalStore(subscribeReviewLedger,getScopedLedger,getScopedLedger);
  const [baseAccount,setAccount]=useState<Benefits|null>(null),[error,setError]=useState(false),[attempt,setAttempt]=useState(0);
  const account=baseAccount?mergeReviewLedger(baseAccount,ledger):null;
  const [prefs,setPrefs]=useState({trading:true,deals:true,renewals:true,optional:false});
  const latestPrefs=useRef(prefs),savedPrefs=useRef(prefs);
  const [prefError,setPrefError]=useState(false);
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
      latestPrefs.current=next;savedPrefs.current=next;
      setPrefs(next);
    }).catch(() => {});
    return () => {live=false;};
  }, []);
  const updates = useRef(Promise.resolve());
  function updatePreference(key:keyof typeof prefs,value:boolean) {
    edited.current=true;
    const next={...latestPrefs.current,[key]:value};
    latestPrefs.current=next;
    setPrefs(next);setPrefError(false);
    updates.current=updates.current.then(()=>AsyncStorage.setItem(preferencesKey,JSON.stringify(next))).then(()=>{savedPrefs.current=next;},()=>{
      // A newer tap has its own write; only the latest failure puts the switch back.
      if(latestPrefs.current!==next)return;
      latestPrefs.current=savedPrefs.current;
      setPrefs(savedPrefs.current);setPrefError(true);
    });
  }

  const service=useMemo(()=>previewBenefitsService(fixture),[fixture]);
  useEffect(()=>{let active = true; void service.read().then(value=>{if(active){setAccount(value);setError(false);}},()=>{if(active)setError(true);});return()=>{active=false;};},[service,attempt]);
  const actualName=journey.accountName || journey.businessProfile?.name || '';
  const businesses=journey.businessProfile;
  const open=(value:Panel,source?:string,section:AccountSection='details')=>{setPhotoFirst(false);setAccountSection(section);setPrefError(false);triggerRef.current=source??'profile-'+value;Keyboard.dismiss();accountFocus.current=undefined;setPanel(value);};
  const returnToAccount=(id:typeof accountFocus.current)=>{Keyboard.dismiss();accountFocus.current=id;setPanel('security');};
  const close=()=>{
    Keyboard.dismiss();
    const trigger=panel;
    const source=triggerRef.current??'profile-'+trigger;
    triggerRef.current=null;
    setPanel(null);
    if(Platform.OS==='web' && trigger) requestAnimationFrame(()=>{
      if(matchMedia('(pointer:fine)').matches) document.querySelector<HTMLElement>('[data-testid="'+source+'"]')?.focus({preventScroll:true});
    });
  };
  const billingBack=useRef<(()=>void)|null>(null);
  const leaveBusiness=()=>{if(businesses)returnToAccount('profile-business-action');else close();};
  const businessBack=useRef<(()=>boolean)|null>(null);
  const [businessDepth,setBusinessDepth]=useState(0);
  const updateBusinessBack=useCallback((depth:number,back:()=>boolean)=>{businessBack.current=back;setBusinessDepth(depth);},[]);
  const updateBillingBack=useCallback((back:()=>void)=>{billingBack.current=back;},[]);
  useLayoutEffect(()=>{
    if(!onBackStateChange)return;
    const depth=(panel?1:0)+(panel==='business'?1+businessDepth:0)+(billing?1:0);
    onBackStateChange(depth,()=>{
      if(billing){billingBack.current?.();return true;}
      if(panel==='business'){if(businessDepth>0&&businessBack.current?.())return true;leaveBusiness();return true;}
      if(panel){close();return true;}
      return false;
    });
  });
  const sampleBenefits=Boolean((fixture||ledger.transactions.length)&&account&&(account.membership.status!=='none'||account.wallet.enabled||account.transactions.length));
  const header=(text:string)=> <Text accessibilityRole="header" aria-level={2} style={[styles.heading,strong]}>{text}</Text>;
  const updatesOn=Object.values(prefs).filter(Boolean).length;
  const identityConfirmed=journey.aadhaarIdentityConfirmed===true;
  const verifyIdentity=()=>{if(identityNavigation.current)return;identityNavigation.current=true;dispatch({type:'beginIdentityVerification',flow:'combined'});router.push('/setup/aadhaar');};
  const hasBusinessVerification=journey.businessVerified;
  const languageDetail=languages.find(item=>item.id===locale)?.label;
  const modeDetail=onboardingCopy[locale].roleLabels[role];
  const {width}=useWindowDimensions();
  const wide=width>=768,narrow=width<narrowWidth;
  const settingsPanel=panel&&(settingsPanels as readonly string[]).includes(panel)?panel as SettingsPanel:null;
  const walletBalance:WalletBalance=error?{state:'unavailable'}:!account?{state:'loading'}:
    account.wallet.enabled||getBillingConfig().source==='development'
      ?Number.isSafeInteger(account.wallet.availablePaise)&&account.wallet.availablePaise>=0
        ?{state:'confirmed',balancePaise:account.wallet.availablePaise}:{state:'unavailable'}
      :{state:'notEnabled'};
  const now=useEntitlementNow(account?.membership.expires);
  const decision=entitlements({now,membership:account?.membership,pass:journey.reward,wallet:walletBalance,
    verified:hasBusinessVerification&&identityConfirmed});
  // The voucher's chains break once, the first time Profile shows it free, and again right after the gift.
  const [unchainSeen,setUnchainSeen]=useState<boolean|null>(null);
  useEffect(()=>{let live=true;void AsyncStorage.getItem(unchainKey).then(v=>{if(live)setUnchainSeen(v==='1');},()=>{if(live)setUnchainSeen(true);});return()=>{live=false;};},[]);
  const voucherFree=decision.pass==='ready'||decision.pass==='saved';
  const unchain=routeFocused&&!journey.showReward&&voucherFree&&(celebrateVoucher||unchainSeen===false);
  const unchained=useCallback(()=>{setUnchainSeen(true);void AsyncStorage.setItem(unchainKey,'1').catch(()=>{});onVoucherCelebrated?.();},[onVoucherCelebrated]);
  const openWallet=(target:PassesTarget)=>{setWalletTarget(target);open('membership',target==='overview'?'profile-passes':'profile-'+target);};
  // One Verify covers both checks and always opens the next unfinished one.
  const allVerified=hasBusinessVerification&&identityConfirmed;
  const sampleChecks=businessReviewEnabled||identityReviewEnabled;
  const verificationValue=!allVerified?c.notVerified:sampleChecks?c.verifyBoth:c.verifiedShort;
  const checksDone=Number(hasBusinessVerification)+Number(identityConfirmed),k=checkoutCopy[locale];
  const verifyLabel=checksDone===1?k.continueVerify:c.verifyShort;
  const verificationCaption=allVerified?(sampleChecks?c.sampleChecks:c.verifyBoth)
    :checksDone===1?k.step(new Intl.NumberFormat(billingLocale[locale]).format(1))+' · '+k.left(hasBusinessVerification?c.aadhaarShort:c.businessShort):c.verifyBoth;
  // With both roles the card says whose check it is talking about.
  const verificationOf=role==='both'?onboardingCopy[locale].roleLabels[activeMode]+': ':'';
  const verifyNext=()=>{
    if(allVerified)open('security','profile-verification-status','details');
    else if(hasBusinessVerification)verifyIdentity();
    else onVerify();
  };
  const tile=(id:string,label:string,subtitle:string,art:'business'|'security',onPress:()=>void)=>
    <Pressable key={id} testID={id} accessibilityRole="button" accessibilityLanguage={locale} accessibilityLabel={label+', '+subtitle}
      onPress={onPress} style={({pressed})=>[styles.tile,pressed&&styles.tilePressed]}>
      <View style={[styles.tileArt,narrow&&styles.tileArtNarrow]}>
        <Image source={art==='business'?tileArt.business:tileArt.security} accessible={false} aria-hidden
          resizeMode={art==='business'?'cover':'contain'} style={art==='business'?styles.tilePhoto:[styles.tileMascot,narrow&&styles.tileMascotNarrow]}/>
      </View>
      <View style={[styles.tileText,narrow&&styles.tileTextNarrow]}>
        <Text style={[styles.tileLabel,narrow&&styles.tileLabelNarrow,strong]}>{label}</Text>
        <Text style={[styles.tileSubtitle,regular]}>{subtitle}</Text>
      </View>
    </Pressable>;
  return <View style={styles.root} testID="profile-experience">
    {!titleInParent&&<View style={styles.settingsHeader}>
      <Text testID="settings-heading" accessibilityRole="header" aria-level={1} style={[styles.screenTitle,strong]}>{rewardCopy[locale].profile}</Text>
    </View>}
    <View style={styles.identityCard} testID="profile-identity">
      <View style={styles.identityMain}>
        <View style={styles.avatarSlot} testID="profile-avatar">
          <Pressable testID="profile-photo" accessibilityRole="button" accessibilityLanguage={locale}
            accessibilityLabel={journey.accountPhoto?c.changePhoto:c.addPhoto} onPress={()=>{open('edit','profile-photo');setPhotoFirst(true);}}
            style={({pressed})=>pressed&&styles.avatarPressed}>
            <AccountAvatar name={actualName} photo={journey.accountPhoto} locale={locale} large size={narrow?64:88}/>
          </Pressable>
          <Pressable accessibilityRole="button" accessibilityLabel={c.edit} accessibilityLanguage={locale}
            testID="profile-edit" onPress={()=>open('edit')} onFocus={event=>{
              const target=event.target as unknown as HTMLElement;
              setEditFocused(Platform.OS!=='web'||!!target?.matches?.(':focus-visible'));
            }} onBlur={()=>setEditFocused(false)}
            style={[styles.editBadgeHit, editFocused&&styles.editFocus]}>
            {({pressed})=><View style={[styles.editBadge,pressed&&styles.editBadgePressed]}>
              <Image source={require('../../assets/profile/edit-pencil.png')} accessible={false} aria-hidden style={styles.editIcon}/>
            </View>}
          </Pressable>
        </View>
        <View style={styles.identityMeta}>
          <Text testID="profile-account-name" numberOfLines={2} style={[styles.name,strong]}>{actualName || c.guest}</Text>
          {decision.active&&<View testID="profile-member-chip" style={styles.memberChip}><Crown size={14}/><Text style={[styles.memberChipText,strong]}>{h.memberChip}</Text></View>}
          <Text testID="profile-phone" style={[styles.phone,regular]}>{phoneHint ? maskPhone(phoneHint) : c.unverifiedPhone}</Text>
        </View>
      </View>
      <View aria-hidden style={styles.heroDivider}/>
      <View style={styles.statusColumn}>
        <Pressable testID="profile-mode" accessibilityRole="button" accessibilityLanguage={locale}
          accessibilityLabel={c.tradingMode+', '+modeDetail} onPress={()=>open('mode')}
          style={({pressed})=>[styles.statusCell,pressed&&styles.pressed]}>
          <View style={styles.statusText}>
            <Text style={[styles.statusValue,strong]}>{modeDetail}</Text>
            <Text style={[styles.statusCaption,regular]}>{c.tradingMode}</Text>
          </View>
          <View aria-hidden style={styles.chevron}/>
        </Pressable>
        <View aria-hidden style={styles.statusDivider}/>
        <Pressable testID="profile-verification-status" accessibilityRole="button" accessibilityLanguage={locale}
          accessibilityLabel={(allVerified?'':verifyLabel+', ')+verificationOf+verificationValue+', '+verificationCaption} onPress={verifyNext}
          style={({pressed})=>[styles.statusCell,pressed&&styles.pressed]}>
          <View style={styles.statusText}>
            <Text style={[styles.statusValue,strong,locale==='ta'&&styles.statusValueLong]}>{verificationOf+verificationValue}</Text>
            <Text style={[styles.statusCaption,regular]}>{verificationCaption}</Text>
          </View>
          {allVerified
            ?<View aria-hidden testID="profile-business-tick" style={[styles.verifiedBadge,sampleChecks&&{backgroundColor:colors.secondary}]}><View style={styles.avatarTick}/></View>
            :<View style={styles.verifyChip}><Text style={[styles.verifyChipText,strong]}>{verifyLabel}</Text></View>}
        </Pressable>
      </View>
      {role==='both'&&<RoleChecks locale={locale} businesses={journey.businesses} active={activeMode}/>}
    </View>
    {/* Two ways into the account drawers. They show status only: Verify stays on the card above. */}
    <Enter step={0} style={styles.tiles}>
      <View testID="profile-business-summary" style={styles.tileSlot}>
        {tile('profile-business-summary-action',c.business,businesses?businesses.market+' · '+roleStatusLabel(locale,journey.businessStatus):c.noBusiness,'business',()=>open(businesses?'security':'business','profile-business-summary-action','business'))}
      </View>
      <View style={styles.tileSlot}>
        {tile('profile-security',h.identityTile,(!identityConfirmed?c.notVerified:identityReviewEnabled?roleStatusLabel(locale,'verified'):c.verifiedShort)+' · '+c.mobileNumber,'security',()=>open('security','profile-security','all'))}
      </View>
    </Enter>
    <PassWalletSection locale={locale} account={account} error={error} decision={decision} sample={sampleBenefits}
      onRetry={()=>{setError(false);setAttempt(x=>x+1);}} onOpen={openWallet} onPlans={()=>setBilling('pricing')} onVerify={verifyNext}
      onRecharge={()=>setBilling('recharge')} unchain={unchain} onUnchained={unchained}/>
    {onPreviewReward&&<Pressable testID="profile-replay-gift" accessibilityRole="button" accessibilityLanguage={locale}
      onPress={onPreviewReward} style={({pressed})=>[styles.replay,pressed&&styles.pressed]}>
      <Text style={[styles.replayText,strong]}>{journey.reward==='none'?c.previewGift:c.replayGift}</Text>
      <Text aria-hidden style={styles.arrow}>›</Text>
    </Pressable>}
    <Enter step={2} style={[styles.cardsGrid, wide && styles.cardsGridWide]}>
      <View style={[styles.sectionCard, wide && styles.sectionCardHalf]}>{header(c.preferences)}
        <SettingsItemGroup>
          <SettingsItem testID="profile-language" locale={locale} icon="globe" title={c.language} description={languageDetail} onPress={()=>open('language')}/>
          <SettingsItem testID="profile-appearance" locale={locale} icon="sliders" title={appearanceCopy[locale].title}
            description={`${appearanceCopy[locale].themes[preference]} · ${appearanceCopy[locale].sizes[textSize]}`} onPress={()=>open('appearance')}/>
          <SettingsItem testID="profile-notifications" locale={locale} icon="bell" title={c.notifications}
            description={s.updatesOn.replace('{on}',String(updatesOn)).replace('{all}',String(Object.keys(prefs).length))} onPress={()=>open('notifications')}/>
        </SettingsItemGroup>
      </View>
      <View style={[styles.sectionCard, wide && styles.sectionCardHalf]}>{header(h.helpGroup)}
        <SettingsItemGroup>
          <SettingsItem testID="profile-faq" locale={locale} icon="info" title={h.faq} description={h.faqSummary} onPress={()=>open('faq')}/>
          <SettingsItem testID="profile-contact" locale={locale} icon="phone" title={h.contact} description={h.contactSummary} onPress={()=>open('contact')}/>
          <SettingsItem testID="profile-about" locale={locale} icon="file-text" title={h.aboutLegal} description={h.aboutLegalSummary} onPress={()=>open('legal')}/>
        </SettingsItemGroup>
      </View>
    </Enter>
    <View style={styles.signoutWrap} testID="profile-account-actions">
      <Pressable testID="profile-signout" accessibilityRole="button" accessibilityLabel={c.signout}
        accessibilityLanguage={locale} onPress={()=>open('signout')}
        onFocus={event=>setSignoutFocused(Platform.OS!=='web'||!!(event.target as unknown as HTMLElement)?.matches?.(':focus-visible'))}
        onBlur={()=>setSignoutFocused(false)}
        style={({pressed})=>[styles.signout,pressed&&styles.signoutPressed,signoutFocused&&styles.editFocus]}>
        <Text style={[styles.signoutText,strong]}>{c.signout}</Text>
      </Pressable>
    </View>
    {panel==='edit'&&<EditProfileSheet locale={locale} photoFirst={photoFirst} accountName={actualName} accountPhoto={journey.accountPhoto}
      onSave={(name,photo)=>dispatch({type:'editAccount',name,photo})} onClose={close}/>}
    {panel==='business' && <BusinessDetailsEditor locale={locale} workspace={activeMode} initial={businesses}
      shared={role==='both'&&(journey.sharedBusiness||journey.businesses[otherWorkspace(activeMode)].status!=='verified')?journey.sharedBusiness===true:undefined} profile onBackStateChange={updateBusinessBack} onClose={leaveBusiness}
      onSave={(profile,share)=>{dispatch({type:'saveBusiness',profile,share});returnToAccount('profile-business-action');}}/>}
    {!billing && panel==='membership' && <MembershipWalletSheet locale={locale} target={walletTarget} scope={role}
      account={account} decision={decision} pass={journey.reward} passUsedAt={journey.rewardUsedAt} sample={sampleBenefits} error={error}
      onPricing={()=>setBilling('pricing')} onRecharge={()=>setBilling('recharge')}
      onRetry={()=>{setError(false);setAttempt(x=>x+1);}} onClose={close}/>}
    {billing&&<BillingFlow locale={locale} scope={role} entry={billing} controller={billingController}
      activeMonthly={decision.active} verified={allVerified} pass={journey.reward} onBackRequest={updateBillingBack}
      onEntitlementSaved={()=>{setPanel(null);}} onClose={()=>setBilling(null)} wallet={walletBalance}/>}
    {routeFocused && panel==='security' && !journey.showReward && <AccountSecuritySheet locale={locale} phoneHint={phoneHint} phoneVerified={marketReady} onClose={close}
      business={businesses} businessVerified={hasBusinessVerification} onEditBusiness={()=>setPanel('business')}
      identityConfirmed={identityConfirmed} restoreFocus={accountFocus.current} section={accountSection}/>}
    {settingsPanel&&<SettingsSheets key={settingsPanel} panel={settingsPanel} locale={locale} role={role}
      onSelectLanguage={setLocale} onSelectMode={setRole} preferenceError={prefError}
      preferences={prefs} onPreference={updatePreference} onClose={close}/>}
    {panel==='legal'&&<AppBottomSheet locale={locale} title={h.aboutLegal} closeLabel={c.closeSheet} onClose={close} slide>
      <View testID="profile-panel-legal" style={styles.legalList}><SettingsItemGroup>
        <SettingsItem testID="profile-terms" locale={locale} icon="file-text" title={h.terms} description={h.termsSummary} onPress={()=>open('terms','profile-about')}/>
        <SettingsItem testID="profile-privacy" locale={locale} icon="shield" title={h.privacy} description={h.privacySummary} onPress={()=>open('privacy','profile-about')}/>
        <SettingsItem testID="profile-permissions" locale={locale} icon="sliders" title={c.permissions} description={s.permissionsSummary} onPress={()=>open('permissions','profile-about')}/>
        <SettingsItem testID="profile-about-app" locale={locale} icon="info" title={c.about} description={`${s.version} ${Constants.expoConfig?.version??s.unknown}`} onPress={()=>open('about','profile-about')}/>
      </SettingsItemGroup></View>
    </AppBottomSheet>}
    {panel==='signout' && <AccountActionDialog locale={locale} onClose={close}
      onConfirm={()=>{Keyboard.dismiss();setPanel(null);void AsyncStorage.removeItem(unchainKey).catch(()=>{});dispatch({type:'reset'});clearReviewLedger();clearBillingReviewController();signOut();router.dismissTo('/');}}/>}
  </View>;
}
const shadow = Platform.select({
  web: { boxShadow: '0 6px 18px rgba(20,54,36,0.08)' },
  default: { shadowColor: colors.text, shadowOpacity: 0.08, shadowRadius: 12, shadowOffset: { width: 0, height: 4 }, elevation: 2 },
}) as object;

const createBaseStyles=(colors: ThemeColors) => StyleSheet.create({
  root:{gap:space.base},settingsHeader:{gap:space.sm,flexDirection:'row',justifyContent:'space-between',alignItems:'center'},
  screenTitle:{...type.headline,fontSize:28,lineHeight:36,color:colors.text},
  identityCard:{backgroundColor:colors.surface,borderRadius:20,borderWidth:1,borderColor:colors.border,padding:space.base,gap:space.md,...shadow},
  identityMain:{flexDirection:'row',alignItems:'center',gap:space.base},
  avatarSlot:{position:'relative',flexShrink:0,padding:3,borderRadius:999,borderWidth:2,borderColor:colors.action},
  avatarPressed:{opacity:.86},
  editBadgeHit:{position:'absolute',right:-10,bottom:-10,width:48,height:48,borderRadius:24,alignItems:'center',justifyContent:'center'},
  editBadge:{width:34,height:34,borderRadius:17,backgroundColor:colors.action,borderWidth:3,borderColor:colors.surface,alignItems:'center',justifyContent:'center'},
  editBadgePressed:{backgroundColor:colors.actionPressed},
  editIcon:{width:15,height:15,tintColor:colors.onAction},editFocus:{outlineColor:colors.focus,outlineStyle:'solid',outlineWidth:2,outlineOffset:1},
  identityMeta:{flex:1,minWidth:0,gap:2},
  name:{...type.headline,fontSize:20,lineHeight:26,color:colors.text},
  phone:{...type.caption,fontSize:14,lineHeight:20,color:colors.secondary,fontVariant:['tabular-nums']},
  heroDivider:{height:1,backgroundColor:colors.border},
  statusColumn:{gap:0,marginVertical:-space.sm},
  statusCell:{minHeight:60,flexDirection:'row',alignItems:'center',gap:space.sm,paddingVertical:space.sm,paddingHorizontal:space.xs,borderRadius:radius.control},
  statusText:{flex:1,minWidth:0,gap:1},
  statusValue:{...type.headline,fontSize:17,lineHeight:24,color:colors.text},
  statusValueLong:{fontSize:14.5,lineHeight:22},
  statusCaption:{...type.caption,fontSize:13,lineHeight:18,color:colors.secondary},
  statusDivider:{height:1,backgroundColor:colors.border,marginHorizontal:space.xs},
  verifyChip:{minHeight:40,minWidth:72,maxWidth:'50%',paddingHorizontal:space.md,paddingVertical:space.xs,borderRadius:radius.pill,backgroundColor:colors.action,alignItems:'center',justifyContent:'center',flexShrink:0},
  verifyChipText:{fontSize:14,lineHeight:20,color:colors.onAction},
  verifiedBadge:{width:28,height:28,borderRadius:14,backgroundColor:colors.primary,alignItems:'center',justifyContent:'center',flexShrink:0},
  avatarTick:{width:7,height:12,borderRightWidth:2,borderBottomWidth:2,borderColor:colors.onPrimary,transform:[{translateY:-1},{rotate:'45deg'}]},
  tiles:{flexDirection:'row',gap:space.md},tileSlot:{flex:1,minWidth:0},
  tile:{flex:1,backgroundColor:colors.surface,borderRadius:radius.panel,borderWidth:1,borderColor:colors.border,overflow:'hidden',...shadow},
  tilePressed:{backgroundColor:colors.primarySoft},
  tileArt:{height:96,backgroundColor:colors.primarySoft,alignItems:'center',justifyContent:'center',overflow:'hidden'},
  tileArtNarrow:{height:76},tileMascotNarrow:{width:72,height:72},tileTextNarrow:{paddingHorizontal:10,minHeight:0},tileLabelNarrow:{fontSize:13.5,lineHeight:20},
  tileFields:{...StyleSheet.absoluteFillObject,width:'100%',height:'100%'},
  tilePhoto:{width:'100%',height:'100%'},tileMascot:{width:92,height:92},
  tileText:{paddingHorizontal:space.md,paddingTop:space.sm,paddingBottom:space.md,gap:2,minHeight:70},
  tileLabel:{...type.body,fontSize:15,lineHeight:21,color:colors.text},
  tileSubtitle:{...type.caption,fontSize:12,lineHeight:17,color:colors.secondary},
  memberChip:{alignSelf:'flex-start',flexDirection:'row',alignItems:'center',gap:6,marginTop:4,paddingHorizontal:10,paddingVertical:3,borderRadius:radius.pill,backgroundColor:colors.membershipBase},
  memberChipText:{fontSize:12,lineHeight:17,color:'#F3D488'},legalList:{paddingBottom:space.sm},
  replay:{minHeight:48,flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:space.sm,paddingHorizontal:space.md,borderRadius:12,backgroundColor:colors.surface,borderColor:colors.border,borderWidth:1},
  replayText:{...type.body,color:colors.primary,flexShrink:1},body:{...type.body,color:colors.secondary},
  cardsGrid:{gap:space.base},
  cardsGridWide:{flexDirection:'row',flexWrap:'wrap',alignItems:'stretch'},
  sectionCard:{gap:space.sm},
  sectionCardHalf:{flexBasis:'48.5%',flexGrow:1},
  signoutWrap:{paddingTop:space.xs},signout:{minHeight:56,borderWidth:1,borderColor:colors.danger,borderRadius:radius.pill,justifyContent:'center',alignItems:'center',paddingHorizontal:space.md,paddingVertical:space.sm},
  signoutPressed:{backgroundColor:colors.dangerSoft},signoutText:{...type.button,color:colors.danger,textAlign:'center'},
  heading:{...type.headline,color:colors.text,fontSize:19,lineHeight:26},
  chevron:{height:8,width:8,borderTopWidth:1.5,borderRightWidth:1.5,borderColor:colors.primary,transform:[{rotate:'45deg'}],marginRight:3,flexShrink:0},chevronLight:{borderColor:appearanceColor(colors, '#FFFCF0', 'text')},
  arrow:{...type.button,color:colors.primary,minWidth:12,textAlign:'right'},
  pressed:{backgroundColor:colors.primarySoft},
});
