import { createPortal } from 'react-dom';
import { useEffect, useState } from 'react';
import {
  Clock,
  MapPin,
  ShieldCheck,
  ChevronRight,
  MessageCircle,
  Phone,
  Plus,
  X,
} from 'lucide-react';
import { formatINR, formatNumberIN, getTelUrl, getWhatsAppUrl } from '../data/seedData';
import type { BidRecord, OrderRecord, ProduceListing } from '../types';
import { displayTime } from '../display-copy';
import { useGrowerLocale } from '../locale';
import { useDialogScope } from '../hooks/useDialogScope';
import { ProduceImage } from './ProduceImage';
import { dashboardCopy, type DashboardLocale } from '../dashboard-copy';

interface SellerDashboardProps {
  locale: DashboardLocale;
  farmName: string;
  location: string;
  pendingBidsCount: number;
  negotiatingLotsCount: number;
  recentOrder: OrderRecord | null;
  recentOrders?: OrderRecord[];
  ownListings: ProduceListing[];
  incomingBids: BidRecord[];
  onAddProduce: () => void;
  onOpenBids: (listingId?: string) => void;
  onOpenStock: () => void;
  profileCompletion?: 1|2|3|null;
  onContinueProfile?: () => void;
}

export function SellerDashboard({
  locale,
  pendingBidsCount,
  negotiatingLotsCount,
  recentOrder,
  recentOrders,
  ownListings,
  incomingBids,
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
  const { t, category, grade } = useGrowerLocale();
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
  const [nowMs,setNowMs]=useState(()=>Date.now());
  useEffect(()=>{const timer=setInterval(()=>setNowMs(Date.now()),30_000);return()=>clearInterval(timer);},[]);
  // The offer that ends first is answered first. Who sent it stays private until a deal.
  const waiting=incomingBids.filter(bid=>bid.status==='pending').sort((a,b)=>(a.expiresAtMs??Infinity)-(b.expiresAtMs??Infinity));
  const first=waiting[0], gap=first?Math.abs(first.listedPricePerKg-first.offeredPricePerKg):0;
  const photoOf=(bid:BidRecord)=>ownListings.find(lot=>lot.id===bid.listingId)?.imageUrl??bid.imageUrls?.[0];
  const minutes=first?.expiresAtMs?Math.max(0,Math.floor((first.expiresAtMs-nowMs)/60_000)):0;
  const timeLeft=minutes?`${Math.floor(minutes/60)}h ${minutes%60}m ${t('left','மீதி','शेष')}`:'';
  return (
    <div className="space-y-7 [html[data-shell]_&]:pt-2" data-testid="seller-dashboard">
      {first ? <section aria-labelledby="grower-work-heading" className="space-y-3" data-testid="seller-today-work">
        <h1 id="grower-work-heading" data-testid="seller-new-offers-count" className="font-display text-[22px] leading-[29px] font-bold text-on-surface">{pendingBidsCount===1
          ?t('A buyer sent you an offer','ஒரு வாங்குபவர் விலை கூறியுள்ளார்','एक खरीदार ने बोली भेजी है')
          :t(`${pendingBidsCount} offers need your reply`,`${pendingBidsCount} ஏலங்களுக்கு உங்கள் பதில் தேவை`,`${pendingBidsCount} बोलियों को आपका जवाब चाहिए`)}</h1>
        <div className="rounded-2xl border border-surface-container-high bg-surface-container-lowest overflow-hidden">
          <div className="relative w-full aspect-[1.58] max-h-[340px] overflow-hidden bg-secondary-container flex flex-col justify-end">
            {photoOf(first)&&<ProduceImage src={photoOf(first)!} alt="" className="absolute inset-x-0 -top-[12%] w-full h-[145%] max-w-none object-cover"/>}
            {timeLeft&&<span className="absolute top-3 left-3 rounded-full bg-surface-container-lowest px-2.5 py-1 flex items-center gap-1.5 text-[12px] leading-[18px] font-semibold text-on-surface"><Clock size={14} aria-hidden="true" className="text-primary"/>{timeLeft}</span>}
            <div className="relative px-3.5 py-2.5 bg-photo-shade/78 text-white">
              <h2 className="font-display font-bold text-[18px] leading-[25px] text-white break-words">{first.produceName}</h2>
              <p className="text-[13px] leading-[19px]">{formatQty(first.requestedQtyKg,first.unit)}, {formatINR(first.offeredPricePerKg*first.requestedQtyKg)} {t('in total','மொத்தம்','कुल')}</p>
            </div>
          </div>
          <div className="p-3.5 space-y-3.5">
            <div className="flex items-end gap-2">
              <div><p className="text-[12px] leading-[18px] text-on-surface-variant">{t('Buyer offers','ஏலம்','खरीदार की बोली')}</p><strong className="block font-display text-[20px] leading-[26px] tabular-nums">{formatINR(first.offeredPricePerKg)}</strong></div>
              <div className="flex-1 min-w-[76px] h-[26px] flex items-center">
                <i className="w-2 h-2 shrink-0 rounded-full border-2 border-primary"/><i className="flex-1 border-t border-dashed border-outline"/>
                <span className="rounded-full whitespace-nowrap bg-pending-surface text-pending px-2 py-0.5 text-[12px] leading-[18px] font-semibold">{gap===0?t('Same rate','அதே விலை','बराबर दर'):t(`₹${gap} apart`,`₹${gap} வித்தியாசம்`,`₹${gap} का अंतर`)}</span>
                <i className="flex-1 border-t border-dashed border-outline"/><i className="w-2 h-2 shrink-0 rounded-full bg-primary"/>
              </div>
              <div className="text-right"><p className="text-[12px] leading-[18px] text-on-surface-variant">{t('You ask','கேட்பது','आपकी दर')}</p><strong className="block font-display text-[20px] leading-[26px] tabular-nums">{formatINR(first.listedPricePerKg)}</strong></div>
            </div>
            <button type="button" data-testid="seller-bids-link" onClick={()=>onOpenBids(first.listingId)} className="w-full min-h-12 rounded-xl bg-action active:bg-action-pressed text-on-action font-display font-bold text-[16px] leading-[22px] px-4 py-2.5">{t('Review offer','விலையைப் பார்','बोली देखें')}</button>
          </div>
          {waiting.slice(1,3).map(bid=><button key={bid.id} type="button" data-testid="seller-next-offer" onClick={()=>onOpenBids(bid.listingId)} className="w-full min-h-[68px] border-t border-surface-container-high px-3.5 py-2.5 flex items-center gap-3 text-left active:opacity-80">
            {photoOf(bid)&&<ProduceImage src={photoOf(bid)!} alt="" className="w-12 h-12 rounded-xl object-cover shrink-0"/>}
            <span className="flex-1 min-w-0"><strong className="block font-display text-[14px] leading-5 break-words">{bid.produceName}</strong><span className="block text-[12px] leading-[18px] text-on-surface-variant">{formatQty(bid.requestedQtyKg,bid.unit)}. {t(`Offer ${formatINR(bid.offeredPricePerKg)}, you ask ${formatINR(bid.listedPricePerKg)}`,`விலை ${formatINR(bid.offeredPricePerKg)}, நீங்கள் கேட்பது ${formatINR(bid.listedPricePerKg)}`,`बोली ${formatINR(bid.offeredPricePerKg)}, आपकी दर ${formatINR(bid.listedPricePerKg)}`)}</span></span>
            <ChevronRight size={18} aria-hidden="true" className="shrink-0 text-primary"/>
          </button>)}
          {pendingBidsCount>3&&<button type="button" data-testid="seller-all-offers" onClick={()=>onOpenBids()} className="w-full min-h-12 border-t border-surface-container-high px-3.5 flex items-center justify-between gap-3 font-display font-bold text-[14px] text-left">{t(`See all ${pendingBidsCount} offers`,`${pendingBidsCount} ஏலங்களையும் பார்`,`सभी ${pendingBidsCount} बोलियाँ देखें`)}<ChevronRight size={18} aria-hidden="true" className="text-primary"/></button>}
        </div>
      </section> : <section data-testid="seller-today-work" className="space-y-1">
        <h1 data-testid="seller-new-offers-count" className="font-display text-[22px] leading-[29px] font-bold text-on-surface">{c.offersClear}</h1>
        {negotiatingLotsCount>0&&<button type="button" data-testid="seller-bids-link" onClick={()=>onOpenBids()} className="min-h-12 flex items-center gap-1 text-[14px] font-display font-bold text-primary text-left">{t(`${negotiatingLotsCount} ${negotiatingLotsCount===1?'lot':'lots'} in negotiation`,`${negotiatingLotsCount} சரக்கு பேச்சில் உள்ளது`,`${negotiatingLotsCount} खेप पर बातचीत चल रही है`)}<ChevronRight size={18} aria-hidden="true"/></button>}
      </section>}

      <section className="space-y-3" data-testid="seller-stock-overview">
        <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
          <h2 className="font-display text-[18px] leading-[25px] font-bold text-on-surface">{t('Your stock','உங்கள் இருப்பு','आपका स्टॉक')}</h2>
          <button type="button" data-testid="seller-add-produce" onClick={onAddProduce} className={`min-h-12 rounded-xl px-4 flex items-center gap-2 font-display font-bold text-[14px] ${first?'border border-primary text-primary bg-surface-container-lowest active:bg-secondary-container':'bg-action active:bg-action-pressed text-on-action'}`}><Plus size={18} aria-hidden="true"/>{c.add}</button>
        </div>
        {units.map(item=>{
          const total=item.ready+item.reserved, share=(n:number)=>`${total>0?(n/total)*100:0}%`;
          return <div key={item.unit} className="space-y-2" data-testid={`seller-stock-${item.unit}`}>
            <div data-testid="seller-stock-segmented" aria-hidden="true" className="h-2.5 rounded-full overflow-hidden flex bg-surface-container-high">
              <div data-testid="seller-stock-ready-bar" style={{width:share(item.ready),borderRight:item.ready&&item.reserved?'3px solid var(--color-background)':'none'}} className="h-full flex-none bg-primary"/>
              <div data-testid="seller-stock-reserved-bar" style={{width:share(item.reserved)}} className="h-full flex-none bg-mango"/>
            </div>
            {total===0?<p className="text-[13px] text-on-surface-variant">{c.noStock}</p>:<div className="flex justify-between gap-3">
              <p><strong data-testid="seller-stock-ready-value" className="block font-display text-[16px] leading-[22px] tabular-nums">{formatQty(item.ready,item.unit)}</strong><span className="text-[12px] leading-[18px] text-on-surface-variant">{t('Ready to sell','விற்பனைக்குத் தயார்','बेचने को तैयार')}</span></p>
              <p className="text-right"><strong data-testid="seller-stock-reserved-value" className="block font-display text-[16px] leading-[22px] tabular-nums text-pending">{formatQty(item.reserved,item.unit)}</strong><span className="text-[12px] leading-[18px] text-on-surface-variant">{t('Reserved in bids','ஏலத்தில் முன்பதிவு','बोलियों में आरक्षित')}</span></p>
            </div>}
          </div>;
        })}
        {ownListings.length>0&&<div data-testid="seller-stock-cards" className="-mx-4 px-4 flex gap-3 overflow-x-auto no-scrollbar">
          {ownListings.map(lot=>{const bids=incomingBids.filter(bid=>bid.listingId===lot.id&&(bid.status==='pending'||bid.status==='countered')).length;return <button key={lot.id} type="button" data-testid="seller-stock-card" onClick={onOpenStock} className="w-[152px] shrink-0 flex flex-col text-left active:opacity-80">
            <ProduceImage src={lot.imageUrl} alt="" className="w-[152px] h-[136px] rounded-2xl object-cover mb-2"/>
            <strong className="block font-display text-[14px] leading-5 break-words">{lot.name}</strong>
            <span className="flex flex-wrap items-baseline justify-between gap-x-2"><strong className="font-display text-[16px] leading-[23px] text-primary tabular-nums">{formatINR(lot.pricePerUnit)}/{displayUnit(lot.unit)}</strong>{bids>0&&<span className="text-[12px] leading-[18px] text-on-surface-variant">{t(bids===1?'1 bid':`${bids} bids`,`${bids} ஏலம்`,bids===1?'1 बोली':`${bids} बोलियाँ`)}</span>}</span>
          </button>;})}
        </div>}
      </section>

      {(profileCompletion===1||profileCompletion===2)&&onContinueProfile&&(
        <button type="button" data-testid="dashboard-profile-next" onClick={onContinueProfile} className="w-full min-h-16 rounded-2xl border border-surface-container-high bg-surface-container-lowest px-3.5 py-2.5 flex items-center gap-3 text-left active:opacity-80">
          <ShieldCheck size={22} aria-hidden="true" className="shrink-0 text-primary"/>
          <span data-testid="dashboard-profile-progress" className="flex-1 min-w-0">
            <strong data-testid="dashboard-profile-action-label" className="block font-display text-[14px] leading-5">{profileCompletion===1?t('Verify your business to close deals','ஒப்பந்தம் முடிக்க வணிகத்தைச் சரிபார்க்கவும்','सौदा पूरा करने के लिए व्यवसाय सत्यापित करें'):t('Verify your identity to finish','முடிக்க அடையாளத்தைச் சரிபார்க்கவும்','पूरा करने के लिए पहचान सत्यापित करें')}</strong>
            <span role="progressbar" aria-label={c.profileProgress} aria-valuemin={0} aria-valuemax={3} aria-valuenow={profileCompletion} aria-valuetext={c.profileStep(profileCompletion+1)} data-testid="profile-progress" className="mt-0.5 flex items-center gap-1.5">{[0,1,2].map(i=><i key={i} data-testid="progress-step" className={`w-[18px] h-1 rounded-full ${i<profileCompletion?'bg-primary':i===profileCompletion?'bg-mango':'bg-surface-container-high'}`}/>)}<span className="text-[12px] leading-[18px] text-on-surface-variant">{c.profileStep(profileCompletion+1)}</span></span>
          </span>
          <ChevronRight size={18} aria-hidden="true" className="shrink-0 text-primary"/>
        </button>
      )}

      <section className="space-y-1" data-testid="seller-deal-summary">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-display text-[18px] leading-[25px] font-bold text-on-surface">{t('Your deals','உங்கள் ஒப்பந்தங்கள்','आपके सौदे')}</h2>
          {dealsToShow.length>0&&<span data-testid="seller-deal-value" className="text-[18px] font-display font-bold text-primary tabular-nums">{formatINR(dealValue)}</span>}
        </div>
        {dealsToShow.length>0?<div className="divide-y divide-surface-container-high">{dealsToShow.map(order=>{
          const photo=ownListings.find(lot=>lot.id===order.listingId)?.imageUrl;
          return <button key={order.id} type="button" onClick={()=>setSelectedDeal(order)} aria-description={c.accepted} className="w-full min-h-[68px] py-2.5 flex items-center gap-3 text-left active:opacity-80">
            {photo&&<ProduceImage src={photo} alt="" className="w-12 h-12 rounded-xl object-cover shrink-0"/>}
            <span className="flex-1 min-w-0"><strong className="block font-display text-[14px] leading-5 break-words">{order.produceName}</strong><span className="block text-[12px] leading-[18px] text-on-surface-variant">{formatQty(order.confirmedQtyKg,order.unit)}, {formatINR(order.acceptedPricePerKg)}/{displayUnit(order.unit)}</span></span>
            <strong className="font-display text-[15px] text-primary tabular-nums text-right">{formatINR(order.totalValue)}</strong>
          </button>;
        })}</div>:<p className="text-[13px] leading-5 text-on-surface-variant">{c.noDeals}</p>}
      </section>

      {selectedDeal && (() => {
        const matchedLot = ownListings.find((l) => l.id === selectedDeal.listingId);
        const hasPhone = /^\d{10,15}$/.test((selectedDeal.buyerPhone ?? "").replace(/\D/g,""));
        return createPortal(
          <div
            className="fixed inset-0 z-50 bg-scrim backdrop-blur-[2px] flex items-end md:items-center justify-center p-0 md:p-4 animate-fade-in"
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
                    <span className="w-7 h-7 rounded-lg bg-secondary-container group-hover:bg-surface-container-high text-primary flex items-center justify-center shrink-0 transition-colors">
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
          </div>,
          document.body,
        );
      })()}
    </div>
  );
}
