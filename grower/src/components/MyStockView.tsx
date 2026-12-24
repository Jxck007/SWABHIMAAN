import { useGrowerLocale } from '../locale';
import { CheckCircle2, Gavel, Package, Plus } from 'lucide-react';
import { formatINR, formatNumberIN } from '../data/seedData';
import type { ProduceListing } from '../types';
import { ProduceImage } from './ProduceImage';

interface MyStockViewProps {
  listings: ProduceListing[];
  getActiveBidCountForListing: (listingId: string) => number;
  onAddProduce: () => void;
  onUpdateStock: (listing: ProduceListing) => void;
  onToggleListInBids: (listing: ProduceListing) => void;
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
  const totalAvailableKg = listings.filter(l=>l.unit==="kg").reduce((sum,l)=>sum+l.availableStockKg,0);
  const totalAvailableBoxes = listings.filter(l=>l.unit==="box").reduce((sum,l)=>sum+l.availableStockKg,0);
  const totalReservedKg = listings.filter(l=>l.unit==="kg").reduce((sum,l)=>sum+l.reservedStockKg,0);
  const totalReservedBoxes = listings.filter(l=>l.unit==="box").reduce((sum,l)=>sum+l.reservedStockKg,0);
  const totalInventoryValue = listings.reduce(
    (sum, l) => sum + l.availableStockKg * l.pricePerUnit,
    0
  );

  return (
    <div className="space-y-4 sm:space-y-5">
      {/* Header Row */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-[24px] sm:text-[28px] font-bold tracking-tight text-on-surface leading-tight">
            {t("Inventory & Stock", "விளைபொருள் இருப்பு", "उपज का स्टॉक")}
          </h1>
          <p className="text-[12px] text-on-surface-variant mt-0.5">
            {t("Set exact stock in kg or boxes. Buyer minimum depends on the lot.", "கிலோ அல்லது பெட்டியில் சரியான இருப்பை உள்ளிடுங்கள்.", "सही स्टॉक किलो या बक्सों में भरें।")}
          </p>
        </div>
        <button
          type="button"
          onClick={onAddProduce}
          className="btn-primary-depress inline-flex items-center gap-1.5 h-11 px-4 rounded-xl bg-primary-container hover:bg-primary text-on-primary text-[14px] font-semibold transition-colors min-w-0 shrink-0"
        >
          <Plus className="w-4 h-4" strokeWidth={2.5} />
          <span>{t("Add Produce", "விளைபொருள் சேர்", "उपज जोड़ें")}</span>
        </button>
      </div>

      {/* Inventory Summary Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 sm:gap-3">
        <div className="bg-surface-container-lowest border border-surface-container-high rounded-xl p-3 tactile-card">
          <p className="text-[11px] font-semibold text-on-surface-variant">{t("Available Stock", "கிடைக்கும் இருப்பு", "उपलब्ध स्टॉक")}</p>
          <p className="font-display text-[17px] sm:text-[20px] font-bold text-on-surface mt-0.5 tabular-nums">
            {formatNumberIN(totalAvailableKg)} {unit("kg")}{totalAvailableBoxes>0 && <><br/>{formatNumberIN(totalAvailableBoxes)} {unit("box")}</>}
          </p>
        </div>
        <div className="bg-surface-container-lowest border border-surface-container-high rounded-xl p-3 tactile-card">
          <p className="text-[11px] font-semibold text-on-surface-variant">{t("Reserved in Bids", "ஏலத்தில் ஒதுக்கியது", "बोली के लिए आरक्षित")}</p>
          <p className="font-display text-[17px] sm:text-[20px] font-bold text-amber-700 mt-0.5 tabular-nums">
            {formatNumberIN(totalReservedKg)} {unit("kg")}{totalReservedBoxes>0 && <><br/>{formatNumberIN(totalReservedBoxes)} {unit("box")}</>}
          </p>
        </div>
        <div className="bg-surface-container-lowest border border-surface-container-high rounded-xl p-3 tactile-card">
          <p className="text-[11px] font-semibold text-on-surface-variant">{t("Stock Value", "இருப்பு மதிப்பு", "स्टॉक का मूल्य")}</p>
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
            className="h-10 px-4 rounded-xl bg-primary-container text-on-primary text-[13px] font-semibold"
          >
            {t("Add Produce Lot", "விளைபொருள் சேர்", "उपज की खेप जोड़ें")}
          </button>
        </div>
      ) : (
        <section
          aria-label={t("Produce Inventory", "விளைபொருள் இருப்பு", "उपज का स्टॉक")}
          className="grid grid-cols-1 sm:grid-cols-2 gap-4"
        >
          {listings.map((item) => {
            const activeBids = getActiveBidCountForListing(item.id);
            const isListed = item.listedForBids !== false;
            return (
              <article
                key={item.id}
                className="tactile-card bg-surface-container-lowest border border-surface-container-high rounded-xl p-4 flex flex-col justify-between gap-3.5"
              >
                <div className="flex gap-3.5">
                  <ProduceImage
                    src={item.imageUrl}
                    alt={item.name}
                    className="w-20 h-20 rounded-lg shrink-0"
                  />
                  <div className="flex-1 min-w-0 space-y-1.5">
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
                <div className="grid grid-cols-2 gap-3 pt-3 border-t border-surface-container-high">
                  <div>
                    <p className="text-[11px] font-semibold text-on-surface-variant">
                      {t("Listed Price", "பட்டியல் விலை", "सूचीबद्ध दर")}
                    </p>
                    <p className="font-display text-[22px] font-bold text-primary mt-0.5 tabular-nums leading-tight">
                      {formatINR(item.pricePerUnit)}
                      <span className="text-[12px] font-normal text-on-surface-variant">
                        /{unit(item.unit)}
                      </span>
                    </p>
                  </div>
                  <div>
                    <p className="text-[11px] font-semibold text-on-surface-variant">
                      {t("Available Stock", "கிடைக்கும் இருப்பு", "उपलब्ध स्टॉक")}
                    </p>
                    <p className="font-display text-[22px] font-bold text-on-surface mt-0.5 tabular-nums leading-tight">
                      {formatNumberIN(item.availableStockKg)}
                      <span className="text-[12px] font-normal text-on-surface-variant ml-1">
                        {unit(item.unit)}
                      </span>
                    </p>
                  </div>
                </div>

                {/* Action Row */}
                <div className="pt-3 border-t border-surface-container-high space-y-2">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onUpdateStock(item)}
                      className="inline-flex items-center justify-center gap-1.5 px-2 min-h-10 rounded-lg bg-surface-container-low hover:bg-surface-container text-on-surface text-[12px] font-semibold border border-surface-container-high transition-colors flex-1 min-w-0 text-center py-2"
                    >
                      <Package className="w-3.5 h-3.5" />
                      <span>{t("Update Stock", "இருப்பைப் புதுப்பி", "स्टॉक अपडेट करें")}</span>
                    </button>
                    <button
                      type="button"
                      disabled={isListed && activeBids > 0}
                      onClick={() => onToggleListInBids(item)}
                      className={`inline-flex items-center justify-center gap-1.5 px-2 min-h-10 rounded-lg text-[12px] font-semibold transition-colors flex-1 min-w-0 text-center py-2 ${
                        isListed
                          ? activeBids > 0
                            ? 'bg-secondary-container/60 text-on-secondary-container cursor-not-allowed'
                            : 'bg-surface-container-low hover:bg-surface-container text-on-surface-variant border border-surface-container-high'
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
                      className={`w-full inline-flex items-center justify-center gap-1.5 px-3 h-9 rounded-lg text-[12px] font-semibold transition-colors whitespace-nowrap ${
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
    </div>
  );
}
