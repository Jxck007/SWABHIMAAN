import { useGrowerLocale } from '../locale';
import { useState } from 'react';
import { ArrowLeft, ChevronDown, ChevronUp, Pencil, Receipt, X } from 'lucide-react';
import voucherEnImg from '../assets/images/voucher-en.webp';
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

type ActivePanel =
  | null
  | 'edit'
  | 'security'
  | 'membership'
  | 'plans'
  | 'wallet'
  | 'language'
  | 'mode'
  | 'notifications'
  | 'permissions'
  | 'about'
  | 'signout';

function maskPhone(phone: string): string {
  const digits = phone.replace(/\D/g, '');
  const tail = digits.slice(-4) || '0000';
  return `+91 ••• ••• ${tail}`;
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '·';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
}

export function AccountView({
  profile,
  role,
  onToggleRole,
  onUpdateProfile,
  onResetDemoData,
  onShowToast,
  subscribed: externalSubscribed,
  freeBidUsed = false,
  onSubscribe,
}: AccountViewProps) {
  const { t, locale, changeLocale } = useGrowerLocale();
  const [panel, setPanel] = useState<ActivePanel>(null);
  const [nameDraft, setNameDraft] = useState(profile.farmName);
  const [editingPhone, setEditingPhone] = useState(false);
  const [phoneDraft, setPhoneDraft] = useState(profile.phone);
  const [editingBusiness, setEditingBusiness] = useState(false);
  const [businessDraft, setBusinessDraft] = useState({
    farmName: profile.farmName,
    location: profile.location,
    acreage: profile.acreage,
    storageCapacity: profile.storageCapacity,
  });

  const subscribed = externalSubscribed ?? false;
  const [walletBalance, setWalletBalance] = useState(0);
  const [compareOpen, setCompareOpen] = useState(false);
  const choices = {en:'English',ta:'தமிழ்',hi:'हिन्दी'} as const;
  const language = choices[locale];
  const [notifPrefs, setNotifPrefs] = useState({
    trading: true,
    deals: true,
    renewals: true,
  });

  const initials = getInitials(profile.farmName);
  const isBuyerMode = role === 'buyer';

  const rowClass =
    'w-full min-h-[52px] flex items-center justify-between gap-3 py-2.5 border-t border-[#e2f2e8] hover:bg-[#e7f7ed] px-1 -mx-1 rounded-lg transition-colors text-left';

  const openAccountPanel = () => {
    setEditingPhone(false);
    setEditingBusiness(false);
    setPhoneDraft(profile.phone);
    setBusinessDraft({
      farmName: profile.farmName,
      location: profile.location,
      acreage: profile.acreage,
      storageCapacity: profile.storageCapacity,
    });
    setPanel('security');
  };

  return (
    <div className="space-y-4 pb-8">
      <div className="px-1">
        <h1 className="font-display text-[24px] leading-8 font-bold text-[#111e18]">{t("Profile", "விவரம்", "प्रोफ़ाइल")}</h1>
      </div>

      {/* Identity Card */}
      <div className="bg-white rounded-2xl border border-[#dcece2] p-4 flex items-center gap-3 shadow-[0_2px_6px_rgba(20,43,34,0.05)]">
        <div className="relative w-14 h-14 rounded-full bg-[#a8f2d1] border border-[#dcece2] flex items-center justify-center shrink-0">
          <span className="font-display text-[22px] font-bold text-[#005b3f]">{initials}</span>
          <span className="absolute -right-0.5 -bottom-0.5 w-[18px] h-[18px] rounded-full border-2 border-white bg-[#005b3f] flex items-center justify-center">
            <span className="w-[5px] h-[8px] border-r-[1.5px] border-b-[1.5px] border-white rotate-45 -translate-y-[0.5px]" />
          </span>
        </div>
        <div className="flex-1 min-w-0">
          <h2 className="font-display text-[20px] leading-7 font-bold text-[#111e18] truncate">
            {profile.farmName || t('Your account','உங்கள் கணக்கு','आपका खाता')}
          </h2>
          <p className="text-[14px] text-[#3e4943]">{maskPhone(profile.phone)}</p>
        </div>
        <button
          type="button"
          aria-label={t("Edit name", "பெயரை மாற்று", "नाम बदलें")}
          onClick={() => {
            setNameDraft(profile.farmName);
            setPanel('edit');
          }}
          className="w-11 h-11 rounded-full bg-[#e7f7ed] hover:bg-[#dcece2] text-[#005b3f] flex items-center justify-center shrink-0 transition-colors"
        >
          <Pencil className="w-4 h-4" />
        </button>
      </div>

      {/* 1 Free Contact Voucher Ticket */}
      <div className="w-full max-w-[360px] mx-auto space-y-1.5">
        <div className="relative">
          {locale === "en" ? <img
            src={voucherEnImg}
            alt="1 free contact. Use it on one bid."
            className={`w-full h-auto rounded-xl object-contain block transition-all ${
              freeBidUsed && !subscribed ? 'opacity-60 grayscale' : ''
            }`}
          /> : <div className="min-h-[120px] rounded-xl border border-[#bad6c7] bg-[#e7f7ed] p-5 flex flex-col justify-center gap-2 text-[#005b3f]">
              <p className="text-[20px] font-bold">{t('1 Free Contact Voucher','1 இலவச தொடர்பு சலுகை','1 मुफ़्त संपर्क कूपन')}</p>
              <p className="text-[14px]">{t('Use it on one bid','ஒரு ஏலத்தில் பயன்படுத்தலாம்','एक बोली पर इस्तेमाल करें')}</p>
            </div>}
          {subscribed ? (
            <span className="absolute top-2.5 right-2.5 px-2.5 py-0.5 rounded-full bg-[#005b3f] text-white text-[11px] font-semibold shadow-xs">
              {t("Trade Pass Active", "வணிகத் திட்டம் செயலில்", "ट्रेड पास सक्रिय")}
            </span>
          ) : freeBidUsed ? (
            <span className="absolute top-2.5 right-2.5 px-2.5 py-0.5 rounded-full bg-[#111e18]/80 text-white text-[11px] font-semibold">
              {t("Used", "பயன்படுத்தப்பட்டது", "इस्तेमाल हुआ")}
            </span>
          ) : null}
        </div>
        {freeBidUsed && !subscribed && (
          <p className="text-[12px] text-center font-medium text-[#3e4943]">
            {t("1 free bid used · Subscribe for unlimited bids", "இலவச சலுகை பயன்படுத்தப்பட்டது", "मुफ़्त बोली इस्तेमाल हुई")}
          </p>
        )}
      </div>

      {/* 2-Column Section Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-stretch">
        {/* Manage */}
        <section className="bg-white rounded-2xl border border-[#dcece2] px-4 pt-4 pb-1.5 shadow-[0_1px_5px_rgba(20,43,34,0.04)]">
          <h3 className="text-[12px] font-semibold uppercase tracking-[0.5px] text-[#3e4943] mb-1">
            {t("Manage", "நிர்வகி", "प्रबंधित करें")}
          </h3>
          <div>
            <button type="button" onClick={openAccountPanel} className={rowClass}>
              <div className="min-w-0">
                <p className="text-[15px] text-[#111e18]">{t("Account", "கணக்கு", "खाता")}</p>
                <p className="text-[13px] text-[#3e4943]">{t("Mobile number and business details", "தொலைபேசி எண் மற்றும் வணிக விவரம்", "मोबाइल नंबर और व्यवसाय का विवरण")}</p>
              </div>
              <span className="text-[18px] font-semibold text-[#005b3f]">›</span>
            </button>
            <button type="button" onClick={() => setPanel('membership')} className={rowClass}>
              <div className="min-w-0">
                <p className="text-[15px] text-[#111e18]">{t("Subscription", "உறுப்பினர் திட்டம்", "सदस्यता")}</p>
                <p className="text-[13px] text-[#3e4943]">{t("Plan and payment history", "திட்டம் மற்றும் கட்டண வரலாறு", "प्लान और भुगतान इतिहास")}</p>
              </div>
              <span className="text-[18px] font-semibold text-[#005b3f]">›</span>
            </button>
            <button type="button" onClick={() => setPanel('wallet')} className={rowClass}>
              <div className="min-w-0">
                <p className="text-[15px] text-[#111e18]">{t("Wallet", "பணப்பை", "वॉलेट")}</p>
                <p className="text-[13px] text-[#3e4943]">{t("Balance and transactions", "இருப்பு மற்றும் பரிவர்த்தனைகள்", "बैलेंस और लेनदेन")}</p>
              </div>
              <span className="text-[18px] font-semibold text-[#005b3f]">›</span>
            </button>
          </div>
        </section>

        {/* Preferences */}
        <section className="bg-white rounded-2xl border border-[#dcece2] px-4 pt-4 pb-1.5 shadow-[0_1px_5px_rgba(20,43,34,0.04)]">
          <h3 className="text-[12px] font-semibold uppercase tracking-[0.5px] text-[#3e4943] mb-1">
            {t("Preferences", "விருப்பங்கள்", "पसंद")}
          </h3>
          <div>
            <button type="button" onClick={() => setPanel('language')} className={rowClass}>
              <p className="text-[15px] text-[#111e18]">{t("Language", "மொழி", "भाषा")}</p>
              <div className="flex items-center gap-2 shrink-0">
                <span className="text-[13px] text-[#005b3f]">{language}</span>
                <span className="text-[18px] font-semibold text-[#005b3f]">›</span>
              </div>
            </button>
            <button type="button" onClick={() => setPanel('mode')} className={rowClass}>
              <p className="text-[15px] text-[#111e18]">{t("Default trading mode", "இயல்பான வணிக முறை", "डिफ़ॉल्ट व्यापार मोड")}</p>
              <div className="flex items-center gap-2 shrink-0">
                <span className="text-[13px] text-[#005b3f]">
                  {isBuyerMode ? 'Buyer' : 'Grower'}
                </span>
                <span className="text-[18px] font-semibold text-[#005b3f]">›</span>
              </div>
            </button>
            <button type="button" onClick={() => setPanel('notifications')} className={rowClass}>
              <p className="text-[15px] text-[#111e18]">{t("Notifications", "அறிவிப்புகள்", "सूचनाएँ")}</p>
              <span className="text-[18px] font-semibold text-[#005b3f]">›</span>
            </button>
          </div>
        </section>

        {/* Privacy and security */}
        <section className="bg-white rounded-2xl border border-[#dcece2] px-4 pt-4 pb-1.5 shadow-[0_1px_5px_rgba(20,43,34,0.04)]">
          <h3 className="text-[12px] font-semibold uppercase tracking-[0.5px] text-[#3e4943] mb-1">
            {t("Privacy and security", "தனியுரிமை மற்றும் பாதுகாப்பு", "गोपनीयता और सुरक्षा")}
          </h3>
          <div>
            <button type="button" onClick={() => setPanel('permissions')} className={rowClass}>
              <p className="text-[15px] text-[#111e18]">{t("App permissions", "செயலி அனுமதிகள்", "ऐप अनुमतियाँ")}</p>
              <span className="text-[18px] font-semibold text-[#005b3f]">›</span>
            </button>
          </div>
        </section>

        {/* Support */}
        <section className="bg-white rounded-2xl border border-[#dcece2] px-4 pt-4 pb-1.5 shadow-[0_1px_5px_rgba(20,43,34,0.04)]">
          <h3 className="text-[12px] font-semibold uppercase tracking-[0.5px] text-[#3e4943] mb-1">
            {t("Support", "உதவி", "सहायता")}
          </h3>
          <div>
            <button type="button" onClick={() => setPanel('about')} className={rowClass}>
              <p className="text-[15px] text-[#111e18]">{t("About SWABHIMAAN", "SWABHIMAAN பற்றி", "SWABHIMAAN के बारे में")}</p>
              <span className="text-[18px] font-semibold text-[#005b3f]">›</span>
            </button>
          </div>
        </section>
      </div>

      {/* Sign out */}
      <div className="pt-1">
        <button
          type="button"
          onClick={() => setPanel('signout')}
          className="w-full h-14 rounded-xl bg-white hover:bg-[#e7f7ed] border-2 border-[#dcece2] text-[#005b3f] font-semibold text-[16px] transition-colors"
        >
          {t("Sign out", "வெளியேறு", "साइन आउट")}
        </button>
      </div>

      {/* Larger, Clearer Modal Sheets */}
      {panel && (
        <div
          className="fixed inset-0 z-50 bg-inverse-surface/55 backdrop-blur-[2px] flex items-end md:items-center justify-center p-0 md:p-4"
          onClick={() => setPanel(null)}
        >
          <section
            role="dialog"
            aria-modal="true"
            onClick={(e) => e.stopPropagation()}
            className="w-full md:max-w-xl bg-white rounded-t-3xl md:rounded-2xl border border-[#dcece2] p-6 space-y-5 shadow-2xl max-h-[90vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                {panel === 'plans' && (
                  <button
                    type="button"
                    aria-label={t("Back to Subscription", "திட்டத்திற்குத் திரும்பு", "सदस्यता पर वापस")}
                    onClick={() => setPanel('membership')}
                    className="w-8 h-8 rounded-full flex items-center justify-center text-[#005b3f] hover:bg-[#e7f7ed]"
                  >
                    <ArrowLeft className="w-4 h-4" />
                  </button>
                )}
                <h3 className="font-display text-[20px] font-bold text-[#111e18]">
                  {panel === 'edit'
                    ? t("Edit name", "பெயரை மாற்று", "नाम बदलें")
                    : panel === 'signout'
                      ? t("Sign out?", "வெளியேறவா?", "साइन आउट करें?")
                      : panel === 'security'
                        ? t("Account", "கணக்கு", "खाता")
                        : panel === 'membership'
                          ? t("Subscription", "உறுப்பினர் திட்டம்", "सदस्यता")
                          : panel === 'plans'
                            ? t("Plans & pricing", "திட்டங்கள் மற்றும் விலை", "प्लान और कीमत")
                            : panel === 'wallet'
                              ? t("Wallet", "பணப்பை", "वॉलेट")
                              : panel === 'language'
                                ? t("Language", "மொழி", "भाषा")
                                : panel === 'mode'
                                  ? t("Default trading mode", "இயல்பான வணிக முறை", "डिफ़ॉल्ट व्यापार मोड")
                                  : panel === 'notifications'
                                    ? t("Notifications", "அறிவிப்புகள்", "सूचनाएँ")
                                    : panel === 'permissions'
                                      ? t("App permissions", "செயலி அனுமதிகள்", "ऐप अनुमतियाँ")
                                      : t("About SWABHIMAAN", "SWABHIMAAN பற்றி", "SWABHIMAAN के बारे में")}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setPanel(null)}
                aria-label={t("Close", "மூடு", "बंद करें")}
                className="w-9 h-9 rounded-full flex items-center justify-center text-[#3e4943] hover:bg-[#e7f7ed]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {panel === 'edit' && (
              <div className="space-y-4">
                <input
                  type="text"
                  value={nameDraft}
                  onChange={(e) => setNameDraft(e.target.value)}
                  className="w-full h-12 px-4 rounded-xl border border-[#dcece2] text-[15px] text-[#111e18] focus:border-[#005b3f] focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => {
                    if (nameDraft.trim()) {
                      onUpdateProfile({ farmName: nameDraft.trim() });
                      onShowToast(t("Name updated", "பெயர் புதுப்பிக்கப்பட்டது", "नाम अपडेट हुआ"));
                    }
                    setPanel(null);
                  }}
                  className="w-full h-12 rounded-xl bg-[#005b3f] text-white font-semibold text-[15px]"
                >
                  {t("Save", "சேமி", "सहेजें")}
                </button>
              </div>
            )}

            {/* Account Panel with Pencil Edit for Mobile Number & Business Details */}
            {panel === 'security' && (
              <div className="space-y-4">
                {/* Mobile Number Card */}
                <div className="rounded-2xl border border-[#dcece2] bg-[#edfdf3]/50 p-4 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[13px] font-semibold text-[#3e4943]">{t("Mobile number", "தொலைபேசி எண்", "मोबाइल नंबर")}</span>
                    <div className="flex items-center gap-2">
                      <span className="px-2.5 py-0.5 rounded-full bg-[#a8f2d1] text-[#005b3f] text-[11px] font-semibold">
                        {t("Number verified", "எண் சரிபார்க்கப்பட்டது", "नंबर सत्यापित")}
                      </span>
                      <button
                        type="button"
                        aria-label={t("Edit mobile number", "தொலைபேசி எண்ணை மாற்று", "मोबाइल नंबर बदलें")}
                        onClick={() => {
                          setPhoneDraft(profile.phone);
                          setEditingPhone((v) => !v);
                        }}
                        className="w-8 h-8 rounded-full bg-white border border-[#dcece2] text-[#005b3f] flex items-center justify-center hover:bg-[#e7f7ed]"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  {editingPhone ? (
                    <div className="flex items-center gap-2 pt-1">
                      <input
                        type="tel"
                        value={phoneDraft}
                        onChange={(e) => setPhoneDraft(e.target.value)}
                        placeholder="+91 98765 43210"
                        className="flex-1 h-11 px-3 rounded-xl border border-[#dcece2] bg-white text-[15px] text-[#111e18] focus:border-[#005b3f] focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          if (phoneDraft.trim()) {
                            onUpdateProfile({ phone: phoneDraft.trim() });
                            onShowToast(t("Mobile number updated", "தொலைபேசி எண் புதுப்பிக்கப்பட்டது", "मोबाइल नंबर अपडेट हुआ"));
                          }
                          setEditingPhone(false);
                        }}
                        className="h-11 px-4 rounded-xl bg-[#005b3f] text-white text-[13px] font-semibold"
                      >
                        {t("Save", "சேமி", "सहेजें")}
                      </button>
                    </div>
                  ) : (
                    <>
                      <p className="text-[18px] font-bold text-[#111e18] tracking-wide">
                        {maskPhone(profile.phone)}
                      </p>
                      <p className="text-[12px] text-[#3e4943]">
                        {t("Used for login verification and buyer/grower deal alerts.", "உள்நுழைவு சரிபார்ப்பு மற்றும் ஒப்பந்த அறிவிப்புகளுக்கு.", "लॉगिन सत्यापन और सौदे की सूचनाओं के लिए।")}
                      </p>
                    </>
                  )}
                </div>

                {/* Business Details Card */}
                <div className="rounded-2xl border border-[#dcece2] p-4 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[14px] font-bold text-[#111e18]">{t("Business details", "வணிக விவரம்", "व्यवसाय का विवरण")}</span>
                    <button
                      type="button"
                      aria-label={t("Edit business details", "வணிக விவரத்தை மாற்று", "व्यवसाय विवरण बदलें")}
                      onClick={() => {
                        setBusinessDraft({
                          farmName: profile.farmName,
                          location: profile.location,
                          acreage: profile.acreage,
                          storageCapacity: profile.storageCapacity,
                        });
                        setEditingBusiness((v) => !v);
                      }}
                      className="w-8 h-8 rounded-full bg-[#e7f7ed] text-[#005b3f] flex items-center justify-center hover:bg-[#dcece2]"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  {editingBusiness ? (
                    <div className="space-y-2.5 pt-1">
                      <input
                        type="text"
                        value={businessDraft.farmName}
                        onChange={(e) =>
                          setBusinessDraft((d) => ({ ...d, farmName: e.target.value }))
                        }
                        placeholder={t("Farm / Business Name", "பண்ணை / வணிகப் பெயர்", "खेत / व्यवसाय का नाम")}
                        className="w-full h-11 px-3 rounded-xl border border-[#dcece2] text-[14px] text-[#111e18] focus:border-[#005b3f] focus:outline-none"
                      />
                      <input
                        type="text"
                        value={businessDraft.location}
                        onChange={(e) =>
                          setBusinessDraft((d) => ({ ...d, location: e.target.value }))
                        }
                        placeholder={t("City, State", "நகரம், மாநிலம்", "शहर, राज्य")}
                        className="w-full h-11 px-3 rounded-xl border border-[#dcece2] text-[14px] text-[#111e18] focus:border-[#005b3f] focus:outline-none"
                      />
                      <div className="grid grid-cols-2 gap-2">
                        <input
                          type="text"
                          value={businessDraft.acreage}
                          onChange={(e) =>
                            setBusinessDraft((d) => ({ ...d, acreage: e.target.value }))
                          }
                          placeholder={t("Acreage", "நிலப்பரப்பு", "भूमि का क्षेत्रफल")}
                          className="h-11 px-3 rounded-xl border border-[#dcece2] text-[14px] text-[#111e18] focus:border-[#005b3f] focus:outline-none"
                        />
                        <input
                          type="text"
                          value={businessDraft.storageCapacity}
                          onChange={(e) =>
                            setBusinessDraft((d) => ({ ...d, storageCapacity: e.target.value }))
                          }
                          placeholder={t("Storage Capacity", "சேமிப்பு கொள்ளளவு", "भंडारण क्षमता")}
                          className="h-11 px-3 rounded-xl border border-[#dcece2] text-[14px] text-[#111e18] focus:border-[#005b3f] focus:outline-none"
                        />
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          onUpdateProfile(businessDraft);
                          setEditingBusiness(false);
                          onShowToast(t("Business details updated", "வணிக விவரம் புதுப்பிக்கப்பட்டது", "व्यवसाय विवरण अपडेट हुआ"));
                        }}
                        className="w-full h-11 rounded-xl bg-[#005b3f] text-white text-[14px] font-semibold"
                      >
                        {t("Save business details", "வணிக விவரத்தைச் சேமி", "व्यवसाय विवरण सहेजें")}
                      </button>
                    </div>
                  ) : (
                    <div className="space-y-1 text-[14px] text-[#3e4943]">
                      <p className="font-semibold text-[#111e18]">{profile.farmName}</p>
                      <p>{profile.location}</p>
                      <p className="text-[12px]">
                        {profile.acreage} · {profile.storageCapacity}
                      </p>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Subscription Modal */}
            {panel === 'membership' && (
              <div className="space-y-4">
                <div className="rounded-2xl border border-[#dcece2] p-4 space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-[17px] font-bold text-[#111e18]">
                      {subscribed ? t("Monthly Trade Pass", "மாதாந்திர வணிகத் திட்டம்", "मासिक ट्रेड पास") : t("No membership yet", "இன்னும் உறுப்பினர் திட்டம் இல்லை", "अभी कोई सदस्यता नहीं")}
                    </p>
                    {subscribed && (
                      <span className="px-2.5 py-0.5 rounded-full bg-[#a8f2d1] text-[#005b3f] text-[11px] font-semibold">
                        {t("Active", "செயலில்", "सक्रिय")}
                      </span>
                    )}
                  </div>
                  <p className="text-[13px] text-[#3e4943]">
                    {subscribed
                      ? t('₹499/month · Unlimited buyer & seller contact unlocks included.','₹499/மாதம் · வரம்பற்ற தொடர்புகள்.','₹499/माह · असीमित संपर्क।')
                      : t('Unlock unlimited buyer & seller contacts with a monthly plan.','மாதாந்திர திட்டத்தில் தொடர்புகளைத் திறக்கலாம்.','मासिक प्लान में संपर्क खोलें।')}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => setPanel('plans')}
                  className="w-full h-12 rounded-xl border-2 border-[#005b3f] text-[#005b3f] font-semibold text-[15px] hover:bg-[#e7f7ed] transition-colors"
                >
                  {t("Plans & pricing", "திட்டங்கள் மற்றும் விலை", "प्लान और कीमत")}
                </button>

                <div className="space-y-2.5 pt-1">
                  <p className="text-[14px] font-semibold text-[#111e18]">{t("Transaction history", "பரிவர்த்தனை வரலாறு", "लेनदेन इतिहास")}</p>
                  {subscribed ? (
                    <div className="rounded-2xl border border-[#dcece2] p-3.5 flex items-center justify-between gap-3">
                      <div className="flex items-center gap-3">
                        <span className="w-10 h-10 rounded-xl bg-[#e7f7ed] text-[#005b3f] flex items-center justify-center">
                          <Receipt className="w-4 h-4" />
                        </span>
                        <div>
                          <p className="text-[14px] font-semibold text-[#111e18]">
                            {t("Monthly Trade Pass", "மாதாந்திர வணிகத் திட்டம்", "मासिक ट्रेड पास")}
                          </p>
                          <p className="text-[12px] text-[#3e4943]">{t("Today · UPI", "இன்று · UPI", "आज · UPI")}</p>
                        </div>
                      </div>
                      <span className="font-display text-[15px] font-bold text-[#005b3f]">₹499</span>
                    </div>
                  ) : (
                    <div className="rounded-2xl border border-[#dcece2] p-4 flex items-center gap-3">
                      <span className="w-10 h-10 rounded-xl bg-[#e7f7ed] text-[#005b3f] flex items-center justify-center shrink-0">
                        <Receipt className="w-4 h-4" />
                      </span>
                      <div>
                        <p className="text-[14px] font-semibold text-[#111e18]">
                          {t("No transactions yet.", "இன்னும் பரிவர்த்தனை இல்லை.", "अभी कोई लेनदेन नहीं।")}
                        </p>
                        <p className="text-[12px] text-[#3e4943]">
                          {t("Membership payments will appear here.", "உறுப்பினர் கட்டணங்கள் இங்கே தெரியும்.", "सदस्यता भुगतान यहाँ दिखेंगे।")}
                        </p>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Plans & Pricing View */}
            {panel === 'plans' && (
              <div className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div className="rounded-2xl bg-[#0b4f36] text-white p-5 flex flex-col justify-between gap-4">
                    <div>
                      <p className="text-[12px] font-semibold text-[#a8f2d1]">
                        {t("Monthly subscription", "மாதாந்திர உறுப்பினர் திட்டம்", "मासिक सदस्यता")}
                      </p>
                      <p className="font-display text-[22px] font-bold mt-1">
                        {t("Plans & pricing unavailable", "திட்டங்கள் இப்போது கிடைக்கவில்லை", "प्लान और कीमत अभी उपलब्ध नहीं")}
                      </p>
                      <p className="text-[13px] text-white/85 mt-1">
                        {t("Subscription activation requires live billing integration.", "கட்டண சேவை இணைக்கப்பட்ட பிறகே திட்டத்தைச் செயல்படுத்த முடியும்.", "भुगतान सेवा जुड़ने के बाद ही सदस्यता शुरू होगी।")}
                      </p>
                    </div>
                    <div className="space-y-2.5">
                      <button
                        type="button"
                        onClick={() => {
                          onShowToast(t("Live billing is not enabled in this build", "கட்டண சேவை தற்போது செயல்படவில்லை", "इस संस्करण में भुगतान चालू नहीं है"));
                          setPanel('membership');
                        }}
                        className="w-full h-11 rounded-xl bg-white text-[#005b3f] font-semibold text-[14px] hover:bg-[#e7f7ed]"
                      >
                        {subscribed ? t("Active Plan", "செயலில் உள்ள திட்டம்", "सक्रिय प्लान") : t("Back to Subscription", "திட்டத்திற்குத் திரும்பு", "सदस्यता पर वापस")}
                      </button>
                      <p className="text-[11px] text-center underline text-white/80">
                        {t("Terms of Service", "சேவை விதிமுறைகள்", "सेवा की शर्तें")}
                      </p>
                    </div>
                  </div>

                  <div className="rounded-2xl bg-[#e7f7ed] border border-[#dcece2] text-[#111e18] p-5 flex flex-col justify-between gap-4">
                    <div>
                      <p className="text-[12px] font-semibold text-[#3e4943]">{t("Wallet", "பணப்பை", "वॉलेट")}</p>
                      <p className="font-display text-[24px] font-bold text-[#005b3f] mt-1">
                        {t("Pay from balance", "இருப்பிலிருந்து செலுத்து", "बैलेंस से भुगतान")}
                      </p>
                      <p className="text-[13px] text-[#3e4943] mt-1">
                        {t("Pay per unlocked contact", "ஒவ்வொரு தொடர்புக்கும் கட்டணம்", "हर खुले संपर्क पर भुगतान")}
                      </p>
                    </div>
                    <div className="space-y-2.5">
                      <button
                        type="button"
                        onClick={() => {
                          setWalletBalance((b) => b + 500);
                          onShowToast(t('₹500 added to wallet','₹500 பணப்பையில் சேர்க்கப்பட்டது','वॉलेट में ₹500 जुड़े'));
                          setPanel('wallet');
                        }}
                        className="w-full h-11 rounded-xl bg-white border border-[#005b3f] text-[#005b3f] font-semibold text-[14px] hover:bg-[#edfdf3]"
                      >
                        {t("Recharge", "பணம் சேர்", "रीचार्ज")}
                      </button>
                      <p className="text-[11px] text-center underline text-[#3e4943]">
                        {t("Terms of Service", "சேவை விதிமுறைகள்", "सेवा की शर्तें")}
                      </p>
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setCompareOpen((v) => !v)}
                  className="w-full py-2 flex items-center justify-center gap-1.5 text-[13px] font-semibold text-[#3e4943] hover:text-[#005b3f]"
                >
                  {compareOpen ? (
                    <ChevronUp className="w-4 h-4" />
                  ) : (
                    <ChevronDown className="w-4 h-4" />
                  )}
                  <span>{t("Compare plans", "திட்டங்களை ஒப்பிடு", "प्लान की तुलना करें")}</span>
                </button>

                {compareOpen && (
                  <div className="rounded-xl border border-[#dcece2] p-3.5 text-[13px] space-y-2 bg-[#edfdf3]/50">
                    <div className="flex justify-between">
                      <span className="text-[#3e4943]">{t("Contact unlocks", "திறந்த தொடர்புகள்", "संपर्क खोलना")}</span>
                      <span className="font-semibold text-[#111e18]">
                        {t("Unlimited (Monthly) vs Pay per unlock (Wallet)", "வரம்பற்ற மாதத் திட்டம் அல்லது ஒவ்வொரு தொடர்புக்கும் பணப்பைக் கட்டணம்", "असीमित मासिक प्लान या हर संपर्क का वॉलेट भुगतान")}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-[#3e4943]">{t("First bid voucher", "முதல் ஏல சலுகை", "पहली बोली का कूपन")}</span>
                      <span className="font-semibold text-[#005b3f]">{t("Included free", "இலவசமாக உள்ளது", "मुफ़्त शामिल")}</span>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Wallet Modal */}
            {panel === 'wallet' && (
              <div className="space-y-4">
                <div className="rounded-2xl border border-[#dcece2] bg-[#edfdf3]/60 p-4 flex items-center justify-between gap-3">
                  <div>
                    <p className="text-[12px] font-semibold text-[#3e4943]">{t("Available balance", "கிடைக்கும் இருப்பு", "उपलब्ध बैलेंस")}</p>
                    <p className="font-display text-[26px] font-bold text-[#005b3f]">
                      ₹{walletBalance.toLocaleString('en-IN')}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setWalletBalance((b) => b + 500);
                      onShowToast(t('₹500 added to wallet','₹500 பணப்பையில் சேர்க்கப்பட்டது','वॉलेट में ₹500 जुड़े'));
                    }}
                    className="h-10 px-4 rounded-xl bg-[#005b3f] text-white text-[13px] font-semibold"
                  >
                    {t("+ Add ₹500", "+ ₹500 சேர்", "+ ₹500 जोड़ें")}
                  </button>
                </div>

                <div className="space-y-2">
                  <p className="text-[14px] font-semibold text-[#111e18]">{t("Transaction history", "பரிவர்த்தனை வரலாறு", "लेनदेन इतिहास")}</p>
                  <div className="rounded-2xl border border-[#dcece2] p-3.5 flex items-center justify-between">
                    <div>
                      <p className="text-[14px] font-semibold text-[#111e18]">
                        {t("1 Free Contact Voucher", "1 இலவச தொடர்பு சலுகை", "1 मुफ़्त संपर्क कूपन")}
                      </p>
                      <p className="text-[12px] text-[#3e4943]">{t("Welcome reward · Ready to use", "வரவேற்பு சலுகை · பயன்படுத்தலாம்", "स्वागत कूपन · इस्तेमाल के लिए तैयार")}</p>
                    </div>
                    <span className="px-2.5 py-0.5 rounded-full bg-[#a8f2d1] text-[#005b3f] text-[11px] font-semibold">
                      {t("Available", "கிடைக்கிறது", "उपलब्ध")}
                    </span>
                  </div>
                </div>
              </div>
            )}

            {panel === 'language' && (
              <div className="space-y-2">
                {(Object.keys(choices) as Array<keyof typeof choices>).map((lang) => (
                  <button
                    key={choices[lang]}
                    type="button"
                    onClick={() => {
                      changeLocale(lang);
                      setPanel(null);
                    }}
                    className={`w-full h-12 px-4 rounded-xl border text-left font-semibold text-[15px] ${
                      locale === lang
                        ? 'border-[#005b3f] bg-[#e7f7ed] text-[#005b3f]'
                        : 'border-[#dcece2] text-[#111e18]'
                    }`}
                  >
                    {choices[lang]}
                  </button>
                ))}
              </div>
            )}

            {panel === 'mode' && (
              <div className="space-y-2">
                {(['seller', 'buyer'] as UserRole[]).map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => {
                      if (m === 'buyer' && window.parent !== window) {
                        window.parent.postMessage({ type: 'switch-role', role: 'buyer' }, '*');
                      } else {
                        onToggleRole(m);
                      }
                      setPanel(null);
                    }}
                    className={`w-full h-12 px-4 rounded-xl border text-left font-semibold text-[15px] ${
                      role === m
                        ? 'border-[#005b3f] bg-[#e7f7ed] text-[#005b3f]'
                        : 'border-[#dcece2] text-[#111e18]'
                    }`}
                  >
                    {m === 'seller' ? t('Grower','விவசாயி','उत्पादक') : t('Buyer','வாங்குபவர்','खरीदार')}
                  </button>
                ))}
              </div>
            )}

            {panel === 'notifications' && (
              <div className="space-y-3 text-[15px]">
                {(
                  [
                    ['trading', 'Bid & counteroffer alerts'],
                    ['deals', 'Accepted deal updates'],
                    ['renewals', 'Membership reminders'],
                  ] as const
                ).map(([key, label]) => (
                  <label key={key} className="flex items-center justify-between py-1">
                    <span className="text-[#111e18]">{label}</span>
                    <input
                      type="checkbox"
                      checked={notifPrefs[key]}
                      onChange={(e) =>
                        setNotifPrefs((prev) => ({ ...prev, [key]: e.target.checked }))
                      }
                      className="w-4 h-4 accent-[#005b3f]"
                    />
                  </label>
                ))}
              </div>
            )}

            {panel === 'permissions' && (
              <div className="space-y-3 text-[14px] text-[#3e4943]">
                <div className="flex items-center justify-between py-1.5 border-b border-[#e2f2e8]">
                  <span className="text-[#111e18] font-medium">{t("Location", "இடம்", "स्थान")}</span>
                  <span>{t("Not requested", "கோரப்படவில்லை", "नहीं माँगा गया")}</span>
                </div>
                <div className="flex items-center justify-between py-1.5 border-b border-[#e2f2e8]">
                  <span className="text-[#111e18] font-medium">{t("Device notifications", "சாதன அறிவிப்புகள்", "डिवाइस की सूचनाएँ")}</span>
                  <span>{t("Not used by this version", "இந்தப் பதிப்பில் பயன்படுத்தவில்லை", "इस संस्करण में उपयोग नहीं")}</span>
                </div>
                <div className="flex items-center justify-between py-1.5">
                  <span className="text-[#111e18] font-medium">{t("Photos", "படங்கள்", "फ़ोटो")}</span>
                  <span>{t("Not used by this version", "இந்தப் பதிப்பில் பயன்படுத்தவில்லை", "इस संस्करण में उपयोग नहीं")}</span>
                </div>
              </div>
            )}

            {panel === 'about' && (
              <p className="text-[14px] text-[#3e4943]">
                {t("SWABHIMAAN · Grower &amp; Buyer Marketplace", "SWABHIMAAN · விவசாயி வாங்குபவர் சந்தை", "SWABHIMAAN · उत्पादक खरीदार बाज़ार")}
              </p>
            )}

            {panel === 'signout' && (
              <div className="flex gap-3">
                <button
                  type="button"
                  onClick={() => setPanel(null)}
                  className="flex-1 h-12 rounded-xl border border-[#dcece2] font-semibold text-[#111e18]"
                >
                  {t("Cancel", "ரத்து", "रद्द करें")}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onResetDemoData();
                    setPanel(null);
                    onShowToast(t("Signed out. Sample changes cleared.", "வெளியேறிவிட்டீர்கள். மாதிரி மாற்றங்கள் நீக்கப்பட்டன.", "साइन आउट। नमूना बदलाव मिट गए।"));
                  }}
                  className="flex-1 h-12 rounded-xl bg-[#9D2F26] text-white font-semibold"
                >
                  {t("Sign out", "வெளியேறு", "साइन आउट")}
                </button>
              </div>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
