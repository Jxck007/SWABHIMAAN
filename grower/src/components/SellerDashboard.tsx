import { Fragment, useState } from 'react';
import {
  CheckCircle2,
  ChevronRight,
  MapPin,
  MessageCircle,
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
  negotiatingLotsCount: number;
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
  negotiatingLotsCount,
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
    return { unit, ready, reserved };
  };
  const kg = quantities('kg');
  const boxes = quantities('box');
  const unitsWithData = [kg, boxes].filter(item => item.ready || item.reserved);
  const units = unitsWithData.length ? unitsWithData : ownListings.some(lot=>lot.unit==='box')&&!ownListings.some(lot=>lot.unit==='kg')?[boxes]:[kg];
  // Use exact order records rather than untraceable historical fixture aggregates.
  const dealValue = orders.reduce((sum, order) => sum + order.totalValue, 0);
  const displayUnit = (unit: string) => unit === 'kg' || unit === 'box' ? c[unit] : unit;
  const formatQty = (qty: number, unit: string) => `${formatNumberIN(qty)} ${displayUnit(unit)}`;
  return (
    <div className="space-y-3" data-testid="seller-dashboard">
      <div className="hidden md:block min-w-0">
        <p className="flex items-center gap-1.5 text-sm text-on-surface-variant"><MapPin aria-hidden="true" className="w-4 h-4 shrink-0 text-primary" />{location}</p>
        <h1 className="font-display text-[28px] font-bold text-on-surface break-words">{farmName}</h1>
      </div>
      {(profileCompletion===1||profileCompletion===2)&&onContinueProfile&&(
        <section data-testid="dashboard-profile-progress" aria-labelledby="profile-progress-title" className="rounded-[14px] bg-surface-container-lowest border border-surface-container-high px-3 pt-1 pb-2 space-y-px">
          <button type="button" data-testid="dashboard-profile-next" onClick={onContinueProfile}
            className="w-full min-h-12 flex items-center gap-2 text-left rounded-[10px] font-display font-bold text-primary active:opacity-75 transition-opacity motion-reduce:transition-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary">
            <span className="min-w-0 flex-1 flex flex-col gap-px">
              <span id="profile-progress-title" className="text-[14px] leading-[19px] text-on-surface">{c.completeProfile}</span>
              <span data-testid="dashboard-profile-action-label" className="text-[12px] leading-[17px] text-primary">{profileCompletion===1?c.verifyBusiness:c.verifyIdentity}</span>
            </span>
            <ChevronRight aria-hidden="true" size={20} className="shrink-0"/>
          </button>
          <div role="progressbar" aria-label={c.profileProgress} aria-valuemin={0} aria-valuemax={3} aria-valuenow={profileCompletion}
            aria-valuetext={c.profileStep(profileCompletion+1)} data-testid="profile-progress">
            <div aria-hidden="true" className="flex items-center justify-between gap-[7px]">
              {[0,1,2].map(i=><Fragment key={i}>
                {i>0&&<div className="flex-1 h-0.5 rounded-full bg-surface-container-high overflow-hidden"><div className={`h-full rounded-full bg-primary transition-transform duration-[240ms] ease-out origin-left motion-reduce:transition-none ${i<=profileCompletion?'scale-x-100':'scale-x-0'}`}/></div>}
                <span data-testid="progress-step" className={`w-6 h-6 shrink-0 rounded-full flex items-center justify-center font-body text-[12px] leading-4 font-semibold ${i<=profileCompletion?'bg-primary text-on-primary':'bg-surface-container-high text-on-surface-variant'}`}>
                  {i<profileCompletion?<span aria-hidden="true" className="block w-[5px] h-[9px] border-b-[1.7px] border-r-[1.7px] border-white -translate-y-px rotate-45"/>:i+1}
                </span>
              </Fragment>)}
            </div>
          </div>
        </section>
      )}
      <section aria-labelledby="grower-work-heading" className="space-y-3" data-testid="seller-today-work">
        <h2 id="grower-work-heading" className="font-display text-[23px] leading-tight font-bold text-on-surface">{c.todayWork}</h2>
        <div className="rounded-2xl border border-surface-container-high bg-surface-container-lowest p-3 space-y-2" data-testid="seller-offer-action">
          {pendingBidsCount>0&&<span data-testid="seller-new-offers-count" className="inline-flex rounded-full px-2.5 py-1 bg-pending-surface text-pending text-[12px] font-semibold tabular-nums">{c.newOffers(pendingBidsCount)}</span>}
          <p className="font-display text-[16px] font-bold leading-snug text-on-surface">{pendingBidsCount>0?c.offersNeedReply:c.offersClear}</p>
          <button type="button" data-testid="seller-bids-link" onClick={()=>onOpenBids()}
            className={`w-full min-h-12 px-3 rounded-xl flex gap-2 items-center justify-between font-semibold text-[14px] leading-snug text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary active:opacity-85 motion-reduce:transition-none ${pendingBidsCount>0?'bg-primary text-on-primary':'border border-outline-variant text-primary bg-surface-container-lowest'}`}>
            <span>{c.reviewOffers}</span><ChevronRight size={18} className="shrink-0" aria-hidden="true"/>
          </button>
        </div>
        <div aria-label={c.overview} className="grid grid-cols-2 gap-2">
          <button type="button" data-testid="seller-stock-link" onClick={onOpenStock}
            className="text-left min-w-0 min-h-[84px] rounded-2xl p-3 border border-surface-container-high bg-surface-container-lowest flex flex-col items-start justify-center gap-1 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary active:opacity-80">
            <span data-testid="seller-active-lots-count" className="text-[26px] font-display font-bold tabular-nums leading-tight text-primary">{formatNumberIN(activeListingsCount)}</span>
            <span className="text-[13px] font-semibold leading-snug text-on-surface-variant break-words">{c.active}</span>
          </button>
          <div data-testid="seller-negotiating-lots"
            className="min-w-0 min-h-[84px] rounded-2xl p-3 border border-surface-container-high bg-surface-container-lowest flex flex-col items-start justify-center gap-1">
            <span data-testid="seller-negotiating-lots-count" className="text-[26px] font-display font-bold tabular-nums leading-tight text-primary">{formatNumberIN(negotiatingLotsCount)}</span>
            <span className="text-[13px] font-semibold leading-snug text-on-surface-variant [overflow-wrap:anywhere]">{c.negotiation}</span>
          </div>
        </div>
      </section>
      <section aria-labelledby="stock-chart-title" className="min-w-0 bg-surface-container-lowest border border-surface-container-high rounded-2xl p-3 space-y-3">
        <h2 id="stock-chart-title" className="font-display text-[18px] font-bold leading-snug text-on-surface">{c.stockSummary}</h2>
        {units.map((item,index)=>{
          const total=item.ready+item.reserved;
          const share=(value:number)=>total>0?`${100*value/total}%`:'0%';
          return <div key={item.unit} data-testid={`seller-stock-${item.unit}`} className={`min-w-0 space-y-2 ${index>0?'border-t border-surface-container-high pt-3':''}`}>
            <div className="flex flex-wrap items-baseline justify-between gap-x-2 gap-y-1">
              <h3 className="text-[13px] font-semibold text-on-surface-variant">{item.unit==='kg'?c.stockKg:c.stockBoxes}</h3>
              <p data-testid="seller-stock-total" className="text-[14px] font-display font-bold text-on-surface tabular-nums whitespace-nowrap">{formatQty(total,item.unit)}</p>
            </div>
            <div data-testid="seller-stock-segmented" className="flex h-3 rounded-full overflow-hidden bg-surface-container-high" aria-hidden="true">
              <div data-testid="seller-stock-ready-bar" style={{width:share(item.ready),borderRight:item.ready&&item.reserved?'3px solid var(--color-surface-container-lowest)':'none'}} className="h-full flex-none bg-primary"/>
              <div data-testid="seller-stock-reserved-bar" style={{width:share(item.reserved)}} className="h-full flex-none bg-[#EBC36B]"/>
            </div>
            <dl className="space-y-1">
              {([
                ['ready',c.available,item.ready,'bg-primary'],
                ['reserved',c.stockReserved,item.reserved,'bg-[#EBC36B]'],
              ] as const).map(([key,label,value,color])=><div key={key} className="flex items-baseline justify-between gap-2">
                <dt className="flex items-baseline gap-1.5 min-w-0 text-[13px] text-on-surface-variant break-words"><span aria-hidden="true" className={`inline-block self-center w-2 h-2 rounded-full shrink-0 ${color}`}/>{label}</dt>
                <dd data-testid={`seller-stock-${key}-value`} className="font-semibold text-[13px] text-on-surface tabular-nums whitespace-nowrap">{formatQty(value,item.unit)}</dd>
              </div>)}
            </dl>
            {total===0&&<p className="text-[13px] text-on-surface-variant">{c.noStock}</p>}
          </div>;
        })}
      </section>
      <button type="button" onClick={onAddProduce} data-testid="seller-add-produce"
        className="w-full min-h-12 px-3 rounded-xl border border-outline bg-surface-container-lowest text-primary flex items-center justify-center gap-2 text-left font-semibold text-[14px] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary active:bg-secondary-container">
        <Plus aria-hidden="true" size={19}/><span>{c.add}</span>
      </button>
      <section className="space-y-2.5" data-testid="seller-deal-summary">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-display text-[18px] font-semibold text-on-surface">{c.recent}</h2>
          <p className="flex flex-wrap gap-1.5 items-baseline text-[12px] text-on-surface-variant">{c.dealValue}
            <span data-testid="seller-deal-value" className="text-[16px] font-display font-bold text-primary tabular-nums">{formatINR(dealValue)}</span>
          </p>
        </div>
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
