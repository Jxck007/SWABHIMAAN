import {
  Gavel,
  LayoutDashboard,
  Package,
  Store,
  User,
} from 'lucide-react';
import type { BuyerTab, SellerTab, UserRole } from '../types';

interface BottomNavProps {
  role: UserRole;
  sellerTab: SellerTab;
  buyerTab: BuyerTab;
  pendingBidsCount: number;
  buyerBidsCount: number;
  onSelectSellerTab: (tab: SellerTab) => void;
  onSelectBuyerTab: (tab: BuyerTab) => void;
}

export function BottomNav({
  role,
  sellerTab,
  buyerTab,
  pendingBidsCount,
  buyerBidsCount,
  onSelectSellerTab,
  onSelectBuyerTab,
}: BottomNavProps) {
  if (role === 'buyer') {
    const items: Array<{ id: BuyerTab; label: string; icon: typeof Store; badge?: number }> = [
      { id: 'marketplace', label: 'Market', icon: Store },
      { id: 'my-bids', label: 'My Bids', icon: Gavel, badge: buyerBidsCount > 0 ? buyerBidsCount : undefined },
      { id: 'account', label: 'Account', icon: User },
    ];

    return (
      <nav
        aria-label="Primary Navigation"
        className="fixed bottom-0 left-0 right-0 z-40 bg-surface-container-lowest/95 backdrop-blur-md border-t border-surface-container-high px-2 pt-1.5 pb-safe shadow-[0_-2px_10px_rgba(20,43,34,0.06)]"
      >
        <div className="grid grid-cols-3 gap-1.5 max-w-2xl mx-auto">
          {items.map((item) => {
            const Icon = item.icon;
            const isActive = buyerTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectBuyerTab(item.id)}
                className={`flex flex-col items-center justify-center rounded-xl py-1.5 px-1 min-h-[50px] transition-all duration-150 active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary ${
                  isActive
                    ? 'bg-secondary-container text-on-secondary-container'
                    : 'text-on-surface-variant hover:bg-surface-container-low'
                }`}
              >
                <span className="relative">
                  <Icon className="w-[21px] h-[21px]" strokeWidth={isActive ? 2.4 : 1.9} />
                  {item.badge !== undefined && (
                    <span className="absolute -top-1.5 -right-2.5 min-w-[16px] h-4 px-1 rounded-full bg-primary-container text-on-primary text-[10px] font-bold flex items-center justify-center tabular-nums">
                      {item.badge}
                    </span>
                  )}
                </span>
                <span className="text-[10px] sm:text-[11px] font-bold tracking-[0.02em] mt-0.5 whitespace-nowrap">
                  {item.label}
                </span>
              </button>
            );
          })}
        </div>
      </nav>
    );
  }

  const items: Array<{ id: SellerTab; label: string; icon: typeof LayoutDashboard; badge?: number }> = [
    { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { id: 'stock', label: 'My Stock', icon: Package },
    {
      id: 'bids',
      label: 'Incoming Bids',
      icon: Gavel,
      badge: pendingBidsCount > 0 ? pendingBidsCount : undefined,
    },
    { id: 'account', label: 'Account', icon: User },
  ];

  return (
    <nav
      aria-label="Primary Navigation"
      className="fixed bottom-0 left-0 right-0 z-40 bg-surface-container-lowest/95 backdrop-blur-md border-t border-surface-container-high px-1.5 sm:px-2 pt-1.5 pb-safe shadow-[0_-2px_10px_rgba(20,43,34,0.06)]"
    >
      <div className="grid grid-cols-4 gap-1 sm:gap-2 max-w-3xl mx-auto">
        {items.map((item) => {
          const Icon = item.icon;
          const isActive = sellerTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectSellerTab(item.id)}
              className={`flex flex-col items-center justify-center rounded-xl py-1.5 px-1 min-h-[50px] transition-all duration-150 active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary ${
                isActive
                  ? 'bg-secondary-container text-on-secondary-container'
                  : 'text-on-surface-variant hover:bg-surface-container-low'
              }`}
            >
              <span className="relative">
                <Icon className="w-[21px] h-[21px]" strokeWidth={isActive ? 2.4 : 1.9} />
                {item.badge !== undefined && (
                  <span className="absolute -top-1.5 -right-2.5 min-w-[16px] h-4 px-1 rounded-full bg-primary-container text-on-primary text-[10px] font-bold flex items-center justify-center tabular-nums">
                    {item.badge}
                  </span>
                )}
              </span>
              <span className="text-[10px] sm:text-[11px] font-bold tracking-[0.01em] mt-0.5 whitespace-nowrap">
                {item.label}
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
