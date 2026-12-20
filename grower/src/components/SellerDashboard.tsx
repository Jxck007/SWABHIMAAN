import {
  Banknote,
  Gavel,
  MapPin,
  Package,
  Plus,
  Scale,
} from 'lucide-react';
import { formatINR, formatNumberIN } from '../data/seedData';
import type { OrderRecord, ProduceListing } from '../types';
import { ProduceImage } from './ProduceImage';

interface SellerDashboardProps {
  farmName: string;
  location: string;
  activeListingsCount: number;
  pendingBidsCount: number;
  totalSaleVolumeKg: number;
  totalDealValue: number;
  recentOrder: OrderRecord | null;
  ownListings: ProduceListing[];
  getActiveBidCountForListing: (listingId: string) => number;
  onAddProduce: () => void;
  onOpenBids: (listingId?: string) => void;
  onOpenStock: () => void;
  onUpdateStock: (listing: ProduceListing) => void;
}

export function SellerDashboard({
  farmName,
  location,
  activeListingsCount,
  pendingBidsCount,
  totalSaleVolumeKg,
  totalDealValue,
  recentOrder,
  ownListings,
  getActiveBidCountForListing,
  onAddProduce,
  onOpenBids,
  onOpenStock,
  onUpdateStock,
}: SellerDashboardProps) {
  const kpis = [
    {
      label: 'Active Listings',
      value: String(activeListingsCount),
      unit: '',
      icon: Package,
      accent: false,
      onClick: onOpenStock,
    },
    {
      label: 'Open Bids',
      value: String(pendingBidsCount),
      unit: '',
      icon: Gavel,
      accent: true,
      onClick: () => onOpenBids(),
    },
    {
      label: 'Total Sale Volume',
      value: formatNumberIN(totalSaleVolumeKg),
      unit: 'kg',
      icon: Scale,
      accent: false,
      onClick: undefined,
    },
    {
      label: 'Total Deal Value',
      value: formatINR(totalDealValue),
      unit: '',
      icon: Banknote,
      accent: false,
      onClick: undefined,
    },
  ];

  const featuredLots = ownListings.slice(0, 4);

  return (
    <div className="space-y-6">
      {/* Desktop intro header */}
      <div className="hidden md:flex items-end justify-between gap-4">
        <div>
          <div className="flex items-center gap-1.5 text-[13px] text-on-surface-variant mb-1">
            <MapPin className="w-3.5 h-3.5 text-primary" />
            <span>{location}</span>
          </div>
          <h1 className="font-display text-[28px] font-bold tracking-tight text-on-surface leading-tight">
            {farmName}
          </h1>
        </div>
        <button
          type="button"
          onClick={onAddProduce}
          className="btn-primary-depress h-11 px-5 bg-primary-container hover:bg-primary active:scale-[0.98] transition-all text-on-primary text-[14px] font-semibold rounded-xl inline-flex items-center justify-center gap-2 shadow-xs whitespace-nowrap shrink-0"
        >
          <Plus className="w-4 h-4" strokeWidth={2.5} />
          <span>Add Produce</span>
        </button>
      </div>

      {/* 2x2 KPI Summary Grid on mobile, 4-col on desktop */}
      <section aria-label="Key Performance Indicators" className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        {kpis.map((kpi) => {
          const Icon = kpi.icon;
          const content = (
            <>
              <div className="flex items-center justify-between gap-2 w-full">
                <span className="text-[12px] font-semibold text-on-surface-variant leading-tight">
                  {kpi.label}
                </span>
                <span className="w-7 h-7 rounded-lg bg-surface-container-low text-primary flex items-center justify-center shrink-0">
                  <Icon className="w-4 h-4" />
                </span>
              </div>
              <div
                className={`font-display font-bold tracking-tight tabular-nums leading-tight ${
                  kpi.accent ? 'text-primary' : 'text-on-surface'
                } ${kpi.label === 'Total Deal Value' ? 'text-[19px] sm:text-[22px]' : 'text-[24px] sm:text-[26px]'}`}
              >
                {kpi.value}
                {kpi.unit && (
                  <span className="text-[12px] font-normal text-on-surface-variant ml-1">
                    {kpi.unit}
                  </span>
                )}
              </div>
            </>
          );
          if (!kpi.onClick) {
            return (
              <div
                key={kpi.label}
                className="text-left bg-surface-container-lowest border border-surface-container-high rounded-xl p-3.5 sm:p-4 tactile-card flex flex-col justify-between gap-2.5"
              >
                {content}
              </div>
            );
          }
          return (
            <button
              key={kpi.label}
              type="button"
              onClick={kpi.onClick}
              className="text-left bg-surface-container-lowest border border-surface-container-high hover:border-outline-variant rounded-xl p-3.5 sm:p-4 tactile-card flex flex-col justify-between gap-2.5 transition-all active:scale-[0.99] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            >
              {content}
            </button>
          );
        })}
      </section>

      {/* Primary Execution CTA (Mobile, matches Stitch) */}
      <section className="md:hidden">
        <button
          type="button"
          onClick={onAddProduce}
          className="btn-primary-depress w-full h-12 bg-primary-container hover:bg-primary active:scale-[0.98] transition-all text-on-primary text-[14px] font-semibold rounded-xl flex items-center justify-center gap-2 shadow-xs"
        >
          <Plus className="w-5 h-5" strokeWidth={2.5} />
          <span>Add Produce</span>
        </button>
      </section>

      {/* Balanced 2-Column Main Workspace on desktop */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-5 space-y-6">
          {/* Recent Deal Summary Card */}
          <section className="space-y-2.5">
            <div className="flex items-center justify-between px-0.5">
              <h2 className="font-display text-[18px] font-semibold text-on-surface">
                Recent Deal
              </h2>
            </div>

            {recentOrder ? (
              <div className="bg-surface-container-lowest border border-surface-container-high rounded-xl p-4 tactile-card space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h3 className="font-display text-[17px] font-bold text-on-surface leading-snug truncate">
                      {recentOrder.produceName}
                    </h3>
                    <p className="text-[12px] text-on-surface-variant mt-0.5 tabular-nums">
                      {formatNumberIN(recentOrder.confirmedQtyKg)} {recentOrder.unit} @{' '}
                      {formatINR(recentOrder.acceptedPricePerKg)}/{recentOrder.unit}
                    </p>
                    <p className="text-[12px] text-outline mt-1 truncate">
                      {recentOrder.buyerName}
                    </p>
                  </div>
                  <span className="text-[12px] font-semibold text-on-secondary-container bg-secondary-container px-3 h-7 inline-flex items-center rounded-full shrink-0">
                    Accepted
                  </span>
                </div>
                <div className="pt-2.5 border-t border-surface-container-high flex items-center justify-between">
                  <span className="text-[12px] font-semibold text-on-surface-variant">
                    Settlement Total
                  </span>
                  <span className="font-display text-[22px] font-bold text-primary tabular-nums">
                    {formatINR(recentOrder.totalValue)}
                  </span>
                </div>
              </div>
            ) : (
              <div className="bg-surface-container-lowest border border-surface-container-high rounded-xl p-6 text-center text-[13px] text-on-surface-variant">
                No closed deals yet.
              </div>
            )}
          </section>
        </div>

        {/* Desktop-rich Current Inventory Snapshot */}
        <section className="hidden lg:block lg:col-span-7 space-y-2.5">
          <div className="flex items-center justify-between px-0.5">
            <h2 className="font-display text-[18px] font-semibold text-on-surface">
              Current Inventory
            </h2>
            <button
              type="button"
              onClick={onOpenStock}
              className="text-[12px] font-semibold text-primary hover:underline underline-offset-2"
            >
              Manage All ({ownListings.length})
            </button>
          </div>
          <div className="bg-surface-container-lowest border border-surface-container-high rounded-xl divide-y divide-surface-container-high overflow-hidden tactile-card">
            {featuredLots.map((lot) => {
              const bidCount = getActiveBidCountForListing(lot.id);
              return (
                <div
                  key={lot.id}
                  className="p-4 flex items-center gap-4 hover:bg-surface-container-low/50 transition-colors"
                >
                  <ProduceImage
                    src={lot.imageUrl}
                    alt={lot.name}
                    className="w-14 h-14 rounded-lg shrink-0"
                  />
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <h3 className="font-display text-[15px] font-bold text-on-surface truncate">
                        {lot.name}
                      </h3>
                      <span
                        className={`text-[11px] font-semibold shrink-0 ${
                          lot.status === 'active'
                            ? 'text-primary'
                            : 'text-on-surface-variant'
                        }`}
                      >
                        · {lot.status === 'active' ? 'Active' : 'Paused'}
                      </span>
                    </div>
                    <p className="text-[12px] text-on-surface-variant mt-0.5">
                      {lot.category} · {lot.grade} ·{' '}
                      <span className="tabular-nums font-semibold text-on-surface">
                        {formatNumberIN(lot.availableStockKg)} {lot.unit}
                      </span>
                      {bidCount > 0 && (
                        <>
                          {' '}·{' '}
                          <span className="text-primary font-semibold">
                            {bidCount} {bidCount === 1 ? 'bid' : 'bids'}
                          </span>
                        </>
                      )}
                    </p>
                  </div>
                  <div className="text-right shrink-0 flex items-center gap-3">
                    <div>
                      <p className="font-display text-[16px] font-bold text-primary tabular-nums">
                        {formatINR(lot.pricePerUnit)}
                      </p>
                      <p className="text-[11px] text-on-surface-variant">/{lot.unit}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onUpdateStock(lot)}
                      className="h-9 px-3 rounded-lg bg-surface-container-low hover:bg-surface-container border border-surface-container-high text-[12px] font-semibold text-on-surface whitespace-nowrap transition-colors"
                    >
                      Update
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      </div>
    </div>
  );
}
