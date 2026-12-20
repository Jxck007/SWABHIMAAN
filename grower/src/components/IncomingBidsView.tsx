import { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  LockOpen,
  MapPin,
  MessageCircle,
  Phone,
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

type FilterOption = 'all' | BidStatus;

function copyQuietly(text: string) {
  try {
    navigator.clipboard?.writeText(text).catch(() => {});
  } catch {
    // Ignore clipboard unavailability
  }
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
  const [statusFilter, setStatusFilter] = useState<FilterOption>('all');

  const listingFilterObj = useMemo(
    () => (listingFilterId ? listings.find((l) => l.id === listingFilterId) : undefined),
    [listingFilterId, listings]
  );

  const scopedBids = useMemo(() => {
    const byListing = listingFilterId
      ? bids.filter((b) => b.listingId === listingFilterId)
      : bids;
    if (statusFilter === 'all') return byListing;
    return byListing.filter((b) => b.status === statusFilter);
  }, [bids, listingFilterId, statusFilter]);

  const pendingCount = useMemo(
    () => bids.filter((b) => b.status === 'pending').length,
    [bids]
  );

  return (
    <div className="space-y-4 sm:space-y-5">
      {/* Header */}
      <div className="flex items-center justify-between gap-3">
        <h1 className="font-display text-[24px] sm:text-[28px] font-bold tracking-tight text-on-surface leading-tight">
          Incoming Bids
        </h1>
        <span className="inline-flex items-center h-8 px-3.5 rounded-full bg-secondary-container text-on-secondary-container text-[12px] font-bold shrink-0 tabular-nums">
          {pendingCount} Pending
        </span>
      </div>

      {/* Active Lot Filter Banner */}
      {listingFilterObj && (
        <div className="flex items-center justify-between gap-2 bg-surface-container-low border border-surface-container-high rounded-xl px-3.5 py-2.5">
          <p className="text-[13px] text-on-surface">
            Showing bids for <span className="font-semibold">{listingFilterObj.name}</span>
          </p>
          <button
            type="button"
            onClick={onClearListingFilter}
            className="inline-flex items-center gap-1 text-[12px] font-semibold text-primary hover:underline shrink-0"
          >
            <X className="w-3.5 h-3.5" />
            <span>Show all</span>
          </button>
        </div>
      )}

      {/* Interactive Filter Controls */}
      <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-0.5">
        {(
          [
            { id: 'all', label: 'All' },
            { id: 'pending', label: 'Pending' },
            { id: 'countered', label: 'Countered' },
            { id: 'accepted', label: 'Accepted' },
            { id: 'rejected', label: 'Rejected' },
          ] as Array<{ id: FilterOption; label: string }>
        ).map((opt) => {
          const isSelected = statusFilter === opt.id;
          return (
            <button
              key={opt.id}
              type="button"
              onClick={() => setStatusFilter(opt.id)}
              className={`h-9 px-4 rounded-full text-[12px] font-semibold whitespace-nowrap transition-all active:scale-95 ${
                isSelected
                  ? 'bg-primary-container text-on-primary shadow-xs'
                  : 'bg-surface-container-lowest text-on-surface-variant border border-surface-container-high hover:bg-surface-container-low'
              }`}
            >
              {opt.label}
            </button>
          );
        })}
      </div>

      {/* Bid Cards Grid */}
      {scopedBids.length === 0 ? (
        <div className="bg-surface-container-lowest border border-surface-container-high rounded-xl p-10 text-center">
          <p className="font-display text-[16px] font-semibold text-on-surface">
            No matching bids
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-start">
          {scopedBids.map((bid) => {
            const activePrice =
              bid.status === 'countered' && typeof bid.counterPricePerKg === 'number'
                ? bid.counterPricePerKg
                : bid.offeredPricePerKg;
            const totalValue = activePrice * bid.requestedQtyKg;

            // Accepted Deal / Contact Unlocked Card (faithful to Accepted_Deal___Contact_Unlocked.html)
            if (bid.status === 'accepted') {
              return (
                <section
                  key={bid.id}
                  className="bg-surface-container-lowest rounded-xl border border-surface-container-high tactile-card overflow-hidden"
                >
                  <div className="p-4 space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 h-7 px-3 rounded-full bg-secondary-container text-on-secondary-container text-[12px] font-bold">
                        <CheckCircle2 className="w-4 h-4" />
                        <span>Accepted</span>
                      </span>
                      <span className="text-[12px] text-on-surface-variant tabular-nums">
                        {bid.timestamp}
                      </span>
                    </div>

                    <div>
                      <h2 className="font-display text-[18px] font-bold text-on-surface">
                        {bid.produceName} · {bid.grade}
                      </h2>
                      <p className="text-[14px] text-on-surface-variant mt-0.5 tabular-nums">
                        {formatNumberIN(bid.requestedQtyKg)} {bid.unit} @{' '}
                        {formatINR(activePrice)}/{bid.unit}
                      </p>
                    </div>

                    <div className="flex items-baseline justify-between pt-2.5 border-t border-surface-container-high">
                      <span className="text-[12px] font-semibold text-on-surface-variant">
                        Total Deal Value
                      </span>
                      <span className="font-display text-[22px] font-bold text-primary tabular-nums">
                        {formatINR(totalValue)}
                      </span>
                    </div>
                  </div>

                  {/* Integrated Buyer Contact Unlocked Section */}
                  <div className="bg-surface-container-low/75 border-t border-surface-container-high p-4 space-y-3">
                    <div className="flex items-center gap-1.5 text-primary">
                      <LockOpen className="w-4 h-4" />
                      <span className="text-[13px] font-bold">Buyer Contact Unlocked</span>
                    </div>

                    <div className="bg-surface-container-lowest rounded-lg border border-surface-container-high p-3 space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-[14px] font-semibold text-on-surface">
                          {bid.buyerName}
                        </p>
                        {bid.buyerVerified && (
                          <span className="text-[11px] font-semibold text-on-secondary-container">
                            Verified
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-1.5 text-on-surface-variant text-[12px]">
                        <MapPin className="w-3.5 h-3.5 text-outline shrink-0" />
                        <span>{bid.buyerLocation}</span>
                      </div>
                      <div className="flex items-center gap-1.5 text-on-surface pt-1">
                        <Phone className="w-4 h-4 text-primary shrink-0" />
                        <span className="text-[14px] font-semibold tabular-nums">
                          {bid.buyerPhone}
                        </span>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-2.5">
                      <a
                        href={getTelUrl(bid.buyerPhone)}
                        onClick={() => {
                          copyQuietly(bid.buyerPhone);
                          onShowToast?.(`Copied ${bid.buyerPhone} — opening dialer`);
                        }}
                        className="h-11 rounded-lg bg-primary-container hover:bg-primary text-on-primary text-[14px] font-semibold flex items-center justify-center gap-2 active:scale-[0.98] transition-all"
                      >
                        <Phone className="w-4 h-4" />
                        <span>Call</span>
                      </a>
                      <a
                        href={getWhatsAppUrl(
                          bid.buyerPhone,
                          `Hello ${bid.buyerName}, regarding our accepted AgriConnect deal for ${bid.requestedQtyKg} ${bid.unit} of ${bid.produceName} at ${formatINR(activePrice)}/${bid.unit}.`
                        )}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={() => {
                          copyQuietly(bid.buyerPhone);
                          onShowToast?.(`Opening WhatsApp for ${bid.buyerName}`);
                        }}
                        className="h-11 rounded-lg bg-surface-container-lowest hover:bg-surface-container-low border border-primary-container text-primary text-[14px] font-semibold flex items-center justify-center gap-2 active:scale-[0.98] transition-all"
                      >
                        <MessageCircle className="w-4 h-4" />
                        <span>WhatsApp</span>
                      </a>
                    </div>
                  </div>
                </section>
              );
            }

            // Pending, Countered, or Rejected Card
            return (
              <article
                key={bid.id}
                className="bg-surface-container-lowest border border-surface-container-high rounded-xl p-4 tactile-card space-y-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <h2 className="font-display text-[18px] font-bold text-on-surface leading-snug">
                      {bid.buyerName}
                    </h2>
                    <div className="flex items-center gap-1 text-on-surface-variant text-[12px] mt-0.5">
                      <MapPin className="w-3.5 h-3.5 shrink-0 text-outline" />
                      <span className="truncate">{bid.buyerLocation}</span>
                    </div>
                    <p className="text-[12px] text-outline mt-0.5 tabular-nums">
                      {bid.timestamp}
                    </p>
                  </div>

                  {bid.status === 'pending' && (
                    <span className="inline-flex items-center gap-1 h-7 px-3 rounded-full bg-tertiary-fixed text-on-tertiary-fixed-variant border border-outline-variant text-[11px] font-bold shrink-0">
                      <Clock className="w-3 h-3" />
                      <span>Pending</span>
                    </span>
                  )}
                  {bid.status === 'countered' && (
                    <span className="inline-flex items-center h-7 px-3 rounded-full bg-primary-fixed text-on-primary-fixed text-[11px] font-bold shrink-0">
                      Countered
                    </span>
                  )}
                  {bid.status === 'rejected' && (
                    <span className="inline-flex items-center gap-1 h-7 px-3 rounded-full bg-error-container text-on-error-container text-[11px] font-bold shrink-0">
                      <XCircle className="w-3 h-3" />
                      <span>Rejected</span>
                    </span>
                  )}
                </div>

                {/* Produce & Quantity Box */}
                <div className="bg-surface-container-low rounded-lg p-3 space-y-2 border border-surface-container-high">
                  <span className="block text-[14px] font-semibold text-on-surface">
                    {bid.produceName} · {bid.grade}
                  </span>
                  <div className="grid grid-cols-2 gap-3 pt-2 border-t border-surface-container-high">
                    <div>
                      <p className="text-[10px] font-bold tracking-[0.04em] text-on-surface-variant">
                        Requested Qty
                      </p>
                      <p className="font-display text-[22px] font-bold text-on-surface mt-0.5 tabular-nums leading-tight">
                        {formatNumberIN(bid.requestedQtyKg)} {bid.unit}
                      </p>
                    </div>
                    <div>
                      <p className="text-[10px] font-bold tracking-[0.04em] text-on-surface-variant">
                        {bid.status === 'countered' ? 'Your Counter' : 'Offered Price'}
                      </p>
                      <p className="font-display text-[22px] font-bold text-primary mt-0.5 tabular-nums leading-tight">
                        {formatINR(activePrice)}/{bid.unit}
                      </p>
                      <p className="text-[12px] text-on-surface-variant tabular-nums">
                        {bid.status === 'countered'
                          ? `Buyer bid: ${formatINR(bid.offeredPricePerKg)}/${bid.unit}`
                          : `Listed: ${formatINR(bid.listedPricePerKg)}/${bid.unit}`}
                      </p>
                    </div>
                  </div>
                </div>

                {/* Total Offer Value */}
                <div className="flex items-center justify-between pt-0.5">
                  <span className="text-[12px] font-semibold text-on-surface-variant">
                    Total
                  </span>
                  <span className="font-display text-[22px] font-bold text-on-surface tabular-nums">
                    {formatINR(totalValue)}
                  </span>
                </div>

                {bid.status === 'rejected' && bid.rejectionReason && (
                  <p className="text-[12px] text-on-error-container bg-error-container/50 rounded-lg px-3 py-2">
                    Reason: {bid.rejectionReason}
                  </p>
                )}

                {/* Inline 3-Button Row for Pending / Revised Actions for Countered */}
                {bid.status === 'pending' && (
                  <div className="grid grid-cols-3 gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => onRequestAccept(bid)}
                      className="btn-primary-depress h-11 rounded-lg bg-primary-container hover:bg-primary text-on-primary text-[12px] sm:text-[13px] font-semibold flex items-center justify-center transition-colors whitespace-nowrap px-2"
                    >
                      Accept Bid
                    </button>
                    <button
                      type="button"
                      onClick={() => onRequestCounter(bid)}
                      className="h-11 rounded-lg bg-surface-container-lowest border border-outline-variant hover:bg-surface-container-low text-on-surface text-[12px] sm:text-[13px] font-semibold flex items-center justify-center transition-colors whitespace-nowrap px-2"
                    >
                      Counteroffer
                    </button>
                    <button
                      type="button"
                      onClick={() => onRequestReject(bid)}
                      className="h-11 rounded-lg bg-surface-container-lowest border border-error hover:bg-error-container/60 text-error text-[12px] sm:text-[13px] font-semibold flex items-center justify-center transition-colors whitespace-nowrap px-2"
                    >
                      Reject
                    </button>
                  </div>
                )}

                {bid.status === 'countered' && (
                  <div className="grid grid-cols-2 gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => onRequestCounter(bid)}
                      className="h-10 rounded-lg bg-surface-container-lowest border border-outline-variant hover:bg-surface-container-low text-on-surface text-[13px] font-semibold transition-colors"
                    >
                      Revise Counter
                    </button>
                    <button
                      type="button"
                      onClick={() => onRequestAccept(bid)}
                      className="h-10 rounded-lg bg-primary-container hover:bg-primary text-on-primary text-[13px] font-semibold transition-colors"
                    >
                      Accept Counter
                    </button>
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
