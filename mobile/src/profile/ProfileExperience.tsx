import AsyncStorage from '@react-native-async-storage/async-storage';
import { useIsFocused } from '@react-navigation/native';
import { useRouter } from 'expo-router';
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { Image, Keyboard, Platform, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { WalletCoin } from '../billing/WalletCoin';
import { coinsForPaise } from '../billing/domain';
import { billingCopy } from '../billing/copy';
import { reviewBillingCopy } from '../billing/review-copy';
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
import { AccountAvatar, EditProfileSheet } from './EditProfileSheet';

const localeTags = { en: 'en-IN', ta: 'ta-IN', hi: 'hi-IN' } as const;
const foil = { membership: require('../../assets/profile/subscription-foil.jpg'), muted: require('../../assets/profile/subscription-muted-foil.jpg') };
const tileArt = { business: require('../../assets/market/stitch_tomatoes.png'), security: require('../../assets/profile/security-mascot.png') };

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
  const plan=account?.membership;
  const planStatus=plan&&plan.status!=='none'?plan.status:null;
  const planEnd=plan?.expires&&Number.isFinite(Date.parse(plan.expires))?new Intl.DateTimeFormat(localeTags[locale],{dateStyle:'medium',timeZone:'UTC'}).format(new Date(plan.expires)):'';
  const membershipLine=planStatus?(planEnd?`${c[planStatus]} · ${planStatus==='expired'?c.ended:c.end} ${planEnd}`:`${c.membership} · ${c[planStatus]}`):c.none;
  const coins=account&&Number.isSafeInteger(account.wallet.availablePaise)&&account.wallet.availablePaise>=0
    ?`${new Intl.NumberFormat(localeTags[locale]).format(coinsForPaise(account.wallet.availablePaise))} ${reviewBillingCopy[locale].coins}`:billingCopy[locale].balanceMissing;
  const walletLine=account?.wallet.enabled?`${c.wallet} · ${coins}`:c.walletInactive;
  const mutedPlan=!!planStatus&&planStatus!=='active';
  const [heroWidth,setHeroWidth]=useState(0);
  const twoColumn=heroWidth>=(locale==='en'?336:locale==='hi'?368:460);
  const verificationValue=hasBusinessVerification?(businessReviewEnabled?c.businessShort:c.verifiedShort):c.notVerified;
  const verificationCaption=hasBusinessVerification&&businessReviewEnabled?identityReviewCopy[locale].businessSample:c.businessShort;
  const tile=(id:string,label:string,subtitle:string,art:'business'|'security',onPress:()=>void)=>
    <Pressable key={id} testID={id} accessibilityRole="button" accessibilityLanguage={locale} accessibilityLabel={label+', '+subtitle}
      onPress={onPress} style={({pressed})=>[styles.tile,pressed&&styles.tilePressed]}>
      <View style={[styles.tileArt,art==='security'&&styles.tileArtSoft]}>
        <Image source={art==='business'?tileArt.business:tileArt.security} accessible={false} aria-hidden
          resizeMode={art==='business'?'cover':'contain'} style={art==='business'?styles.tilePhoto:styles.tileMascot}/>
      </View>
      <View style={styles.tileText}>
        <Text numberOfLines={2} style={[styles.tileLabel,strong]}>{label}</Text>
        <Text numberOfLines={2} style={[styles.tileSubtitle,regular]}>{subtitle}</Text>
      </View>
    </Pressable>;
  return <View style={styles.root} testID="profile-experience">
    {!titleInParent&&<View style={styles.settingsHeader}>
      <Text testID="settings-heading" accessibilityRole="header" aria-level={1} style={[styles.screenTitle,strong]}>{rewardCopy[locale].profile}</Text>
    </View>}
    <View style={[styles.identityCard,twoColumn&&styles.identityCardRow]} testID="profile-identity"
      onLayout={event=>setHeroWidth(Math.round(event.nativeEvent.layout.width))}>
      <View style={[styles.identityMain,twoColumn&&styles.identityMainColumn]}>
        <View style={styles.avatarSlot} testID="profile-avatar">
          <AccountAvatar name={actualName} photo={journey.accountPhoto} locale={locale} large size={twoColumn?104:88}/>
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
        <View style={[styles.identityMeta,twoColumn?styles.identityMetaCentered:styles.identityMetaRow]}>
          <Text testID="profile-account-name" numberOfLines={2} style={[styles.name,strong,twoColumn&&styles.centerText]}>{actualName || c.guest}</Text>
          <Text testID="profile-phone" style={[styles.phone,regular,twoColumn&&styles.centerText]}>{phoneHint ? maskPhone(phoneHint) : c.unverifiedPhone}</Text>
        </View>
      </View>
      <View aria-hidden style={twoColumn?styles.heroDividerVertical:styles.heroDivider}/>
      <View style={[styles.statusColumn,twoColumn&&styles.statusColumnSide]}>
        <Pressable testID="profile-mode" accessibilityRole="button" accessibilityLanguage={locale}
          accessibilityLabel={c.tradingMode+', '+modeDetail} onPress={()=>open('mode')}
          style={({pressed})=>[styles.statusCell,pressed&&styles.pressed]}>
          <View style={styles.statusText}>
            <Text numberOfLines={1} style={[styles.statusValue,strong]}>{modeDetail}</Text>
            <Text style={[styles.statusCaption,regular]}>{c.tradingMode}</Text>
          </View>
          <View aria-hidden style={styles.chevron}/>
        </Pressable>
        <View aria-hidden style={styles.statusDivider}/>
        <Pressable testID="profile-verification-status" accessibilityRole="button" accessibilityLanguage={locale}
          accessibilityLabel={c.businessVerification+', '+businessStatus} onPress={()=>open('security','profile-verification-status')}
          style={({pressed})=>[styles.statusCell,pressed&&styles.pressed]}>
          <View style={styles.statusText}>
            <Text style={[styles.statusValue,strong]}>{verificationValue}</Text>
            <View style={styles.statusFoot}>
              <Text style={[styles.statusCaption,styles.statusCaptionFlex,regular]}>{verificationCaption}</Text>
              {hasBusinessVerification
                ?<View aria-hidden testID="profile-business-tick" style={[styles.verifiedBadge,businessReviewEnabled&&{backgroundColor:colors.secondary}]}><View style={styles.avatarTick}/></View>
                :<View style={styles.verifyChip}><Text style={[styles.verifyChipText,strong]}>{c.verifyShort}</Text></View>}
            </View>
          </View>
        </Pressable>
      </View>
    </View>
    <View style={styles.tiles}>
      <View testID="profile-business-summary" style={styles.tileSlot}>
        {tile('profile-business-summary-action',c.business,businesses?businesses.market+' · '+addressSummary(businesses.location.address):c.noBusiness,'business',()=>open('security','profile-business-summary-action'))}
      </View>
      <View style={styles.tileSlot}>
        {tile('profile-security',c.accountSecurity,marketReady?c.phoneVerified:c.phoneNotVerified,'security',()=>open('security'))}
      </View>
    </View>
    <View style={styles.primaryCard} testID="profile-primary-card">
      {error ? <View style={styles.benefitError}>{info(c.failure)}<SecondaryButton label={c.retry} onPress={()=>{setError(false);setAttempt(x=>x+1);}}/></View>
        : account ? <Pressable testID="profile-membership" accessibilityRole="button" accessibilityLanguage={locale}
            accessibilityLabel={[c.membershipAndWallet,membershipLine,walletLine,sampleBenefits?c.sampleBenefit:''].filter(Boolean).join(', ')}
            onPress={()=>open('membership')} style={({pressed})=>[styles.membershipCard,mutedPlan&&styles.membershipMuted,pressed&&styles.membershipPressed]}>
            <Image source={mutedPlan?foil.muted:foil.membership} resizeMode="cover" accessible={false} aria-hidden style={styles.membershipArt}/>
            <View testID="benefit-card" style={styles.membershipRow}>
              <WalletCoin size={40} testID="benefit-card-wallet-coin"/>
              <View aria-hidden style={styles.goldRule}/>
              <View testID="membership-face" style={styles.membershipText}>
                <Text style={[styles.membershipTitle,strong]}>{c.membershipAndWallet}</Text>
                <Text testID="membership-card-status" style={[styles.membershipLine,regular]}>{membershipLine}</Text>
                <Text testID="benefit-card-wallet-coins" style={[styles.membershipLine,regular]}>{walletLine}</Text>
              </View>
              <View aria-hidden style={[styles.chevron,styles.chevronLight]}/>
            </View>
          </Pressable>
        : <View testID="profile-benefit-skeleton" accessible accessibilityLabel={c.working} style={styles.benefitSkeleton}><View style={styles.skeletonCoin}/><View style={styles.skeletonLines}><View style={styles.skeletonTitle}/><View style={styles.skeletonCaption}/><View style={styles.skeletonCaption}/></View></View>}
    </View>
    {(journey.reward!=='none')&&<ProfileRewards locale={locale} reward={journey.reward==='used'?'used':'available'} />}
    {onPreviewReward&&<Pressable testID="profile-replay-gift" accessibilityRole="button" accessibilityLanguage={locale}
      onPress={onPreviewReward} style={({pressed})=>[styles.replay,pressed&&styles.pressed]}>
      <Text style={[styles.replayText,strong]}>{journey.reward==='none'?c.previewGift:c.replayGift}</Text>
      <Text aria-hidden style={styles.arrow}>›</Text>
    </Pressable>}
    <View style={[styles.cardsGrid, wide && styles.cardsGridWide]}>
      <View style={[styles.sectionCard, wide && styles.sectionCardHalf]}>{header(c.preferences)}
        <View style={styles.cardList}>
          {row(c.language,'language',languageDetail,true)}
          {row(c.notifications,'notifications')}
        </View>
      </View>
      <View style={[styles.sectionCard, wide && styles.sectionCardHalf]}>{header(c.support)}
        <View style={styles.cardList}>
          {row(c.permissions,'permissions',undefined,true)}
          {row(c.about,'about')}
        </View>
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
const shadow = Platform.select({
  web: { boxShadow: '0 6px 18px rgba(20,54,36,0.08)' },
  default: { shadowColor: colors.text, shadowOpacity: 0.08, shadowRadius: 12, shadowOffset: { width: 0, height: 4 }, elevation: 2 },
}) as object;

const styles=StyleSheet.create({
  root:{gap:space.base},settingsHeader:{gap:space.sm,flexDirection:'row',justifyContent:'space-between',alignItems:'center'},
  screenTitle:{...type.headline,fontSize:28,lineHeight:36,color:colors.text},
  identityCard:{backgroundColor:colors.surface,borderRadius:20,borderWidth:1,borderColor:colors.border,padding:space.base,gap:space.md,...shadow},
  identityCardRow:{flexDirection:'row',alignItems:'stretch',gap:space.base,paddingVertical:space.lg},
  identityMain:{flexDirection:'row',alignItems:'center',gap:space.base},
  identityMainColumn:{flex:1.05,minWidth:0,flexDirection:'column',justifyContent:'center',gap:space.sm},
  avatarSlot:{position:'relative',flexShrink:0,padding:3,borderRadius:999,borderWidth:2,borderColor:colors.action},
  editBadgeHit:{position:'absolute',right:-10,bottom:-10,width:48,height:48,borderRadius:24,alignItems:'center',justifyContent:'center'},
  editBadge:{width:34,height:34,borderRadius:17,backgroundColor:colors.action,borderWidth:3,borderColor:colors.surface,alignItems:'center',justifyContent:'center'},
  editBadgePressed:{backgroundColor:colors.actionPressed},
  editIcon:{width:15,height:15,tintColor:colors.onAction},editFocus:{outlineColor:colors.focus,outlineStyle:'solid',outlineWidth:2,outlineOffset:1},
  identityMeta:{minWidth:0,gap:2},identityMetaRow:{flex:1},identityMetaCentered:{alignItems:'center',alignSelf:'stretch'},
  name:{...type.headline,fontSize:20,lineHeight:26,color:colors.text},
  phone:{...type.caption,fontSize:14,lineHeight:20,color:colors.secondary,fontVariant:['tabular-nums']},
  centerText:{textAlign:'center'},
  heroDivider:{height:1,backgroundColor:colors.border},heroDividerVertical:{width:1,backgroundColor:colors.border},
  statusColumn:{gap:0},statusColumnSide:{flex:1,minWidth:0,justifyContent:'center'},
  statusCell:{minHeight:60,flexDirection:'row',alignItems:'center',gap:space.sm,paddingVertical:space.sm,paddingHorizontal:space.xs,borderRadius:radius.control},
  statusText:{flex:1,minWidth:0,gap:1},
  statusValue:{...type.headline,fontSize:18,lineHeight:24,color:colors.text},
  statusCaption:{...type.caption,fontSize:13,lineHeight:18,color:colors.secondary},statusCaptionFlex:{flex:1,minWidth:0},
  statusFoot:{flexDirection:'row',alignItems:'center',gap:space.sm,marginTop:2},
  statusDivider:{height:1,backgroundColor:colors.border,marginHorizontal:space.xs},
  verifyChip:{minHeight:32,minWidth:56,paddingHorizontal:space.md,borderRadius:radius.pill,backgroundColor:colors.action,alignItems:'center',justifyContent:'center',flexShrink:0},
  verifyChipText:{fontSize:14,lineHeight:20,color:colors.onAction},
  verifiedBadge:{width:28,height:28,borderRadius:14,backgroundColor:colors.primary,alignItems:'center',justifyContent:'center',flexShrink:0},
  avatarTick:{width:7,height:12,borderRightWidth:2,borderBottomWidth:2,borderColor:colors.onPrimary,transform:[{translateY:-1},{rotate:'45deg'}]},
  tiles:{flexDirection:'row',gap:space.md},tileSlot:{flex:1,minWidth:0},
  tile:{flex:1,backgroundColor:colors.surface,borderRadius:radius.panel,borderWidth:1,borderColor:colors.border,overflow:'hidden',...shadow},
  tilePressed:{backgroundColor:colors.primarySoft},
  tileArt:{height:96,backgroundColor:colors.primarySoft,alignItems:'center',justifyContent:'center',overflow:'hidden'},
  tileArtSoft:{backgroundColor:colors.pendingSurface},
  tilePhoto:{width:'100%',height:'100%'},tileMascot:{width:92,height:92},
  tileText:{paddingHorizontal:space.md,paddingTop:space.sm,paddingBottom:space.md,gap:2,minHeight:70},
  tileLabel:{...type.body,fontSize:15,lineHeight:21,color:colors.text},
  tileSubtitle:{...type.caption,fontSize:12,lineHeight:17,color:colors.secondary},
  primaryCard:{gap:space.sm},
  membershipCard:{minHeight:96,borderRadius:radius.panel,borderWidth:1.5,borderColor:colors.membershipRim,backgroundColor:colors.membershipBase,overflow:'hidden',justifyContent:'center'},
  membershipMuted:{borderColor:colors.expiredRim,backgroundColor:colors.expiredBase},membershipPressed:{opacity:.92},
  membershipArt:{...StyleSheet.absoluteFillObject,width:'100%',height:'100%'},
  membershipRow:{flexDirection:'row',alignItems:'center',gap:space.md,paddingHorizontal:space.base,paddingVertical:space.base},
  goldRule:{width:1,alignSelf:'stretch',backgroundColor:'#F4D88F66'},
  membershipText:{flex:1,minWidth:0,gap:2},
  membershipTitle:{...type.headline,fontSize:18,lineHeight:24,color:'#FFFCF0'},
  membershipLine:{...type.caption,fontSize:13,lineHeight:19,color:'#EDF5CC'},
  benefitError:{gap:space.sm,padding:space.base,borderRadius:radius.panel,borderWidth:1,borderColor:colors.border,backgroundColor:colors.surface},
  benefitSkeleton:{minHeight:96,borderRadius:radius.panel,backgroundColor:colors.primarySoft,padding:space.base,gap:space.md,flexDirection:'row',alignItems:'center'},
  skeletonCoin:{width:40,height:40,borderRadius:20,backgroundColor:colors.border},skeletonLines:{flex:1,gap:space.sm},
  skeletonTitle:{height:18,width:'60%',borderRadius:6,backgroundColor:colors.border},skeletonCaption:{height:12,width:'80%',borderRadius:6,backgroundColor:colors.border},
  replay:{minHeight:48,flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:space.sm,paddingHorizontal:space.md,borderRadius:12,backgroundColor:colors.surface,borderColor:colors.border,borderWidth:1},
  replayText:{...type.body,color:colors.primary,flexShrink:1},body:{...type.body,color:colors.secondary},
  cardsGrid:{gap:space.base},
  cardsGridWide:{flexDirection:'row',flexWrap:'wrap',alignItems:'stretch'},
  sectionCard:{gap:space.sm},
  sectionCardHalf:{flexBasis:'48.5%',flexGrow:1},
  cardList:{backgroundColor:colors.surface,borderRadius:radius.panel,borderWidth:1,borderColor:colors.border,paddingHorizontal:space.md},
  signoutWrap:{paddingTop:space.xs},signout:{minHeight:56,borderWidth:1,borderColor:colors.danger,borderRadius:radius.pill,justifyContent:'center',alignItems:'center',paddingHorizontal:space.md,paddingVertical:space.sm},
  signoutPressed:{backgroundColor:colors.dangerSoft},signoutText:{...type.button,color:colors.danger,textAlign:'center'},
  heading:{...type.headline,color:colors.text,fontSize:19,lineHeight:26},
  row:{minHeight:52,flexDirection:'row',alignItems:'center',gap:space.sm,
    borderTopWidth:1,borderColor:colors.border,paddingVertical:space.sm},rowFirst:{borderTopWidth:0},verification:{minHeight:64,paddingHorizontal:space.md,borderWidth:1,borderTopWidth:1,borderRadius:radius.control,borderColor:colors.border,backgroundColor:colors.surface},
  chevron:{height:8,width:8,borderTopWidth:1.5,borderRightWidth:1.5,borderColor:colors.primary,transform:[{rotate:'45deg'}],marginRight:3,flexShrink:0},chevronLight:{borderColor:'#FFFCF0'},
  rowLabel:{flex:1,minWidth:0,gap:2},rowText:{...type.body,fontSize:15,lineHeight:21,color:colors.text},
  rowSubtitle:{...type.caption,fontSize:13,lineHeight:19,color:colors.secondary},
  detail:{...type.caption,fontSize:14,lineHeight:20,color:colors.secondary,flexShrink:1,maxWidth:'48%'},arrow:{...type.button,color:colors.primary,minWidth:12,textAlign:'right'},
  pressed:{backgroundColor:colors.primarySoft},
});
