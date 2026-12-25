import { Fragment, useState } from 'react';
import {
  Check,
  CheckCircle2,
  ChevronRight,
  Gavel,
  MapPin,
  MessageCircle,
  Package,
  Phone,
  Plus,
  X,
} from 'lucide-react';
import { formatINR, formatNumberIN, getTelUrl, getWhatsAppUrl } from '../data/seedData';
import type { OrderRecord, ProduceListing } from '../types';
import { displayTime } from '../display-copy';
import { useGrowerLocale } from '../locale';
import { useDialogScope } from '../hooks/useDialogScope';
import { ProduceImage } from './ProduceImage';
import { dashboardCopy, type DashboardLocale } from '../dashboard-copy';

interface SellerDashboardProps {
  locale: DashboardLocale;
  farmName: string;
  location: string;
  activeListingsCount: number;
  pendingBidsCount: number;
  recentOrder: OrderRecord | null;
  recentOrders?: OrderRecord[];
  ownListings: ProduceListing[];
  onAddProduce: () => void;
  onOpenBids: (listingId?: string) => void;
  onOpenStock: () => void;
  profileCompletion?: 1|2|3|null;
  onContinueProfile?: () => void;
}

export function SellerDashboard({
  locale,
  farmName,
  location,
  activeListingsCount,
  pendingBidsCount,
  recentOrder,
  recentOrders,
  ownListings,
  onAddProduce,
  onOpenBids,
  onOpenStock,
  profileCompletion,
  onContinueProfile,
}: SellerDashboardProps) {
  const dealsToShow = (recentOrders && recentOrders.length > 0
    ? recentOrders
    : recentOrder
      ? [recentOrder]
      : []
  ).slice(0, 4);
  const [selectedDeal, setSelectedDeal] = useState<OrderRecord | null>(null);
  const dialogRef = useDialogScope(Boolean(selectedDeal), () => setSelectedDeal(null));
  const orders = recentOrders ?? (recentOrder ? [recentOrder] : []);
  const c = dashboardCopy[locale];
  const { category, grade } = useGrowerLocale();
  // availableStock includes reserved stock in the existing store. Split it, never count it twice.
  const quantities = (unit: 'kg' | 'box') => {
    const lots = ownListings.filter(l => l.unit === unit);
    const ready = lots.reduce((sum, l) => sum + Math.max(0, l.availableStockKg - l.reservedStockKg), 0);
    const reserved = lots.reduce((sum, l) => sum + Math.max(0, Math.min(l.availableStockKg, l.reservedStockKg)), 0);
    const sold = orders.filter(o => o.unit === unit).reduce((sum, o) => sum + o.confirmedQtyKg, 0);
    return { unit, ready, reserved, sold };
  };
  const kg = quantities('kg');
  const boxes = quantities('box');
  const unitsWithData = [kg, boxes].filter(item => item.ready || item.reserved || item.sold);
  const units = unitsWithData.length ? unitsWithData : [kg];
  // Use exact order records rather than untraceable historical fixture aggregates.
  const dealValue = orders.reduce((sum, order) => sum + order.totalValue, 0);
  const displayUnit = (unit: string) => unit === 'kg' || unit === 'box' ? c[unit] : unit;
  const formatQty = (qty: number, unit: string) => `${formatNumberIN(qty)} ${displayUnit(unit)}`;
  return (
    <div className="space-y-4" data-testid="seller-dashboard">
      <div className="hidden md:block min-w-0">
        <p className="flex items-center gap-1.5 text-sm text-on-surface-variant"><MapPin aria-hidden="true" className="w-4 h-4 shrink-0 text-primary" />{location}</p>
        <h1 className="font-display text-[28px] font-bold text-on-surface break-words">{farmName}</h1>
      </div>
      {(profileCompletion===1||profileCompletion===2)&&onContinueProfile&&(
        <section data-testid="dashboard-profile-progress" aria-labelledby="profile-progress-title" className="rounded-2xl bg-surface-container-lowest border border-surface-container-high p-4 space-y-2">
          <h2 id="profile-progress-title" className="font-display font-bold text-[16px] text-on-surface">{c.completeProfile}</h2>
          <div role="progressbar" aria-label={c.profileProgress} aria-valuemin={0} aria-valuemax={3} aria-valuenow={profileCompletion}
            aria-valuetext={c.profileStep(profileCompletion+1)} data-testid="profile-progress">
            <div aria-hidden="true" className="flex items-center gap-[7px]">
              {[0,1,2].map(i=><Fragment key={i}>
                {i>0&&<div className="flex-1 h-0.5 rounded-full bg-surface-container-high overflow-hidden"><div className={`h-full rounded-full bg-primary transition-transform duration-[240ms] ease-out origin-left motion-reduce:transition-none ${i<=profileCompletion?'scale-x-100':'scale-x-0'}`}/></div>}
                <span className={`w-6 h-6 shrink-0 rounded-full flex items-center justify-center text-[12px] font-semibold ${i<=profileCompletion?'bg-primary text-on-primary':'bg-surface-container-high text-on-surface-variant'}`}>
                  {i<profileCompletion?<Check aria-hidden="true" size={14} strokeWidth={2.3}/>:i+1}
                </span>
              </Fragment>)}
            </div>
          </div>
          <button type="button" data-testid="dashboard-profile-next" onClick={onContinueProfile} className="w-full min-h-12 flex items-center justify-between gap-2 text-left rounded-xl font-semibold text-[14px] text-primary active:opacity-75 transition-opacity motion-reduce:transition-none">
            <span>{profileCompletion===1?c.verifyBusiness:c.verifyIdentity}</span><ChevronRight aria-hidden="true" size={18} className="shrink-0"/>
          </button>
        </section>
      )}
      <button
        type="button"
        onClick={onAddProduce}
        data-testid="seller-add-produce"
        className="btn-primary-depress w-full min-h-[62px] p-3 rounded-2xl bg-primary text-on-primary flex items-center gap-3 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary transition-opacity active:opacity-85 motion-reduce:transition-none"
      >
        <span className="w-9 h-9 rounded-lg bg-white/15 flex items-center justify-center shrink-0"><Plus aria-hidden="true" className="w-5 h-5" strokeWidth={2.5} /></span>
        <span className="min-w-0 flex-1 font-semibold text-base break-words">{c.add}</span>
        <span aria-hidden="true" className="text-2xl leading-none">›</span>
      </button>
      <section aria-label={c.overview} className="grid grid-cols-2 gap-2.5">
        <button type="button" data-testid="seller-stock-link" onClick={onOpenStock}
          className="text-left min-w-0 rounded-2xl p-3 border border-surface-container-high bg-surface-container-lowest tactile-card flex flex-col items-start gap-2 min-h-[120px] focus-visible:ring-2 focus-visible:ring-primary transition-opacity active:opacity-80 motion-reduce:transition-none">
          <span className="w-8 h-8 rounded-lg bg-secondary-container flex items-center justify-center"><Package aria-hidden="true" className="w-4 h-4 text-primary" /></span>
          <span className="text-[13px] font-semibold text-on-surface-variant leading-relaxed break-words">{c.active}</span>
          <span className="text-3xl font-display font-bold tabular-nums leading-none">{activeListingsCount}</span>
        </button>
        <button type="button" data-testid="seller-bids-link" onClick={() => onOpenBids()}
          className="text-left min-w-0 rounded-2xl p-3 border border-surface-container-high bg-surface-container-lowest tactile-card flex flex-col items-start gap-2 min-h-[120px] focus-visible:ring-2 focus-visible:ring-primary transition-opacity active:opacity-80 motion-reduce:transition-none">
          <span className="w-8 h-8 rounded-lg bg-amber-100 flex items-center justify-center"><Gavel aria-hidden="true" className="w-4 h-4 text-amber-700" /></span>
          <span className="text-[13px] font-semibold text-on-surface-variant leading-relaxed break-words">{c.openBids}</span>
          <span className="text-3xl font-display font-bold tabular-nums leading-none">{pendingBidsCount}</span>
        </button>
        <section aria-labelledby="stock-chart-title" className="col-span-2 min-w-0 bg-surface-container-lowest border border-surface-container-high rounded-2xl p-4 space-y-4">
          <h2 id="stock-chart-title" className="font-display text-[16px] font-bold text-on-surface">{c.stockSummary}</h2>
          {units.map((item, index) => {
            const total = item.ready + item.reserved;
            const share = (value: number) => total > 0 ? `${100 * value / total}%` : '0%';
            return (
            <div key={item.unit} className={`${index > 0 ? 'border-t border-surface-container-high pt-4 ' : ''}min-w-0 space-y-3`} data-testid={`seller-stock-${item.unit}`}>
              <div>
                <h3 className="text-[13px] font-semibold text-on-surface-variant">{c.inventoryTotal}</h3>
                <p data-testid="seller-stock-total" className="font-display text-[25px] leading-tight font-bold text-on-surface tabular-nums break-words">{formatQty(total, item.unit)}</p>
              </div>
              {/* Only real inventory. Both bars share the same total for this
                  unit; actual quantities are readable without color or a legend. */}
              <div className="space-y-3">
                {([
                  ['ready', c.unreserved, item.ready, 'bg-primary'],
                  ['reserved', c.reserved, item.reserved, 'bg-pending'],
                ] as const).map(([key, label, value, color]) => (
                  <div key={key} className="min-w-0 space-y-1.5">
                    <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5">
                      <span className="text-[13px] font-semibold text-on-surface-variant break-words">{label}</span>
                      <span data-testid={`seller-stock-${key}-value`} className="text-[14px] font-bold text-on-surface tabular-nums break-words">{formatQty(value, item.unit)}</span>
                    </div>
                    <div aria-hidden="true" className="h-3 rounded-full overflow-hidden bg-surface-container-high">
                      <div data-testid={`seller-stock-${key}-bar`} style={{width:share(value)}} className={`h-full rounded-full ${color}`} />
                    </div>
                  </div>
                ))}
              </div>
              {total === 0 && <p className="text-[13px] text-on-surface-variant">{c.noStock}</p>}
            </div>
            );
          })}
        </section>
        <div data-testid="seller-deal-summary" className="col-span-2 min-w-0 rounded-2xl border border-surface-container-high bg-surface-container-lowest p-3.5 space-y-2">
          <h2 className="text-[13px] font-semibold text-on-surface-variant">{c.dealValue}</h2>
          <p data-testid="seller-deal-value" className="font-display text-[28px] font-bold tabular-nums text-primary break-words">{formatINR(dealValue)}</p>
          <div className="pt-2 border-t border-surface-container-high">
            <span className="text-[13px] text-on-surface-variant font-semibold">{c.sold}</span>
            <div className="flex flex-wrap gap-3 pt-1 font-display text-base font-bold tabular-nums">
              {units.map(item => <span key={item.unit}>{formatQty(item.sold, item.unit)}</span>)}
            </div>
          </div>
        </div>
      </section>

      <section className="space-y-2.5">
        <h2 className="font-display text-[18px] font-semibold text-on-surface">{c.recent}</h2>
        {dealsToShow.length > 0 ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {dealsToShow.map((order) => {
              const matchedLot = ownListings.find((l) => l.id === order.listingId);
              return (
                <button key={order.id} type="button" onClick={() => setSelectedDeal(order)}
                  aria-description={c.accepted}
                  className="text-left min-w-0 bg-surface-container-lowest border border-surface-container-high rounded-xl p-3 flex items-center gap-3 tactile-card focus-visible:ring-2 focus-visible:ring-primary transition-opacity active:opacity-85 motion-reduce:transition-none">
                  {matchedLot?.imageUrl && <ProduceImage src={matchedLot.imageUrl} alt="" className="w-14 h-14 rounded-lg shrink-0" />}
                  <div className="flex-1 min-w-0">
                    <h3 className="font-display font-bold text-[15px] leading-relaxed break-words">{order.produceName}</h3>
                    <p className="text-[12px] text-on-surface-variant leading-relaxed">
                      {formatQty(order.confirmedQtyKg, order.unit)} · {formatINR(order.acceptedPricePerKg)}/{displayUnit(order.unit)}
                    </p>
                    <p className="font-display text-[17px] font-bold text-primary tabular-nums break-words">{formatINR(order.totalValue)}</p>
                  </div>
                  <CheckCircle2 aria-hidden="true" className="w-5 h-5 text-primary shrink-0" />
                </button>
              );
            })}
          </div>
        ) : <p className="bg-surface-container-lowest border border-surface-container-high rounded-xl p-4 text-sm text-on-surface-variant">{c.noDeals}</p>}
      </section>

      {selectedDeal && (() => {
        const matchedLot = ownListings.find((l) => l.id === selectedDeal.listingId);
        const hasPhone = /^\d{10,15}$/.test((selectedDeal.buyerPhone ?? "").replace(/\D/g,""));
        return (
          <div
            className="fixed inset-0 z-50 bg-inverse-surface/65 backdrop-blur-[2px] flex items-end md:items-center justify-center p-0 md:p-4 animate-fade-in"
            onClick={() => setSelectedDeal(null)}
          >
            <section
              ref={dialogRef}
              tabIndex={-1}
              aria-labelledby="recent-deal-title"
              role="dialog"
              aria-modal="true"
              onClick={(e) => e.stopPropagation()}
              className="w-full md:max-w-md max-h-[92dvh] overflow-y-auto bg-surface-container-lowest rounded-t-3xl md:rounded-2xl shadow-xl border border-surface-container-high"
            >
              <div className="px-5 py-3.5 flex items-center justify-between border-b border-surface-container-high">
                <div>
                  <h3 id="recent-deal-title" className="font-display text-[17px] font-bold text-on-surface">
                    {selectedDeal.produceName}
                  </h3>
                  <p className="text-[12px] text-on-surface-variant">
                    {selectedDeal.orderCode} · {displayTime(selectedDeal.acceptedDate,locale)}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedDeal(null)}
                  aria-label={c.close}
                  className="min-w-12 min-h-12 rounded-full flex items-center justify-center text-on-surface-variant hover:bg-surface-container-low"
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
                    {c.item}
                  </p>
                  <p className="text-[13px] font-semibold text-on-surface">
                    {selectedDeal.produceName} · {matchedLot?.category ? category(matchedLot.category) : c.produce} ·{' '}
                    {grade(selectedDeal.grade)}
                  </p>
                  <p className="text-[12px] text-on-surface-variant">
                    {matchedLot?.storageNote || selectedDeal.deliveryNote}
                  </p>
                </div>

                <div className="bg-surface-container-lowest border border-surface-container-high rounded-xl p-3 space-y-1.5">
                  <p className="text-[11px] font-bold uppercase tracking-wide text-on-surface-variant">
                    {c.contact}
                  </p>
                  <p className="text-[15px] font-bold text-on-surface">{selectedDeal.buyerName}</p>
                  {selectedDeal.buyerLocation?.trim() && (
                  <a
                    href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(selectedDeal.buyerLocation)}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-[13px] text-on-surface-variant hover:text-primary flex min-h-12 items-center justify-between gap-2 group"
                  >
                    <span className="flex items-center gap-1.5 min-w-0 group-hover:underline">
                      <MapPin className="w-3.5 h-3.5 text-primary shrink-0" />
                      <span className="truncate">{selectedDeal.buyerLocation}</span>
                    </span>
                    <span className="w-7 h-7 rounded-lg bg-emerald-100 group-hover:bg-emerald-200 text-primary flex items-center justify-center shrink-0 transition-colors">
                      <MapPin className="w-3.5 h-3.5" />
                    </span>
                  </a>
                  )}
                  {hasPhone ? (
                  <a
                    href={getTelUrl(selectedDeal.buyerPhone)}
                    className="text-[13px] min-h-12 font-semibold text-primary hover:underline flex items-center gap-1.5 tabular-nums w-fit"
                  >
                    <Phone className="w-3.5 h-3.5 shrink-0" />
                    <span>{selectedDeal.buyerPhone}</span>
                  </a>
                  ) : <p className="text-sm text-on-surface-variant">{c.phoneUnavailable}</p>}
                </div>

                <div className="bg-surface-container-low border border-surface-container-high rounded-xl p-3.5 space-y-3">
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <p className="text-[11px] font-semibold text-on-surface-variant">
                        {c.rate}
                      </p>
                      <p className="font-display text-[17px] font-bold text-primary tabular-nums mt-0.5">
                        {formatINR(selectedDeal.acceptedPricePerKg)}/{displayUnit(selectedDeal.unit)}
                      </p>
                    </div>
                    <div>
                      <p className="text-[11px] font-semibold text-on-surface-variant">{c.quantity}</p>
                      <p className="font-display text-[17px] font-bold text-on-surface tabular-nums mt-0.5">
                        {formatNumberIN(selectedDeal.confirmedQtyKg)} {displayUnit(selectedDeal.unit)}
                      </p>
                    </div>
                  </div>
                  <div className="pt-2.5 border-t border-surface-container-high">
                    <p className="text-[11px] font-semibold text-on-surface-variant">
                      {c.total}
                    </p>
                    <p className="font-display text-[22px] font-bold text-primary tabular-nums mt-0.5">
                      {formatINR(selectedDeal.totalValue)}
                    </p>
                  </div>
                </div>
              </div>

              {hasPhone && (
              <div className="px-5 py-3.5 border-t border-surface-container-high flex items-center gap-2.5">
                <a
                  href={getTelUrl(selectedDeal.buyerPhone)}
                  className="flex-1 min-h-12 py-2 rounded-xl bg-primary-container hover:bg-primary text-on-primary text-[13px] font-semibold inline-flex items-center justify-center gap-1.5"
                >
                  <Phone className="w-4 h-4" />
                  <span>{c.call}</span>
                </a>
                <a
                  href={getWhatsAppUrl(
                    selectedDeal.buyerPhone,
                    `Hello ${selectedDeal.buyerName}, regarding our SWABHIMAAN deal ${selectedDeal.orderCode}.`
                  )}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex-1 min-h-12 py-2 rounded-xl bg-surface-container-low hover:bg-surface-container border border-primary-container text-primary text-[13px] font-semibold inline-flex items-center justify-center gap-1.5"
                >
                  <MessageCircle className="w-4 h-4" />
                  <span>{c.message}</span>
                </a>
              </div>
              )}
            </section>
          </div>
        );
      })()}
    </div>
  );
}
