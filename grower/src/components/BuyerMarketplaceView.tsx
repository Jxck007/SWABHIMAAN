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
import { ProduceImage } from './ProduceImage';

interface BuyerMarketplaceViewProps {
  listings: ProduceListing[];
  onPlaceBid: (listingId: string, requestedQtyKg: number, offeredPricePerKg: number) => void;
}

export function BuyerMarketplaceView({
  listings,
  onPlaceBid,
}: BuyerMarketplaceViewProps) {
  const { t, unit, category: categoryLabel, grade } = useGrowerLocale();
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('All');
  const [selectedListing, setSelectedListing] = useState<ProduceListing | null>(null);
  const [qty, setQty] = useState(200);
  const [rate, setRate] = useState(0);

  const categories = ['All', 'Fruit', 'Vegetable', 'Grain'];

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return listings.filter((item) => {
      const catMatch = category === 'All' || item.category === category;
      if (!catMatch) return false;
      if (!q) return true;
      return (
        item.name.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q)
      );
    });
  }, [listings, search, category]);

  const openBidSheet = (item: ProduceListing) => {
    setSelectedListing(item);
    const minStep = item.unit === 'box' ? 5 : 50;
    setQty(
      item.availableStockKg < minStep
        ? item.availableStockKg
        : Math.min(250, Math.max(minStep, item.availableStockKg))
    );
    setRate(Math.max(1, Math.round(item.pricePerUnit * 0.95)));
  };

  return (
    <div className="space-y-4 sm:space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-[24px] sm:text-[28px] font-bold tracking-tight text-on-surface leading-tight">
            {t("Wholesale Marketplace", "மொத்த விற்பனை சந்தை", "थोक बाज़ार")}
          </h1>
          <p className="text-[13px] text-on-surface-variant mt-0.5 tabular-nums">
            {filtered.length} {filtered.length === 1 ? 'lot' : 'lots'}
          </p>
        </div>
        <div className="relative w-full sm:w-72">
          <Search className="w-4 h-4 text-outline absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t("Search produce or mandi...", "விளைபொருள் அல்லது சந்தையைத் தேடு...", "उपज या मंडी खोजें...")}
            className="w-full h-10 pl-9 pr-3.5 rounded-xl bg-surface-container-lowest border border-surface-container-high text-[13px] text-on-surface placeholder:text-outline focus:border-primary-container focus:outline-none"
          />
        </div>
      </div>

      {/* Category Filters */}
      <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-0.5">
        {categories.map((cat) => (
          <button
            key={cat}
            type="button"
            onClick={() => setCategory(cat)}
            className={`h-9 px-4 rounded-full text-[12px] font-semibold whitespace-nowrap transition-all active:scale-95 ${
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
                  {item.category} · {grade(item.grade)}
                </p>
                <p className="flex items-center gap-1 text-[12px] text-outline mt-1">
                  <MapPin className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">
                    {t("Grower #", "விவசாயி #", "उत्पादक #")}{item.lotCode} {t("· Verified Grower", "· சரிபார்க்கப்பட்ட விவசாயி", "· सत्यापित उत्पादक")}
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
                  {formatNumberIN(item.availableStockKg)}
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
                {formatINR(item.pricePerUnit * item.availableStockKg)}
              </span>
            </div>

            <button
              type="button"
              onClick={() => openBidSheet(item)}
              className="btn-primary-depress w-full h-11 rounded-xl bg-primary-container hover:bg-primary text-on-primary text-[13px] font-semibold flex items-center justify-center gap-2 transition-colors"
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
            role="dialog"
            aria-modal="true"
            onClick={(e) => e.stopPropagation()}
            className="w-full md:max-w-md bg-surface-container-lowest rounded-t-3xl md:rounded-2xl sheet-elevation md:modal-elevation flex flex-col animate-sheet-up"
          >
            <div className="w-full flex justify-center pt-3 pb-1 md:hidden">
              <div className="w-10 h-1 rounded-full bg-outline-variant" />
            </div>
            <div className="flex items-center justify-between px-5 pt-2 pb-3.5 border-b border-surface-container-high">
              <h2 className="font-display text-[19px] font-bold text-on-surface">
                {t("Place Buyer Bid", "வாங்க விலை முன்வை", "खरीद की बोली लगाएँ")}
              </h2>
              <button
                type="button"
                onClick={() => setSelectedListing(null)}
                aria-label={t("Close", "மூடு", "बंद करें")}
                className="w-9 h-9 rounded-full bg-surface-container-low hover:bg-surface-container flex items-center justify-center text-on-surface-variant"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 space-y-4">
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
                <label className="block text-[12px] font-semibold text-on-surface">
                  {t("Requested Quantity (", "கோரிய அளவு (", "माँगी गई मात्रा (")}{unit(selectedListing.unit)})
                </label>
                <div className="flex items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => setQty((q) => Math.max(10, q - 50))}
                    className="w-11 h-11 rounded-xl border border-outline-variant flex items-center justify-center hover:bg-surface-container-low"
                  >
                    <Minus className="w-4 h-4" />
                  </button>
                  <input
                    type="number"
                    min={10}
                    max={selectedListing.availableStockKg}
                    value={qty}
                    onChange={(e) => {
                      const next = parseInt(e.target.value, 10);
                      setQty(
                        Number.isNaN(next)
                          ? 10
                          : Math.min(selectedListing.availableStockKg, Math.max(1, next))
                      );
                    }}
                    className="flex-1 h-11 rounded-xl border border-outline-variant text-center font-display text-[20px] font-bold tabular-nums focus:border-2 focus:border-primary-container focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      setQty((q) => Math.min(selectedListing.availableStockKg, q + 50))
                    }
                    className="w-11 h-11 rounded-xl border border-outline-variant flex items-center justify-center hover:bg-surface-container-low"
                  >
                    <Plus className="w-4 h-4" />
                  </button>
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="block text-[12px] font-semibold text-on-surface">
                  {t("Your Offer Rate (₹/", "நீங்கள் முன்வைக்கும் விலை (₹/", "आपकी पेशकश (₹/")}{unit(selectedListing.unit)})
                </label>
                <div className="flex items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => setRate((r) => Math.max(1, r - 1))}
                    className="w-11 h-11 rounded-xl border border-outline-variant flex items-center justify-center hover:bg-surface-container-low"
                  >
                    <Minus className="w-4 h-4" />
                  </button>
                  <input
                    type="text"
                    inputMode="decimal"
                    aria-label={t("Offer rate in rupees", "ரூபாயில் விலை", "रुपये में दर")}
                    value={rate}
                    onChange={(e) => {
                      const raw = e.target.value.replace(/[^0-9.]/g, '');
                      const next = Number(raw);
                      if (!raw.includes('.') && /^[0-9]+$/.test(raw) && next >= 1) {
                        setRate(next);
                      }
                    }}
                    className="flex-1 h-11 rounded-xl border border-outline-variant text-center font-display text-[20px] font-bold tabular-nums focus:border-2 focus:border-primary-container focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setRate((r) => Math.round(r) + 1)}
                    className="w-11 h-11 rounded-xl border border-outline-variant flex items-center justify-center hover:bg-surface-container-low"
                  >
                    <Plus className="w-4 h-4" />
                  </button>
                </div>
              </div>

              <div className="bg-secondary-container/45 border border-secondary-fixed-dim rounded-xl p-3.5 flex items-center justify-between">
                <span className="text-[12px] font-semibold text-on-secondary-fixed-variant">
                  {t("Total Bid Value", "மொத்த ஏல மதிப்பு", "बोली का कुल मूल्य")}
                </span>
                <span className="font-display text-[22px] font-bold text-primary tabular-nums">
                  {formatINR(qty * rate)}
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
                onClick={() => {
                  onPlaceBid(selectedListing.id, qty, rate);
                  setSelectedListing(null);
                }}
                className="flex-[1.4] h-12 rounded-xl bg-primary-container hover:bg-primary text-on-primary text-[14px] font-semibold"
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
            {bids.length} {bids.length === 1 ? 'bid' : t("bids", "ஏலங்கள்", "बोलियाँ")}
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
            className="h-10 px-5 rounded-xl bg-primary-container text-on-primary text-[13px] font-semibold"
          >
            {t("Browse Marketplace", "சந்தையைப் பார்", "बाज़ार देखें")}
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-start">
          {bids.map((bid) => {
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
                          ? `${bid.sellerName} · ${bid.sellerLocation}`
                          : `Verified Grower #${bid.bidCode.replace(/^BID-/i, '')} · Identity hidden until accepted`}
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
                      className="w-full h-11 rounded-xl bg-primary-container hover:bg-primary text-on-primary text-[13px] font-semibold"
                    >
                      {t("Accept Seller Counter (", "விற்பனையாளர் எதிர் விலையை ஏற்கவும் (", "विक्रेता की नई दर स्वीकारें (")}{formatINR(activeRate)}/{unit(bid.unit)})
                    </button>
                  )}
                </div>

                {bid.status === 'accepted' && (
                  <div className="bg-surface-container-low/75 border-t border-surface-container-high p-4 space-y-2.5">
                    <div className="flex items-center gap-1.5 text-primary text-[12px] font-bold">
                      <LockOpen className="w-4 h-4" />
                      <span>{t("Seller Contact Unlocked ·", "விற்பனையாளர் தொடர்பு திறக்கப்பட்டது ·", "विक्रेता का संपर्क खुल गया ·")} {bid.sellerPhone}</span>
                    </div>
                    <div className="grid grid-cols-2 gap-2.5">
                      <a
                        href={getTelUrl(bid.sellerPhone)}
                        onClick={() => {
                          copyQuietly(bid.sellerPhone);
                          onShowToast?.(`Copied ${bid.sellerPhone} — opening dialer`);
                        }}
                        className="h-10 rounded-lg bg-primary-container hover:bg-primary text-on-primary text-[13px] font-semibold flex items-center justify-center gap-1.5 transition-colors"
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
                          onShowToast?.(`Opening WhatsApp for ${bid.sellerName}`);
                        }}
                        className="h-10 rounded-lg bg-surface-container-lowest hover:bg-surface-container-low border border-primary-container text-primary text-[13px] font-semibold flex items-center justify-center gap-1.5 transition-colors"
                      >
                        <MessageCircle className="w-4 h-4" />
                        <span>{t("WhatsApp", "வாட்ஸ்அப்", "व्हाट्सऐप")}</span>
                      </a>
                    </div>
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
