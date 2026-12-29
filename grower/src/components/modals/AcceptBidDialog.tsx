import { useDialogScope } from '../../hooks/useDialogScope';
import { useGrowerLocale } from '../../locale';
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
  const { t, unit, grade } = useGrowerLocale();
  const dialogRef = useDialogScope<HTMLDivElement>(Boolean(bid), onClose);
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
        : `${t("Buyer","வாங்குபவர்","खरीदार")} #${bid.bidCode.replace(/^BID-/i, '')}`;
  const unlockTarget = role === 'buyer' ? t('seller contact','விற்பனையாளர் தொடர்பு','विक्रेता का संपर्क') : t('buyer contact','வாங்குபவர் தொடர்பு','खरीदार का संपर्क');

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
        aria-labelledby="accept-bid-title"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-[380px] max-h-[90dvh] overflow-y-auto bg-surface-container-lowest rounded-2xl border border-surface-container-high p-5 modal-elevation space-y-4 animate-dialog-pop"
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
            {role === 'buyer' ? t("Accept Counteroffer?", "எதிர் விலையை ஏற்கவா?", "नई पेशकश स्वीकारें?") : t("Accept Bid?", "ஏலத்தை ஏற்கவா?", "बोली स्वीकारें?")}
          </h2>
        </div>

        {/* Offer Summary */}
        <div className="bg-surface-container-low border border-surface-container-high rounded-xl p-3.5 space-y-3">
          <p className="text-[14px] text-on-surface leading-relaxed">
            {counterpartyName} · {bid.produceName} ({grade(bid.grade)}) ·{' '}
            {formatNumberIN(bid.requestedQtyKg)} {unit(bid.unit)} @ {formatINR(finalPrice)}/
            {unit(bid.unit)}
          </p>
          <div className="pt-2.5 border-t border-surface-container-high flex items-baseline justify-between gap-2">
            <span className="text-[12px] font-semibold text-on-surface-variant">
              {t("Total Value", "மொத்த மதிப்பு", "कुल मूल्य")}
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
            {t("Locks the price and unlocks","விலை உறுதியாகும்; திறக்கப்படும்:","दर तय होगी और खुलेगा:")} {unlockTarget}.
          </p>
        </div>

        {/* Two-Button Action Row */}
        <div className="grid grid-cols-2 gap-3 pt-1">
          <button
            type="button"
            onClick={onClose}
            className="min-h-12 py-2 rounded-xl bg-surface-container-lowest border border-outline-variant text-on-surface text-[14px] font-semibold hover:bg-surface-container-low active:scale-95 transition-[background-color,border-color,color,transform,opacity] duration-150 ease-[cubic-bezier(0.22,1,0.36,1)]"
          >
            {t("Cancel", "ரத்து", "रद्द करें")}
          </button>
          <button
            type="button"
            onClick={() => {
              onConfirm(bid.id);
              onClose();
            }}
            className="min-h-12 py-2 rounded-xl bg-primary-container text-on-primary text-[14px] font-semibold hover:bg-primary active:scale-95 transition-[background-color,border-color,color,transform,opacity] duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] shadow-xs"
          >
            {t("Confirm Accept", "உறுதிசெய்", "पुष्टि करें")}
          </button>
        </div>
      </div>
    </div>
  );
}
