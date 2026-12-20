import { MapPin, ShoppingBag, Sprout, Store } from 'lucide-react';
import type { BuyerTab, SellerTab, UserRole } from '../types';

interface TopBarProps {
  farmName: string;
  location: string;
  role: UserRole;
  onSelectSellerTab: (tab: SellerTab) => void;
  onSelectBuyerTab: (tab: BuyerTab) => void;
}

export function TopBar({
  farmName,
  location,
  role,
  onSelectSellerTab,
  onSelectBuyerTab,
}: TopBarProps) {
  return (
    <header className="sticky top-0 z-40 w-full bg-surface-container-lowest/95 backdrop-blur-md border-b border-surface-container-high shadow-[0_1px_3px_rgba(20,43,34,0.04)]">
      <div className="max-w-6xl mx-auto flex items-center justify-between gap-4 px-4 sm:px-6 lg:px-8 py-2.5">
        {/* Brand mark */}
        <button
          type="button"
          onClick={() =>
            role === 'seller'
              ? onSelectSellerTab('dashboard')
              : onSelectBuyerTab('marketplace')
          }
          className="flex items-center gap-2.5 text-left shrink-0 group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary rounded-lg"
        >
          <div className="w-9 h-9 rounded-lg bg-secondary-container flex items-center justify-center text-primary shrink-0 transition-transform duration-150 group-active:scale-95">
            <Sprout className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <span className="block font-display text-[17px] font-extrabold tracking-tight text-on-surface leading-tight whitespace-nowrap">
              {farmName}
            </span>
            <span className="flex items-center gap-1 text-[12px] text-on-surface-variant leading-tight">
              <MapPin className="w-3 h-3 text-primary shrink-0" />
              <span className="truncate">{location}</span>
            </span>
          </div>
        </button>

        {/* Top-Right Seller / Role Indicator */}
        <button
          type="button"
          onClick={() => {
            if (role === 'seller') {
              if (window.parent !== window) {
                window.parent.postMessage({ type: 'open-profile' }, '*');
              } else {
                onSelectSellerTab('dashboard');
              }
            } else {
              onSelectBuyerTab('account');
            }
          }}
          aria-label={role === 'seller' ? 'Grower account' : 'Buyer account'}
          title={role === 'seller' ? 'Grower Account' : 'Buyer Account'}
          className="inline-flex items-center gap-1.5 h-8 px-3 rounded-full bg-secondary-container text-on-secondary-container text-[12px] font-bold shrink-0 hover:bg-primary-fixed active:scale-95 transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
        >
          {role === 'seller' ? (
            <Store className="w-3.5 h-3.5 shrink-0" />
          ) : (
            <ShoppingBag className="w-3.5 h-3.5 shrink-0" />
          )}
          <span>{role === 'seller' ? 'Grower' : 'Buyer'}</span>
        </button>
      </div>
    </header>
  );
}
