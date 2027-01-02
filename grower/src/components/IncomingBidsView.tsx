import { displayTime } from '../display-copy';
import { useGrowerLocale } from '../locale';
import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Images,
  Lock,
  LockOpen,
  MapPin,
  MessageCircle,
  Phone,
  Search,
  SlidersHorizontal,
  X,
  XCircle,
} from 'lucide-react';
import {
  formatINR,
  formatNumberIN,
  getTelUrl,
  getWhatsAppUrl,
} from '../data/seedData';
import type { BidRecord, BidStatus, ProduceListing } from '../types';
import { getReadyStock } from '../domain/bidDomain';
import { useDialogScope } from '../hooks/useDialogScope';
import { ProduceImage } from './ProduceImage';
import { OfferRanking } from './OfferRanking';

interface IncomingBidsViewProps {
  bids: BidRecord[];
  listingFilterId: string | null;
  listings: ProduceListing[];
  onClearListingFilter: () => void;
  onRequestAccept: (bid: BidRecord) => void;
  onRequestCounter: (bid: BidRecord) => void;
  onRequestReject: (bid: BidRecord) => void;
  onShowToast?: (message: string) => void;
}

type FilterOption = 'active' | 'accepted' | 'rejected' | 'expired' | 'all';
type SortOption = 'priority' | 'total_desc' | 'rate_desc' | 'qty_desc' | 'ending_soon';

interface BidsFilterState {
  status: FilterOption;
  items: string[];
  category: string;
  sort: SortOption;
  query: string;
}

const DEFAULT_BIDS_FILTERS: BidsFilterState = {
  status: 'all',
  items: [],
  category: 'all',
  sort: 'priority',
  query: '',
};

interface ItemMeta {
  key: string;
  label: string;
  category: string;
  grade: string;
  imageUrl: string;
  count: number;
}

function effectiveBidPrice(bid: BidRecord): number {
  return bid.status === 'countered' && typeof bid.counterPricePerKg === 'number'
    ? bid.counterPricePerKg
    : bid.offeredPricePerKg;
}

function filterAndSortBids(
  bids: BidRecord[],
  listingsById: Map<string, ProduceListing>,
  filters: BidsFilterState,
  listingFilterId: string | null,
): BidRecord[] {
  const q = filters.query.trim().toLowerCase();
  const filtered = bids.filter((b) => {
    if (listingFilterId && b.listingId !== listingFilterId) return false;
    if (
      filters.status !== 'all' &&
      (filters.status === 'active'
        ? b.status !== 'pending' && b.status !== 'countered'
        : b.status !== filters.status)
    ) {
      return false;
    }
    if (!listingFilterId && filters.items.length > 0) {
      const key = b.produceName.trim().toLowerCase();
      if (!filters.items.includes(key)) return false;
    }
    if (filters.category !== 'all') {
      const cat = (listingsById.get(b.listingId)?.category ?? '').trim().toLowerCase();
      if (cat !== filters.category) return false;
    }
    if (q) {
      const hay = `${b.produceName} ${b.bidCode} ${b.grade}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  return [...filtered].sort((a, b) => {
    if (filters.sort === 'total_desc') {
      return effectiveBidPrice(b) * b.requestedQtyKg - effectiveBidPrice(a) * a.requestedQtyKg;
    }
    if (filters.sort === 'rate_desc') {
      return effectiveBidPrice(b) - effectiveBidPrice(a);
    }
    if (filters.sort === 'qty_desc') {
      return b.requestedQtyKg - a.requestedQtyKg;
    }
    if (filters.sort === 'ending_soon') {
      const ta = a.expiresAtMs ?? Number.MAX_SAFE_INTEGER;
      const tb = b.expiresAtMs ?? Number.MAX_SAFE_INTEGER;
      return ta - tb;
    }
    return STATUS_PRIORITY[a.status] - STATUS_PRIORITY[b.status];
  });
}

function IncomingBidsFilterSheet({
  isOpen,
  initial,
  bids,
  listingsById,
  itemOptions,
  categoryOptions,
  onClose,
  onApply,
}: {
  isOpen: boolean;
  initial: BidsFilterState;
  bids: BidRecord[];
  listingsById: Map<string, ProduceListing>;
  itemOptions: ItemMeta[];
  categoryOptions: Array<{ key: string; label: string; count: number }>;
  onClose: () => void;
  onApply: (next: BidsFilterState) => void;
}) {
  const { t, category: categoryLabel, grade: gradeLabel } = useGrowerLocale();
  const [draft, setDraft] = useState<BidsFilterState>(initial);
  const dialogRef = useDialogScope(isOpen, onClose);

  useEffect(() => {
    if (isOpen) setDraft(initial);
  }, [initial, isOpen]);

  const previewCount = useMemo(
    () => filterAndSortBids(bids, listingsById, draft, null).length,
    [bids, draft, listingsById],
  );

  if (!isOpen) return null;

  const toggleItem = (key: string) => {
    setDraft((prev) => ({
      ...prev,
      items: prev.items.includes(key) ? prev.items.filter((k) => k !== key) : [...prev.items, key],
    }));
  };

  const sortOptions: Array<{ id: SortOption; label: string; sub: string }> = [
    { id: 'priority', label: t('Action priority', 'முன்னுரிமை', 'प्राथमिकता'), sub: t('Needs reply first', 'பதில் தேவைப்படுபவை முதலில்', 'जवाब वाली पहले') },
    { id: 'total_desc', label: t('Highest total value', 'அதிக மொத்த மதிப்பு', 'सबसे अधिक कुल मूल्य'), sub: t('Largest deal value first', 'பெரிய ஒப்பந்த மதிப்பு முதலில்', 'बड़ा सौदा पहले') },
    { id: 'rate_desc', label: t('Highest rate', 'அதிக விலை', 'सबसे अधिक दर'), sub: t('Best offer per unit first', 'சிறந்த அலகு விலை முதலில்', 'बेहतर प्रति इकाई दर पहले') },
    { id: 'qty_desc', label: t('Largest quantity', 'அதிக அளவு', 'सबसे अधिक मात्रा'), sub: t('Biggest requested lot first', 'பெரிய அளவு முதலில்', 'बड़ी मात्रा पहले') },
    { id: 'ending_soon', label: t('Ending soonest', 'விரைவில் முடிவடையும்', 'जल्द समाप्त होने वाली'), sub: t('Earliest expiry first', 'முதலில் முடிவடையும் ஏலங்கள்', 'जल्द समाप्त पहले') },
  ];

  return createPortal(
    <div
      className="fixed inset-0 z-50 bg-scrim backdrop-blur-[2px] flex items-end md:items-center justify-center p-0 md:p-4 animate-fade-in"
      onClick={onClose}
    >
      <section
        ref={dialogRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby="bids-filter-sheet-title"
        data-testid="grower-bids-filter-sheet"
        onClick={(e) => e.stopPropagation()}
        className="w-full md:max-w-lg bg-background border border-surface-container-high rounded-t-[28px] md:rounded-[24px] max-h-[88dvh] flex flex-col shadow-xl animate-sheet-up overflow-hidden"
      >
        {/* Sheet handle */}
        <div className="md:hidden flex justify-center pt-2.5 pb-1">
          <span aria-hidden="true" className="w-10 h-1 rounded-full bg-outline/70" />
        </div>

        {/* Header */}
        <div className="px-5 py-3 flex items-center justify-between gap-3 border-b border-surface-container-high">
          <h2 id="bids-filter-sheet-title" className="font-display text-[20px] font-bold text-on-surface">
            {t('Filter & Sort Bids', 'ஏலங்களை வடிகட்டு மற்றும் வரிசைப்படுத்து', 'बोलियाँ छाँटें और क्रमबद्ध करें')}
          </h2>
          <button
            type="button"
            onClick={onClose}
            data-testid="grower-bids-filter-close"
            className="min-h-11 px-4 rounded-full bg-secondary-container text-primary text-[13px] font-bold hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
          >
            {t('Close', 'மூடு', 'बंद करें')}
          </button>
        </div>

        {/* Scrollable sections */}
        <div className="flex-1 min-h-0 overflow-y-auto px-4 py-3.5 space-y-3">
          {/* Quick search */}
          <label className="relative flex items-center">
            <Search size={16} aria-hidden="true" className="pointer-events-none absolute left-3.5 text-on-surface-variant" />
            <input
              type="search"
              data-testid="grower-bids-filter-search"
              value={draft.query}
              onChange={(e) => setDraft((prev) => ({ ...prev, query: e.target.value }))}
              placeholder={t('Search produce, grade or BID code…', 'பொருள், தரம் அல்லது BID குறியீடு தேடு…', 'उपज, ग्रेड या BID कोड खोजें…')}
              className="w-full min-h-12 rounded-2xl border border-outline bg-surface-container-lowest pl-10 pr-4 text-[14px] text-on-surface placeholder:text-on-surface-variant/75 focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
            />
          </label>

          {/* Produce / Item cards (with photo, category & grade) */}
          {itemOptions.length > 0 && (
            <div className="bg-surface-container-lowest border border-surface-container-high rounded-2xl p-3.5 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <h3 className="font-display text-[15px] font-bold text-on-surface">
                  {t('Produce item', 'விளைபொருள்', 'उपज चुनें')}
                </h3>
                {draft.items.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setDraft((prev) => ({ ...prev, items: [] }))}
                    className="text-[12px] font-semibold text-primary hover:underline"
                  >
                    {t('Clear', 'அழி', 'साफ़ करें')} ({draft.items.length})
                  </button>
                )}
              </div>
              <div className="space-y-2">
                {itemOptions.map((item) => {
                  const checked = draft.items.includes(item.key);
                  return (
                    <button
                      key={item.key}
                      type="button"
                      aria-pressed={checked}
                      data-testid={`grower-filter-item-${item.key.replace(/\s+/g, '-')}`}
                      onClick={() => toggleItem(item.key)}
                      className={`w-full min-h-14 flex items-center gap-3 rounded-xl border p-2 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary ${
                        checked
                          ? 'bg-secondary-container border-primary'
                          : 'bg-background border-surface-container-high hover:border-outline'
                      }`}
                    >
                      <ProduceImage src={item.imageUrl} alt="" className="w-11 h-11 rounded-lg shrink-0" />
                      <div className="flex-1 min-w-0">
                        <p className="font-display text-[14px] font-bold text-on-surface leading-tight break-words">
                          {item.label}
                        </p>
                        <p className="text-[11px] text-on-surface-variant mt-0.5 truncate">
                          {[item.category ? categoryLabel(item.category) : '', item.grade ? gradeLabel(item.grade) : ''].filter(Boolean).join(' · ') || t('Produce lot', 'விளைபொருள் சரக்கு', 'उपज खेप')}
                        </p>
                      </div>
                      <span className={`shrink-0 px-2 py-0.5 rounded-full text-[11px] font-bold tabular-nums ${
                        checked ? 'bg-primary-container text-on-primary' : 'bg-surface-container-high text-on-surface-variant'
                      }`}>
                        {item.count}
                      </span>
                      <span
                        aria-hidden="true"
                        className={`w-5 h-5 rounded-md border flex items-center justify-center shrink-0 transition-colors ${
                          checked ? 'bg-primary-container border-primary-container text-on-primary' : 'border-outline bg-surface-container-lowest'
                        }`}
                      >
                        {checked && <CheckCircle2 size={14} strokeWidth={2.5} />}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Category */}
          {categoryOptions.length > 1 && (
            <div className="bg-surface-container-lowest border border-surface-container-high rounded-2xl p-3.5 space-y-2.5">
              <h3 className="font-display text-[15px] font-bold text-on-surface">
                {t('Category', 'வகை', 'श्रेणी')}
              </h3>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  aria-pressed={draft.category === 'all'}
                  onClick={() => setDraft((prev) => ({ ...prev, category: 'all' }))}
                  className={`min-h-11 px-3.5 rounded-xl border text-[13px] font-semibold transition-colors ${
                    draft.category === 'all'
                      ? 'bg-primary-container text-on-primary border-primary-container'
                      : 'bg-background text-on-surface border-outline hover:border-primary/60'
                  }`}
                >
                  {t('All', 'அனைத்தும்', 'सभी')}
                </button>
                {categoryOptions.map((cat) => {
                  const active = draft.category === cat.key;
                  return (
                    <button
                      key={cat.key}
                      type="button"
                      aria-pressed={active}
                      onClick={() => setDraft((prev) => ({ ...prev, category: cat.key }))}
                      className={`min-h-11 px-3.5 rounded-xl border text-[13px] font-semibold transition-colors ${
                        active
                          ? 'bg-primary-container text-on-primary border-primary-container'
                          : 'bg-background text-on-surface border-outline hover:border-primary/60'
                      }`}
                    >
                      {categoryLabel(cat.label)} ({cat.count})
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Sort By */}
          <div className="bg-surface-container-lowest border border-surface-container-high rounded-2xl p-3.5 space-y-1.5">
            <h3 className="font-display text-[15px] font-bold text-on-surface pb-1">
              {t('Sort by', 'வரிசைப்படுத்து', 'क्रमबद्ध करें')}
            </h3>
            {sortOptions.map((opt) => {
              const selected = draft.sort === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  data-testid={`grower-filter-sort-${opt.id}`}
                  onClick={() => setDraft((prev) => ({ ...prev, sort: opt.id }))}
                  className={`w-full min-h-12 flex items-center justify-between gap-3 rounded-xl px-3 py-2 text-left transition-colors ${
                    selected ? 'bg-secondary-container/75' : 'hover:bg-surface-container-low'
                  }`}
                >
                  <div className="min-w-0">
                    <p className="text-[13px] font-bold text-on-surface">{opt.label}</p>
                    <p className="text-[11px] text-on-surface-variant">{opt.sub}</p>
                  </div>
                  <span
                    aria-hidden="true"
                    className={`w-5 h-5 rounded-full border-2 flex items-center justify-center shrink-0 ${
                      selected ? 'border-primary bg-primary-container' : 'border-outline'
                    }`}
                  >
                    {selected && <span className="w-2 h-2 rounded-full bg-action" />}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Sticky footer */}
        <div className="px-4 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] border-t border-surface-container-high bg-surface-container-lowest flex items-center gap-2.5 md:rounded-b-[24px]">
          <button
            type="button"
            data-testid="grower-bids-filter-reset"
            onClick={() => setDraft({ ...DEFAULT_BIDS_FILTERS, status: draft.status })}
            className="min-h-12 px-5 rounded-full border border-outline bg-surface-container-lowest text-primary text-[14px] font-bold hover:bg-surface-container-low focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
          >
            {t('Reset', 'மீட்டமை', 'रीसेट')}
          </button>
          <button
            type="button"
            data-testid="grower-bids-filter-apply"
            onClick={() => onApply(draft)}
            className="flex-1 min-h-12 px-5 rounded-full bg-action hover:bg-action-pressed text-on-action text-[14px] font-bold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary transition-colors"
          >
            {`${t('Apply Filters', 'வடிகட்டியை இடு', 'फ़िल्टर लागू करें')} (${previewCount})`}
          </button>
        </div>
      </section>
    </div>,
    document.body,
  );
}

const STATUS_PRIORITY: Record<BidStatus, number> = {
  pending: 0,
  countered: 1,
  accepted: 2,
  rejected: 3,
  expired: 4,
};

function formatCountdown(expiresAtMs: number | undefined, nowMs: number, t:(en:string,ta:string,hi:string)=>string): string | null {
  if (!expiresAtMs) return null;
  const diff = Math.max(0, expiresAtMs - nowMs);
  if (diff === 0) return t('Expired','காலாவதி','समाप्त');
  const totalSec = Math.floor(diff / 1000);
  const h = Math.floor(totalSec / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const s = totalSec % 60;
  return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')} ${t('left','மீதி','शेष')}`;
}

function copyQuietly(text: string) {
  try {
    navigator.clipboard?.writeText(text).catch(() => {});
  } catch {
    // Ignore clipboard unavailability
  }
}

function maskedBuyerLabel(bid: BidRecord, t:(en:string,ta:string,hi:string)=>string): string {
  const code = bid.bidCode.replace(/^BID-/i, '');
  return `${t("Buyer","வாங்குபவர்","खरीदार")} #${code}`;
}

function BidDetailsModal({
  bid,
  listing,
  photos,
  nowMs,
  onClose,
  onAccept,
  onCounter,
  onReject,
  onShowToast,
}: {
  bid: BidRecord;
  listing?: ProduceListing;
  photos: string[];
  nowMs: number;
  onClose: () => void;
  onAccept: (bid: BidRecord) => void;
  onCounter: (bid: BidRecord) => void;
  onReject: (bid: BidRecord) => void;
  onShowToast?: (message: string) => void;
}) {
  const { locale,t, unit, category, grade } = useGrowerLocale();
  const scrollerRef = useRef<HTMLDivElement>(null);
  const [activeIdx, setActiveIdx] = useState(0);
  const dialogRef = useDialogScope(true,onClose);

  const activePrice =
    bid.status === 'countered' && typeof bid.counterPricePerKg === 'number'
      ? bid.counterPricePerKg
      : bid.offeredPricePerKg;
  const totalValue = activePrice * bid.requestedQtyKg;
  const isAccepted = bid.status === 'accepted';
  const hasPhone = /^\d{10,15}$/.test((bid.buyerPhone ?? "").replace(/\D/g,""));
  const offerMeetsListing = bid.offeredPricePerKg >= bid.listedPricePerKg;
  const countdown =
    bid.status === 'pending' || bid.status === 'countered'
      ? formatCountdown(bid.expiresAtMs, nowMs, t)
      : null;

  const scrollTo = (idx: number) => {
    const el = scrollerRef.current;
    if (!el) return;
    const clamped = Math.max(0, Math.min(photos.length - 1, idx));
    el.scrollTo({ left: clamped * el.clientWidth, behavior: 'smooth' });
    setActiveIdx(clamped);
  };

  return createPortal(
    <div
      className="fixed inset-0 z-50 bg-scrim backdrop-blur-[2px] flex items-end md:items-center justify-center p-0 md:p-4 animate-fade-in"
      onClick={onClose}
    >
      <section
        ref={dialogRef}
        tabIndex={-1}
        role="dialog"
        aria-labelledby="incoming-bid-detail-title"
        aria-modal="true"
        onClick={(e) => e.stopPropagation()}
        className="w-full md:max-w-lg bg-surface-container-lowest rounded-t-3xl md:rounded-2xl overflow-hidden shadow-xl border border-surface-container-high max-h-[90dvh] flex flex-col"
      >
        <div className="px-5 py-3.5 flex items-center justify-between border-b border-surface-container-high">
          <div className="min-w-0">
            <h3 id="incoming-bid-detail-title" className="font-display text-[17px] font-bold text-on-surface break-words">
              {bid.produceName}
            </h3>
            <div className="flex flex-wrap items-center gap-2 mt-0.5">
              <p className="text-[12px] text-on-surface-variant">
                {bid.bidCode} · {displayTime(bid.timestamp,locale)}
              </p>
              {countdown && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-pending-surface border border-pending/30 text-pending text-[11px] font-semibold tabular-nums">
                  <Clock className="w-3 h-3" />
                  <span>{countdown}</span>
                </span>
              )}
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t("Close", "மூடு", "बंद करें")}
            className="w-12 h-12 shrink-0 rounded-full flex items-center justify-center text-on-surface-variant hover:bg-surface-container-low"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="overflow-y-auto min-h-0 p-5 space-y-4">
          {photos.length > 0 && (
            <div className="relative rounded-xl overflow-hidden border border-surface-container-high bg-surface-container-low">
              <div
                ref={scrollerRef}
                onScroll={(e) => {
                  const el = e.currentTarget;
                  if (!el.clientWidth) return;
                  const idx = Math.round(el.scrollLeft / el.clientWidth);
                  if (idx !== activeIdx) setActiveIdx(idx);
                }}
                className="flex overflow-x-auto snap-x snap-mandatory no-scrollbar scroll-smooth"
              >
                {photos.map((src, idx) => (
                  <div key={`${src}-${idx}`} className="w-full shrink-0 snap-start">
                    <ProduceImage
                      src={src}
                      alt={`${bid.produceName} ${idx + 1}`}
                      className="w-full h-48"
                    />
                  </div>
                ))}
              </div>
              {photos.length > 1 && (
                <>
                  <span className="absolute top-2.5 right-2.5 px-2 py-0.5 rounded-full bg-photo-label/75 text-white text-[11px] font-semibold tabular-nums">
                    {activeIdx + 1} / {photos.length}
                  </span>
                  {activeIdx > 0 && (
                    <button
                      type="button"
                      aria-label={t("Previous photo", "முந்தைய படம்", "पिछली फ़ोटो")}
                      onClick={() => scrollTo(activeIdx - 1)}
                      className="absolute left-2 top-1/2 -translate-y-1/2 w-12 h-12 shrink-0 rounded-full bg-white/95 text-photo-label flex items-center justify-center shadow-sm"
                    >
                      <ChevronLeft className="w-4 h-4" />
                    </button>
                  )}
                  {activeIdx < photos.length - 1 && (
                    <button
                      type="button"
                      aria-label={t("Next photo", "அடுத்த படம்", "अगली फ़ोटो")}
                      onClick={() => scrollTo(activeIdx + 1)}
                      className="absolute right-2 top-1/2 -translate-y-1/2 w-12 h-12 shrink-0 rounded-full bg-white/95 text-photo-label flex items-center justify-center shadow-sm"
                    >
                      <ChevronRight className="w-4 h-4" />
                    </button>
                  )}
                </>
              )}
            </div>
          )}

          {/* Small Item Description */}
          <div className="bg-surface-container-low/70 border border-surface-container-high rounded-xl p-3.5 space-y-1">
            <p className="text-[11px] font-bold uppercase tracking-wide text-on-surface-variant">
              {t("Item Details", "பொருள் விவரம்", "उपज विवरण")}
            </p>
            <p className="text-[13px] font-semibold text-on-surface">
              {bid.produceName} · {listing?.category ? category(listing.category) : t('Produce','விளைபொருள்','उपज')} · {grade(bid.grade)}
            </p>
            <p className="text-[12px] text-on-surface-variant">
              {listing?.storageNote || `${formatNumberIN(listing ? getReadyStock(listing.availableStockKg,listing.reservedStockKg) : bid.requestedQtyKg)} ${unit(bid.unit)} ${t("available in lot","சரக்கில் உள்ளது","खेप में उपलब्ध")}`}
              {' · '}{t("Listed at", "பட்டியல் விலை", "सूचीबद्ध दर")} {formatINR(bid.listedPricePerKg)}/{unit(bid.unit)}
            </p>
          </div>

          {/* Buyer Identity (Anonymous before acceptance, Unlocked once accepted) */}
          <div className="bg-surface-container-lowest border border-surface-container-high rounded-xl p-3.5 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <p className="text-[11px] font-bold uppercase tracking-wide text-on-surface-variant">
                {t("Buyer Information", "வாங்குபவர் விவரம்", "खरीदार की जानकारी")}
              </p>
              {isAccepted ? (
                <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-primary">
                  <LockOpen className="w-3.5 h-3.5" />
                  {hasPhone ? t("Contact available", "தொடர்பு உள்ளது", "संपर्क उपलब्ध") : t("Contact unavailable", "தொடர்பு கிடைக்கவில்லை", "संपर्क उपलब्ध नहीं")}
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-on-surface-variant">
                  <Lock className="w-3.5 h-3.5" />
                  {t("Anonymous", "அடையாளம் மறைக்கப்பட்டது", "पहचान छिपी है")}
                </span>
              )}
            </div>

            {isAccepted ? (
              <div className="space-y-1.5">
                <p className="text-[15px] font-bold text-on-surface">{bid.buyerName}</p>
                {bid.buyerLocation?.trim() && (
                <a
                  href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(bid.buyerLocation)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={t("Open address in Google Maps", "கூகுள் வரைபடத்தில் முகவரியைத் திற", "गूगल मैप्स में पता खोलें")}
                  className="flex min-h-12 items-center justify-between gap-2 group"
                >
                  <span className="text-[13px] text-on-surface-variant group-hover:text-primary flex items-center gap-1.5 min-w-0 underline-offset-2 group-hover:underline">
                    <MapPin className="w-3.5 h-3.5 text-primary shrink-0" />
                    <span className="truncate">{bid.buyerLocation}</span>
                  </span>
                  <span className="w-8 h-8 rounded-lg bg-secondary-container group-hover:bg-surface-container-high text-primary flex items-center justify-center shrink-0 transition-colors">
                    <MapPin className="w-4 h-4" />
                  </span>
                </a>
                )}
                {hasPhone ? (
                <a
                  href={getTelUrl(bid.buyerPhone)}
                  className="text-[13px] min-h-12 font-semibold text-primary hover:underline flex items-center gap-1.5 tabular-nums w-fit"
                >
                  <Phone className="w-3.5 h-3.5 shrink-0" />
                  <span>{bid.buyerPhone}</span>
                </a>
                ) : <p className="text-sm text-on-surface-variant">{t("Phone unavailable","தொலைபேசி எண் கிடைக்கவில்லை","फ़ोन उपलब्ध नहीं")}</p>}
              </div>
            ) : (
              <div className="space-y-1">
                <p className="text-[14px] font-bold text-on-surface">{maskedBuyerLabel(bid,t)}</p>
                <p className="text-[12px] text-on-surface-variant">
                  {t("Buyer name & address remain hidden until you accept the bid.", "ஏலத்தை ஏற்கும் வரை வாங்குபவரின் பெயரும் முகவரியும் மறைக்கப்படும்.", "बोली स्वीकार करने तक खरीदार का नाम और पता छिपे रहेंगे।")}
                </p>
              </div>
            )}
          </div>

          {/* Offer Breakdown */}
          <div className="bg-surface-container-low border border-surface-container-high rounded-xl p-3.5 space-y-2.5">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <p className="text-[11px] font-semibold text-on-surface-variant">{t("Buyer Offer", "வாங்குபவர் விலை", "खरीदार की पेशकश")}</p>
                <p className="font-display text-[17px] font-bold text-on-surface tabular-nums">
                  {formatINR(bid.offeredPricePerKg)}/{unit(bid.unit)}
                </p>
              </div>
              <div>
                <p className="text-[11px] font-semibold text-on-surface-variant">{t("Requested Qty", "கோரிய அளவு", "माँगी गई मात्रा")}</p>
                <p className="font-display text-[17px] font-bold text-on-surface tabular-nums">
                  {formatNumberIN(bid.requestedQtyKg)} {unit(bid.unit)}
                </p>
              </div>
            </div>
            {bid.status === 'countered' && typeof bid.counterPricePerKg === 'number' && (
              <div className="flex items-center justify-between pt-2 border-t border-surface-container-high text-[13px]">
                <span className="font-semibold text-on-surface-variant">{t("Your Counteroffer", "உங்கள் எதிர் விலை", "आपकी नई पेशकश")}</span>
                <span className="font-bold text-primary tabular-nums">
                  {formatINR(bid.counterPricePerKg)}/{unit(bid.unit)}
                </span>
              </div>
            )}
            <div className="pt-2.5 border-t border-surface-container-high">
              <p className="text-[11px] font-semibold text-on-surface-variant">{t("Total Value", "மொத்த மதிப்பு", "कुल मूल्य")}</p>
              <p className="font-display text-[22px] font-bold text-primary tabular-nums mt-0.5">
                {formatINR(totalValue)}
              </p>
            </div>
            {bid.status === 'rejected' && bid.rejectionReason && (
              <div className="pt-2 border-t border-surface-container-high text-[12px] text-error">
                <span className="font-semibold">{t("Reason:", "காரணம்:", "कारण:")}</span> {bid.rejectionReason}
              </div>
            )}
          </div>
        </div>

        {/* Modal Footer Actions */}
        {bid.status === 'pending' && (
          <div className="px-5 py-3.5 border-t border-surface-container-high bg-surface-container-lowest grid grid-cols-3 gap-2.5">
            <button
              type="button"
              onClick={() => {
                onClose();
                onAccept(bid);
              }}
              data-emphasis={offerMeetsListing ? "primary" : "secondary"}
              className={`min-h-12 rounded-xl ${offerMeetsListing ? "bg-primary-container hover:bg-primary text-on-primary" : "bg-surface-container-low hover:bg-surface-container border border-surface-container-high text-on-surface"} text-[13px] font-semibold active:scale-[0.98] transition-[background-color,border-color,color,transform,opacity] duration-150 ease-[cubic-bezier(0.22,1,0.36,1)]`}
            >
              {t("Accept", "ஏற்கவும்", "स्वीकारें")}
            </button>
            <button
              type="button"
              onClick={() => {
                onClose();
                onCounter(bid);
              }}
              data-emphasis={offerMeetsListing ? "secondary" : "primary"}
              className={`min-h-12 rounded-xl ${offerMeetsListing ? "bg-surface-container-low hover:bg-surface-container border border-surface-container-high text-on-surface" : "bg-primary-container hover:bg-primary text-on-primary"} text-[13px] font-semibold active:scale-[0.98] transition-[background-color,border-color,color,transform,opacity] duration-150 ease-[cubic-bezier(0.22,1,0.36,1)]`}
            >
              {t("Counter", "எதிர் விலை", "नई दर दें")}
            </button>
            <button
              type="button"
              onClick={() => {
                onClose();
                onReject(bid);
              }}
              className="min-h-12 rounded-xl bg-transparent hover:bg-error-container/30 text-error text-[13px] font-semibold active:scale-[0.98] transition-[background-color,border-color,color,transform,opacity] duration-150 ease-[cubic-bezier(0.22,1,0.36,1)]"
            >
              {t("Reject", "நிராகரி", "अस्वीकारें")}
            </button>
          </div>
        )}

        {bid.status === 'countered' && (
          <div className="px-5 py-3.5 border-t border-surface-container-high bg-surface-container-low/70 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-[13px] font-semibold text-primary">
              <Clock className="w-4 h-4 shrink-0" />
              <span>{t("Awaiting buyer response", "வாங்குபவர் பதில் நிலுவையில்", "खरीदार के जवाब का इंतज़ार")}</span>
            </div>
            <button
              type="button"
              onClick={() => {
                onClose();
                onReject(bid);
              }}
              className="min-h-12 px-4 rounded-xl bg-transparent hover:bg-error-container/30 text-error text-[13px] font-semibold shrink-0 active:scale-[0.98] transition-[background-color,border-color,color,transform,opacity] duration-150 ease-[cubic-bezier(0.22,1,0.36,1)]"
            >
              {t("Reject", "நிராகரி", "अस्वीकारें")}
            </button>
          </div>
        )}

        {isAccepted && hasPhone && (
          <div className="px-5 py-3.5 border-t border-surface-container-high bg-surface-container-lowest flex items-center gap-2.5">
            <a
              href={getTelUrl(bid.buyerPhone)}
              onClick={() => {
                copyQuietly(bid.buyerPhone);
                onShowToast?.(`${t("Copied","நகலெடுக்கப்பட்டது","कॉपी हुआ")} ${bid.buyerPhone}`);
              }}
              className="flex-1 min-h-12 rounded-xl bg-primary-container hover:bg-primary text-on-primary text-[13px] font-semibold inline-flex items-center justify-center gap-1.5"
            >
              <Phone className="w-4 h-4" />
              <span>{t("Call Buyer", "வாங்குபவரை அழை", "खरीदार को कॉल करें")}</span>
            </a>
            <a
              href={getWhatsAppUrl(
                bid.buyerPhone,
                `Hello ${bid.buyerName}, regarding our accepted SWABHIMAAN deal for ${bid.requestedQtyKg} ${bid.unit} of ${bid.produceName} at ${formatINR(activePrice)}/${bid.unit}.`
              )}
              target="_blank"
              rel="noopener noreferrer"
              className="flex-1 min-h-12 rounded-xl bg-surface-container-low hover:bg-surface-container border border-primary-container text-primary text-[13px] font-semibold inline-flex items-center justify-center gap-1.5"
            >
              <MessageCircle className="w-4 h-4" />
              <span>{t("WhatsApp", "வாட்ஸ்அப்", "व्हाट्सऐप")}</span>
            </a>
          </div>
        )}
      </section>
    </div>,
    document.body,
  );
}

export function IncomingBidsView({
  bids,
  listingFilterId,
  listings,
  onClearListingFilter,
  onRequestAccept,
  onRequestCounter,
  onRequestReject,
  onShowToast,
}: IncomingBidsViewProps) {
  const { locale, t, unit } = useGrowerLocale();
  const [filters, setFilters] = useState<BidsFilterState>(DEFAULT_BIDS_FILTERS);
  const [filterSheetOpen, setFilterSheetOpen] = useState(false);
  const [selectedBid, setSelectedBid] = useState<BidRecord | null>(null);
  const filtersRef = useRef<HTMLDivElement>(null);
  const [filterOverflow,setFilterOverflow] = useState({overflow:false,atEnd:false});
  useEffect(()=>{
    const el=filtersRef.current; if(!el)return;
    const measure=()=>{
      const next={overflow:el.scrollWidth>el.clientWidth+2,atEnd:el.scrollLeft+el.clientWidth>=el.scrollWidth-2};
      setFilterOverflow(prev=>prev.overflow===next.overflow&&prev.atEnd===next.atEnd?prev:next);
    };
    const observer=new ResizeObserver(measure);observer.observe(el);const mutations=new MutationObserver(measure);mutations.observe(el,{childList:true,characterData:true,subtree:true});measure();el.addEventListener('scroll',measure,{passive:true});
    return()=>{observer.disconnect();mutations.disconnect();el.removeEventListener('scroll',measure);};
  },[locale]);
  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  useEffect(() => {
    const t = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(t);
  }, []);

  const listingsById = useMemo(() => {
    const map = new Map<string, ProduceListing>();
    for (const l of listings) map.set(l.id, l);
    return map;
  }, [listings]);

  const listingFilterObj = useMemo(
    () => (listingFilterId ? listingsById.get(listingFilterId) : undefined),
    [listingFilterId, listingsById],
  );

  // If navigated from My Stock for a specific lot, clear manual item selection.
  useEffect(() => {
    if (listingFilterId) setFilters((prev) => (prev.items.length ? { ...prev, items: [] } : prev));
  }, [listingFilterId]);

  const itemOptions = useMemo<ItemMeta[]>(() => {
    const map = new Map<string, ItemMeta>();
    for (const bid of bids) {
      const key = bid.produceName.trim().toLowerCase();
      if (!key) continue;
      const matchedListing = listingsById.get(bid.listingId);
      const thumb = bid.imageUrls?.[0] || matchedListing?.imageUrls?.[0] || matchedListing?.imageUrl || '';
      const existing = map.get(key);
      if (existing) {
        existing.count += 1;
        if (!existing.imageUrl && thumb) existing.imageUrl = thumb;
      } else {
        map.set(key, {
          key,
          label: bid.produceName.trim(),
          category: matchedListing?.category ?? '',
          grade: bid.grade || matchedListing?.grade || '',
          imageUrl: thumb,
          count: 1,
        });
      }
    }
    return Array.from(map.values()).sort((a, b) => a.label.localeCompare(b.label));
  }, [bids, listingsById]);

  const categoryOptions = useMemo(() => {
    const map = new Map<string, { label: string; count: number }>();
    for (const bid of bids) {
      const raw = listingsById.get(bid.listingId)?.category?.trim();
      if (!raw) continue;
      const key = raw.toLowerCase();
      const prev = map.get(key);
      if (prev) prev.count += 1;
      else map.set(key, { label: raw, count: 1 });
    }
    return Array.from(map.entries())
      .map(([key, v]) => ({ key, ...v }))
      .sort((a, b) => a.label.localeCompare(b.label));
  }, [bids, listingsById]);

  const statusFilter = filters.status;
  const bidsWithoutStatus = useMemo(
    () => filterAndSortBids(bids, listingsById, { ...filters, status: 'all' }, listingFilterId),
    [bids, filters, listingFilterId, listingsById],
  );
  const scopedBids = useMemo(
    () => filterAndSortBids(bids, listingsById, filters, listingFilterId),
    [bids, filters, listingFilterId, listingsById],
  );

  const activeAdvancedCount =
    filters.items.length +
    (filters.category !== 'all' ? 1 : 0) +
    (filters.sort !== 'priority' ? 1 : 0) +
    (filters.query.trim() ? 1 : 0);

  const activeCount = bidsWithoutStatus.filter((b) => b.status === 'pending' || b.status === 'countered').length;
  const acceptedCount = bidsWithoutStatus.filter((b) => b.status === 'accepted').length;
  const rejectedCount = bidsWithoutStatus.filter((b) => b.status === 'rejected').length;
  const expiredCount = bidsWithoutStatus.filter((b) => b.status === 'expired').length;
  const sortLabels: Record<SortOption, string> = {
    priority: t('Action priority', 'முன்னுரிமை', 'प्राथमिकता'),
    total_desc: t('Highest total', 'அதிக மொத்தம்', 'उच्चतम कुल'),
    rate_desc: t('Highest rate', 'அதிக விலை', 'उच्चतम दर'),
    qty_desc: t('Largest qty', 'அதிக அளவு', 'सबसे अधिक मात्रा'),
    ending_soon: t('Ending soon', 'விரைவில் முடியும்', 'जल्द समाप्त'),
  };

  const getPhotosForBid = (bid: BidRecord) => {
    const matchedListing = listings.find((l) => l.id === bid.listingId);
    return (
      bid.imageUrls?.length
        ? bid.imageUrls
        : matchedListing?.imageUrls?.length
          ? matchedListing.imageUrls
          : matchedListing?.imageUrl
            ? [matchedListing.imageUrl]
            : []
    ).filter(Boolean);
  };

  return (
    <div className="space-y-4 sm:space-y-5">
      {/* Header */}
      <div className="flex items-center justify-between gap-3">
        <h1 className="font-display text-[24px] sm:text-[28px] font-bold tracking-tight text-on-surface leading-tight">
          {t("Incoming Bids", "வரும் ஏலங்கள்", "आई हुई बोलियाँ")}
        </h1>
        <button
          type="button"
          data-testid="grower-bids-filter-btn"
          onClick={() => setFilterSheetOpen(true)}
          className={`shrink-0 min-h-11 px-3.5 rounded-full border inline-flex items-center gap-2 text-[13px] font-bold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary ${
            activeAdvancedCount > 0
              ? 'bg-secondary-container border-primary text-primary'
              : 'bg-surface-container-lowest border-outline text-on-surface hover:border-primary/60'
          }`}
        >
          <SlidersHorizontal size={15} aria-hidden="true" />
          <span>{t("Filters", "வடிகட்டி", "फ़िल्टर")}</span>
          {activeAdvancedCount > 0 && (
            <span className="min-w-5 h-5 px-1.5 rounded-full bg-primary-container text-on-primary text-[11px] font-bold inline-flex items-center justify-center tabular-nums">
              {activeAdvancedCount}
            </span>
          )}
        </button>
      </div>

      {/* Active Lot Filter Banner */}
      {listingFilterObj && (
        <div className="flex flex-wrap items-center justify-between gap-2 bg-surface-container-low border border-surface-container-high rounded-xl px-3.5 py-2.5">
          <p className="text-[13px] text-on-surface">
            {t("Showing bids for", "இதற்கான ஏலங்கள்", "इसके लिए बोलियाँ")} <span className="font-semibold">{listingFilterObj.name}</span>
          </p>
          <button
            type="button"
            onClick={onClearListingFilter}
            className="inline-flex min-h-12 items-center gap-1 text-[13px] font-semibold text-primary hover:underline shrink-0"
          >
            <X className="w-3.5 h-3.5" />
            <span>{t("Show all", "அனைத்தையும் காட்டு", "सभी दिखाएँ")}</span>
          </button>
        </div>
      )}

      {(filters.status === 'all' || filters.status === 'active') && <OfferRanking bids={listingFilterId ? bids.filter(bid => bid.listingId === listingFilterId) : bids} listings={listings} nowMs={nowMs} onReview={setSelectedBid} />}

      {/* Compact Status Filter Pills */}
      <div className="relative flex gap-1 items-center max-w-full sm:w-fit">
        <div ref={filtersRef} role="group" aria-label={t("Filter bids","ஏலங்களை வடிகட்டு","बोलियाँ छाँटें")} data-testid="grower-bid-filters" className={`flex flex-nowrap flex-1 min-w-0 items-center gap-1.5 overflow-x-auto no-scrollbar pb-1 sm:pb-0 ${filterOverflow.overflow ? 'pr-3' : ''}`}>
          {(
            [
              { id: 'all', label: `${t("All","அனைத்தும்","सभी")} (${bidsWithoutStatus.length})` },
              { id: 'active', label: `${t("Active","செயலில்","सक्रिय")} (${activeCount})` },
              { id: 'accepted', label: `${t("Accepted","ஏற்றவை","स्वीकृत")} (${acceptedCount})` },
              { id: 'rejected', label: `${t("Rejected","நிராகரித்தவை","अस्वीकृत")} (${rejectedCount})` },
              { id: 'expired', label: `${t("Expired","காலாவதி","समाप्त")} (${expiredCount})` },
            ] as Array<{ id: FilterOption; label: string }>
          ).map((opt) => {
            const isSelected = statusFilter === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                aria-pressed={isSelected}
                onClick={() => setFilters((prev) => ({ ...prev, status: opt.id }))}
                className={`shrink-0 min-h-12 px-3 rounded-xl border text-[12px] font-semibold whitespace-nowrap transition-colors ${
                  isSelected
                    ? 'bg-secondary-container text-primary border-primary'
                    : 'text-on-surface-variant bg-surface-container-lowest border-outline hover:text-on-surface'
                }`}
              >
                {opt.label}
              </button>
            );
          })}
        </div>

        {filterOverflow.overflow && (
          <div className="relative flex items-center shrink-0">
            {!filterOverflow.atEnd && (
              <span
                aria-hidden="true"
                className="pointer-events-none absolute -left-8 top-0 bottom-0 w-8 bg-gradient-to-r from-transparent to-background"
              />
            )}
            <button data-testid="grower-bid-filter-more" type="button" className="relative z-10 w-12 h-12 shrink-0 rounded-full bg-surface-container-low border border-surface-container-high text-primary flex items-center justify-center focus-visible:ring-2 focus-visible:ring-primary" aria-label={filterOverflow.atEnd?t("Previous filters","முந்தைய வடிகட்டிகள்","पिछले फ़िल्टर"):t("More filters","மேலும் வடிகட்டிகள்","और फ़िल्टर")} onClick={()=>{const el=filtersRef.current;if(el)el.scrollBy({left:(filterOverflow.atEnd?-1:1)*el.clientWidth*.8,behavior:window.matchMedia("(prefers-reduced-motion: reduce)").matches?"instant":"smooth"});}}>{filterOverflow.atEnd?<ChevronLeft className="w-5 h-5"/>:<ChevronRight className="w-5 h-5"/>}</button>
          </div>
        )}
      </div>

      {/* Removable active filter chips */}
      {activeAdvancedCount > 0 && (
        <div data-testid="grower-bids-active-chips" className="flex flex-wrap items-center gap-1.5">
          {filters.query.trim() && (
            <button
              type="button"
              onClick={() => setFilters((prev) => ({ ...prev, query: '' }))}
              className="inline-flex items-center gap-1.5 min-h-8 px-2.5 rounded-full bg-secondary-container border border-primary/40 text-primary text-[12px] font-semibold"
            >
              <span>“{filters.query.trim()}”</span>
              <X size={13} aria-hidden="true" />
            </button>
          )}
          {filters.items.map((key) => {
            const label = itemOptions.find((o) => o.key === key)?.label ?? key;
            return (
              <button
                key={key}
                type="button"
                onClick={() => setFilters((prev) => ({ ...prev, items: prev.items.filter((k) => k !== key) }))}
                className="inline-flex items-center gap-1.5 min-h-8 px-2.5 rounded-full bg-secondary-container border border-primary/40 text-primary text-[12px] font-semibold"
              >
                <span>{label}</span>
                <X size={13} aria-hidden="true" />
              </button>
            );
          })}
          {filters.category !== 'all' && (
            <button
              type="button"
              onClick={() => setFilters((prev) => ({ ...prev, category: 'all' }))}
              className="inline-flex items-center gap-1.5 min-h-8 px-2.5 rounded-full bg-secondary-container border border-primary/40 text-primary text-[12px] font-semibold"
            >
              <span>{categoryOptions.find((c) => c.key === filters.category)?.label ?? filters.category}</span>
              <X size={13} aria-hidden="true" />
            </button>
          )}
          {filters.sort !== 'priority' && (
            <button
              type="button"
              onClick={() => setFilters((prev) => ({ ...prev, sort: 'priority' }))}
              className="inline-flex items-center gap-1.5 min-h-8 px-2.5 rounded-full bg-secondary-container border border-primary/40 text-primary text-[12px] font-semibold"
            >
              <span>{sortLabels[filters.sort]}</span>
              <X size={13} aria-hidden="true" />
            </button>
          )}
          <button
            type="button"
            data-testid="grower-bids-clear-all-filters"
            onClick={() => setFilters((prev) => ({ ...DEFAULT_BIDS_FILTERS, status: prev.status }))}
            className="text-[12px] font-semibold text-primary hover:underline px-1.5 min-h-8"
          >
            {t('Clear all', 'அனைத்தையும் அழி', 'सभी हटाएँ')}
          </button>
        </div>
      )}

      {/* 2x2 Bid Cards Grid */}
      {scopedBids.length === 0 ? (
        <div className="bg-surface-container-lowest border border-surface-container-high rounded-2xl p-8 text-center space-y-3">
          <p className="font-display text-[16px] font-semibold text-on-surface">
            {t("No matching bids","பொருந்தும் ஏலங்கள் இல்லை","कोई मिलती बोली नहीं")}
          </p>
          {(activeAdvancedCount > 0 || statusFilter !== 'all') && (
            <button
              type="button"
              onClick={() => setFilters(DEFAULT_BIDS_FILTERS)}
              className="min-h-11 px-4 rounded-full border border-outline bg-surface-container-lowest text-primary text-[13px] font-bold hover:bg-secondary-container"
            >
              {t("Reset filters", "வடிகட்டிகளை மீட்டமை", "फ़िल्टर रीसेट करें")}
            </button>
          )}
        </div>
      ) : (
        <div className="space-y-4">
          {(['pending','countered','accepted','rejected','expired'] as BidStatus[]).map(status=>{
            const group=scopedBids.filter(bid=>bid.status===status);
            if(!group.length)return null;
            const title=status==='pending'?t('Needs your reply','உங்கள் பதில் தேவை','आपके जवाब की ज़रूरत'):status==='countered'?t('Negotiating','பேச்சுவார்த்தையில்','बातचीत में'):status==='accepted'?t('Accepted','ஏற்கப்பட்டது','स्वीकृत'):status==='rejected'?t('Rejected','நிராகரிக்கப்பட்டது','अस्वीकृत'):t('Expired','காலாவதி','समाप्त');
            return <section key={status} aria-label={title} className="space-y-2">
              <div className="flex items-baseline justify-between gap-2"><h2 className="font-display text-[18px] font-bold">{title}</h2><span className="text-[12px] text-on-surface-variant font-semibold">{group.length} {status==='pending'?(group.length===1?t('new offer','புதிய ஏலம்','नई बोली'):t('new offers','புதிய ஏலங்கள்','नई बोलियाँ')):status==='countered'?t('counter','எதிர் விலை','नई दर'):t('recorded','பதிவுகள்','दर्ज')}</span></div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {group.map(bid=>{
                  const activePrice=bid.status==='countered'&&typeof bid.counterPricePerKg==='number'?bid.counterPricePerKg:bid.offeredPricePerKg;
                  const totalValue=activePrice*bid.requestedQtyKg;
                  const photos=getPhotosForBid(bid);
                  return <article key={bid.id} data-testid={`grower-bid-card-${bid.id}`} className="bg-surface-container-lowest border border-surface-container-high rounded-2xl p-3 space-y-2.5 min-w-0">
                    <div className="flex items-start gap-2.5">
                      {photos.length>0&&<ProduceImage src={photos[0]} alt="" className="w-12 h-12 rounded-lg shrink-0"/>}
                      <div className="flex-1 min-w-0">
                        <h3 className="font-display text-[14px] font-bold leading-tight break-words">{bid.produceName}</h3>
                        <p className="text-[11px] text-on-surface-variant mt-1 break-words">{bid.bidCode}{status==='pending'?' · '+(formatCountdown(bid.expiresAtMs,nowMs,t)??''):''}</p>
                      </div>
                      {status==='accepted'?<button type="button" data-testid={`grower-deal-detail-${bid.id}`} onClick={()=>setSelectedBid(bid)} aria-label={`${t('Deal Details','ஒப்பந்த விவரம்','सौदे का विवरण')}: ${bid.produceName}, ${bid.bidCode}`} className="w-12 h-12 shrink-0 flex items-center justify-center text-primary rounded-[10px] focus-visible:ring-2 focus-visible:ring-primary active:bg-secondary-container"><ChevronRight size={20} aria-hidden="true"/></button>:<span className={`text-[11px] font-semibold rounded-lg px-2 py-1 max-w-[36%] break-words ${status==='pending'||status==='countered'?'bg-pending-surface text-pending':status==='rejected'?'bg-error-container text-error':'bg-surface-container-high text-on-surface-variant'}`}>{status==='pending'?t('New offer','புதிய ஏலம்','नई बोली'):status==='countered'?t('Countered','எதிர் விலை','नई दर भेजी'):title}</span>}
                    </div>
                    <dl className="grid grid-cols-3 gap-1.5 border-t border-surface-container-high pt-2.5">
                      {[[status==='countered'?t('Counter','எதிர் விலை','नई दर'):t('Rate','விலை','दर'),`${formatINR(activePrice)}/${unit(bid.unit)}`],[t('Quantity','அளவு','मात्रा'),`${formatNumberIN(bid.requestedQtyKg)} ${unit(bid.unit)}`],[t('Total','மொத்தம்','कुल'),formatINR(totalValue)]].map(([label,value])=><div key={label} className="min-w-0"><dt className="text-[11px] text-on-surface-variant break-words">{label}</dt><dd className="font-display text-[16px] font-bold text-primary tabular-nums break-words [overflow-wrap:anywhere]">{value}</dd></div>)}
                    </dl>
                    {status==='rejected'&&bid.rejectionReason&&<p className="text-[12px] text-error">{t('Reason:','காரணம்:','कारण:')} {bid.rejectionReason}</p>}
                    {status!=='accepted'&&<button type="button" onClick={()=>setSelectedBid(bid)} aria-label={`${t('View details','விவரங்களைப் பார்','विवरण देखें')}: ${bid.produceName}, ${bid.bidCode}`} className="w-full min-h-12 flex items-center justify-between gap-2 text-left font-semibold text-[13px] text-primary rounded-lg focus-visible:ring-2 focus-visible:ring-primary active:opacity-80"><span>{status==='pending'?t('Review offer','ஏலத்தைப் பார்','बोली देखें'):status==='countered'?t('View negotiation','பேச்சுவார்த்தையைப் பார்','बातचीत देखें'):t('View details','விவரங்களைப் பார்','विवरण देखें')}</span><ChevronRight size={20} aria-hidden="true" className="shrink-0"/></button>}
                  </article>
                })}
              </div>
            </section>
          })}
        </div>
      )}

      {selectedBid && bids.some(b=>b.id===selectedBid.id) && (
        <BidDetailsModal
          bid={bids.find(b=>b.id===selectedBid.id)!}
          listing={listings.find((l) => l.id === selectedBid.listingId)}
          photos={getPhotosForBid(selectedBid)}
          nowMs={nowMs}
          onClose={() => setSelectedBid(null)}
          onAccept={onRequestAccept}
          onCounter={onRequestCounter}
          onReject={onRequestReject}
          onShowToast={onShowToast}
        />
      )}

      <IncomingBidsFilterSheet
        isOpen={filterSheetOpen}
        initial={filters}
        bids={bids}
        listingsById={listingsById}
        itemOptions={itemOptions}
        categoryOptions={categoryOptions}
        onClose={() => setFilterSheetOpen(false)}
        onApply={(next) => {
          if (listingFilterId && next.items.length > 0) onClearListingFilter();
          setFilters(next);
          setFilterSheetOpen(false);
        }}
      />
    </div>
  );
}
