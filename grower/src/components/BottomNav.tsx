import {
  FileText,
  Home,
  LayoutDashboard,
  Package,
  Store,
  User,
} from 'lucide-react';
import { dashboardCopy, type DashboardLocale } from '../dashboard-copy';
import type { BuyerTab, SellerTab, UserRole } from '../types';

interface BottomNavProps {
  locale: DashboardLocale;
  role: UserRole;
  sellerTab: SellerTab;
  buyerTab: BuyerTab;
  pendingBidsCount: number;
  buyerBidsCount: number;
  onSelectSellerTab: (tab: SellerTab) => void;
  onSelectBuyerTab: (tab: BuyerTab) => void;
}

export function BottomNav({
  locale,
  role,
  sellerTab,
  buyerTab,
  pendingBidsCount,
  buyerBidsCount,
  onSelectSellerTab,
  onSelectBuyerTab,
}: BottomNavProps) {
  const c = dashboardCopy[locale];
  if (role === 'buyer') {
    const items: Array<{ id: BuyerTab; label: string; icon: typeof Store; badge?: number }> = [
      { id: 'marketplace', label: c.market, icon: Store },
      { id: 'my-bids', label: c.offers, icon: FileText, badge: buyerBidsCount > 0 ? buyerBidsCount : undefined },
      { id: 'account', label: c.account, icon: User },
    ];
    const activeIndex = items.findIndex((i) => i.id === buyerTab);

    return (
      <nav
        aria-label={c.nav}
        data-testid="grower-bottom-nav"
        className="grower-bottom-nav relative w-full z-40 bg-surface-container-lowest/95 backdrop-blur-md border-t border-surface-container-high px-2 pt-1.5 pb-safe shadow-[0_-2px_10px_rgba(20,43,34,0.06)]"
      >
        <div className="relative max-w-2xl mx-auto">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 grid grid-cols-3"
          >
            <div
              data-testid="grower-nav-indicator"
              className="nav-pill-glide h-full px-[3px]"
              style={{
                opacity: activeIndex >= 0 ? 1 : 0,
                transform: `translateX(${Math.max(0, activeIndex) * 100}%)`,
              }}
            >
              <div className="w-full h-full rounded-xl bg-secondary-container" />
            </div>
          </div>
          <div className="relative grid grid-cols-3 gap-1.5">
            {items.map((item) => {
              const Icon = item.icon;
              const isActive = buyerTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  aria-current={isActive ? "page" : undefined}
                  onClick={() => onSelectBuyerTab(item.id)}
                  className={`flex flex-col items-center justify-center rounded-xl py-1.5 px-1 min-h-[50px] transition-colors duration-200 active:scale-[0.96] active:transition-transform active:duration-100 motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary ${
                    isActive
                      ? 'text-on-secondary-container'
                      : 'text-on-surface-variant hover:text-on-surface'
                  }`}
                >
                  <span
                    className={`relative transition-transform duration-200 ease-out motion-reduce:transition-none ${
                      isActive ? 'scale-100' : 'scale-[0.94]'
                    }`}
                  >
                    <Icon aria-hidden="true" className="w-[21px] h-[21px]" strokeWidth={isActive ? 2.4 : 1.9} />
                    {item.badge !== undefined && (
                      <span className="absolute -top-1.5 -right-2.5 min-w-[16px] h-4 px-1 rounded-full bg-primary-container text-on-primary text-[10px] font-bold flex items-center justify-center tabular-nums">
                        {item.badge}
                      </span>
                    )}
                  </span>
                  <span className="text-[12px] font-bold leading-tight mt-0.5 whitespace-nowrap text-center">
                    {item.label}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </nav>
    );
  }

  const items: Array<{ id: SellerTab; label: string; icon: typeof LayoutDashboard; badge?: number }> = [
    { id: 'dashboard', label: c.home, icon: Home },
    { id: 'stock', label: c.inventory, icon: Package },
    {
      id: 'bids',
      label: c.incoming,
      icon: FileText,
      badge: pendingBidsCount > 0 ? pendingBidsCount : undefined,
    },
  ];
  const activeIndex = items.findIndex((i) => i.id === sellerTab);

  return (
    <nav
      aria-label={c.nav}
      data-testid="grower-bottom-nav"
      className="grower-bottom-nav relative w-full z-40 bg-background px-3.5 pt-1 pb-safe"
    >
      <div className="relative max-w-3xl mx-auto mb-2 bg-surface-container-lowest border border-surface-container-high rounded-[26px] p-1.5 shadow-[0_3px_14px_rgba(20,43,34,0.10)]">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-1.5 top-1.5 bottom-1.5 grid grid-cols-3"
        >
          <div
            data-testid="grower-nav-indicator"
            className="nav-pill-glide flex justify-center pt-1.5"
            style={{
              opacity: activeIndex >= 0 ? 1 : 0,
              transform: `translateX(${Math.max(0, activeIndex) * 100}%)`,
            }}
          >
            <div className="w-[53px] h-[29px] rounded-full bg-secondary-container" />
          </div>
        </div>
        <div className="relative grid grid-cols-3 gap-1 sm:gap-2">
          {items.map((item) => {
            const Icon = item.icon;
            const isActive = sellerTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                aria-current={isActive ? "page" : undefined}
                data-testid={`grower-nav-${item.id}`}
                onClick={() => onSelectSellerTab(item.id)}
                className={`flex flex-col items-center justify-center rounded-xl py-1.5 px-1 min-h-[50px] transition-colors duration-200 active:scale-[0.96] active:transition-transform active:duration-100 motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary ${
                  isActive
                    ? 'text-primary'
                    : 'text-on-surface-variant hover:text-on-surface'
                }`}
              >
                <span
                  className={`relative px-4 py-1 rounded-full transition-transform duration-200 ease-out motion-reduce:transition-none ${
                    isActive ? 'scale-100' : 'scale-[0.94]'
                  }`}
                >
                  <Icon aria-hidden="true" className="w-[21px] h-[21px]" strokeWidth={isActive ? 2.4 : 1.9} />
                  {item.badge !== undefined && (
                    <span className="absolute -top-1.5 -right-2.5 min-w-[16px] h-4 px-1 rounded-full bg-primary-container text-on-primary text-[10px] font-bold flex items-center justify-center tabular-nums">
                      {item.badge}
                    </span>
                  )}
                </span>
                <span className="text-[12px] font-bold leading-tight mt-0.5 whitespace-nowrap text-center">
                  {item.label}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </nav>
  );
}
