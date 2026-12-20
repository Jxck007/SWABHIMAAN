import { useEffect, useState } from 'react';
import {
  ArrowLeftRight,
  BadgeCheck,
  Bell,
  ChevronRight,
  Copy,
  Globe,
  HelpCircle,
  History,
  Landmark,
  LogOut,
  MapPin,
  RotateCcw,
  ShieldCheck,
  Store,
  X,
} from 'lucide-react';
import { formatINR, formatNumberIN } from '../data/seedData';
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
}

type ActivePanel =
  | null
  | 'farm'
  | 'bank'
  | 'kyc'
  | 'history'
  | 'notifications'
  | 'language'
  | 'help'
  | 'signout';

export function AccountView({
  profile,
  role,
  orders,
  totalVolumeKg,
  totalDealValue,
  onToggleRole,
  onUpdateProfile,
  onResetDemoData,
  onShowToast,
}: AccountViewProps) {
  const [panel, setPanel] = useState<ActivePanel>(null);
  const [farmDraft, setFarmDraft] = useState({
    farmName: profile.farmName,
    location: profile.location,
    acreage: profile.acreage,
    storageCapacity: profile.storageCapacity,
    gstin: profile.gstin,
  });
  const [bankDraft, setBankDraft] = useState({
    bankName: profile.bankName,
    ifsc: profile.ifsc,
    upiId: profile.upiId,
  });

  const isBuyerMode = role === 'buyer';

  useEffect(() => {
    if (!panel) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setPanel(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [panel]);

  const copyContact = (value: string, label: string) => {
    try {
      navigator.clipboard?.writeText(value).catch(() => {});
    } catch {
      // Ignore clipboard unavailability
    }
    onShowToast(`${label} copied: ${value}`);
  };

  const openPanel = (next: ActivePanel) => {
    if (next === 'farm') {
      setFarmDraft({
        farmName: profile.farmName,
        location: profile.location,
        acreage: profile.acreage,
        storageCapacity: profile.storageCapacity,
        gstin: profile.gstin,
      });
    }
    if (next === 'bank') {
      setBankDraft({
        bankName: profile.bankName,
        ifsc: profile.ifsc,
        upiId: profile.upiId,
      });
    }
    setPanel(next);
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Farm / Seller Profile Card */}
        <section className="lg:col-span-5 bg-surface-container-lowest rounded-2xl border border-surface-container-high p-5 tactile-card">
          <div className="flex items-start gap-4">
            <div className="w-16 h-16 rounded-2xl bg-primary-container text-on-primary flex items-center justify-center shrink-0">
              <span className="font-display text-[22px] font-bold tracking-tight">
                {profile.initials}
              </span>
            </div>
            <div className="space-y-1 min-w-0">
              <h1 className="font-display text-[20px] font-bold text-on-surface leading-tight truncate">
                {profile.farmName}
              </h1>
              <div className="flex items-center gap-1.5 text-on-surface-variant text-[14px]">
                <MapPin className="w-4 h-4 text-outline shrink-0" />
                <span>{profile.location}</span>
              </div>
              <div className="pt-1">
                <span className="inline-flex items-center gap-1.5 h-7 px-3 rounded-full bg-secondary-container text-on-secondary-container text-[12px] font-semibold">
                  <BadgeCheck className="w-4 h-4" />
                  <span>Verified Grower</span>
                </span>
              </div>
            </div>
          </div>

          {/* Switch to Buyer Mode Toggle */}
          <div className="mt-5 pt-4 border-t border-surface-container-high flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <ArrowLeftRight className="w-5 h-5 text-primary shrink-0" />
              <div>
                <p className="text-[14px] font-semibold text-on-surface">
                  Switch to Buyer Mode
                </p>
                <p className="text-[12px] text-on-surface-variant">
                  Browse &amp; place bids
                </p>
              </div>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={isBuyerMode}
              aria-label="Switch to Buyer Mode"
              onClick={() => {
                const next = isBuyerMode ? 'seller' : 'buyer';
                onToggleRole(next);
                onShowToast(
                  next === 'buyer' ? 'Switched to Buyer Mode' : 'Seller Mode active'
                );
              }}
              className={`relative inline-flex h-7 w-12 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 ${
                isBuyerMode ? 'bg-primary-container' : 'bg-surface-container-highest'
              }`}
            >
              <span
                className={`pointer-events-none inline-block h-6 w-6 transform rounded-full bg-surface-container-lowest shadow-sm transition-transform duration-200 ${
                  isBuyerMode ? 'translate-x-5' : 'translate-x-0'
                }`}
              />
            </button>
          </div>
        </section>

        {/* Right Column: Account & Business + App & Support */}
        <div className="lg:col-span-7 space-y-6">
          {/* Account & Business */}
          <section className="space-y-2.5">
            <h2 className="px-1 text-[12px] font-semibold tracking-wider text-on-surface-variant">
              Account &amp; Business
            </h2>
            <div className="bg-surface-container-lowest rounded-2xl border border-surface-container-high divide-y divide-surface-container-high overflow-hidden tactile-card">
              <button
                type="button"
                onClick={() => openPanel('farm')}
                className="w-full flex items-center justify-between px-4 py-4 hover:bg-surface-container-low/60 active:scale-[0.99] transition-all text-left"
              >
                <div className="flex items-center gap-3.5 min-w-0">
                  <div className="w-10 h-10 rounded-xl bg-surface-container-low text-primary flex items-center justify-center shrink-0">
                    <Store className="w-5 h-5" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-[15px] font-semibold text-on-surface">
                      Farm &amp; Business Details
                    </p>
                    <p className="text-[12px] text-on-surface-variant truncate">
                      {profile.acreage} · {profile.storageCapacity}
                    </p>
                  </div>
                </div>
                <ChevronRight className="w-5 h-5 text-outline shrink-0" />
              </button>

              <button
                type="button"
                onClick={() => openPanel('bank')}
                className="w-full flex items-center justify-between px-4 py-4 hover:bg-surface-container-low/60 active:scale-[0.99] transition-all text-left"
              >
                <div className="flex items-center gap-3.5 min-w-0">
                  <div className="w-10 h-10 rounded-xl bg-surface-container-low text-primary flex items-center justify-center shrink-0">
                    <Landmark className="w-5 h-5" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-[15px] font-semibold text-on-surface">
                      Bank &amp; Payout Details
                    </p>
                    <p className="text-[12px] text-on-surface-variant truncate">
                      {profile.bankName}
                    </p>
                  </div>
                </div>
                <ChevronRight className="w-5 h-5 text-outline shrink-0" />
              </button>

              <button
                type="button"
                onClick={() => openPanel('kyc')}
                className="w-full flex items-center justify-between px-4 py-4 hover:bg-surface-container-low/60 active:scale-[0.99] transition-all text-left"
              >
                <div className="flex items-center gap-3.5 min-w-0">
                  <div className="w-10 h-10 rounded-xl bg-surface-container-low text-primary flex items-center justify-center shrink-0">
                    <ShieldCheck className="w-5 h-5" />
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="text-[15px] font-semibold text-on-surface">
                      KYC Verification
                    </p>
                    <span className="inline-flex items-center h-6 px-2.5 rounded-full bg-secondary-container text-on-secondary-container text-[11px] font-semibold">
                      {profile.kycStatus}
                    </span>
                  </div>
                </div>
                <ChevronRight className="w-5 h-5 text-outline shrink-0" />
              </button>

              <button
                type="button"
                onClick={() => openPanel('history')}
                className="w-full flex items-center justify-between px-4 py-4 hover:bg-surface-container-low/60 active:scale-[0.99] transition-all text-left"
              >
                <div className="flex items-center gap-3.5 min-w-0">
                  <div className="w-10 h-10 rounded-xl bg-surface-container-low text-primary flex items-center justify-center shrink-0">
                    <History className="w-5 h-5" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-[15px] font-semibold text-on-surface">
                      Trade History
                    </p>
                    <p className="text-[12px] text-on-surface-variant tabular-nums">
                      {formatNumberIN(totalVolumeKg)} kg traded · {formatINR(totalDealValue, false)}
                    </p>
                  </div>
                </div>
                <ChevronRight className="w-5 h-5 text-outline shrink-0" />
              </button>
            </div>
          </section>

          {/* App & Support */}
          <section className="space-y-2.5">
            <h2 className="px-1 text-[12px] font-semibold tracking-wider text-on-surface-variant">
              App &amp; Support
            </h2>
            <div className="bg-surface-container-lowest rounded-2xl border border-surface-container-high divide-y divide-surface-container-high overflow-hidden tactile-card">
              <button
                type="button"
                onClick={() => openPanel('notifications')}
                className="w-full flex items-center justify-between px-4 py-4 hover:bg-surface-container-low/60 active:scale-[0.99] transition-all text-left"
              >
                <div className="flex items-center gap-3.5">
                  <div className="w-10 h-10 rounded-xl bg-surface-container-low text-primary flex items-center justify-center shrink-0">
                    <Bell className="w-5 h-5" />
                  </div>
                  <p className="text-[15px] font-semibold text-on-surface">
                    Notifications
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-[13px] text-on-surface-variant">
                    {profile.notificationsEnabled ? 'On' : 'Off'}
                  </span>
                  <ChevronRight className="w-5 h-5 text-outline" />
                </div>
              </button>

              <button
                type="button"
                onClick={() => openPanel('language')}
                className="w-full flex items-center justify-between px-4 py-4 hover:bg-surface-container-low/60 active:scale-[0.99] transition-all text-left"
              >
                <div className="flex items-center gap-3.5">
                  <div className="w-10 h-10 rounded-xl bg-surface-container-low text-primary flex items-center justify-center shrink-0">
                    <Globe className="w-5 h-5" />
                  </div>
                  <p className="text-[15px] font-semibold text-on-surface">Language</p>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-[13px] text-on-surface-variant">
                    {profile.language}
                  </span>
                  <ChevronRight className="w-5 h-5 text-outline" />
                </div>
              </button>

              <button
                type="button"
                onClick={() => openPanel('help')}
                className="w-full flex items-center justify-between px-4 py-4 hover:bg-surface-container-low/60 active:scale-[0.99] transition-all text-left"
              >
                <div className="flex items-center gap-3.5">
                  <div className="w-10 h-10 rounded-xl bg-surface-container-low text-primary flex items-center justify-center shrink-0">
                    <HelpCircle className="w-5 h-5" />
                  </div>
                  <p className="text-[15px] font-semibold text-on-surface">
                    Help &amp; Support
                  </p>
                </div>
                <ChevronRight className="w-5 h-5 text-outline" />
              </button>

              <button
                type="button"
                onClick={() => {
                  onResetDemoData();
                  onShowToast('Sample trade data restored');
                }}
                className="w-full flex items-center justify-between px-4 py-4 hover:bg-surface-container-low/60 active:scale-[0.99] transition-all text-left"
              >
                <div className="flex items-center gap-3.5">
                  <div className="w-10 h-10 rounded-xl bg-surface-container-low text-primary flex items-center justify-center shrink-0">
                    <RotateCcw className="w-5 h-5" />
                  </div>
                  <p className="text-[15px] font-semibold text-on-surface">
                    Reset Sample Data
                  </p>
                </div>
                <ChevronRight className="w-5 h-5 text-outline" />
              </button>

              <button
                type="button"
                onClick={() => openPanel('signout')}
                className="w-full flex items-center justify-between px-4 py-4 hover:bg-error-container/30 active:scale-[0.99] transition-all text-left"
              >
                <div className="flex items-center gap-3.5">
                  <div className="w-10 h-10 rounded-xl bg-error-container/60 text-error flex items-center justify-center shrink-0">
                    <LogOut className="w-5 h-5" />
                  </div>
                  <p className="text-[15px] font-semibold text-error">Sign Out</p>
                </div>
                <ChevronRight className="w-5 h-5 text-error" />
              </button>
            </div>
          </section>
        </div>
      </div>

      {/* Inline Detail Modal / Bottom Sheet */}
      {panel && (
        <div
          className="fixed inset-0 z-50 bg-on-surface/50 backdrop-blur-[2px] flex items-end md:items-center justify-center animate-fade-in"
          onClick={() => setPanel(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            onClick={(e) => e.stopPropagation()}
            className="w-full md:max-w-lg bg-surface-container-lowest rounded-t-3xl md:rounded-2xl sheet-elevation md:modal-elevation max-h-[88vh] flex flex-col animate-sheet-up"
          >
            <div className="w-full flex justify-center pt-3 pb-1 md:hidden">
              <div className="w-10 h-1 rounded-full bg-outline-variant" />
            </div>
            <div className="flex items-center justify-between px-5 py-3.5 border-b border-surface-container-high">
              <h3 className="font-display text-[18px] font-bold text-on-surface">
                {panel === 'farm' && 'Farm & Business Details'}
                {panel === 'bank' && 'Bank & Payout Details'}
                {panel === 'kyc' && 'KYC Verification'}
                {panel === 'history' && 'Trade History'}
                {panel === 'notifications' && 'Notifications'}
                {panel === 'language' && 'Language Preference'}
                {panel === 'help' && 'Help & Support'}
                {panel === 'signout' && 'Sign Out?'}
              </h3>
              <button
                type="button"
                onClick={() => setPanel(null)}
                aria-label="Close"
                className="w-9 h-9 rounded-full bg-surface-container-low hover:bg-surface-container flex items-center justify-center text-on-surface-variant"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 overflow-y-auto space-y-4">
              {panel === 'farm' && (
                <>
                  <div className="space-y-3">
                    <div>
                      <label className="block text-[12px] font-semibold text-on-surface mb-1">
                        Farm Name
                      </label>
                      <input
                        type="text"
                        value={farmDraft.farmName}
                        onChange={(e) =>
                          setFarmDraft((d) => ({ ...d, farmName: e.target.value }))
                        }
                        className="w-full h-11 rounded-xl border border-outline-variant px-3.5 text-[14px] focus:border-2 focus:border-primary-container focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-[12px] font-semibold text-on-surface mb-1">
                        Location
                      </label>
                      <input
                        type="text"
                        value={farmDraft.location}
                        onChange={(e) =>
                          setFarmDraft((d) => ({ ...d, location: e.target.value }))
                        }
                        className="w-full h-11 rounded-xl border border-outline-variant px-3.5 text-[14px] focus:border-2 focus:border-primary-container focus:outline-none"
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block text-[12px] font-semibold text-on-surface mb-1">
                          Acreage
                        </label>
                        <input
                          type="text"
                          value={farmDraft.acreage}
                          onChange={(e) =>
                            setFarmDraft((d) => ({ ...d, acreage: e.target.value }))
                          }
                          className="w-full h-11 rounded-xl border border-outline-variant px-3.5 text-[14px] focus:border-2 focus:border-primary-container focus:outline-none"
                        />
                      </div>
                      <div>
                        <label className="block text-[12px] font-semibold text-on-surface mb-1">
                          Storage Capacity
                        </label>
                        <input
                          type="text"
                          value={farmDraft.storageCapacity}
                          onChange={(e) =>
                            setFarmDraft((d) => ({
                              ...d,
                              storageCapacity: e.target.value,
                            }))
                          }
                          className="w-full h-11 rounded-xl border border-outline-variant px-3.5 text-[14px] focus:border-2 focus:border-primary-container focus:outline-none"
                        />
                      </div>
                    </div>
                    <div>
                      <label className="block text-[12px] font-semibold text-on-surface mb-1">
                        GSTIN
                      </label>
                      <input
                        type="text"
                        value={farmDraft.gstin}
                        onChange={(e) =>
                          setFarmDraft((d) => ({ ...d, gstin: e.target.value }))
                        }
                        className="w-full h-11 rounded-xl border border-outline-variant px-3.5 text-[14px] tabular-nums focus:border-2 focus:border-primary-container focus:outline-none"
                      />
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      onUpdateProfile(farmDraft);
                      setPanel(null);
                      onShowToast('Farm details saved');
                    }}
                    className="w-full h-12 rounded-xl bg-primary-container hover:bg-primary text-on-primary text-[14px] font-semibold"
                  >
                    Save Details
                  </button>
                </>
              )}

              {panel === 'bank' && (
                <>
                  <div className="space-y-3">
                    <div className="bg-surface-container-low rounded-xl p-3.5 border border-surface-container-high">
                      <p className="text-[11px] font-semibold text-on-surface-variant">
                        Settlement Account
                      </p>
                      <p className="font-display text-[17px] font-bold text-on-surface mt-0.5 tabular-nums">
                        {profile.accountMasked}
                      </p>
                    </div>
                    <div>
                      <label className="block text-[12px] font-semibold text-on-surface mb-1">
                        Bank &amp; Branch
                      </label>
                      <input
                        type="text"
                        value={bankDraft.bankName}
                        onChange={(e) =>
                          setBankDraft((d) => ({ ...d, bankName: e.target.value }))
                        }
                        className="w-full h-11 rounded-xl border border-outline-variant px-3.5 text-[14px] focus:border-2 focus:border-primary-container focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-[12px] font-semibold text-on-surface mb-1">
                        IFSC Code
                      </label>
                      <input
                        type="text"
                        value={bankDraft.ifsc}
                        onChange={(e) =>
                          setBankDraft((d) => ({ ...d, ifsc: e.target.value }))
                        }
                        className="w-full h-11 rounded-xl border border-outline-variant px-3.5 text-[14px] tabular-nums focus:border-2 focus:border-primary-container focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-[12px] font-semibold text-on-surface mb-1">
                        UPI Mandate ID
                      </label>
                      <input
                        type="text"
                        value={bankDraft.upiId}
                        onChange={(e) =>
                          setBankDraft((d) => ({ ...d, upiId: e.target.value }))
                        }
                        className="w-full h-11 rounded-xl border border-outline-variant px-3.5 text-[14px] focus:border-2 focus:border-primary-container focus:outline-none"
                      />
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      onUpdateProfile(bankDraft);
                      setPanel(null);
                      onShowToast('Bank details updated');
                    }}
                    className="w-full h-12 rounded-xl bg-primary-container hover:bg-primary text-on-primary text-[14px] font-semibold"
                  >
                    Save Payout Details
                  </button>
                </>
              )}

              {panel === 'kyc' && (
                <div className="space-y-3">
                  <div className="bg-secondary-container/50 border border-secondary-fixed-dim rounded-xl p-4 flex items-center gap-3">
                    <BadgeCheck className="w-7 h-7 text-primary shrink-0" />
                    <div>
                      <p className="font-display text-[16px] font-bold text-on-surface">
                        Verified Grower Account
                      </p>
                      <p className="text-[12px] text-on-surface-variant">
                        Mandi License &amp; GSTIN verified
                      </p>
                    </div>
                  </div>
                  <div className="divide-y divide-surface-container-high border border-surface-container-high rounded-xl px-4">
                    <div className="py-3 flex justify-between text-[13px]">
                      <span className="text-on-surface-variant">Authorized Signatory</span>
                      <span className="font-semibold text-on-surface">{profile.ownerName}</span>
                    </div>
                    <div className="py-3 flex justify-between text-[13px]">
                      <span className="text-on-surface-variant">GSTIN</span>
                      <span className="font-semibold text-on-surface tabular-nums">
                        {profile.gstin}
                      </span>
                    </div>
                    <div className="py-3 flex justify-between text-[13px]">
                      <span className="text-on-surface-variant">Contact Phone</span>
                      <span className="font-semibold text-on-surface tabular-nums">
                        {profile.phone}
                      </span>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setPanel(null)}
                    className="w-full h-11 rounded-xl bg-primary-container hover:bg-primary text-on-primary text-[14px] font-semibold"
                  >
                    Done
                  </button>
                </div>
              )}

              {panel === 'history' && (
                <div className="space-y-3">
                  <div className="grid grid-cols-2 gap-3">
                    <div className="bg-surface-container-low rounded-xl p-3 border border-surface-container-high">
                      <p className="text-[11px] font-semibold text-on-surface-variant">
                        Lifetime Volume
                      </p>
                      <p className="font-display text-[20px] font-bold text-on-surface tabular-nums mt-0.5">
                        {formatNumberIN(totalVolumeKg)} kg
                      </p>
                    </div>
                    <div className="bg-surface-container-low rounded-xl p-3 border border-surface-container-high">
                      <p className="text-[11px] font-semibold text-on-surface-variant">
                        Lifetime Value
                      </p>
                      <p className="font-display text-[20px] font-bold text-primary tabular-nums mt-0.5">
                        {formatINR(totalDealValue, false)}
                      </p>
                    </div>
                  </div>
                  <div className="divide-y divide-surface-container-high border border-surface-container-high rounded-xl overflow-hidden">
                    {orders.map((o) => (
                      <div key={o.id} className="p-3 flex items-center justify-between gap-2 text-[13px]">
                        <div>
                          <p className="font-semibold text-on-surface">{o.produceName}</p>
                          <p className="text-[12px] text-on-surface-variant">
                            {o.buyerName} · {o.acceptedDate}
                          </p>
                        </div>
                        <span className="font-display font-bold text-primary tabular-nums">
                          {formatINR(o.totalValue)}
                        </span>
                      </div>
                    ))}
                  </div>
                  <button
                    type="button"
                    onClick={() => setPanel(null)}
                    className="w-full h-11 rounded-xl bg-primary-container hover:bg-primary text-on-primary text-[14px] font-semibold"
                  >
                    Done
                  </button>
                </div>
              )}

              {panel === 'notifications' && (
                <div className="divide-y divide-surface-container-high">
                  <div className="py-3 flex items-center justify-between gap-3">
                    <div>
                      <p className="text-[14px] font-semibold text-on-surface">
                        Incoming Bid Alerts
                      </p>
                      <p className="text-[12px] text-on-surface-variant">
                        New &amp; accepted offers
                      </p>
                    </div>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={profile.notificationsEnabled}
                      onClick={() => {
                        onUpdateProfile({
                          notificationsEnabled: !profile.notificationsEnabled,
                        });
                        onShowToast('Notification preference updated');
                      }}
                      className={`relative inline-flex h-7 w-12 shrink-0 rounded-full border-2 border-transparent transition-colors ${
                        profile.notificationsEnabled
                          ? 'bg-primary-container'
                          : 'bg-surface-container-highest'
                      }`}
                    >
                      <span
                        className={`inline-block h-6 w-6 rounded-full bg-white shadow-sm transition-transform ${
                          profile.notificationsEnabled ? 'translate-x-5' : 'translate-x-0'
                        }`}
                      />
                    </button>
                  </div>
                  <div className="py-3 flex items-center justify-between gap-3">
                    <div>
                      <p className="text-[14px] font-semibold text-on-surface">
                        WhatsApp Deal Summaries
                      </p>
                      <p className="text-[12px] text-on-surface-variant">
                        Tickets &amp; contact cards
                      </p>
                    </div>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={profile.whatsappAlerts}
                      onClick={() => {
                        onUpdateProfile({ whatsappAlerts: !profile.whatsappAlerts });
                        onShowToast('WhatsApp preference updated');
                      }}
                      className={`relative inline-flex h-7 w-12 shrink-0 rounded-full border-2 border-transparent transition-colors ${
                        profile.whatsappAlerts
                          ? 'bg-primary-container'
                          : 'bg-surface-container-highest'
                      }`}
                    >
                      <span
                        className={`inline-block h-6 w-6 rounded-full bg-white shadow-sm transition-transform ${
                          profile.whatsappAlerts ? 'translate-x-5' : 'translate-x-0'
                        }`}
                      />
                    </button>
                  </div>
                </div>
              )}

              {panel === 'language' && (
                <div className="space-y-2.5">
                  {(['English', 'हिन्दी'] as const).map((lang) => (
                    <button
                      key={lang}
                      type="button"
                      onClick={() => {
                        onUpdateProfile({ language: lang });
                        onShowToast(`Language set to ${lang}`);
                        setPanel(null);
                      }}
                      className={`w-full h-12 px-4 rounded-xl border text-left font-semibold text-[14px] flex items-center justify-between transition-colors ${
                        profile.language === lang
                          ? 'border-primary-container bg-secondary-container/40 text-primary'
                          : 'border-surface-container-high hover:bg-surface-container-low text-on-surface'
                      }`}
                    >
                      <span>{lang}</span>
                      {profile.language === lang && <BadgeCheck className="w-4 h-4" />}
                    </button>
                  ))}
                </div>
              )}

              {panel === 'help' && (
                <div className="space-y-3 text-[14px] text-on-surface-variant">
                  <div className="bg-surface-container-low rounded-xl p-4 border border-surface-container-high space-y-2.5 text-on-surface">
                    <p className="font-semibold">Trade Desk Helpline</p>
                    <div className="flex items-center justify-between gap-2">
                      <span className="tabular-nums text-[13px]">
                        +91 1800 120 4480 (6 AM – 9 PM IST)
                      </span>
                      <button
                        type="button"
                        onClick={() => copyContact('+91 1800 120 4480', 'Helpline')}
                        className="inline-flex items-center gap-1 text-[12px] font-semibold text-primary hover:underline shrink-0"
                      >
                        <Copy className="w-3.5 h-3.5" />
                        <span>Copy</span>
                      </button>
                    </div>
                    <div className="flex items-center justify-between gap-2 pt-2 border-t border-surface-container-high">
                      <span className="text-[13px] text-on-surface-variant">
                        support@agriconnect.trade
                      </span>
                      <button
                        type="button"
                        onClick={() => copyContact('support@agriconnect.trade', 'Email')}
                        className="inline-flex items-center gap-1 text-[12px] font-semibold text-primary hover:underline shrink-0"
                      >
                        <Copy className="w-3.5 h-3.5" />
                        <span>Copy</span>
                      </button>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setPanel(null)}
                    className="w-full h-11 rounded-xl bg-primary-container hover:bg-primary text-on-primary text-[14px] font-semibold"
                  >
                    Done
                  </button>
                </div>
              )}

              {panel === 'signout' && (
                <div className="space-y-4">
                  <p className="text-[14px] text-on-surface-variant leading-relaxed">
                    Sign out of <span className="font-semibold text-on-surface">{profile.farmName}</span>?
                  </p>
                  <div className="grid grid-cols-2 gap-3">
                    <button
                      type="button"
                      onClick={() => setPanel(null)}
                      className="h-12 rounded-xl border border-outline-variant bg-surface-container-lowest text-on-surface text-[14px] font-semibold hover:bg-surface-container-low"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setPanel(null);
                        onToggleRole('seller');
                        onShowToast(`Signed out of ${profile.farmName}`);
                      }}
                      className="h-12 rounded-xl bg-error text-on-error text-[14px] font-semibold hover:opacity-95"
                    >
                      Sign Out
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
