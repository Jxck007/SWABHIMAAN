import { Bell, MapPin, ShoppingBag, Sprout, User } from 'lucide-react';
import growerRole from '../assets/images/role-grower.webp';
import { dashboardCopy, type DashboardLocale } from '../dashboard-copy';
import type { BuyerTab, SellerTab, UserRole } from '../types';

interface TopBarProps {
  locale: DashboardLocale;
  farmName: string;
  location: string;
  role: UserRole;
  bothWorkspaces?: boolean;
  workspaceCompact?: boolean;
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
  bothWorkspaces=false,
  workspaceCompact=false,
  unreadNotifications = 0,
  onOpenNotifications,
  onSelectSellerTab,
  onSelectBuyerTab,
}: TopBarProps) {
  const c = dashboardCopy[locale];
  return (
    <header className="grower-top-bar relative z-40 w-full bg-surface-container-lowest/95 backdrop-blur-md border-b border-surface-container-high shadow-[0_1px_3px_rgba(20,43,34,0.04)]">
      <div className="max-w-6xl mx-auto flex items-center justify-between gap-1.5 px-4 py-1">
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
          <div className="flex w-[34px] h-[34px] rounded-[10px] bg-secondary-container items-center justify-center text-primary shrink-0 transition-transform duration-150 group-active:scale-95">
            {role==='seller'?<img src={growerRole} alt="" className="w-[34px] h-[34px] object-contain rounded-[10px]" />:<Sprout className="w-5 h-5" />}
          </div>
          <div className="min-w-0 flex-1 pt-[6px]">
            <div className="flex flex-col min-w-0">
              <span className="relative inline-block w-fit max-w-full font-display text-[16px] font-bold leading-[22px] tracking-[.15px] text-primary break-words [overflow-wrap:anywhere]">
                {farmName==='SWABHIMAAN'&&<span aria-hidden="true" className="absolute w-[18px] h-3 left-1/2 ml-[6px] -top-2 pointer-events-none"><span className="absolute w-[7px] h-[10px] left-0.5 top-[3px] bg-[#2F815C] rounded-tl-[6px] rounded-br-[6px] -rotate-[44deg]"/><span className="absolute w-[7px] h-[13px] left-[9px] top-0 bg-[#2F815C] rounded-tl-[6px] rounded-br-[6px] rotate-[30deg]"/></span>}
                {farmName}
              </span>

            </div>
            <span className="flex items-center gap-1 text-[11px] text-primary leading-tight">
              {role==='seller'?<span data-testid="grower-active-role" className="shrink-0">{bothWorkspaces&&!workspaceCompact?(locale==='ta'?'இரண்டும்':locale==='hi'?'दोनों':'Both'):c.grower}{location?' ·':''}</span>:<MapPin className="w-3 h-3 text-primary shrink-0" />}
              {location&&<span className="truncate">{location}</span>}
            </span>
          </div>
        </button>

        {/* Top-Right Notification Bell + Profile Icon */}
        <div className="flex items-center gap-1 shrink-0">
          {onOpenNotifications && (
            <button
              type="button"
              onClick={onOpenNotifications}
              data-testid="grower-notifications"
              aria-label={unreadNotifications > 0 ? `${c.notifications} ${unreadNotifications}` : c.notifications}
              title={c.notifications}
              className="group inline-flex items-center justify-center w-12 h-12 rounded-xl text-primary shrink-0 active:scale-95 transition-transform duration-150 motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            >
              <span aria-hidden="true" data-testid="grower-notification-surface" className="relative inline-flex w-10 h-10 rounded-[18px] bg-secondary-container border border-surface-container-high items-center justify-center pointer-events-none">
                <Bell className="w-[17px] h-[17px]" strokeWidth={2.1} />
                {unreadNotifications > 0 && (
                  <span data-testid="grower-notification-badge" className="absolute -top-px -right-px min-w-[18px] h-[18px] px-1 rounded-full bg-[#dc2626] text-white text-[10px] font-bold flex items-center justify-center tabular-nums">
                    {unreadNotifications > 9 ? '9+' : unreadNotifications}
                  </span>
                )}
              </span>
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
            className="group inline-flex items-center justify-center w-12 h-12 rounded-xl text-primary shrink-0 active:scale-95 transition-transform duration-150 motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
          >
            <span aria-hidden="true" data-testid="grower-profile-surface" className="inline-flex w-10 h-10 rounded-[18px] bg-secondary-container items-center justify-center pointer-events-none">
              {role === 'seller' ? (
                <User className="w-[18px] h-[18px]" strokeWidth={2.1} />
              ) : (
                <ShoppingBag className="w-[18px] h-[18px]" strokeWidth={2.1} />
              )}
            </span>
          </button>
        </div>
      </div>
    </header>
  );
}
