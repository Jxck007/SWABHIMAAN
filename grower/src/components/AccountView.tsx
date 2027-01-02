import { useGrowerLocale } from '../locale';
import { useEffect, useRef, useState } from 'react';
import { ArrowLeftRight, Check, ChevronRight, Clock, Pencil, Receipt, Shield, X } from 'lucide-react';
import voucherEn from '../assets/images/voucher-en.webp';
import { RoleBadge } from './RoleBadge';
import voucherTa from '../../../mobile/assets/rewards/voucher-ta.webp';
import voucherHi from '../../../mobile/assets/rewards/voucher-hi.webp';
import type { FarmProfile, OrderRecord, UserRole } from '../types';

interface AccountViewProps {
  profile: FarmProfile;
  role: UserRole;
  orders: OrderRecord[];
  totalVolumeKg: number;
  totalDealValue: number;
  onToggleRole: (role: UserRole) => void;
  onUpdateProfile: (patch: Partial<FarmProfile>) => void;
  onResetDemoData: () => void;
  onShowToast: (message: string) => void;
  subscribed?: boolean;
  freeBidUsed?: boolean;
  onSubscribe?: () => void;
}

type Panel='edit'|'security'|'membership'|'wallet'|'language'|'mode'|'notifications'|'permissions'|'about'|'signout';
const choices={en:'English',ta:'தமிழ்',hi:'हिन्दी'} as const;
const initialPrefs={trading:true,deals:true,renewals:true};
const prefsKey='swabhimaan.grower.notificationPreferences.v1';
function readPrefs(){try {const data=JSON.parse(localStorage.getItem(prefsKey)??'{}');return {trading:typeof data.trading==='boolean'?data.trading:true,deals:typeof data.deals==='boolean'?data.deals:true,renewals:typeof data.renewals==='boolean'?data.renewals:true};} catch {return initialPrefs;}}
function maskPhone(phone:string){const digits=phone.replace(/\D/g,'');return digits.length>=4?`+91 ••• ••• ${digits.slice(-4)}`:null;}
const focus='focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus';
const card='bg-surface-container-lowest rounded-2xl border border-outline-variant p-4 min-w-0';
const icon=`w-12 h-12 shrink-0 rounded-full flex items-center justify-center text-primary bg-primary-fixed hover:bg-surface-container-high transition-colors duration-150 ${focus}`;
const action=`w-full min-h-14 px-4 py-3 rounded-xl bg-primary text-on-primary font-semibold text-[15px] disabled:opacity-50 active:scale-[0.99] transition-[background-color,transform,opacity] duration-150 ${focus}`;
const secondary=`w-full min-h-14 px-4 py-3 rounded-xl bg-surface-container-lowest border border-outline text-primary font-semibold text-[15px] active:scale-[0.99] transition-[background-color,border-color,transform] duration-150 ${focus}`;
const field=`w-full min-w-0 min-h-12 px-3 py-2 rounded-xl border border-outline bg-surface-container-lowest text-[16px] text-on-surface ${focus}`;
const Row=({label,detail,onClick}:{label:string;detail?:string;onClick:()=>void})=><button type="button" className={`w-full min-h-12 flex items-center gap-2 py-2 border-t border-outline-variant text-left hover:bg-background transition-colors duration-150 ${focus}`} onClick={onClick}><span className="flex-1 min-w-0 break-words">{label}</span>{detail&&<span className="text-[13px] text-on-surface-variant text-right max-w-[40%] break-words">{detail}</span>}<ChevronRight aria-hidden className="w-4 h-4 shrink-0 text-primary"/></button>;
const Group=({label,children}:{label:string;children:React.ReactNode})=><section className="bg-surface-container-lowest rounded-2xl border border-outline-variant p-3 min-w-0"><h2 className="font-semibold text-[14px] text-on-surface-variant mb-1">{label}</h2>{children}</section>;

export function AccountView({profile,role,onToggleRole,onUpdateProfile,onResetDemoData,onShowToast,subscribed=false,freeBidUsed=false}:AccountViewProps){
  const {t,locale,changeLocale}=useGrowerLocale();
  const [panel,setPanel]=useState<Panel|null>(null);
  const [draftLanguage,setDraftLanguage]=useState(locale);
  const [draftMode,setDraftMode]=useState(role);
  const [name,setName]=useState(profile.farmName);
  const [editingBusiness,setEditingBusiness]=useState(false);
  const businessFields=['farmName','location','acreage','storageCapacity'] as const;
  const saved=()=>({farmName:profile.farmName,location:profile.location,acreage:profile.acreage,storageCapacity:profile.storageCapacity});
  const [draft,setDraft]=useState(saved);
  const [prefs,setPrefs]=useState(readPrefs);
  const dialog=useRef<HTMLElement>(null);
  const opener=useRef<HTMLElement|null>(null);
  const close=()=>{setPanel(null);requestAnimationFrame(()=>opener.current?.focus({preventScroll:true}));};
  const open=(next:Panel)=>{opener.current=document.activeElement as HTMLElement;setName(profile.farmName);setDraft(saved());setEditingBusiness(false);setDraftLanguage(locale);setDraftMode(role);setPanel(next);};
  useEffect(()=>{
    if(!panel)return;
    dialog.current?.querySelector<HTMLElement>(panel==='signout'?'[data-dialog-safe]':'[data-dialog-close]')?.focus({preventScroll:true});
    const keyboard=(event:KeyboardEvent)=>{
      if(event.key==='Escape'){event.preventDefault();setPanel(null);requestAnimationFrame(()=>opener.current?.focus({preventScroll:true}));}
      if(event.key==='Tab'){
        const controls=Array.from(dialog.current?.querySelectorAll<HTMLElement>('button:not([disabled]),input:not([disabled]),a[href]')??[]);
        if(!controls.length)return;
        if(event.shiftKey&&document.activeElement===controls[0]){event.preventDefault();controls.at(-1)?.focus();}
        else if(!event.shiftKey&&document.activeElement===controls.at(-1)){event.preventDefault();controls[0]?.focus();}
      }
    };
    window.addEventListener('keydown',keyboard);
    return ()=>window.removeEventListener('keydown',keyboard);
  },[panel]);
  useEffect(()=>{try{localStorage.setItem(prefsKey,JSON.stringify(prefs));}catch{/* local preference remains in memory */}},[prefs]);
  const updatePref=(key:keyof typeof prefs,value:boolean)=>setPrefs(previous=>({...previous,[key]:value}));
  const initials=profile.farmName.trim().split(/\s+/).slice(0,2).map(word=>Array.from(word)[0]).join('').toUpperCase()||'·';
  const title={edit:t('Edit profile','சுயவிவரத்தைத் திருத்து','प्रोफ़ाइल बदलें'),security:t('Account','கணக்கு','खाता'),membership:t('Membership & wallet','உறுப்பினர் மற்றும் பணப்பை','सदस्यता और वॉलेट'),wallet:t('Wallet','பணப்பை','वॉलेट'),language:t('Language','மொழி','भाषा'),mode:t('Default trading mode','இயல்புநிலை வர்த்தக முறை','व्यापार का डिफ़ॉल्ट तरीका'),notifications:t('Notification preferences','அறிவிப்பு விருப்பங்கள்','सूचना प्राथमिकताएँ'),permissions:t('App permissions','செயலி அனுமதிகள்','ऐप की अनुमतियाँ'),about:t('About SWABHIMAAN','SWABHIMAAN பற்றி','SWABHIMAAN के बारे में'),signout:t('Sign out','வெளியேறு','साइन आउट')};
  const businessLabel=t('Business details','வணிக விவரங்கள்','व्यवसाय का विवरण');
  const unavailable=t('Demo preview only — connect billing in the mobile app.','முன்னோட்டப் பதிப்பு மட்டும்.','केवल डेमो पूर्वावलोकन।');
  const verifyUnavailable=t('Verification not available','சரிபார்ப்பு வசதி இல்லை','सत्यापन उपलब्ध नहीं');
  const phone=maskPhone(profile.phone)??t('No mobile number','கைப்பேசி எண் இல்லை','मोबाइल नंबर नहीं है');
  const roleLabel=(value:UserRole)=>value==='buyer'?t('Buyer','வாங்குபவர்','खरीदार'):t('Grower','விவசாயி','उत्पादक');
  const EmptyHistory=()=> <div className="flex items-center gap-3 border-t border-outline-variant pt-4"><Receipt aria-hidden className="w-6 h-6 shrink-0 text-on-surface-variant"/><div><h4 className="text-[14px] font-semibold">{t('Transaction history','பரிவர்த்தனை வரலாறு','लेनदेन इतिहास')}</h4><p className="text-[13px] text-on-surface-variant">{t('No transactions to show.','பரிவர்த்தனைகள் இல்லை.','दिखाने के लिए कोई लेनदेन नहीं।')}</p></div></div>;
  return <div data-testid="grower-profile-main" className="space-y-3 pb-8 px-2 text-on-surface" lang={locale}>
    <h1 className="font-display text-2xl font-bold">{t('Profile','சுயவிவரம்','प्रोफ़ाइल')}</h1>
    <div className={`${card} flex flex-wrap items-center gap-2 !p-3`}>
      <div aria-hidden className="w-11 h-11 rounded-full bg-primary-fixed flex items-center justify-center shrink-0 font-bold text-xl text-primary">{initials}</div>
      <div className="flex-1 min-w-0"><h2 className="font-bold text-[16px] leading-snug break-words">{profile.farmName||t('Your account','உங்கள் கணக்கு','आपका खाता')}</h2><p className="text-[13px] text-on-surface-variant break-words">{phone}</p></div>
      <button type="button" className={icon} aria-label={title.edit} onClick={()=>open('edit')}><Pencil aria-hidden size={18}/></button>
      <button type="button" onClick={()=>open('security')} className={`w-full min-h-12 border-t border-outline-variant flex items-center justify-between text-left gap-2 text-sm text-on-surface-variant ${focus}`}>{verifyUnavailable}<ChevronRight aria-hidden className="w-4 h-4 shrink-0 text-primary"/></button>
    </div>

    {/* Compact Membership Status Card matching Mobile BenefitCard */}
    <button type="button" onClick={()=>open('membership')} className={`w-full text-left rounded-2xl border p-4 min-h-[124px] flex flex-col justify-between gap-3 bg-primary text-on-primary border-primary ${focus}`}>
      <div className="flex items-center justify-between gap-2">
        <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[12px] font-semibold border ${subscribed?'bg-action/20 border-action/60 text-primary-fixed':'bg-inverse-surface/40 border-on-primary/25 text-on-primary/90'}`}>
          {subscribed&&<span aria-hidden className="w-1.5 h-1.5 rounded-full bg-action"/>}
          {subscribed?t('Active','செயலில்','सक्रिय'):t('Not active','செயலில் இல்லை','सक्रिय नहीं')}
        </span>
        <span className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[12px] font-semibold bg-scrim border border-on-primary/20 text-primary-fixed tabular-nums">
          {t('Wallet','பணப்பை','वॉलेट')}
        </span>
      </div>
      <div>
        <p className="font-display text-[20px] leading-[26px] font-bold">
          {subscribed?t('Monthly membership','மாதாந்திர உறுப்பினர் திட்டம்','मासिक सदस्यता'):t('No membership yet','இன்னும் உறுப்பினர் திட்டம் இல்லை','अभी कोई सदस्यता नहीं')}
        </p>
        {subscribed&&<p className="text-[13px] text-primary-fixed mt-0.5">{t('Active in this session','இந்த அமர்வில் செயலில்','इस सत्र में सक्रिय')}</p>}
      </div>
    </button>

    <div data-testid="grower-local-voucher" className="relative w-full max-w-[360px] mx-auto">
      <img src={{en:voucherEn,ta:voucherTa,hi:voucherHi}[locale]} width={640} height={400} alt={t('1 free contact. Use it on one bid.','1 இலவச தொடர்பு. ஒரு ஏலத்தில் பயன்படுத்தலாம்.','1 मुफ़्त संपर्क। एक बोली पर इस्तेमाल करें।')} className={`w-full h-auto rounded-xl block ${freeBidUsed?'opacity-60 grayscale':''}`}/>
      <p className="text-xs font-semibold text-center mt-1 text-on-surface-variant">{freeBidUsed?t('Contact reward · Used on this device','தொடர்புச் சலுகை · இந்தச் சாதனத்தில் பயன்படுத்தப்பட்டது','संपर्क इनाम · इस डिवाइस पर इस्तेमाल हुआ'):t('Contact reward · Available on this device','தொடர்புச் சலுகை · இந்தச் சாதனத்தில் கிடைக்கிறது','संपर्क इनाम · इस डिवाइस पर उपलब्ध')}</p>
    </div>

    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
      <Group label={t('Manage','நிர்வகி','प्रबंधित करें')}><Row label={businessLabel} detail={profile.location} onClick={()=>open('security')}/><Row label={title.security} onClick={()=>open('security')}/><Row label={title.membership} onClick={()=>open('membership')}/></Group>
      <Group label={t('Preferences','விருப்பங்கள்','प्राथमिकताएँ')}><Row label={title.language} detail={choices[locale]} onClick={()=>open('language')}/><Row label={title.mode} detail={roleLabel(role)} onClick={()=>open('mode')}/><Row label={title.notifications} onClick={()=>open('notifications')}/></Group>
      <Group label={t('Privacy and security','தனியுரிமை மற்றும் பாதுகாப்பு','गोपनीयता और सुरक्षा')}><Row label={title.permissions} onClick={()=>open('permissions')}/></Group>
      <Group label={t('Support','உதவி','सहायता')}><Row label={title.about} onClick={()=>open('about')}/></Group>
    </div>

    <button type="button" data-testid="grower-profile-signout" className={`w-full min-h-14 px-4 py-3 rounded-xl bg-surface-container-lowest border border-error text-error font-semibold text-[15px] hover:bg-error-container active:scale-[0.99] transition-[background-color,transform] duration-150 ${focus}`} onClick={()=>open('signout')}>{title.signout}</button>

    {panel&&<div className="fixed inset-0 z-50 bg-scrim flex items-end justify-center animate-fade-in" onClick={close}>
      <section ref={dialog} role="dialog" aria-modal="true" aria-labelledby="account-panel-title" onClick={e=>e.stopPropagation()} className="bg-background w-full max-w-xl rounded-t-2xl border border-outline-variant max-h-[90dvh] overflow-y-auto p-5 space-y-3 shadow-xl animate-sheet-up">
        <div className="flex justify-between items-center gap-3"><h3 id="account-panel-title" className="font-display text-xl font-bold break-words min-w-0">{title[panel]}</h3><button data-dialog-close="true" type="button" aria-label={t('Close','மூடு','बंद करें')} className={icon} onClick={close}><X aria-hidden size={20}/></button></div>
        {panel==='edit'&&<div className="space-y-3">
          <div className="flex flex-col items-center gap-2 py-5 px-4 rounded-2xl border border-outline-variant bg-surface-container-lowest">
            <div aria-hidden className="w-[76px] h-[76px] rounded-full border-2 border-outline-variant bg-primary-fixed flex items-center justify-center font-bold text-2xl text-primary">
              {(name.trim().split(/\s+/).slice(0,2).map(word=>Array.from(word)[0]).join('').toUpperCase())||'·'}
            </div>
            <p className="text-[13px] text-on-surface-variant">{phone}</p>
          </div>
          <div className="p-4 rounded-2xl border border-outline-variant bg-surface-container-lowest">
            <label className="block text-[14px] font-semibold text-on-surface">{t('Account name','கணக்குப் பெயர்','खाते का नाम')}<input className={`${field} mt-2`} placeholder={t('Enter your name','உங்கள் பெயரை உள்ளிடவும்','अपना नाम लिखें')} value={name} onChange={e=>setName(e.target.value)}/></label>
          </div>
          <button type="button" className={action} disabled={!name.trim()||name.trim()===profile.farmName.trim()} onClick={()=>{onUpdateProfile({farmName:name.trim()});onShowToast(t('Name saved','பெயர் சேமிக்கப்பட்டது','नाम सहेजा गया'));close();}}>{t('Save changes','மாற்றங்களைச் சேமி','बदलाव सहेजें')}</button>
        </div>}
        {panel==='security'&&<><section className={card}><h4 className="font-semibold">{t('Mobile number','கைப்பேசி எண்','मोबाइल नंबर')}</h4><p className="mt-2">{phone}</p><p className="text-sm text-on-surface-variant mt-2">{t('Changing your number requires OTP verification.','எண்ணை மாற்ற OTP சரிபார்ப்பு தேவை.','नंबर बदलने के लिए OTP सत्यापन ज़रूरी है।')}</p><p className="text-sm text-on-surface-variant mt-1">{verifyUnavailable}</p></section>
          <section className={card}><div className="flex items-center justify-between gap-2"><h4 className="font-semibold">{businessLabel}</h4><button type="button" className={icon} aria-label={t('Edit business details','வணிக விவரங்களைத் திருத்து','व्यवसाय विवरण बदलें')} onClick={()=>{setDraft(saved());setEditingBusiness(v=>!v);}}><Pencil aria-hidden size={18}/></button></div>
            {editingBusiness?<div className="space-y-3 mt-2">{businessFields.map((key,index)=><label key={key} className="block text-sm font-semibold">{[t('Farm / business name','பண்ணை / வணிகப் பெயர்','खेत / व्यवसाय का नाम'),t('City, state','நகரம், மாநிலம்','शहर, राज्य'),t('Acreage','நிலப்பரப்பு','भूमि का क्षेत्रफल'),t('Storage capacity','சேமிப்பு கொள்ளளவு','भंडारण क्षमता')][index]}<input className={`${field} mt-1`} value={draft[key]} onChange={e=>setDraft({...draft,[key]:e.target.value})}/></label>)}<button type="button" disabled={!draft.farmName.trim()||!draft.location.trim()} className={action} onClick={()=>{onUpdateProfile({...draft,kycStatus:'Pending'});setEditingBusiness(false);onShowToast(t('Business details saved, not verified','வணிக விவரங்கள் சேமிக்கப்பட்டன, சரிபார்க்கப்படவில்லை','व्यवसाय विवरण सहेजा गया, सत्यापित नहीं'));}}>{t('Save business details','வணிக விவரங்களைச் சேமி','व्यवसाय विवरण सहेजें')}</button></div>:<div className="text-sm text-on-surface-variant break-words mt-2"><p className="font-semibold text-on-surface">{profile.farmName}</p><p>{profile.location}</p><p>{profile.acreage} · {profile.storageCapacity}</p></div>}</section></>}
        {panel==='membership'&&<><div className={card}><h4 className="font-semibold">{subscribed?t('Monthly membership','மாதாந்திர உறுப்பினர் திட்டம்','मासिक सदस्यता'):t('No membership yet','இன்னும் உறுப்பினர் திட்டம் இல்லை','अभी कोई सदस्यता नहीं')}</h4>{subscribed&&<p className="text-sm text-on-surface-variant">{t('Active in this session','இந்த அமர்வில் செயலில்','इस सत्र में सक्रिय')}</p>}<p className="text-sm text-on-surface-variant mt-2">{unavailable}</p></div><div className={card}><h4 className="font-semibold">{title.wallet}</h4><p className="text-sm text-on-surface-variant mt-1">{t('0 coins · Add credits in mobile app','0 நாணயங்கள்','0 कॉइन')}</p></div><EmptyHistory/></>}
        {panel==='wallet'&&<><div className={card}><h4 className="font-semibold">{t('0 coins · Add credits in mobile app','0 நாணயங்கள்','0 कॉइन')}</h4><p className="text-sm text-on-surface-variant mt-2">{unavailable}</p></div><EmptyHistory/></>}
        {panel==='language'&&<div className="space-y-2" role="group" aria-label={title.language}>{(Object.keys(choices) as Array<keyof typeof choices>).map(lang=><button key={lang} type="button" aria-pressed={draftLanguage===lang} className={`${secondary} text-left ${draftLanguage===lang?'bg-primary-fixed border-primary':''}`} onClick={()=>setDraftLanguage(lang)}>{choices[lang]}</button>)}<button data-testid="grower-profile-apply" type="button" className={action} disabled={draftLanguage===locale} onClick={()=>{changeLocale(draftLanguage);close();}}>{t('Apply','பயன்படுத்து','लागू करें')}</button></div>}
        {panel==='mode'&&<div role="group" aria-label={title.mode} className="space-y-2">{(['seller','buyer'] as UserRole[]).map(mode=><button key={mode} type="button" aria-pressed={draftMode===mode} className={`${secondary} flex items-center gap-3 text-left ${draftMode===mode?'bg-primary-fixed border-primary':''}`} onClick={()=>setDraftMode(mode)}><RoleBadge role={mode==='buyer'?'buyer':'grower'} size={36} active={draftMode===mode}/><span>{roleLabel(mode)}</span></button>)}<button data-testid="grower-profile-apply" type="button" className={action} disabled={draftMode===role} onClick={()=>{if(draftMode==='buyer'&&window.parent!==window&&document.referrer){try{window.parent.postMessage({type:'switch-role',role:'buyer'},new URL(document.referrer).origin);}catch{onToggleRole(draftMode);}}else onToggleRole(draftMode);close();}}>{t('Apply','பயன்படுத்து','लागू करें')}</button></div>}
        {panel==='notifications'&&<div className="space-y-3">
          <div className="flex items-start gap-3 p-3.5 rounded-2xl border border-primary/15 bg-secondary-container">
            <span aria-hidden="true" className="w-[34px] h-[34px] rounded-full shrink-0 bg-secondary-container text-primary flex items-center justify-center"><Shield size={16} strokeWidth={2.2}/></span>
            <div className="flex-1 min-w-0 space-y-1">
              <div className="flex items-start justify-between gap-2 flex-wrap">
                <h4 className="font-bold text-[15px] leading-snug text-on-surface">{t('Account and security notices','கணக்கு மற்றும் பாதுகாப்பு அறிவிப்புகள்','खाता और सुरक्षा सूचनाएँ')}</h4>
                <span className="inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-semibold bg-secondary-container text-primary border border-primary/15">{t('Always on','எப்போதும் இயக்கத்தில்','हमेशा चालू')}</span>
              </div>
              <p className="text-[12.5px] leading-snug text-on-surface-variant">{t('These notices are separate and can’t be turned off here.','இந்த அறிவிப்புகள் தனியானவை. இங்கே அவற்றை நிறுத்த முடியாது.','ये सूचनाएँ अलग हैं। इन्हें यहाँ बंद नहीं किया जा सकता।')}</p>
            </div>
          </div>

          <section className="rounded-2xl border border-outline-variant bg-surface-container-lowest px-3.5 pt-3 pb-1">
            <h4 className="text-[13px] font-semibold text-on-surface-variant mb-1">{t('Optional updates','விருப்ப அறிவிப்புகள்','वैकल्पिक सूचनाएँ')}</h4>
            {([
              { key:'trading' as const, title:t('Trading updates','வர்த்தக அறிவிப்புகள்','व्यापार अपडेट'), desc:t('New bids, counteroffers, and market activity','புதிய ஏலங்கள், எதிர் விலைகள் மற்றும் சந்தை நகர்வுகள்','नई बोलियाँ, नई दरें और बाज़ार गतिविधि'), icon:<ArrowLeftRight size={15} strokeWidth={2.2}/>, cls:'bg-pending-surface text-pending' },
              { key:'deals' as const, title:t('Deal updates','ஒப்பந்த அறிவிப்புகள்','सौदे के अपडेट'), desc:t('Accepted deals and status changes','ஏற்றுக்கொண்ட ஒப்பந்தங்கள் மற்றும் நிலை மாற்றங்கள்','स्वीकार किए गए सौदे और स्थिति बदलाव'), icon:<Check size={16} strokeWidth={2.5}/>, cls:'bg-secondary-container text-primary' },
              { key:'renewals' as const, title:t('Subscription reminders','சந்தா நினைவூட்டல்கள்','सदस्यता की याद'), desc:t('Membership expiry and renewal alerts','உறுப்பினர் திட்டக் காலாவதி நினைவூட்டல்கள்','सदस्यता समाप्ति और नवीनीकरण की याद'), icon:<Clock size={15} strokeWidth={2.2}/>, cls:'bg-surface-container text-on-surface-variant' },
            ]).map((row, idx, list) => (
              <div key={row.key} className={`flex items-center gap-3 min-h-[64px] py-3 ${idx < list.length - 1 ? 'border-b border-outline-variant' : ''}`}>
                <span aria-hidden="true" className={`w-[34px] h-[34px] rounded-full shrink-0 flex items-center justify-center ${row.cls}`}>{row.icon}</span>
                <div className="flex-1 min-w-0">
                  <p className="text-[15px] font-semibold leading-tight text-on-surface">{row.title}</p>
                  <p className="text-[12.5px] leading-snug text-on-surface-variant mt-0.5">{row.desc}</p>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={prefs[row.key]}
                  aria-label={row.title}
                  onClick={() => updatePref(row.key, !prefs[row.key])}
                  className={`relative shrink-0 w-[46px] h-[26px] rounded-full p-[3px] transition-colors duration-200 flex items-center ${focus} ${prefs[row.key] ? 'bg-primary' : 'bg-surface-container-highest'}`}
                >
                  <span aria-hidden="true" className={`w-5 h-5 rounded-full bg-white shadow-sm transition-transform duration-200 ease-out ${prefs[row.key] ? 'translate-x-5' : 'translate-x-0'}`} />
                </button>
              </div>
            ))}
          </section>

          <p className="text-[12.5px] leading-relaxed text-on-surface-variant px-1">{t('Preferences are stored on this device. Push delivery is not connected.','விருப்பங்கள் இந்தச் சாதனத்தில் சேமிக்கப்படும். புஷ் அறிவிப்புகள் இணைக்கப்படவில்லை.','प्राथमिकताएँ इस डिवाइस पर सहेजी जाती हैं। पुश सूचनाएँ जुड़ी नहीं हैं।')}</p>
        </div>}
        {panel==='permissions'&&<p className="text-sm text-on-surface-variant">{t('Manage permissions in your browser settings. This screen does not request device permissions.','உலாவி அமைப்புகளில் அனுமதிகளை நிர்வகிக்கலாம். இத்திரை சாதன அனுமதிகளைக் கோராது.','ब्राउज़र की सेटिंग में अनुमतियाँ प्रबंधित करें। यह स्क्रीन डिवाइस की अनुमति नहीं माँगती।')}</p>}
        {panel==='about'&&<p className="text-sm text-on-surface-variant">{t('SWABHIMAAN · Grower and buyer marketplace','SWABHIMAAN · விவசாயி மற்றும் வாங்குபவர் சந்தை','SWABHIMAAN · उत्पादक और खरीदार बाज़ार')}</p>}
        {panel==='signout'&&<div className="space-y-3"><p className="text-sm text-on-surface-variant">{t('Sign out and clear this device’s local trading changes? No account will be deleted.','வெளியேறி இந்தச் சாதனத்தின் வர்த்தக மாற்றங்களை அழிக்கவா? கணக்கு நீக்கப்படாது.','साइन आउट करके इस डिवाइस के व्यापार बदलाव मिटाएँ? कोई खाता नहीं हटेगा।')}</p><button type="button" className={`w-full min-h-14 px-4 py-3 rounded-xl bg-error text-on-error font-semibold text-[15px] active:scale-[0.99] transition-[background-color,transform] duration-150 ${focus}`} onClick={()=>{onResetDemoData();close();onShowToast(t('Local session reset','அமர்வு மீட்டமைக்கப்பட்டது','स्थानीय सत्र रीसेट हुआ'));}}>{title.signout}</button><button data-dialog-safe type="button" className={secondary} onClick={close}>{t('Cancel','ரத்து','रद्द करें')}</button></div>}
      </section>
    </div>}
  </div>;
}
