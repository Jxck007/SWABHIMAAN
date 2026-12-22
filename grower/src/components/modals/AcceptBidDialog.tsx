import { Gavel, LockOpen } from 'lucide-react';
import { formatINR, formatNumberIN } from '../../data/seedData';
import type { BidRecord, UserRole } from '../../types';

interface AcceptBidDialogProps {
  bid: BidRecord | null;
  role?: UserRole;
  onClose: () => void;
  onConfirm: (bidId: string) => void;
}

export function AcceptBidDialog({
  bid,
  role = 'seller',
  onClose,
  onConfirm,
}: AcceptBidDialogProps) {
  if (!bid) return null;

  const finalPrice =
    bid.status === 'countered' && typeof bid.counterPricePerKg === 'number'
      ? bid.counterPricePerKg
      : bid.offeredPricePerKg;
  const totalValue = finalPrice * bid.requestedQtyKg;
  const counterpartyName =
    role === 'buyer'
      ? bid.sellerName
      : bid.status === 'accepted'
        ? bid.buyerName
        : `Verified Buyer #${bid.bidCode.replace(/^BID-/i, '')}`;
  const unlockTarget = role === 'buyer' ? 'seller contact' : 'buyer contact';

  return (
    <div
      className="fixed inset-0 z-50 bg-on-surface/55 backdrop-blur-[2px] flex items-center justify-center p-4 animate-fade-in"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="accept-bid-title"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-[380px] bg-surface-container-lowest rounded-2xl border border-surface-container-high p-5 modal-elevation space-y-4 animate-dialog-pop"
      >
        {/* Header */}
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-full bg-secondary-container text-on-secondary-container flex items-center justify-center shrink-0">
            <Gavel className="w-5 h-5" />
          </div>
          <h2
            id="accept-bid-title"
            className="font-display text-[22px] font-bold text-on-surface"
          >
            {role === 'buyer' ? 'Accept Counteroffer?' : 'Accept Bid?'}
          </h2>
        </div>

        {/* Offer Summary */}
        <div className="bg-surface-container-low border border-surface-container-high rounded-xl p-3.5 space-y-3">
          <p className="text-[14px] text-on-surface leading-relaxed">
            {counterpartyName} · {bid.produceName} ({bid.grade}) ·{' '}
            {formatNumberIN(bid.requestedQtyKg)} {bid.unit} @ {formatINR(finalPrice)}/
            {bid.unit}
          </p>
          <div className="pt-2.5 border-t border-surface-container-high flex items-baseline justify-between gap-2">
            <span className="text-[12px] font-semibold text-on-surface-variant">
              Total Value
            </span>
            <span className="font-display text-[26px] font-bold text-primary tabular-nums">
              {formatINR(totalValue)}
            </span>
          </div>
        </div>

        {/* Confirmation Message */}
        <div className="flex items-start gap-2.5 px-1">
          <LockOpen className="w-4 h-4 text-primary mt-0.5 shrink-0" />
          <p className="text-[13px] text-on-surface-variant leading-relaxed">
            Locks the price and unlocks {unlockTarget}.
          </p>
        </div>

        {/* Two-Button Action Row */}
        <div className="grid grid-cols-2 gap-3 pt-1">
          <button
            type="button"
            onClick={onClose}
            className="h-12 rounded-xl bg-surface-container-lowest border border-outline-variant text-on-surface text-[14px] font-semibold hover:bg-surface-container-low active:scale-95 transition-all"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={() => {
              onConfirm(bid.id);
              onClose();
            }}
            className="h-12 rounded-xl bg-primary-container text-on-primary text-[14px] font-semibold hover:bg-primary active:scale-95 transition-all shadow-xs"
          >
            Confirm Accept
          </button>
        </div>
      </div>
    </div>
  );
}
