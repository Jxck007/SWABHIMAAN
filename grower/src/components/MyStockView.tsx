import { useState } from 'react';
import { useGrowerLocale } from '../locale';
import { AlertTriangle, CheckCircle2, Gavel, Package, Plus } from 'lucide-react';
import { formatINR, formatNumberIN } from '../data/seedData';
import type { ProduceListing } from '../types';
import { getReadyStock } from '../domain/bidDomain';
import { ProduceImage } from './ProduceImage';
import { useDialogScope } from '../hooks/useDialogScope';

interface MyStockViewProps {
  listings: ProduceListing[];
  getActiveBidCountForListing: (listingId: string) => number;
  onAddProduce: () => void;
  onUpdateStock: (listing: ProduceListing) => void;
  onToggleListInBids: (listing: ProduceListing, listed: boolean, reason?: string) => void;
  onViewBids: (listingId: string) => void;
}

export function MyStockView({
  listings,
  getActiveBidCountForListing,
  onAddProduce,
  onUpdateStock,
  onToggleListInBids,
  onViewBids,
}: MyStockViewProps) {
  const { t, unit, category, grade } = useGrowerLocale();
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

  const quantity = (amount:number, measure:string) => <span data-testid="stock-summary-quantity" className="flex items-baseline gap-1 flex-wrap tabular-nums"><strong className="font-display text-[17px] leading-tight font-bold break-all">{formatNumberIN(amount)}</strong><span className="text-[12px] font-semibold leading-tight whitespace-nowrap">{unit(measure)}</span></span>;

  return (
    <div className="space-y-4 sm:space-y-5">
      {/* Header Row */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-[24px] sm:text-[28px] font-bold tracking-tight text-on-surface leading-tight">
            {t("Inventory & Stock", "விளைபொருள் இருப்பு", "उपज का स्टॉक")}
          </h1>
          <p className="text-[12px] text-on-surface-variant mt-0.5">
            {t("Enter exact stock in kg or boxes.", "கிலோ அல்லது பெட்டியில் சரியான இருப்பை உள்ளிடுங்கள்.", "सही स्टॉक किलो या बक्सों में भरें।")}
          </p>
        </div>
        <button
          type="button"
          onClick={onAddProduce}
          className="btn-primary-depress inline-flex items-center gap-1.5 min-h-12 px-4 rounded-xl bg-primary-container hover:bg-primary text-on-primary text-[14px] font-semibold transition-colors min-w-0 shrink-0"
        >
          <Plus className="w-4 h-4" strokeWidth={2.5} />
          <span>{t("Add Produce", "விளைபொருள் சேர்", "उपज जोड़ें")}</span>
        </button>
      </div>

      {/* Inventory Summary Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 sm:gap-3">
        <div className="bg-surface-container-lowest border border-surface-container-high rounded-xl p-3 tactile-card">
          <p className="text-[13px] font-semibold text-on-surface-variant">{t("Available", "விற்கக் கிடைக்கும்", "उपलब्ध")}</p>
          <div className="text-on-surface mt-1 space-y-1">{quantity(totalAvailableKg,"kg")}{totalAvailableBoxes>0 && quantity(totalAvailableBoxes,"box")}</div>
        </div>
        <div className="bg-surface-container-lowest border border-surface-container-high rounded-xl p-3 tactile-card">
          <p className="text-[13px] font-semibold text-on-surface-variant">{t("Reserved in bids", "ஏல ஒதுக்கீடு", "बोली हेतु आरक्षित")}</p>
          <div className="text-amber-700 mt-1 space-y-1">{quantity(totalReservedKg,"kg")}{totalReservedBoxes>0 && quantity(totalReservedBoxes,"box")}</div>
        </div>
        <div className="col-span-2 sm:col-span-1 bg-surface-container-lowest border border-surface-container-high rounded-xl p-3 tactile-card">
          <p className="text-[13px] font-semibold text-on-surface-variant">{t("Total stock value", "மொத்த இருப்பு மதிப்பு", "कुल स्टॉक मूल्य")}</p>
          <p className="font-display text-[17px] sm:text-[20px] font-bold text-primary mt-0.5 tabular-nums">
            {formatINR(totalInventoryValue)}
          </p>
        </div>
      </div>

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
            className="min-h-12 px-4 rounded-xl bg-primary-container text-on-primary text-[13px] font-semibold"
          >
            {t("Add Produce Lot", "விளைபொருள் சேர்", "उपज की खेप जोड़ें")}
          </button>
        </div>
      ) : (
        <section
          aria-label={t("Produce Inventory", "விளைபொருள் இருப்பு", "उपज का स्टॉक")}
          className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-start"
        >
          {listings.map((item) => {
            const activeBids = getActiveBidCountForListing(item.id);
            const isListed = item.listedForBids !== false;
            return (
              <article
                key={item.id}
                className="tactile-card bg-surface-container-lowest border border-surface-container-high rounded-xl p-3 flex flex-col gap-2.5"
              >
                <div className="flex gap-2.5">
                  <ProduceImage
                    src={item.imageUrl}
                    alt={item.name}
                    className="w-16 h-16 sm:w-20 sm:h-20 rounded-lg shrink-0"
                  />
                  <div className="flex-1 min-w-0 space-y-1">
                    <h2 className="font-display text-[17px] font-bold text-on-surface leading-snug break-words">
                      {item.name}
                    </h2>
                    <div>
                      <span
                        className={`inline-flex items-center gap-1 h-6 px-2.5 rounded-full text-[11px] font-semibold ${
                          isListed
                            ? 'bg-secondary-container text-on-secondary-container'
                            : 'bg-surface-container-high text-on-surface-variant'
                        }`}
                      >
                        {isListed && <CheckCircle2 className="w-3 h-3" />}
                        <span>{isListed ? t("Listed in Bids", "ஏலத்தில் உள்ளது", "बोली के लिए उपलब्ध") : t("In Inventory", "இருப்பில் உள்ளது", "स्टॉक में")}</span>
                      </span>
                    </div>
                    <p className="mt-1 text-[12px] text-on-surface-variant">
                      {category(item.category)} · <span className="font-semibold text-on-surface">{grade(item.grade)}</span>
                    </p>
                    <p
                      className={`mt-1.5 inline-flex items-center gap-1 text-[12px] font-semibold ${
                        activeBids > 0 ? 'text-primary' : 'text-on-surface-variant'
                      }`}
                    >
                      <Gavel className="w-3.5 h-3.5" />
                      <span>
                        {activeBids} {t("Active", "செயலில்", "सक्रिय")} {t(activeBids===1?'Bid':'Bids','ஏலங்கள்','बोलियाँ')}
                      </span>
                    </p>
                    {item.pendingStockUpdate && (
                      <p className="mt-1.5 text-[11px] font-semibold text-amber-800 bg-amber-100 px-2 py-0.5 rounded-full inline-block">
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
                    <p className="font-display text-[19px] font-bold text-on-surface mt-0.5 tabular-nums leading-tight">
                      {formatNumberIN(getReadyStock(item.availableStockKg, item.reservedStockKg))}
                      <span className="text-[12px] font-normal text-on-surface-variant ml-1">
                        {unit(item.unit)}
                      </span>
                    </p>
                  </div>
                </div>

                {/* Action Row */}
                <div className="pt-2.5 border-t border-surface-container-high space-y-2">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onUpdateStock(item)}
                      className="inline-flex items-center justify-center gap-1.5 px-2 min-h-12 rounded-lg bg-surface-container-low hover:bg-surface-container text-on-surface text-[12px] font-semibold border border-surface-container-high transition-colors flex-1 min-w-0 text-center py-2"
                    >
                      <Package className="w-3.5 h-3.5" />
                      <span>{t("Update Stock", "இருப்பைப் புதுப்பி", "स्टॉक अपडेट करें")}</span>
                    </button>
                    <button
                      type="button"
                      disabled={isListed && activeBids > 0}
                      onClick={() => {if(isListed){setUnlistReason('');setUnlistId(item.id);}else onToggleListInBids(item,true);}}
                      className={`inline-flex items-center justify-center gap-1.5 px-2 min-h-12 rounded-lg text-[12px] font-semibold transition-colors flex-1 min-w-0 text-center py-2 ${
                        isListed
                          ? activeBids > 0
                            ? 'bg-secondary-container/60 text-on-secondary-container cursor-not-allowed'
                            : 'bg-error-container text-error border border-error active:opacity-80'
                          : 'bg-primary-container hover:bg-primary text-on-primary'
                      }`}
                    >
                      <Gavel className="w-3.5 h-3.5" />
                      <span>
                        {isListed
                          ? activeBids > 0
                            ? t("Bids Active", "ஏலம் நடக்கிறது", "बोली चल रही है")
                            : t("Unlist", "பட்டியலிலிருந்து நீக்கு", "सूची से हटाएँ")
                          : t("List in Bids", "ஏலத்தில் சேர்", "बोली के लिए सूचीबद्ध करें")}
                      </span>
                    </button>
                  </div>
                  {isListed && (
                    <button
                      type="button"
                      onClick={() => onViewBids(item.id)}
                      className={`w-full inline-flex items-center justify-center gap-1.5 px-3 min-h-12 rounded-lg text-[12px] font-semibold transition-colors whitespace-nowrap ${
                        activeBids > 0
                          ? 'bg-primary-container hover:bg-primary text-on-primary'
                          : 'bg-surface-container-low hover:bg-surface-container text-on-surface-variant border border-surface-container-high'
                      }`}
                    >
                      <Gavel className="w-3.5 h-3.5" />
                      <span>{t("View Bids (", "ஏலங்களைப் பார் (", "बोलियाँ देखें (")}{activeBids})</span>
                    </button>
                  )}
                </div>
              </article>
            );
          })}
        </section>
      )}
      {unlistTarget&&(
        <div className="fixed inset-0 z-50 bg-on-surface/55 backdrop-blur-[2px] flex items-center justify-center p-3 animate-fade-in" onClick={closeUnlist}>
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
        </div>
      )}
    </div>
  );
}
