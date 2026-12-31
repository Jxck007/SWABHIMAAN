import { useDialogScope } from '../../hooks/useDialogScope';
import { useGrowerLocale } from '../../locale';
import { useEffect, useState } from 'react';
import { AlertTriangle } from 'lucide-react';
import { formatINR, formatNumberIN } from '../../data/seedData';
import type { BidRecord } from '../../types';

interface RejectBidDialogProps {
  bid: BidRecord | null;
  onClose: () => void;
  onConfirm: (bidId: string, reason: string) => void;
}

export function RejectBidDialog({ bid, onClose, onConfirm }: RejectBidDialogProps) {
  const { t, unit } = useGrowerLocale();
  const [reason, setReason] = useState('');

  useEffect(() => {
    if (bid) {
      setReason('');
    }
  }, [bid]);

  const dialogRef = useDialogScope<HTMLDivElement>(Boolean(bid), onClose);
  if (!bid) return null;

  const rate = bid.status === 'countered' ? (bid.counterPricePerKg ?? bid.offeredPricePerKg) : bid.offeredPricePerKg;
  const totalValue = rate * bid.requestedQtyKg;
  const canReject = reason.trim().length > 0;

  return (
    <div
      className="fixed inset-0 z-50 bg-on-surface/55 backdrop-blur-[2px] flex items-center justify-center p-4 animate-fade-in"
      onClick={onClose}
    >
      <div
        ref={dialogRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby="reject-bid-title"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-[380px] max-h-[92dvh] overflow-y-auto bg-surface-container-lowest rounded-2xl p-4 sm:p-5 modal-elevation border border-surface-container-high space-y-4 animate-dialog-pop"
      >
        {/* Header */}
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-full bg-error-container flex items-center justify-center text-error shrink-0">
            <AlertTriangle aria-hidden="true" className="w-5 h-5" />
          </div>
          <h2
            id="reject-bid-title"
            className="font-display text-[19px] font-bold text-on-surface"
          >
            {t("Reject Bid?", "ஏலத்தை நிராகரிக்கவா?", "बोली अस्वीकारें?")}
          </h2>
        </div>

        {/* Clear Identification */}
        <div className="bg-surface-container-low rounded-xl p-3.5 border border-surface-container-high">
          <p className="text-[14px] font-semibold text-on-surface leading-relaxed">
            {bid.status === 'accepted'
              ? bid.buyerName
              : `${t("Buyer","வாங்குபவர்","खरीदार")} #${bid.bidCode.replace(/^BID-/i, '')}`}{' '}
            · {bid.produceName} · {formatNumberIN(bid.requestedQtyKg)} {unit(bid.unit)} @{' '}
            {formatINR(rate)}/{unit(bid.unit)} ({formatINR(totalValue)})
          </p>
        </div>

        {/* Mandatory reason, before changing any bid or reservation. */}
        <div className="space-y-1.5">
          <label
            htmlFor="rejection-reason"
            className="block text-[13px] font-semibold text-on-surface"
          >
            {t("Rejection reason (required)", "நிராகரிப்பதற்கான காரணம் (கட்டாயம்)", "अस्वीकार करने का कारण (ज़रूरी)")}
          </label>
          <textarea
            id="rejection-reason"
            rows={2}
            required
            maxLength={300}
            aria-describedby="reject-reason-note"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder={t("Type reason...", "காரணத்தை உள்ளிடு...", "कारण लिखें...")}
            className="w-full rounded-xl border border-outline-variant bg-surface-container-lowest px-3.5 py-2.5 text-[14px] text-on-surface placeholder:text-on-surface-variant focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary resize-none"
          />
          <p id="reject-reason-note" className="text-[12px] text-on-surface-variant">{t("A reason is needed before rejecting the bid.","ஏலத்தை நிராகரிக்க காரணம் தேவை.","बोली अस्वीकार करने से पहले कारण दें।")}</p>
        </div>

        <p className="text-[13px] text-on-surface-variant">
          {t("Cannot be undone.", "இதை மாற்ற முடியாது.", "इसे वापस नहीं लिया जा सकता।")}
        </p>

        {/* Two-Button Row */}
        <div className="grid grid-cols-2 gap-3 pt-1">
          <button
            type="button"
            onClick={onClose}
            className="min-h-12 py-2 rounded-xl bg-surface-container-low border border-outline-variant text-on-surface text-[14px] font-semibold hover:bg-surface-container active:scale-95 transition-[background-color,border-color,color,transform,opacity] duration-150 ease-[cubic-bezier(0.22,1,0.36,1)]"
          >
            {t("Cancel", "ரத்து", "रद्द करें")}
          </button>
          <button
            type="button"
            data-testid="confirm-reject-bid"
            disabled={!canReject}
            onClick={() => {
              if (!canReject) return;
              onConfirm(bid.id, reason.trim());
              onClose();
            }}
            className="min-h-12 py-2 rounded-xl bg-error text-on-error text-[14px] font-semibold hover:opacity-95 active:opacity-85 transition-opacity shadow-xs disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {t("Reject Bid", "ஏலத்தை நிராகரி", "बोली अस्वीकारें")}
          </button>
        </div>
      </div>
    </div>
  );
}
