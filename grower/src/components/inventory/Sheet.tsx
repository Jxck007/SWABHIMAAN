import type { ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import { useDialogScope } from '../../hooks/useDialogScope';
import { useGrowerLocale } from '../../locale';

/** The app's bottom-sheet pattern: handle, title, × close, scrim tap and Escape close, focus goes back to the opener. */
export function Sheet({ open, title, titleId, onClose, children, footer, testId }: {
  open: boolean; title: ReactNode; titleId: string; onClose: () => void; children: ReactNode; footer?: ReactNode; testId?: string;
}) {
  const { t } = useGrowerLocale();
  const dialogRef = useDialogScope<HTMLElement>(open, onClose);
  if (!open) return null;
  return createPortal(
    <div className="fixed inset-0 z-50 bg-scrim backdrop-blur-[2px] flex items-end md:items-center justify-center animate-fade-in" onClick={onClose}>
      <section ref={dialogRef} role="dialog" aria-modal="true" aria-labelledby={titleId} tabIndex={-1} data-testid={testId} onClick={event => event.stopPropagation()}
        className="w-full md:max-w-md bg-surface-container-lowest rounded-t-3xl md:rounded-2xl sheet-elevation md:modal-elevation flex flex-col max-h-[90dvh] animate-sheet-up">
        <div className="pt-3 pb-1 flex justify-center md:hidden"><div className="w-10 h-1 bg-outline-variant rounded-full" /></div>
        <div className="pl-5 pr-2 pt-1 pb-3 flex items-center justify-between gap-2 border-b border-surface-container-high">
          <h2 id={titleId} className="font-display text-[19px] font-bold text-on-surface leading-snug min-w-0 break-words line-clamp-2">{title}</h2>
          <button type="button" onClick={onClose} aria-label={t('Close', 'மூடு', 'बंद करें')}
            className="w-12 h-12 shrink-0 rounded-full flex items-center justify-center text-on-surface-variant hover:bg-surface-container-low transition-colors"><X className="w-5 h-5" aria-hidden="true" /></button>
        </div>
        <div className="px-5 py-4 space-y-4 overflow-y-auto min-h-0">{children}</div>
        {footer && <div className="px-5 py-4 pb-safe bg-surface-container-lowest border-t border-surface-container-high md:rounded-b-2xl">{footer}</div>}
      </section>
    </div>,
    document.body,
  );
}
