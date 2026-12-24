import { useGrowerLocale } from '../../locale';
import { useEffect, useState } from 'react';
import { AlertTriangle } from 'lucide-react';
import { formatINR, formatNumberIN } from '../../data/seedData';
import type { BidRecord } from '../../types';

interface RejectBidDialogProps {
  bid: BidRecord | null;
  onClose: () => void;
  onConfirm: (bidId: string, reason?: string) => void;
}

export function RejectBidDialog({ bid, onClose, onConfirm }: RejectBidDialogProps) {
  const { t, unit } = useGrowerLocale();
  const [reason, setReason] = useState('');

  useEffect(() => {
    if (bid) {
      setReason('');
    }
  }, [bid]);

  if (!bid) return null;

  const totalValue = bid.offeredPricePerKg * bid.requestedQtyKg;

  return (
    <div
      className="fixed inset-0 z-50 bg-on-surface/55 backdrop-blur-[2px] flex items-center justify-center p-4 animate-fade-in"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="reject-bid-title"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-[380px] max-h-[90dvh] overflow-y-auto bg-surface-container-lowest rounded-2xl p-6 modal-elevation border border-surface-container-high space-y-4 animate-dialog-pop"
      >
        {/* Header */}
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-full bg-error-container flex items-center justify-center text-error shrink-0">
            <AlertTriangle className="w-5 h-5" />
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
            {formatINR(bid.offeredPricePerKg)}/{unit(bid.unit)} ({formatINR(totalValue)})
          </p>
        </div>

        {/* Optional Reason */}
        <div className="space-y-1.5">
          <label
            htmlFor="rejection-reason"
            className="block text-[12px] font-semibold text-on-surface"
          >
            {t("Reason (optional)", "காரணம் (விருப்பம்)", "कारण (वैकल्पिक)")}
          </label>
          <textarea
            id="rejection-reason"
            rows={3}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder={t("Type reason...", "காரணத்தை உள்ளிடு...", "कारण लिखें...")}
            className="w-full rounded-xl border border-outline-variant bg-surface-container-lowest px-3.5 py-2.5 text-[14px] text-on-surface placeholder:text-on-surface-variant focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary resize-none"
          />
        </div>

        <p className="text-[13px] text-on-surface-variant">
          {t("Cannot be undone.", "இதை மாற்ற முடியாது.", "इसे वापस नहीं लिया जा सकता।")}
        </p>

        {/* Two-Button Row */}
        <div className="grid grid-cols-2 gap-3 pt-1">
          <button
            type="button"
            onClick={onClose}
            className="min-h-12 py-2 rounded-xl bg-surface-container-low border border-outline-variant text-on-surface text-[14px] font-semibold hover:bg-surface-container active:scale-95 transition-all"
          >
            {t("Cancel", "ரத்து", "रद्द करें")}
          </button>
          <button
            type="button"
            onClick={() => {
              onConfirm(bid.id, reason);
              onClose();
            }}
            className="min-h-12 py-2 rounded-xl bg-error text-on-error text-[14px] font-semibold hover:opacity-95 active:scale-95 transition-all shadow-xs"
          >
            {t("Reject Bid", "ஏலத்தை நிராகரி", "बोली अस्वीकारें")}
          </button>
        </div>
      </div>
    </div>
  );
}
