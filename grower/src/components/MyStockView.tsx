import { useState } from 'react';
import { createPortal } from 'react-dom';
import { useGrowerLocale } from '../locale';
import { AlertTriangle, Gavel, Package, Plus, EllipsisVertical, X } from 'lucide-react';
import { formatINR, formatNumberIN } from '../data/seedData';
import type { ProduceListing } from '../types';
import { getReadyStock } from '../domain/bidDomain';
import { ProduceImage } from './ProduceImage';
import { useDialogScope } from '../hooks/useDialogScope';

interface MyStockViewProps {
  query?: string;
  listings: ProduceListing[];
  getActiveBidCountForListing: (listingId: string) => number;
  onAddProduce: () => void;
  onUpdateStock: (listing: ProduceListing) => void;
  onToggleListInBids: (listing: ProduceListing, listed: boolean, reason?: string) => void;
  onViewBids: (listingId: string) => void;
}

export function MyStockView({
  query = '',
  listings,
  getActiveBidCountForListing,
  onAddProduce,
  onUpdateStock,
  onToggleListInBids,
  onViewBids,
}: MyStockViewProps) {
  const { t, unit, category, grade } = useGrowerLocale();
  const [menuId,setMenuId]=useState<string|null>(null);
  const [unlistId,setUnlistId]=useState<string|null>(null),[unlistReason,setUnlistReason]=useState('');
  const unlistTarget=listings.find(item=>item.id===unlistId&&item.listedForBids!==false);
  const closeUnlist=()=>{setUnlistId(null);setUnlistReason('');};
  const dialogRef=useDialogScope(Boolean(unlistTarget),closeUnlist);
  const cannotUnlist=Boolean(unlistTarget&&getActiveBidCountForListing(unlistTarget.id)>0);
  const totalAvailableKg = listings.filter(l=>l.unit==="kg").reduce((sum,l)=>sum+getReadyStock(l.availableStockKg,l.reservedStockKg),0);
  const totalAvailableBoxes = listings.filter(l=>l.unit==="box").reduce((sum,l)=>sum+getReadyStock(l.availableStockKg,l.reservedStockKg),0);
  const totalReservedKg = listings.filter(l=>l.unit==="kg").reduce((sum,l)=>sum+l.reservedStockKg,0);
  const totalReservedBoxes = listings.filter(l=>l.unit==="box").reduce((sum,l)=>sum+l.reservedStockKg,0);
  const totalInventoryValue = listings.reduce(
    (sum, l) => sum + l.availableStockKg * l.pricePerUnit,
    0
  );

  const wanted = query.trim().toLowerCase();
  const shown = wanted ? listings.filter(l=>[l.name,category(l.category),l.category,l.grade].some(text=>String(text??'').toLowerCase().includes(wanted))) : listings;

  const quantity = (amount:number, measure:string) => <span data-testid="stock-summary-quantity" className="flex items-baseline gap-1 flex-wrap tabular-nums"><strong className="font-display text-[22px] leading-tight font-bold break-words">{formatNumberIN(amount)}</strong><span className="text-[12px] font-semibold leading-tight whitespace-nowrap">{unit(measure)}</span></span>;

  return (
    <div className="space-y-4 sm:space-y-5">
      {/* Header Row */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="font-display text-[24px] sm:text-[28px] font-bold tracking-tight text-on-surface leading-tight">
            {t("Inventory & Stock", "விளைபொருள் இருப்பு", "उपज का स्टॉक")}
          </h1>
          <p className="text-[12px] text-on-surface-variant mt-0.5">
            {t("Manage lots and available stock", "சரக்கு மற்றும் இருப்பை நிர்வகி", "खेपें और उपलब्ध स्टॉक प्रबंधित करें")}
          </p>
        </div>
        <button
          type="button"
          onClick={onAddProduce}
          className="btn-primary-depress inline-flex items-center gap-1.5 min-h-12 px-4 rounded-full bg-action hover:bg-action-pressed text-on-action text-[14px] font-semibold transition-colors min-w-0 shrink-0"
        >
          <Plus className="w-4 h-4" strokeWidth={2.5} />
          <span>{t("Add Produce", "விளைபொருள் சேர்", "उपज जोड़ें")}</span>
        </button>
      </div>

      {!wanted&&<section className="bg-surface-container-lowest border border-surface-container-high rounded-2xl p-3 space-y-2.5" aria-label={t('Inventory summary','இருப்புச் சுருக்கம்','स्टॉक का सार')}>
        {([{measure:'kg',ready:totalAvailableKg,reserved:totalReservedKg},{measure:'box',ready:totalAvailableBoxes,reserved:totalReservedBoxes}]).filter((row)=>row.measure==='kg'||row.ready+row.reserved>0).map((row)=>{
          const total=row.ready+row.reserved;
          return <div key={row.measure} className="space-y-2">
            <div className="grid grid-cols-2 divide-x divide-surface-container-high">
              <div className="min-w-0 pr-2 text-primary"><p className="text-[12px] text-on-surface-variant font-semibold">{t('Available','கிடைக்கும் இருப்பு','उपलब्ध')}</p>{quantity(row.ready,row.measure)}</div>
              <div className="min-w-0 pl-3 text-pending"><p className="text-[12px] text-on-surface-variant font-semibold">{t('Reserved in bids','ஏல ஒதுக்கீடு','बोली हेतु आरक्षित')}</p>{quantity(row.reserved,row.measure)}</div>
            </div>
            <div aria-hidden="true" className="h-2 bg-surface-container-high flex rounded-full overflow-hidden"><div className="bg-primary h-full" style={{width:total?`${row.ready/total*100}%`:'0%'}}/><div className="bg-mango h-full" style={{width:total?`${row.reserved/total*100}%`:'0%'}}/></div>
          </div>
        })}
        <div className="border-t border-surface-container-high flex flex-wrap items-baseline justify-between gap-1 pt-2.5"><span className="text-[13px] text-on-surface-variant">{t('Total stock value','மொத்த இருப்பு மதிப்பு','कुल स्टॉक मूल्य')}</span><strong className="font-display text-[17px] font-bold text-primary tabular-nums">{formatINR(totalInventoryValue)}</strong></div>
      </section>}
      <div className="flex items-baseline justify-between gap-2"><h2 className="font-display text-[19px] font-bold">{t('Your lots','உங்கள் சரக்குகள்','आपकी खेपें')}</h2><span className="text-[12px] text-on-surface-variant font-semibold">{t('All stock','அனைத்து இருப்பும்','सभी स्टॉक')}</span></div>
      {/* Produce Listing Cards */}
      {listings.length === 0 ? (
        <div className="bg-surface-container-lowest border border-surface-container-high rounded-xl p-10 text-center space-y-3">
          <Package className="w-8 h-8 text-outline mx-auto" />
          <p className="text-[14px] text-on-surface-variant">
            {t("No lots yet.", "இன்னும் சரக்கு இல்லை.", "अभी कोई खेप नहीं।")}
          </p>
          <button
            type="button"
            onClick={onAddProduce}
            className="min-h-12 px-5 rounded-full bg-action hover:bg-action-pressed text-on-action text-[13px] font-semibold"
          >
            {t("Add Produce Lot", "விளைபொருள் சேர்", "उपज की खेप जोड़ें")}
          </button>
        </div>
      ) : (
        <section
          aria-label={t("Produce Inventory", "விளைபொருள் இருப்பு", "उपज का स्टॉक")}
          className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-start"
        >
          {shown.length===0&&<p role="status" data-testid="stock-no-match" className="col-span-full text-center text-[14px] text-on-surface-variant py-8">{t('No stock matches your search.','உங்கள் தேடலுக்கு ஏற்ற இருப்பு இல்லை.','खोज से मिलता स्टॉक नहीं है।')}</p>}
          {shown.map((item) => {
            const activeBids = getActiveBidCountForListing(item.id);
            const isListed = item.listedForBids !== false;
            return (
              <article
                key={item.id}
                className="tactile-card bg-surface-container-lowest border border-surface-container-high rounded-xl p-3 flex flex-col gap-2.5"
              >
                <div className="flex gap-2.5 min-w-0">
                  <ProduceImage
                    src={item.imageUrl}
                    alt={item.name}
                    className="w-16 h-16 sm:w-20 sm:h-20 rounded-lg shrink-0"
                  />
                  <div className="flex-1 min-w-0 space-y-1">
                    <h2 className="font-display text-[17px] font-bold text-on-surface leading-snug break-words">
                      {item.name}
                    </h2>
                    <p className="text-[12px] text-on-surface-variant">{category(item.category)} · {grade(item.grade)}</p>
                    <p className="flex flex-wrap items-center gap-1 text-[12px] font-semibold text-primary">
                      <span aria-hidden="true" className={`w-1.5 h-1.5 rounded-full ${isListed?'bg-primary':'bg-outline'}`}/>
                      {isListed?t('Listed in bids','ஏலத்தில் உள்ளது','बोली में सूचीबद्ध'):t('In inventory','இருப்பில் உள்ளது','स्टॉक में')} · {activeBids} {t(activeBids===1?'active bid':'active bids','செயலில் உள்ள ஏலங்கள்','सक्रिय बोलियाँ')}
                    </p>
                    {item.pendingStockUpdate && (
                      <p className="mt-1.5 text-[11px] font-semibold text-pending bg-pending-surface px-2 py-0.5 rounded-full inline-block">
                        {t("Queued:", "நிலுவையில்:", "कतार में:")} {formatNumberIN(item.pendingStockUpdate.availableStockKg)}{' '}
                        {unit(item.unit)} @ {formatINR(item.pendingStockUpdate.pricePerUnit)} {t("(after bid closes)", "(ஏலம் முடிந்ததும்)", "(बोली बंद होने पर)")}
                      </p>
                    )}
                  </div>
                </div>

                {/* Price & Available Stock */}
                <div className="grid grid-cols-2 gap-2 pt-2.5 border-t border-surface-container-high">
                  <div>
                    <p className="text-[11px] font-semibold text-on-surface-variant">
                      {t("Listed Price", "பட்டியல் விலை", "सूचीबद्ध दर")}
                    </p>
                    <p className="font-display text-[19px] font-bold text-primary mt-0.5 tabular-nums leading-tight">
                      {formatINR(item.pricePerUnit)}
                      <span className="text-[12px] font-normal text-on-surface-variant">
                        /{unit(item.unit)}
                      </span>
                    </p>
                  </div>
                  <div>
                    <p className="text-[11px] font-semibold text-on-surface-variant">
                      {t("Available", "விற்கக் கிடைக்கும்", "उपलब्ध")}
                    </p>
                    <p className="font-display text-[19px] font-bold text-primary mt-0.5 tabular-nums leading-tight">
                      {formatNumberIN(getReadyStock(item.availableStockKg, item.reservedStockKg))}
                      <span className="text-[12px] font-normal text-on-surface-variant ml-1">
                        {unit(item.unit)}
                      </span>
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)_48px] gap-1 items-center">
                  <button type="button" onClick={()=>onUpdateStock(item)} className="min-w-0 min-h-12 inline-flex items-center justify-center gap-1 border border-outline bg-surface-container-lowest rounded-xl px-2 py-1.5 text-[12px] font-semibold text-primary text-center [overflow-wrap:anywhere]">
                    <Package size={15} className="shrink-0" aria-hidden="true"/>{t('Update Stock','இருப்பைப் புதுப்பி','स्टॉक अपडेट करें')}
                  </button>
                  {isListed?<button type="button" onClick={()=>onViewBids(item.id)} className="min-w-0 min-h-12 rounded-xl text-[12px] font-semibold text-primary px-1.5 py-1 flex items-center justify-center gap-1"><Gavel size={15} className="shrink-0" aria-hidden="true"/>{t('View Bids','ஏலங்களைப் பார்','बोलियाँ देखें')} ({activeBids})</button>
                  :<button type="button" onClick={()=>onToggleListInBids(item,true)} className="min-w-0 min-h-12 rounded-xl text-[12px] font-semibold text-primary px-1.5 py-1">{t('List in Bids','ஏலத்தில் சேர்','बोली में सूचीबद्ध करें')}</button>}
                  <button type="button" aria-label={t('Listing actions','பட்டியல் செயல்கள்','खेप के विकल्प')+': '+item.name} aria-expanded={menuId===item.id} onClick={()=>setMenuId(menuId===item.id?null:item.id)} className="w-12 h-12 rounded-xl inline-flex items-center justify-center text-on-surface-variant hover:bg-surface-container-low"><EllipsisVertical aria-hidden="true" size={20}/></button>
                </div>
                {menuId===item.id&&<div className="border-t border-surface-container-high pt-2 flex items-center justify-between gap-2">
                  {isListed?<button type="button" disabled={activeBids>0} onClick={()=>{setMenuId(null);setUnlistReason('');setUnlistId(item.id);}} className="min-h-11 px-2 text-[12px] text-error font-semibold disabled:text-on-surface-variant disabled:opacity-80">{activeBids?t('Bids Active','ஏலம் நடக்கிறது','बोली चल रही है'):t('Unlist','பட்டியலிலிருந்து நீக்கு','सूची से हटाएँ')}</button>:<button type="button" onClick={()=>{onToggleListInBids(item,true);setMenuId(null);}} className="min-h-11 text-[12px] text-primary font-semibold px-2">{t('List in Bids','ஏலத்தில் சேர்','बोली में सूचीबद्ध करें')}</button>}
                  <button type="button" aria-label={t('Close','மூடு','बंद करें')} onClick={()=>setMenuId(null)} className="w-12 h-12 flex items-center justify-center"><X size={18}/></button>
                </div>}
              </article>
            );
          })}
        </section>
      )}
      {unlistTarget&&createPortal(
        <div className="fixed inset-0 z-50 bg-scrim backdrop-blur-[2px] flex items-center justify-center p-3 animate-fade-in" onClick={closeUnlist}>
          <section ref={dialogRef} role="dialog" aria-modal="true" aria-labelledby="unlist-title" tabIndex={-1} data-testid="unlist-confirmation" onClick={event=>event.stopPropagation()} className="w-full max-w-[380px] max-h-[92dvh] overflow-y-auto rounded-2xl bg-surface-container-lowest modal-elevation border border-surface-container-high p-4 space-y-3 animate-dialog-pop">
            <div className="flex items-center gap-2.5">
              <span className="w-10 h-10 rounded-full bg-error-container flex items-center justify-center text-error shrink-0"><AlertTriangle size={20} aria-hidden="true"/></span>
              <h2 id="unlist-title" className="font-display text-[19px] font-bold text-on-surface">{t('Unlist from bids?', 'ஏலப் பட்டியலிலிருந்து நீக்கவா?', 'बोली की सूची से हटाएँ?')}</h2>
            </div>
            <div className="bg-surface-container-low p-3 rounded-xl border border-surface-container-high">
              <p className="text-[14px] font-semibold break-words">{unlistTarget.name}</p>
              <p className="text-[13px] text-on-surface-variant mt-1">{t('Stock stays in inventory. New bids stop.', 'பொருள் இருப்பில் இருக்கும். புதிய ஏலங்கள் நிறுத்தப்படும்.', 'उपज स्टॉक में रहेगी। नई बोलियाँ रुक जाएँगी।')}</p>
            </div>
            <div className="space-y-1.5">
              <label htmlFor="unlist-reason" className="text-[13px] font-semibold block">{t('Reason (required)', 'காரணம் (கட்டாயம்)', 'कारण (ज़रूरी)')}</label>
              <textarea id="unlist-reason" maxLength={300} rows={2} required value={unlistReason} onChange={event=>setUnlistReason(event.target.value)} className="w-full rounded-xl border border-outline bg-surface-container-lowest px-3 py-2 text-[14px] resize-none" placeholder={t('Why are you removing this listing?', 'பட்டியலிலிருந்து ஏன் நீக்குகிறீர்கள்?', 'इस खेप को क्यों हटा रहे हैं?')}/>
              {cannotUnlist&&<p role="alert" className="text-[13px] text-error">{t('An active bid must close first.', 'செயலில் உள்ள ஏலம் முதலில் முடிய வேண்டும்.', 'पहले सक्रिय बोली बंद होनी चाहिए।')}</p>}
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <button type="button" onClick={closeUnlist} className="min-h-12 py-2 rounded-xl bg-surface-container-low border border-outline text-on-surface text-[13px] font-semibold active:opacity-80 transition-opacity">{t('Cancel','ரத்து','रद्द करें')}</button>
              <button type="button" data-testid="confirm-unlist" disabled={!unlistReason.trim()||cannotUnlist} onClick={()=>{if(!unlistReason.trim()||cannotUnlist)return;onToggleListInBids(unlistTarget,false,unlistReason.trim());closeUnlist();}} className="min-h-12 py-2 rounded-xl bg-error text-on-error text-[13px] font-semibold active:opacity-80 transition-opacity disabled:opacity-50 disabled:cursor-not-allowed">{t('Unlist','நீக்கு','हटाएँ')}</button>
            </div>
          </section>
        </div>,
        document.body,
      )}
    </div>
  );
}
