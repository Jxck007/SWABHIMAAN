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

  const [localSubscribed, setLocalSubscribed] = useState(false);
  const subscribed = externalSubscribed ?? localSubscribed;
  const [walletBalance, setWalletBalance] = useState(1250);
  const [compareOpen, setCompareOpen] = useState(false);
  const [language, setLanguage] = useState('English');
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
        <h1 className="font-display text-[24px] leading-8 font-bold text-[#111e18]">Profile</h1>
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
            {profile.farmName || 'Your account'}
          </h2>
          <p className="text-[14px] text-[#3e4943]">{maskPhone(profile.phone)}</p>
        </div>
        <button
          type="button"
          aria-label="Edit name"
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
          <img
            src={voucherEnImg}
            alt="1 free contact. Use it on one bid."
            className={`w-full h-auto rounded-xl object-contain block transition-all ${
              freeBidUsed && !subscribed ? 'opacity-60 grayscale' : ''
            }`}
          />
          {subscribed ? (
            <span className="absolute top-2.5 right-2.5 px-2.5 py-0.5 rounded-full bg-[#005b3f] text-white text-[11px] font-semibold shadow-xs">
              Trade Pass Active
            </span>
          ) : freeBidUsed ? (
            <span className="absolute top-2.5 right-2.5 px-2.5 py-0.5 rounded-full bg-[#111e18]/80 text-white text-[11px] font-semibold">
              Used
            </span>
          ) : null}
        </div>
        {freeBidUsed && !subscribed && (
          <p className="text-[12px] text-center font-medium text-[#3e4943]">
            1 free bid used · Subscribe for unlimited bids
          </p>
        )}
      </div>

      {/* 2-Column Section Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-stretch">
        {/* Manage */}
        <section className="bg-white rounded-2xl border border-[#dcece2] px-4 pt-4 pb-1.5 shadow-[0_1px_5px_rgba(20,43,34,0.04)]">
          <h3 className="text-[12px] font-semibold uppercase tracking-[0.5px] text-[#3e4943] mb-1">
            Manage
          </h3>
          <div>
            <button type="button" onClick={openAccountPanel} className={rowClass}>
              <div className="min-w-0">
                <p className="text-[15px] text-[#111e18]">Account</p>
                <p className="text-[13px] text-[#3e4943]">Mobile number and business details</p>
              </div>
              <span className="text-[18px] font-semibold text-[#005b3f]">›</span>
            </button>
            <button type="button" onClick={() => setPanel('membership')} className={rowClass}>
              <div className="min-w-0">
                <p className="text-[15px] text-[#111e18]">Subscription</p>
                <p className="text-[13px] text-[#3e4943]">Plan and payment history</p>
              </div>
              <span className="text-[18px] font-semibold text-[#005b3f]">›</span>
            </button>
            <button type="button" onClick={() => setPanel('wallet')} className={rowClass}>
              <div className="min-w-0">
                <p className="text-[15px] text-[#111e18]">Wallet</p>
                <p className="text-[13px] text-[#3e4943]">Balance and transactions</p>
              </div>
              <span className="text-[18px] font-semibold text-[#005b3f]">›</span>
            </button>
          </div>
        </section>

        {/* Preferences */}
        <section className="bg-white rounded-2xl border border-[#dcece2] px-4 pt-4 pb-1.5 shadow-[0_1px_5px_rgba(20,43,34,0.04)]">
          <h3 className="text-[12px] font-semibold uppercase tracking-[0.5px] text-[#3e4943] mb-1">
            Preferences
          </h3>
          <div>
            <button type="button" onClick={() => setPanel('language')} className={rowClass}>
              <p className="text-[15px] text-[#111e18]">Language</p>
              <div className="flex items-center gap-2 shrink-0">
                <span className="text-[13px] text-[#005b3f]">{language}</span>
                <span className="text-[18px] font-semibold text-[#005b3f]">›</span>
              </div>
            </button>
            <button type="button" onClick={() => setPanel('mode')} className={rowClass}>
              <p className="text-[15px] text-[#111e18]">Default trading mode</p>
              <div className="flex items-center gap-2 shrink-0">
                <span className="text-[13px] text-[#005b3f]">
                  {isBuyerMode ? 'Buyer' : 'Grower'}
                </span>
                <span className="text-[18px] font-semibold text-[#005b3f]">›</span>
              </div>
            </button>
            <button type="button" onClick={() => setPanel('notifications')} className={rowClass}>
              <p className="text-[15px] text-[#111e18]">Notifications</p>
              <span className="text-[18px] font-semibold text-[#005b3f]">›</span>
            </button>
          </div>
        </section>

        {/* Privacy and security */}
        <section className="bg-white rounded-2xl border border-[#dcece2] px-4 pt-4 pb-1.5 shadow-[0_1px_5px_rgba(20,43,34,0.04)]">
          <h3 className="text-[12px] font-semibold uppercase tracking-[0.5px] text-[#3e4943] mb-1">
            Privacy and security
          </h3>
          <div>
            <button type="button" onClick={() => setPanel('permissions')} className={rowClass}>
              <p className="text-[15px] text-[#111e18]">App permissions</p>
              <span className="text-[18px] font-semibold text-[#005b3f]">›</span>
            </button>
          </div>
        </section>

        {/* Support */}
        <section className="bg-white rounded-2xl border border-[#dcece2] px-4 pt-4 pb-1.5 shadow-[0_1px_5px_rgba(20,43,34,0.04)]">
          <h3 className="text-[12px] font-semibold uppercase tracking-[0.5px] text-[#3e4943] mb-1">
            Support
          </h3>
          <div>
            <button type="button" onClick={() => setPanel('about')} className={rowClass}>
              <p className="text-[15px] text-[#111e18]">About SWABHIMAAN</p>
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
          Sign out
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
                    aria-label="Back to Subscription"
                    onClick={() => setPanel('membership')}
                    className="w-8 h-8 rounded-full flex items-center justify-center text-[#005b3f] hover:bg-[#e7f7ed]"
                  >
                    <ArrowLeft className="w-4 h-4" />
                  </button>
                )}
                <h3 className="font-display text-[20px] font-bold text-[#111e18]">
                  {panel === 'edit'
                    ? 'Edit name'
                    : panel === 'signout'
                      ? 'Sign out?'
                      : panel === 'security'
                        ? 'Account'
                        : panel === 'membership'
                          ? 'Subscription'
                          : panel === 'plans'
                            ? 'Plans & pricing'
                            : panel === 'wallet'
                              ? 'Wallet'
                              : panel === 'language'
                                ? 'Language'
                                : panel === 'mode'
                                  ? 'Default trading mode'
                                  : panel === 'notifications'
                                    ? 'Notifications'
                                    : panel === 'permissions'
                                      ? 'App permissions'
                                      : 'About SWABHIMAAN'}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setPanel(null)}
                aria-label="Close"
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
                      onShowToast('Name updated');
                    }
                    setPanel(null);
                  }}
                  className="w-full h-12 rounded-xl bg-[#005b3f] text-white font-semibold text-[15px]"
                >
                  Save
                </button>
              </div>
            )}

            {/* Account Panel with Pencil Edit for Mobile Number & Business Details */}
            {panel === 'security' && (
              <div className="space-y-4">
                {/* Mobile Number Card */}
                <div className="rounded-2xl border border-[#dcece2] bg-[#edfdf3]/50 p-4 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[13px] font-semibold text-[#3e4943]">Mobile number</span>
                    <div className="flex items-center gap-2">
                      <span className="px-2.5 py-0.5 rounded-full bg-[#a8f2d1] text-[#005b3f] text-[11px] font-semibold">
                        Number verified
                      </span>
                      <button
                        type="button"
                        aria-label="Edit mobile number"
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
                            onShowToast('Mobile number updated');
                          }
                          setEditingPhone(false);
                        }}
                        className="h-11 px-4 rounded-xl bg-[#005b3f] text-white text-[13px] font-semibold"
                      >
                        Save
                      </button>
                    </div>
                  ) : (
                    <>
                      <p className="text-[18px] font-bold text-[#111e18] tracking-wide">
                        {maskPhone(profile.phone)}
                      </p>
                      <p className="text-[12px] text-[#3e4943]">
                        Used for login verification and buyer/grower deal alerts.
                      </p>
                    </>
                  )}
                </div>

                {/* Business Details Card */}
                <div className="rounded-2xl border border-[#dcece2] p-4 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[14px] font-bold text-[#111e18]">Business details</span>
                    <button
                      type="button"
                      aria-label="Edit business details"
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
                        placeholder="Farm / Business Name"
                        className="w-full h-11 px-3 rounded-xl border border-[#dcece2] text-[14px] text-[#111e18] focus:border-[#005b3f] focus:outline-none"
                      />
                      <input
                        type="text"
                        value={businessDraft.location}
                        onChange={(e) =>
                          setBusinessDraft((d) => ({ ...d, location: e.target.value }))
                        }
                        placeholder="City, State"
                        className="w-full h-11 px-3 rounded-xl border border-[#dcece2] text-[14px] text-[#111e18] focus:border-[#005b3f] focus:outline-none"
                      />
                      <div className="grid grid-cols-2 gap-2">
                        <input
                          type="text"
                          value={businessDraft.acreage}
                          onChange={(e) =>
                            setBusinessDraft((d) => ({ ...d, acreage: e.target.value }))
                          }
                          placeholder="Acreage"
                          className="h-11 px-3 rounded-xl border border-[#dcece2] text-[14px] text-[#111e18] focus:border-[#005b3f] focus:outline-none"
                        />
                        <input
                          type="text"
                          value={businessDraft.storageCapacity}
                          onChange={(e) =>
                            setBusinessDraft((d) => ({ ...d, storageCapacity: e.target.value }))
                          }
                          placeholder="Storage Capacity"
                          className="h-11 px-3 rounded-xl border border-[#dcece2] text-[14px] text-[#111e18] focus:border-[#005b3f] focus:outline-none"
                        />
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          onUpdateProfile(businessDraft);
                          setEditingBusiness(false);
                          onShowToast('Business details updated');
                        }}
                        className="w-full h-11 rounded-xl bg-[#005b3f] text-white text-[14px] font-semibold"
                      >
                        Save business details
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
                      {subscribed ? 'Monthly Trade Pass' : 'No membership yet'}
                    </p>
                    {subscribed && (
                      <span className="px-2.5 py-0.5 rounded-full bg-[#a8f2d1] text-[#005b3f] text-[11px] font-semibold">
                        Active
                      </span>
                    )}
                  </div>
                  <p className="text-[13px] text-[#3e4943]">
                    {subscribed
                      ? '₹499/month · Unlimited buyer & seller contact unlocks included.'
                      : 'Unlock unlimited buyer & seller contacts with a monthly plan.'}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => setPanel('plans')}
                  className="w-full h-12 rounded-xl border-2 border-[#005b3f] text-[#005b3f] font-semibold text-[15px] hover:bg-[#e7f7ed] transition-colors"
                >
                  Plans &amp; pricing
                </button>

                <div className="space-y-2.5 pt-1">
                  <p className="text-[14px] font-semibold text-[#111e18]">Transaction history</p>
                  {subscribed ? (
                    <div className="rounded-2xl border border-[#dcece2] p-3.5 flex items-center justify-between gap-3">
                      <div className="flex items-center gap-3">
                        <span className="w-10 h-10 rounded-xl bg-[#e7f7ed] text-[#005b3f] flex items-center justify-center">
                          <Receipt className="w-4 h-4" />
                        </span>
                        <div>
                          <p className="text-[14px] font-semibold text-[#111e18]">
                            Monthly Trade Pass
                          </p>
                          <p className="text-[12px] text-[#3e4943]">Today · UPI</p>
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
                          No transactions yet.
                        </p>
                        <p className="text-[12px] text-[#3e4943]">
                          Membership payments will appear here.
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
                        Monthly subscription
                      </p>
                      <p className="font-display text-[26px] font-bold mt-1">₹499 / mo</p>
                      <p className="text-[13px] text-white/85 mt-1">
                        Unlimited contacts included
                      </p>
                    </div>
                    <div className="space-y-2.5">
                      <button
                        type="button"
                        onClick={() => {
                          setLocalSubscribed(true);
                          onSubscribe?.();
                          onShowToast('Monthly Trade Pass activated');
                          setPanel('membership');
                        }}
                        className="w-full h-11 rounded-xl bg-white text-[#005b3f] font-semibold text-[14px] hover:bg-[#e7f7ed]"
                      >
                        {subscribed ? 'Active Plan' : 'Subscribe'}
                      </button>
                      <p className="text-[11px] text-center underline text-white/80">
                        Terms of Service
                      </p>
                    </div>
                  </div>

                  <div className="rounded-2xl bg-[#e7f7ed] border border-[#dcece2] text-[#111e18] p-5 flex flex-col justify-between gap-4">
                    <div>
                      <p className="text-[12px] font-semibold text-[#3e4943]">Wallet</p>
                      <p className="font-display text-[24px] font-bold text-[#005b3f] mt-1">
                        Pay from balance
                      </p>
                      <p className="text-[13px] text-[#3e4943] mt-1">
                        Pay per unlocked contact
                      </p>
                    </div>
                    <div className="space-y-2.5">
                      <button
                        type="button"
                        onClick={() => {
                          setWalletBalance((b) => b + 500);
                          onShowToast('₹500 added to wallet');
                          setPanel('wallet');
                        }}
                        className="w-full h-11 rounded-xl bg-white border border-[#005b3f] text-[#005b3f] font-semibold text-[14px] hover:bg-[#edfdf3]"
                      >
                        Recharge
                      </button>
                      <p className="text-[11px] text-center underline text-[#3e4943]">
                        Terms of Service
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
                  <span>Compare plans</span>
                </button>

                {compareOpen && (
                  <div className="rounded-xl border border-[#dcece2] p-3.5 text-[13px] space-y-2 bg-[#edfdf3]/50">
                    <div className="flex justify-between">
                      <span className="text-[#3e4943]">Contact unlocks</span>
                      <span className="font-semibold text-[#111e18]">
                        Unlimited (Monthly) vs Pay per unlock (Wallet)
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-[#3e4943]">First bid voucher</span>
                      <span className="font-semibold text-[#005b3f]">Included free</span>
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
                    <p className="text-[12px] font-semibold text-[#3e4943]">Available balance</p>
                    <p className="font-display text-[26px] font-bold text-[#005b3f]">
                      ₹{walletBalance.toLocaleString('en-IN')}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setWalletBalance((b) => b + 500);
                      onShowToast('₹500 added to wallet');
                    }}
                    className="h-10 px-4 rounded-xl bg-[#005b3f] text-white text-[13px] font-semibold"
                  >
                    + Add ₹500
                  </button>
                </div>

                <div className="space-y-2">
                  <p className="text-[14px] font-semibold text-[#111e18]">Transaction history</p>
                  <div className="rounded-2xl border border-[#dcece2] p-3.5 flex items-center justify-between">
                    <div>
                      <p className="text-[14px] font-semibold text-[#111e18]">
                        1 Free Contact Voucher
                      </p>
                      <p className="text-[12px] text-[#3e4943]">Welcome reward · Ready to use</p>
                    </div>
                    <span className="px-2.5 py-0.5 rounded-full bg-[#a8f2d1] text-[#005b3f] text-[11px] font-semibold">
                      Available
                    </span>
                  </div>
                </div>
              </div>
            )}

            {panel === 'language' && (
              <div className="space-y-2">
                {['English', 'தமிழ்', 'हिन्दी'].map((lang) => (
                  <button
                    key={lang}
                    type="button"
                    onClick={() => {
                      setLanguage(lang);
                      setPanel(null);
                    }}
                    className={`w-full h-12 px-4 rounded-xl border text-left font-semibold text-[15px] ${
                      language === lang
                        ? 'border-[#005b3f] bg-[#e7f7ed] text-[#005b3f]'
                        : 'border-[#dcece2] text-[#111e18]'
                    }`}
                  >
                    {lang}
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
                    {m === 'seller' ? 'Grower' : 'Buyer'}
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
                  <span className="text-[#111e18] font-medium">Location</span>
                  <span>Not requested</span>
                </div>
                <div className="flex items-center justify-between py-1.5 border-b border-[#e2f2e8]">
                  <span className="text-[#111e18] font-medium">Device notifications</span>
                  <span>Not used by this version</span>
                </div>
                <div className="flex items-center justify-between py-1.5">
                  <span className="text-[#111e18] font-medium">Photos</span>
                  <span>Not used by this version</span>
                </div>
              </div>
            )}

            {panel === 'about' && (
              <p className="text-[14px] text-[#3e4943]">
                SWABHIMAAN · Grower &amp; Buyer Marketplace
              </p>
            )}

            {panel === 'signout' && (
              <div className="flex gap-3">
                <button
                  type="button"
                  onClick={() => setPanel(null)}
                  className="flex-1 h-12 rounded-xl border border-[#dcece2] font-semibold text-[#111e18]"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onResetDemoData();
                    setPanel(null);
                    onShowToast('Demo data reset');
                  }}
                  className="flex-1 h-12 rounded-xl bg-[#9D2F26] text-white font-semibold"
                >
                  Sign out
                </button>
              </div>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
