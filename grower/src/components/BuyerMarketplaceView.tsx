import { useGrowerLocale } from '../locale';
import { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  Gavel,
  LockOpen,
  MapPin,
  MessageCircle,
  Minus,
  Phone,
  Plus,
  Search,
  X,
} from 'lucide-react';
import {
  formatINR,
  formatNumberIN,
  getTelUrl,
  getWhatsAppUrl,
} from '../data/seedData';
import type { BidRecord, ProduceListing } from '../types';
import { getMinimumBidQuantity, getReadyStock, getUnitStep, validateBidQuantity, validateWholeRate } from '../domain/bidDomain';
import { useDialogScope } from '../hooks/useDialogScope';
import { ProduceImage } from './ProduceImage';

interface BuyerMarketplaceViewProps {
  listings: ProduceListing[];
  onPlaceBid: (listingId: string, requestedQtyKg: number, offeredPricePerKg: number) => void;
}

export function BuyerMarketplaceView({
  listings,
  onPlaceBid,
}: BuyerMarketplaceViewProps) {
  const { locale,t, unit, category: categoryLabel, grade } = useGrowerLocale();
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('All');
  const [selectedListing, setSelectedListing] = useState<ProduceListing | null>(null);
  const [qtyRaw, setQtyRaw] = useState('');
  const [rateRaw, setRateRaw] = useState('');
  const dialogRef = useDialogScope(Boolean(selectedListing), () => setSelectedListing(null));
  const liveListing = selectedListing ? listings.find(item => item.id === selectedListing.id) : undefined;
  const ready = liveListing ? getReadyStock(liveListing.availableStockKg, liveListing.reservedStockKg) : 0;
  const minQty = getMinimumBidQuantity(ready, selectedListing?.unit ?? 'kg');
  const qty = validateBidQuantity(qtyRaw, ready, selectedListing?.unit ?? 'kg');
  const parsedRate = validateWholeRate(rateRaw);
  const total = qty !== null && parsedRate.ok && Number.isSafeInteger(qty * parsedRate.value) ? qty * parsedRate.value : null;
  const step = getUnitStep(selectedListing?.unit ?? 'kg');
  const adjustQty = (direction: -1 | 1) => setQtyRaw(String(Math.max(minQty, Math.min(ready, (qty ?? minQty) + direction * step))));
  const adjustRate = (direction: -1 | 1) => setRateRaw(String(Math.max(1, Math.min(999999, (parsedRate.ok ? parsedRate.value : 1) + direction))));

  const categories = ['All','Fruit','Vegetable','Grain','Spices','Pulses'];

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return listings.filter((item) => {
      const catMatch = category === 'All' || item.category === category;
      if (!catMatch) return false;
      if (!q) return true;
      return (
        item.name.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q) || categoryLabel(item.category).toLowerCase().includes(q) || item.lotCode.toLowerCase().includes(q)
      );
    });
  }, [listings, search, category, locale]);

  const openBidSheet = (item: ProduceListing) => {
    setSelectedListing(item);
    const stock = getReadyStock(item.availableStockKg, item.reservedStockKg);
    setQtyRaw(String(getMinimumBidQuantity(stock, item.unit)));
    setRateRaw(String(Math.max(1, Math.round(item.pricePerUnit * 0.95))));
  };

  return (
    <div className="space-y-4 sm:space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-[24px] sm:text-[28px] font-bold tracking-tight text-on-surface leading-tight">
            {t("Wholesale Marketplace", "மொத்த விற்பனை சந்தை", "थोक बाज़ार")}
          </h1>
          <p className="text-[13px] text-on-surface-variant mt-0.5 tabular-nums">
            {filtered.length} {t(filtered.length===1?'lot':'lots','சரக்கு','खेप')}
          </p>
        </div>
        <div className="relative w-full sm:w-72">
          <Search className="w-4 h-4 text-outline absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            aria-label={t("Search produce or grower ID", "விளைபொருள் அல்லது விவசாயி எண்", "उपज या उत्पादक आईडी खोजें")}
            placeholder={t("Search produce or grower ID", "விளைபொருள் அல்லது விவசாயி எண்", "उपज या उत्पादक आईडी खोजें")}
            className="w-full h-12 pl-9 pr-3.5 rounded-xl bg-surface-container-lowest border border-surface-container-high text-[13px] text-on-surface placeholder:text-outline focus:border-primary-container focus:outline-none"
          />
        </div>
      </div>

      {/* Category Filters */}
      <div role="group" aria-label={t("Filter by category","வகை வடிகட்டி","श्रेणी छाँटें")} className="flex flex-nowrap items-center gap-2 overflow-x-auto no-scrollbar pb-0.5">
        {categories.map((cat) => (
          <button
            key={cat}
            type="button"
            aria-pressed={category===cat}
            onClick={() => setCategory(cat)}
            className={`shrink-0 min-h-12 px-4 rounded-full text-[12px] font-semibold whitespace-nowrap transition-[background-color,border-color,color,transform,opacity] duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] active:scale-95 ${
              category === cat
                ? 'bg-primary-container text-on-primary shadow-xs'
                : 'bg-surface-container-lowest text-on-surface-variant border border-surface-container-high hover:bg-surface-container-low'
            }`}
          >
            {cat==="All" ? t("All","அனைத்தும்","सभी") : categoryLabel(cat)}
          </button>
        ))}
      </div>

      {/* Produce Cards */}
      {filtered.length===0 && <section data-testid="legacy-market-empty" className="bg-surface-container-lowest border border-surface-container-high rounded-xl p-6 text-center space-y-3">
        <p role="status" className="text-base font-semibold">{t("No matching produce","பொருந்தும் விளைபொருள் இல்லை","मिलती उपज नहीं मिली")}</p>
        <button type="button" onClick={()=>{setSearch('');setCategory('All');}} className="min-h-12 px-4 rounded-xl border border-outline-variant text-primary text-sm font-semibold">{t("Clear filters","வடிகட்டிகளை நீக்கு","फ़िल्टर हटाएँ")}</button>
      </section>}
      <section className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {filtered.map((item) => (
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
              <div className="flex-1 min-w-0">
                <h2 className="font-display text-[17px] font-bold text-on-surface leading-snug line-clamp-2">
                  {item.name}
                </h2>
                <p className="text-[12px] text-on-surface-variant mt-0.5">
                  {categoryLabel(item.category)} · {grade(item.grade)}
                </p>
                <p className="flex items-center gap-1 text-[12px] text-outline mt-1">
                  <MapPin className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">
                    {t("Grower #", "விவசாயி #", "उत्पादक #")}{item.lotCode}
                  </span>
                </p>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 pt-3 border-t border-surface-container-high">
              <div>
                <p className="text-[11px] font-semibold text-on-surface-variant">
                  {t("Ask Price", "கேட்கும் விலை", "माँगी गई दर")}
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
                  {t("Available Lot", "கிடைக்கும் சரக்கு", "उपलब्ध खेप")}
                </p>
                <p className="font-display text-[22px] font-bold text-on-surface mt-0.5 tabular-nums leading-tight">
                  {formatNumberIN(getReadyStock(item.availableStockKg,item.reservedStockKg))}
                  <span className="text-[12px] font-normal text-on-surface-variant ml-1">
                    {unit(item.unit)}
                  </span>
                </p>
              </div>
            </div>

            <div className="flex items-center justify-between pt-2 border-t border-surface-container-high">
              <span className="text-[12px] font-semibold text-on-surface-variant">
                {t("Total Value", "மொத்த மதிப்பு", "कुल मूल्य")}
              </span>
              <span className="font-display text-[17px] font-bold text-primary tabular-nums">
                {formatINR(item.pricePerUnit * getReadyStock(item.availableStockKg,item.reservedStockKg))}
              </span>
            </div>

            <button
              type="button"
              disabled={item.isOwnFarm || getReadyStock(item.availableStockKg, item.reservedStockKg) <= 0}
              onClick={() => openBidSheet(item)}
              className="btn-primary-depress w-full min-h-12 rounded-xl bg-primary-container hover:bg-primary text-on-primary text-[13px] font-semibold flex items-center justify-center gap-2 transition-colors disabled:opacity-50"
            >
              <Gavel className="w-4 h-4" />
              <span>{t("Place Bid", "விலை முன்வை", "बोली लगाएँ")}</span>
            </button>
          </article>
        ))}
      </section>

      {/* Place Bid Bottom Sheet */}
      {selectedListing && (
        <div
          className="fixed inset-0 z-50 bg-on-surface/50 backdrop-blur-[2px] flex items-end md:items-center justify-center animate-fade-in"
          onClick={() => setSelectedListing(null)}
        >
          <section
            ref={dialogRef}
            tabIndex={-1}
            role="dialog"
            aria-labelledby="buyer-offer-title"
            aria-modal="true"
            onClick={(e) => e.stopPropagation()}
            className="w-full min-w-0 max-h-[90dvh] md:max-w-md bg-surface-container-lowest rounded-t-3xl md:rounded-2xl sheet-elevation md:modal-elevation flex flex-col animate-sheet-up"
          >
            <div className="w-full flex justify-center pt-3 pb-1 md:hidden">
              <div className="w-10 h-1 rounded-full bg-outline-variant" />
            </div>
            <div className="flex items-center justify-between px-5 pt-2 pb-3.5 border-b border-surface-container-high">
              <h2 id="buyer-offer-title" className="font-display text-[19px] font-bold text-on-surface">
                {t("Place Buyer Bid", "வாங்க விலை முன்வை", "खरीद की बोली लगाएँ")}
              </h2>
              <button
                type="button"
                onClick={() => setSelectedListing(null)}
                aria-label={t("Close", "மூடு", "बंद करें")}
                className="w-12 h-12 shrink-0 rounded-full bg-surface-container-low hover:bg-surface-container flex items-center justify-center text-on-surface-variant"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 min-h-0 overflow-y-auto space-y-4">
              <div className="bg-surface-container-low border border-surface-container-high rounded-xl p-3.5 flex items-center gap-3">
                <ProduceImage
                  src={selectedListing.imageUrl}
                  alt={selectedListing.name}
                  className="w-14 h-14 rounded-lg shrink-0"
                />
                <div className="min-w-0">
                  <p className="font-display text-[15px] font-bold text-on-surface truncate">
                    {selectedListing.name}
                  </p>
                  <p className="text-[12px] text-on-surface-variant">
                    {t("Grower #", "விவசாயி #", "उत्पादक #")}{selectedListing.lotCode} {t("· Listed", "· பட்டியல் விலை", "· सूचीबद्ध दर")}{' '}
                    {formatINR(selectedListing.pricePerUnit)}/{unit(selectedListing.unit)}
                  </p>
                </div>
              </div>

              <div className="space-y-1.5">
                <label htmlFor="buyer-quantity" className="block text-sm font-semibold text-on-surface">
                  {t("Requested quantity (", "கோரிய அளவு (", "माँगी गई मात्रा (")}{unit(selectedListing.unit)})
                </label>
                <div className="flex items-center gap-2">
                  <button type="button" disabled={ready <= 0 || qty === minQty} onClick={() => adjustQty(-1)}
                    aria-label={t("Decrease quantity","அளவைக் குறை","मात्रा घटाएँ")}
                    className="w-12 h-12 shrink-0 rounded-xl border border-outline-variant flex items-center justify-center disabled:opacity-50">
                    <Minus className="w-4 h-4" aria-hidden="true"/>
                  </button>
                  <input id="buyer-quantity" type="text" inputMode="numeric" value={qtyRaw} onChange={e=>setQtyRaw(e.target.value)}
                    aria-invalid={qty === null} aria-describedby="buyer-qty-help"
                    className="flex-1 w-0 min-w-0 h-12 rounded-xl border border-outline-variant text-center text-lg font-bold tabular-nums"/>
                  <button type="button" disabled={ready <= 0 || qty === ready} onClick={() => adjustQty(1)}
                    aria-label={t("Increase quantity","அளவை உயர்த்து","मात्रा बढ़ाएँ")}
                    className="w-12 h-12 shrink-0 rounded-xl border border-outline-variant flex items-center justify-center disabled:opacity-50">
                    <Plus className="w-4 h-4" aria-hidden="true"/>
                  </button>
                </div>
                <p id="buyer-qty-help" role={qty===null?"alert":undefined} className={qty===null?"text-sm text-error":"text-sm text-on-surface-variant"}>
                  {ready > 0 ? t("Whole quantity", "முழு அளவு", "पूरी मात्रा") + ` ${minQty}–${ready} ${unit(selectedListing.unit)}` : t("No stock available","இருப்பு இல்லை","स्टॉक उपलब्ध नहीं")}
                </p>
              </div>
              <div className="space-y-1.5">
                <label htmlFor="buyer-rate" className="block text-sm font-semibold text-on-surface">
                  {t("Your offer rate (₹/", "நீங்கள் முன்வைக்கும் விலை (₹/", "आपकी पेशकश (₹/")}{unit(selectedListing.unit)})
                </label>
                <div className="flex items-center gap-2">
                  <button type="button" onClick={() => adjustRate(-1)} disabled={parsedRate.ok && parsedRate.value===1}
                    aria-label={t("Decrease rate","விலையைக் குறை","दर घटाएँ")}
                    className="w-12 h-12 shrink-0 rounded-xl border border-outline-variant flex items-center justify-center disabled:opacity-50">
                    <Minus className="w-4 h-4" aria-hidden="true"/>
                  </button>
                  <input id="buyer-rate" type="text" inputMode="numeric" value={rateRaw} onChange={e=>setRateRaw(e.target.value)}
                    aria-invalid={!parsedRate.ok} aria-describedby="buyer-rate-help"
                    className="flex-1 w-0 min-w-0 h-12 rounded-xl border border-outline-variant text-center text-lg font-bold tabular-nums"/>
                  <button type="button" onClick={() => adjustRate(1)} disabled={parsedRate.ok && parsedRate.value===999999}
                    aria-label={t("Increase rate","விலையை உயர்த்து","दर बढ़ाएँ")}
                    className="w-12 h-12 shrink-0 rounded-xl border border-outline-variant flex items-center justify-center disabled:opacity-50">
                    <Plus className="w-4 h-4" aria-hidden="true"/>
                  </button>
                </div>
                {!parsedRate.ok && <p id="buyer-rate-help" role="alert" className="text-sm text-error">{t("Enter whole rupees (₹1–₹9,99,999).","முழு ரூபாய் விலையை உள்ளிடுங்கள்.","पूरे रुपये में दर भरें।")}</p>}
              </div>

              <div className="bg-secondary-container/45 border border-secondary-fixed-dim rounded-xl p-3.5 flex items-center justify-between">
                <span className="text-[12px] font-semibold text-on-secondary-fixed-variant">
                  {t("Total Bid Value", "மொத்த ஏல மதிப்பு", "बोली का कुल मूल्य")}
                </span>
                <span className="font-display text-[22px] font-bold text-primary tabular-nums">
                  {total !== null ? formatINR(total) : "—"}
                </span>
              </div>
            </div>

            <div className="px-5 py-4 border-t border-surface-container-high flex items-center gap-3">
              <button
                type="button"
                onClick={() => setSelectedListing(null)}
                className="flex-1 h-12 rounded-xl border border-outline-variant text-[14px] font-semibold text-on-surface hover:bg-surface-container-low"
              >
                {t("Cancel", "ரத்து", "रद्द करें")}
              </button>
              <button
                type="button"
                disabled={total === null}
                onClick={() => {
                  if (qty === null || !parsedRate.ok || total === null) return;
                  onPlaceBid(selectedListing.id, qty, parsedRate.value);
                  setSelectedListing(null);
                }}
                className="flex-[1.4] min-w-0 h-12 disabled:opacity-50 rounded-xl bg-primary-container hover:bg-primary text-on-primary text-[14px] font-semibold"
              >
                {t("Submit Bid", "ஏலத்தைச் சமர்ப்பி", "बोली भेजें")}
              </button>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}

interface BuyerBidsViewProps {
  bids: BidRecord[];
  onAcceptCounter: (bid: BidRecord) => void;
  onBrowseMarket: () => void;
  onShowToast?: (message: string) => void;
}

export function BuyerBidsView({
  bids,
  onAcceptCounter,
  onBrowseMarket,
  onShowToast,
}: BuyerBidsViewProps) {
  const { t, unit, category: categoryLabel, grade } = useGrowerLocale();
  const copyQuietly = (text: string) => {
    try {
      navigator.clipboard?.writeText(text).catch(() => {});
    } catch {
      // Ignore clipboard unavailability
    }
  };

  return (
    <div className="space-y-4 sm:space-y-5">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-[24px] sm:text-[28px] font-bold tracking-tight text-on-surface leading-tight">
            {t("My Bids", "என் ஏலங்கள்", "मेरी बोलियाँ")}
          </h1>
          <p className="text-[13px] text-on-surface-variant mt-0.5 tabular-nums">
            {bids.length} {t(bids.length === 1 ? 'bid':'bids', 'ஏலங்கள்', 'बोलियाँ')}
          </p>
        </div>
      </div>

      {bids.length === 0 ? (
        <div className="bg-surface-container-lowest border border-surface-container-high rounded-xl p-10 text-center space-y-3">
          <Gavel className="w-8 h-8 text-outline mx-auto" />
          <p className="font-display text-[16px] font-semibold text-on-surface">
            {t("No bids yet", "இன்னும் ஏலங்கள் இல்லை", "अभी कोई बोली नहीं")}
          </p>
          <button
            type="button"
            onClick={onBrowseMarket}
            className="min-h-12 px-5 rounded-xl bg-primary-container text-on-primary text-[13px] font-semibold"
          >
            {t("Browse Marketplace", "சந்தையைப் பார்", "बाज़ार देखें")}
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-start">
          {bids.map((bid) => {
            const hasPhone = /^\d{10,15}$/.test((bid.sellerPhone ?? "").replace(/\D/g,""));
            const activeRate =
              bid.status === 'countered' && typeof bid.counterPricePerKg === 'number'
                ? bid.counterPricePerKg
                : bid.offeredPricePerKg;
            return (
              <article
                key={bid.id}
                className="bg-surface-container-lowest border border-surface-container-high rounded-xl overflow-hidden tactile-card"
              >
                <div className="p-4 space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h2 className="font-display text-[17px] font-bold text-on-surface">
                        {bid.produceName} · {grade(bid.grade)}
                      </h2>
                      <p className="text-[12px] text-on-surface-variant mt-0.5">
                        {bid.status === 'accepted'
                          ? [bid.sellerName,bid.sellerLocation].filter(Boolean).join(" · ") || t("Grower","விவசாயி","उत्पादक")
                          : `${t("Grower","விவசாயி","उत्पादक")} #${bid.bidCode.replace(/^BID-/i, '')} · ${t("Identity hidden until accepted","ஏற்கும் வரை அடையாளம் மறைக்கப்படும்","स्वीकार करने तक पहचान छिपी है")}`}
                      </p>
                    </div>
                    <span
                      className={`inline-flex items-center gap-1 h-7 px-3 rounded-full text-[11px] font-bold shrink-0 ${
                        bid.status === 'accepted'
                          ? 'bg-secondary-container text-on-secondary-container'
                          : bid.status === 'countered'
                          ? 'bg-primary-fixed text-on-primary-fixed'
                          : bid.status === 'rejected'
                          ? 'bg-error-container text-on-error-container'
                          : 'bg-tertiary-fixed text-on-tertiary-fixed-variant'
                      }`}
                    >
                      {bid.status === 'accepted' && <CheckCircle2 className="w-3.5 h-3.5" />}
                      {bid.status === 'pending' && <Clock className="w-3.5 h-3.5" />}
                      <span className="capitalize">{({pending:t('Pending','நிலுவையில்','लंबित'),countered:t('Countered','எதிர் விலை','नई दर'),accepted:t('Accepted','ஏற்கப்பட்டது','स्वीकृत'),rejected:t('Rejected','நிராகரிப்பு','अस्वीकृत'),expired:t('Expired','காலாவதி','समाप्त')})[bid.status]}</span>
                    </span>
                  </div>

                  <div className="flex items-center justify-between pt-2.5 border-t border-surface-container-high">
                    <span className="text-[13px] text-on-surface-variant tabular-nums">
                      {formatNumberIN(bid.requestedQtyKg)} {unit(bid.unit)} @{' '}
                      {formatINR(activeRate)}/{unit(bid.unit)}
                    </span>
                    <span className="font-display text-[20px] font-bold text-primary tabular-nums">
                      {formatINR(activeRate * bid.requestedQtyKg)}
                    </span>
                  </div>

                  {bid.status === 'countered' && (
                    <button
                      type="button"
                      onClick={() => onAcceptCounter(bid)}
                      className="w-full min-h-12 rounded-xl bg-primary-container hover:bg-primary text-on-primary text-[13px] font-semibold"
                    >
                      {t("Accept Seller Counter (", "விற்பனையாளர் எதிர் விலையை ஏற்கவும் (", "विक्रेता की नई दर स्वीकारें (")}{formatINR(activeRate)}/{unit(bid.unit)})
                    </button>
                  )}
                </div>

                {bid.status === 'accepted' && (
                  <div className="bg-surface-container-low/75 border-t border-surface-container-high p-4 space-y-2.5">
                    <div className="flex items-center gap-1.5 text-primary text-[12px] font-bold">
                      <LockOpen className="w-4 h-4" />
                      <span>{hasPhone ? t("Seller contact","விற்பனையாளர் தொடர்பு","विक्रेता का संपर्क") + " · "+bid.sellerPhone : t("Phone unavailable","தொலைபேசி எண் கிடைக்கவில்லை","फ़ोन उपलब्ध नहीं")}</span>
                    </div>
                    {hasPhone && (
                    <div className="grid grid-cols-2 gap-2.5">
                      <a
                        href={getTelUrl(bid.sellerPhone)}
                        onClick={() => {
                          copyQuietly(bid.sellerPhone);
                          onShowToast?.(t("Opening dialer","அழைப்புத் திரை திறக்கப்படுகிறது","डायलर खुल रहा है"));
                        }}
                        className="min-h-12 rounded-lg bg-primary-container hover:bg-primary text-on-primary text-[13px] font-semibold flex items-center justify-center gap-1.5 transition-colors"
                      >
                        <Phone className="w-4 h-4" />
                        <span>{t("Call", "அழை", "कॉल करें")}</span>
                      </a>
                      <a
                        href={getWhatsAppUrl(
                          bid.sellerPhone,
                          `Hello ${bid.sellerName}, regarding our accepted SWABHIMAAN deal for ${bid.produceName}.`
                        )}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={() => {
                          copyQuietly(bid.sellerPhone);
                          onShowToast?.(t("Opening WhatsApp","வாட்ஸ்அப் திறக்கப்படுகிறது","व्हाट्सऐप खुल रहा है"));
                        }}
                        className="min-h-12 rounded-lg bg-surface-container-lowest hover:bg-surface-container-low border border-primary-container text-primary text-[13px] font-semibold flex items-center justify-center gap-1.5 transition-colors"
                      >
                        <MessageCircle className="w-4 h-4" />
                        <span>{t("WhatsApp", "வாட்ஸ்அப்", "व्हाट्सऐप")}</span>
                      </a>
                    </div>
                    )}
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
