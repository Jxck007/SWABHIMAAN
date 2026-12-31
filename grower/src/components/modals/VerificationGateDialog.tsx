import { createPortal } from 'react-dom';
import { Check, ShieldCheck } from 'lucide-react';
import { useDialogScope } from '../../hooks/useDialogScope';
import { useGrowerLocale } from '../../locale';

interface VerificationGateDialogProps {
  isOpen: boolean;
  /** 1 = business pending, 2 = identity pending, null = host status pending (treat as step 1) */
  profileCompletion: 1 | 2 | 3 | null;
  onClose: () => void;
  onContinue: () => void;
}

export function VerificationGateDialog({
  isOpen,
  profileCompletion,
  onClose,
  onContinue,
}: VerificationGateDialogProps) {
  const { t } = useGrowerLocale();
  const dialogRef = useDialogScope<HTMLDivElement>(isOpen, onClose);
  if (!isOpen) return null;

  const businessDone = profileCompletion === 2;
  const title = businessDone
    ? t('Verify your identity', 'உங்கள் அடையாளத்தை உறுதிசெய்க', 'अपनी पहचान सत्यापित करें')
    : t('Finish setup to continue', 'தொடர அமைப்பை முடிக்கவும்', 'आगे बढ़ने के लिए सेटअप पूरा करें');
  const subtitle = businessDone
    ? t('Just one quick step left.', 'இன்னும் ஒரு சிறிய படி மட்டுமே.', 'बस एक छोटा कदम बाकी है।')
    : t('Browse freely anytime. Quick 2-step check.', 'எப்போதும் சுதந்திரமாகப் பார்க்கலாம். 2 எளிய படிகள்.', 'कभी भी ब्राउज़ करें। बस 2 आसान कदम।');
  const cta = businessDone
    ? t('Verify identity', 'அடையாளத்தை உறுதிசெய்', 'पहचान सत्यापित करें')
    : t('Complete setup', 'அமைப்பை முடிக்கவும்', 'सेटअप पूरा करें');

  const steps = [
    { label: t('Phone', 'எண்', 'फ़ोन'), done: true },
    { label: t('Business', 'வணிகம்', 'व्यवसाय'), done: businessDone },
    { label: t('Identity', 'அடையாளம்', 'पहचान'), done: false },
  ];

  return createPortal(
    <div
      className="fixed inset-0 z-50 bg-inverse-surface/50 backdrop-blur-[2px] flex items-center justify-center p-5 animate-fade-in"
      onClick={onClose}
    >
      <div
        ref={dialogRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby="verification-gate-title"
        data-testid="grower-verification-gate"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-[340px] bg-surface-container-lowest rounded-[28px] px-6 pt-7 pb-5 shadow-[0_18px_48px_rgba(20,54,36,0.18)] text-center space-y-6 animate-dialog-pop"
      >
        {/* Minimal icon + heading + 1-line subtitle */}
        <div className="flex flex-col items-center gap-2.5">
          <div className="w-12 h-12 rounded-2xl bg-secondary-container text-primary flex items-center justify-center">
            <ShieldCheck size={24} strokeWidth={2.2} aria-hidden="true" />
          </div>
          <div className="space-y-1">
            <h2 id="verification-gate-title" className="font-display text-[20px] leading-snug font-bold text-on-surface">
              {title}
            </h2>
            <p className="text-[13px] leading-snug text-on-surface-variant">
              {subtitle}
            </p>
          </div>
        </div>

        {/* Clean 3-step horizontal progress matching dashboard */}
        <div className="flex items-center justify-center gap-1.5 px-1">
          {steps.map((step, i) => {
            const isCurrent = i === (businessDone ? 2 : 1);
            return (
              <div key={step.label} className="contents">
                {i > 0 && (
                  <span
                    aria-hidden="true"
                    className={`h-[2px] w-7 -mt-5 rounded-full ${i === 1 || businessDone ? 'bg-primary-container' : 'bg-surface-container-high'}`}
                  />
                )}
                <div className="flex flex-col items-center gap-1.5 min-w-[64px]">
                  <span
                    aria-hidden="true"
                    className={`w-7 h-7 rounded-full flex items-center justify-center text-[12px] font-bold ${
                      step.done
                        ? 'bg-primary-container text-on-primary'
                        : isCurrent
                          ? 'bg-secondary-container text-primary ring-2 ring-primary/25'
                          : 'bg-surface-container-high text-on-surface-variant'
                    }`}
                  >
                    {step.done ? <Check size={14} strokeWidth={2.8} /> : i + 1}
                  </span>
                  <span
                    className={`text-[12px] font-semibold leading-none ${
                      step.done || isCurrent ? 'text-on-surface' : 'text-on-surface-variant'
                    }`}
                  >
                    {step.label}
                  </span>
                </div>
              </div>
            );
          })}
        </div>

        {/* Clear primary + quiet secondary action */}
        <div className="flex flex-col gap-1 pt-1">
          <button
            type="button"
            data-testid="grower-verification-gate-continue"
            onClick={onContinue}
            className="w-full min-h-12 px-5 rounded-full bg-action hover:bg-action-pressed text-on-action text-[14px] font-bold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
          >
            {cta}
          </button>
          <button
            type="button"
            data-testid="grower-verification-gate-dismiss"
            onClick={onClose}
            className="w-full min-h-11 rounded-full text-on-surface-variant hover:text-primary text-[13px] font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
          >
            {t('Keep browsing', 'தொடர்ந்து பார்க்கவும்', 'ब्राउज़ जारी रखें')}
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
