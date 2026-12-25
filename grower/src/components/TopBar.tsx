import { Bell, MapPin, ShoppingBag, Sprout, User } from 'lucide-react';
import { dashboardCopy, type DashboardLocale } from '../dashboard-copy';
import type { BuyerTab, SellerTab, UserRole } from '../types';

interface TopBarProps {
  locale: DashboardLocale;
  farmName: string;
  location: string;
  role: UserRole;
  unreadNotifications?: number;
  onOpenNotifications?: () => void;
  onSelectSellerTab: (tab: SellerTab) => void;
  onSelectBuyerTab: (tab: BuyerTab) => void;
}

export function TopBar({
  locale,
  farmName,
  location,
  role,
  unreadNotifications = 0,
  onOpenNotifications,
  onSelectSellerTab,
  onSelectBuyerTab,
}: TopBarProps) {
  const c = dashboardCopy[locale];
  return (
    <header className="grower-top-bar relative z-40 w-full bg-surface-container-lowest/95 backdrop-blur-md border-b border-surface-container-high shadow-[0_1px_3px_rgba(20,43,34,0.04)]">
      <div className="max-w-6xl mx-auto flex items-center justify-between gap-1.5 px-3 sm:px-6 lg:px-8 py-2.5">
        {/* Brand mark */}
        <button
          type="button"
          onClick={() =>
            role === 'seller'
              ? onSelectSellerTab('dashboard')
              : onSelectBuyerTab('marketplace')
          }
          className="flex items-center gap-2 text-left min-w-0 min-h-12 flex-1 group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary rounded-lg"
        >
          <div className="hidden min-[360px]:flex w-9 h-9 rounded-lg bg-secondary-container items-center justify-center text-primary shrink-0 transition-transform duration-150 group-active:scale-95">
            <Sprout className="w-5 h-5" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex flex-col min-w-0">
              <span className="block font-display text-[15px] sm:text-[17px] font-extrabold tracking-tight text-on-surface leading-tight break-words [overflow-wrap:anywhere]">
                {farmName}
              </span>
              {role === 'seller' && (
                <span className="text-[11px] font-semibold text-primary leading-relaxed">
                  {c.grower}
                </span>
              )}
            </div>
            <span className="flex items-center gap-1 text-[12px] text-on-surface-variant leading-tight">
              <MapPin className="w-3 h-3 text-primary shrink-0" />
              <span className="truncate">{location}</span>
            </span>
          </div>
        </button>

        {/* Top-Right Notification Bell + Profile Icon */}
        <div className="flex items-center gap-1.5 shrink-0">
          {onOpenNotifications && (
            <button
              type="button"
              onClick={onOpenNotifications}
              data-testid="grower-notifications"
              aria-label={unreadNotifications > 0 ? `${c.notifications} ${unreadNotifications}` : c.notifications}
              title={c.notifications}
              className="relative inline-flex items-center justify-center w-12 h-12 rounded-full bg-surface-container-low border border-surface-container-high text-primary hover:bg-secondary-container active:scale-95 transition-all"
            >
              <Bell aria-hidden="true" className="w-[17px] h-[17px]" strokeWidth={2.1} />
              {unreadNotifications > 0 && (
                <span className="absolute -top-0.5 -right-0.5 min-w-[16px] h-4 px-1 rounded-full bg-error text-white text-[10px] font-bold flex items-center justify-center tabular-nums">
                  {unreadNotifications}
                </span>
              )}
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              if (role === 'seller') {
                const nativeBridge=(window as unknown as {ReactNativeWebView?:{postMessage?:(payload:string)=>void}}).ReactNativeWebView;
                if (typeof nativeBridge?.postMessage==='function') {
                  nativeBridge.postMessage(JSON.stringify({type:'open-profile'}));
                  return;
                }
                if (window.parent !== window) {
                  try {
                    const parent=new URL(document.referrer);
                    if (parent.protocol==='https:' || parent.protocol==='http:') window.parent.postMessage({type:'open-profile'},parent.origin);
                  } catch { /* No verified parent origin: never send to an unknown host. */ }
                  return;
                }
                onSelectSellerTab('account');
              } else {
                onSelectBuyerTab('account');
              }
            }}
            data-testid={role === "seller" ? "grower-embedded-profile" : undefined}
            aria-label={role === 'seller' ? c.growerProfile : c.buyerAccount}
            title={role === 'seller' ? c.growerProfile : c.buyerAccount}
            className="inline-flex items-center justify-center w-12 h-12 rounded-full bg-secondary-container text-primary shrink-0 hover:bg-primary-fixed active:scale-95 transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
          >
            {role === 'seller' ? (
              <User className="w-[18px] h-[18px]" strokeWidth={2.1} />
            ) : (
              <ShoppingBag className="w-[18px] h-[18px]" strokeWidth={2.1} />
            )}
          </button>
        </div>
      </div>
    </header>
  );
}
