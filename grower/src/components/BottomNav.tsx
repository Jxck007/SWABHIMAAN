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
import { RubberSegment } from './RubberSegment';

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
    const items: { id: BuyerTab; label: string; icon: typeof Store; badge?: number }[] = [
      { id: 'marketplace', label: c.market, icon: Store },
      { id: 'my-bids', label: c.offers, icon: FileText, badge: buyerBidsCount > 0 ? buyerBidsCount : undefined },
      { id: 'account', label: c.account, icon: User },
    ];

    return (
      <nav
        aria-label={c.nav}
        data-testid="grower-bottom-nav"
        className="grower-bottom-nav relative w-full z-40 bg-background px-3.5 pt-1 pb-safe"
      >
        <div className="max-w-2xl mx-auto mb-2">
          <RubberSegment
            items={items.map((item) => {
              const Icon = item.icon;
              return {
                value: item.id,
                label: item.label,
                render: (isActive) => (
                  <>
                    <span
                      className={`relative flex items-center justify-center w-6 h-6 transition-transform duration-200 ease-out motion-reduce:transition-none ${
                        isActive ? 'scale-100' : 'scale-[0.94]'
                      }`}
                    >
                      <Icon aria-hidden="true" className="w-[21px] h-[21px]" strokeWidth={isActive ? 2.4 : 1.9} />
                      {item.badge !== undefined && (
                        <span className="absolute -top-1 -right-2.5 min-w-[16px] h-4 px-1 rounded-full bg-primary-container text-on-primary text-[10px] font-bold flex items-center justify-center tabular-nums">
                          {item.badge}
                        </span>
                      )}
                    </span>
                    <span className="text-[11px] font-bold leading-tight mt-0.5 whitespace-nowrap text-center">
                      {item.label}
                    </span>
                  </>
                ),
              };
            })}
            value={buyerTab}
            onChange={(val) => onSelectBuyerTab(val as BuyerTab)}
            trackColor="var(--color-surface-container-lowest)"
            thumbColor="var(--color-secondary-container)"
            thumbBorderColor="var(--color-outline-variant)"
            textColor="var(--color-on-surface-variant)"
            activeTextColor="var(--color-primary)"
            size="md"
            radius={26}
            inset={6}
            equalSlots
            stretch={100}
            squash={3}
            speed={1}
            glide={75}
            draggable
            indicatorTestID="grower-nav-indicator"
          />
        </div>
      </nav>
    );
  }

  const items: { id: SellerTab; label: string; icon: typeof LayoutDashboard; badge?: number }[] = [
    { id: 'dashboard', label: c.home, icon: Home },
    { id: 'stock', label: c.inventory, icon: Package },
    {
      id: 'bids',
      label: c.incoming,
      icon: FileText,
      badge: pendingBidsCount > 0 ? pendingBidsCount : undefined,
    },
  ];

  return (
    <nav
      aria-label={c.nav}
      data-testid="grower-bottom-nav"
      className="grower-bottom-nav relative w-full z-40 bg-background px-3.5 pt-1 pb-safe"
    >
      <div className="max-w-3xl mx-auto mb-2">
        <RubberSegment
          items={items.map((item) => {
            const Icon = item.icon;
            return {
              value: item.id,
              label: item.label,
              testID: `grower-nav-${item.id}`,
              render: (isActive) => (
                <>
                  <span
                    className={`relative flex items-center justify-center w-6 h-6 transition-transform duration-200 ease-out motion-reduce:transition-none ${
                      isActive ? 'scale-100' : 'scale-[0.94]'
                    }`}
                  >
                    <Icon aria-hidden="true" className="w-[21px] h-[21px]" strokeWidth={isActive ? 2.4 : 1.9} />
                    {item.badge !== undefined && (
                      <span className="absolute -top-1 -right-2.5 min-w-[16px] h-4 px-1 rounded-full bg-primary-container text-on-primary text-[10px] font-bold flex items-center justify-center tabular-nums">
                        {item.badge}
                      </span>
                    )}
                  </span>
                  <span className="text-[11px] font-bold leading-tight mt-0.5 whitespace-nowrap text-center">
                    {item.label}
                  </span>
                </>
              ),
            };
          })}
          value={sellerTab}
          onChange={(val) => onSelectSellerTab(val as SellerTab)}
          trackColor="var(--color-surface-container-lowest)"
          thumbColor="var(--color-secondary-container)"
          thumbBorderColor="var(--color-outline-variant)"
          textColor="var(--color-on-surface-variant)"
          activeTextColor="var(--color-primary)"
          size="md"
          radius={26}
          inset={6}
          equalSlots
          stretch={100}
          squash={3}
          speed={1}
          glide={75}
          draggable
          indicatorTestID="grower-nav-indicator"
        />
      </div>
    </nav>
  );
}
