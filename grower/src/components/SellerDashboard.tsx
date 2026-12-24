import { useState } from 'react';
import {
  Banknote,
  CheckCircle2,
  Gavel,
  MapPin,
  MessageCircle,
  Package,
  Phone,
  Plus,
  Scale,
  X,
} from 'lucide-react';
import { formatINR, formatNumberIN, getTelUrl, getWhatsAppUrl } from '../data/seedData';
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
  recentOrders?: OrderRecord[];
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
  totalDealValue,
  recentOrder,
  recentOrders,
  ownListings,
  onAddProduce,
  onOpenBids,
  onOpenStock,
}: SellerDashboardProps) {
  const dealsToShow = (recentOrders && recentOrders.length > 0
    ? recentOrders
    : recentOrder
      ? [recentOrder]
      : []
  ).slice(0, 4);
  const [selectedDeal, setSelectedDeal] = useState<OrderRecord | null>(null);
  const orders = recentOrders ?? (recentOrder ? [recentOrder] : []);
  const quantities = (unit: string) => ({
    ready: ownListings.filter(l => l.unit === unit).reduce((sum,l) => sum+l.availableStockKg,0),
    reserved: ownListings.filter(l => l.unit === unit).reduce((sum,l) => sum+l.reservedStockKg,0),
    sold: orders.filter(o => o.unit === unit).reduce((sum,o) => sum+o.confirmedQtyKg,0),
  });
  const kg = quantities('kg'), boxes = quantities('box');
  const formatQty = (kg: number, boxes: number) => `${formatNumberIN(kg)} kg${boxes ? ' · ' + formatNumberIN(boxes) + ' boxes' : ''}`;

  const kpis = [
    {
      label: 'Active Inventory',
      value: String(activeListingsCount),
      unit: 'lots',
      sub: formatQty(kg.ready, boxes.ready) + " ready",
      icon: Package,
      iconBg: 'bg-emerald-100 text-emerald-700',
      borderTint: 'border-emerald-200/80',
      accent: false,
      onClick: onOpenStock,
    },
    {
      label: 'Open Bids',
      value: String(pendingBidsCount),
      unit: '',
      sub: pendingBidsCount > 0 ? 'Awaiting response' : 'All caught up',
      icon: Gavel,
      iconBg: 'bg-amber-100 text-amber-700',
      borderTint: 'border-amber-200/80',
      accent: true,
      onClick: () => onOpenBids(),
    },
    {
      label: 'Sale Volume',
      value: formatQty(kg.sold, boxes.sold),
      unit: '',
      sub: 'Confirmed deals',
      icon: Scale,
      iconBg: 'bg-sky-100 text-sky-700',
      borderTint: 'border-sky-200/80',
      accent: false,
      onClick: undefined,
    },
    {
      label: 'Deal Value',
      value: formatINR(totalDealValue),
      unit: '',
      sub: 'Recorded deals',
      icon: Banknote,
      iconBg: 'bg-teal-100 text-teal-800',
      borderTint: 'border-teal-200/80',
      accent: true,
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

      {/* Colorful KPI Summary Grid */}
      <section aria-label="Key Performance Indicators" className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        {kpis.map((kpi) => {
          const Icon = kpi.icon;
          const content = (
            <>
              <div className="flex items-center justify-between gap-2 w-full">
                <span className="text-[12px] font-semibold text-on-surface-variant leading-tight">
                  {kpi.label}
                </span>
                <span className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${kpi.iconBg}`}>
                  <Icon className="w-4 h-4" />
                </span>
              </div>
              <div>
                <div
                  className={`font-display font-bold tracking-tight tabular-nums leading-tight ${
                    kpi.accent ? 'text-primary' : 'text-on-surface'
                  } ${kpi.label === 'Deal Value' ? 'text-[19px] sm:text-[22px]' : 'text-[24px] sm:text-[26px]'}`}
                >
                  {kpi.value}
                  {kpi.unit && (
                    <span className="text-[12px] font-normal text-on-surface-variant ml-1">
                      {kpi.unit}
                    </span>
                  )}
                </div>
                <p className="text-[11px] font-medium text-on-surface-variant mt-1 truncate">
                  {kpi.sub}
                </p>
              </div>
            </>
          );
          if (!kpi.onClick) {
            return (
              <div
                key={kpi.label}
                className={`text-left bg-surface-container-lowest border ${kpi.borderTint} rounded-xl p-3.5 sm:p-4 tactile-card flex flex-col justify-between gap-2.5`}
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
              className={`text-left bg-surface-container-lowest border ${kpi.borderTint} hover:border-primary/40 rounded-xl p-3.5 sm:p-4 tactile-card flex flex-col justify-between gap-2.5 transition-all active:scale-[0.99] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary`}
            >
              {content}
            </button>
          );
        })}
      </section>

      {/* Primary Execution CTA (Mobile) */}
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

      <section className="bg-surface-container-lowest border border-surface-container-high rounded-xl p-4 space-y-2">
        <h2 className="font-display text-[15px] font-bold text-on-surface">Stock in active bids</h2>
        <p className="text-lg font-semibold text-on-surface">{formatQty(kg.reserved, boxes.reserved)}</p>
        <button type="button" onClick={() => onOpenBids()} className="min-h-11 text-primary font-semibold text-sm">View open bids</button>
      </section>

      {/* Recent Deals (2x2 Card Grid with Produce Image) */}
      <section className="space-y-2.5">
        <div className="flex items-center justify-between px-0.5">
          <h2 className="font-display text-[18px] font-semibold text-on-surface">
            Recent Deal
          </h2>
        </div>

        {dealsToShow.length > 0 ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {dealsToShow.map((order) => {
              const matchedLot = ownListings.find((l) => l.id === order.listingId);
              return (
                <button
                  key={order.id}
                  type="button"
                  onClick={() => setSelectedDeal(order)}
                  className="text-left bg-surface-container-lowest border border-surface-container-high hover:border-primary/40 rounded-xl p-4 tactile-card space-y-3 transition-colors"
                >
                  <div className="flex items-start gap-3">
                    {matchedLot?.imageUrl && (
                      <ProduceImage
                        src={matchedLot.imageUrl}
                        alt={order.produceName}
                        className="w-14 h-14 rounded-lg shrink-0"
                      />
                    )}
                    <div className="flex-1 min-w-0">
                      <div className="flex items-start justify-between gap-2">
                        <h3 className="font-display text-[16px] font-bold text-on-surface leading-snug truncate">
                          {order.produceName}
                        </h3>
                        <span className="text-[11px] font-semibold text-on-secondary-container bg-secondary-container px-2.5 h-6 inline-flex items-center gap-1 rounded-full shrink-0">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>Accepted</span>
                        </span>
                      </div>
                      <p className="text-[15px] font-bold text-on-surface mt-1 tabular-nums">
                        {formatNumberIN(order.confirmedQtyKg)} {order.unit} ·{' '}
                        <span className="text-primary">
                          {formatINR(order.acceptedPricePerKg)}/{order.unit}
                        </span>
                      </p>
                      <p className="text-[12px] text-outline mt-0.5 truncate">
                        {order.buyerName}
                      </p>
                    </div>
                  </div>
                  <div className="pt-2.5 border-t border-surface-container-high flex items-center justify-between">
                    <span className="text-[12px] font-semibold text-on-surface-variant">
                      Total Value
                    </span>
                    <span className="font-display text-[20px] font-bold text-primary tabular-nums">
                      {formatINR(order.totalValue)}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        ) : (
          <div className="bg-surface-container-lowest border border-surface-container-high rounded-xl p-6 text-center text-[13px] text-on-surface-variant">
            No closed deals yet.
          </div>
        )}
      </section>

      {selectedDeal && (() => {
        const matchedLot = ownListings.find((l) => l.id === selectedDeal.listingId);
        return (
          <div
            className="fixed inset-0 z-50 bg-inverse-surface/65 backdrop-blur-[2px] flex items-end md:items-center justify-center p-0 md:p-4 animate-fade-in"
            onClick={() => setSelectedDeal(null)}
          >
            <section
              role="dialog"
              aria-modal="true"
              onClick={(e) => e.stopPropagation()}
              className="w-full md:max-w-md bg-surface-container-lowest rounded-t-3xl md:rounded-2xl overflow-hidden shadow-xl border border-surface-container-high"
            >
              <div className="px-5 py-3.5 flex items-center justify-between border-b border-surface-container-high">
                <div>
                  <h3 className="font-display text-[17px] font-bold text-on-surface">
                    {selectedDeal.produceName}
                  </h3>
                  <p className="text-[12px] text-on-surface-variant">
                    {selectedDeal.orderCode} · {selectedDeal.acceptedDate}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedDeal(null)}
                  aria-label="Close"
                  className="w-8 h-8 rounded-full flex items-center justify-center text-on-surface-variant hover:bg-surface-container-low"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="p-5 space-y-4">
                {matchedLot?.imageUrl && (
                  <ProduceImage
                    src={matchedLot.imageUrl}
                    alt={selectedDeal.produceName}
                    className="w-full h-44 rounded-xl"
                  />
                )}

                <div className="bg-surface-container-low/70 border border-surface-container-high rounded-xl p-3 space-y-1">
                  <p className="text-[11px] font-bold uppercase tracking-wide text-on-surface-variant">
                    Item Details
                  </p>
                  <p className="text-[13px] font-semibold text-on-surface">
                    {selectedDeal.produceName} · {matchedLot?.category ?? 'Produce'} ·{' '}
                    {selectedDeal.grade}
                  </p>
                  <p className="text-[12px] text-on-surface-variant">
                    {matchedLot?.storageNote || selectedDeal.deliveryNote}
                  </p>
                </div>

                <div className="bg-surface-container-lowest border border-surface-container-high rounded-xl p-3 space-y-1.5">
                  <p className="text-[11px] font-bold uppercase tracking-wide text-on-surface-variant">
                    Buyer Contact
                  </p>
                  <p className="text-[15px] font-bold text-on-surface">{selectedDeal.buyerName}</p>
                  <a
                    href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(selectedDeal.buyerLocation)}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-[13px] text-on-surface-variant hover:text-primary flex items-center justify-between gap-2 group"
                  >
                    <span className="flex items-center gap-1.5 min-w-0 group-hover:underline">
                      <MapPin className="w-3.5 h-3.5 text-primary shrink-0" />
                      <span className="truncate">{selectedDeal.buyerLocation}</span>
                    </span>
                    <span className="w-7 h-7 rounded-lg bg-emerald-100 group-hover:bg-emerald-200 text-primary flex items-center justify-center shrink-0 transition-colors">
                      <MapPin className="w-3.5 h-3.5" />
                    </span>
                  </a>
                  <a
                    href={getTelUrl(selectedDeal.buyerPhone)}
                    className="text-[13px] font-semibold text-primary hover:underline flex items-center gap-1.5 tabular-nums w-fit"
                  >
                    <Phone className="w-3.5 h-3.5 shrink-0" />
                    <span>{selectedDeal.buyerPhone}</span>
                  </a>
                </div>

                <div className="bg-surface-container-low border border-surface-container-high rounded-xl p-3.5 space-y-3">
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <p className="text-[11px] font-semibold text-on-surface-variant">
                        Accepted Rate
                      </p>
                      <p className="font-display text-[17px] font-bold text-primary tabular-nums mt-0.5">
                        {formatINR(selectedDeal.acceptedPricePerKg)}/{selectedDeal.unit}
                      </p>
                    </div>
                    <div>
                      <p className="text-[11px] font-semibold text-on-surface-variant">Quantity</p>
                      <p className="font-display text-[17px] font-bold text-on-surface tabular-nums mt-0.5">
                        {formatNumberIN(selectedDeal.confirmedQtyKg)} {selectedDeal.unit}
                      </p>
                    </div>
                  </div>
                  <div className="pt-2.5 border-t border-surface-container-high">
                    <p className="text-[11px] font-semibold text-on-surface-variant">
                      Total Value
                    </p>
                    <p className="font-display text-[22px] font-bold text-primary tabular-nums mt-0.5">
                      {formatINR(selectedDeal.totalValue)}
                    </p>
                  </div>
                </div>
              </div>

              <div className="px-5 py-3.5 border-t border-surface-container-high flex items-center gap-2.5">
                <a
                  href={getTelUrl(selectedDeal.buyerPhone)}
                  className="flex-1 h-11 rounded-xl bg-primary-container hover:bg-primary text-on-primary text-[13px] font-semibold inline-flex items-center justify-center gap-1.5"
                >
                  <Phone className="w-4 h-4" />
                  <span>Call Buyer</span>
                </a>
                <a
                  href={getWhatsAppUrl(
                    selectedDeal.buyerPhone,
                    `Hello ${selectedDeal.buyerName}, regarding our SWABHIMAAN deal ${selectedDeal.orderCode}.`
                  )}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex-1 h-11 rounded-xl bg-surface-container-low hover:bg-surface-container border border-primary-container text-primary text-[13px] font-semibold inline-flex items-center justify-center gap-1.5"
                >
                  <MessageCircle className="w-4 h-4" />
                  <span>WhatsApp</span>
                </a>
              </div>
            </section>
          </div>
        );
      })()}
    </div>
  );
}
