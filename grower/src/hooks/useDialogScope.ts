import { useEffect, useRef } from 'react';

const SELECTOR = 'button:not([disabled]),a[href],input:not([disabled]):not([type=hidden]):not([type=file]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])';

function visible(el: HTMLElement) {
  return el.getClientRects().length > 0 && getComputedStyle(el).visibility !== 'hidden';
}

/** Keep keyboard focus in the current sheet and restore the initiating control on dismissal. */
export function useDialogScope<T extends HTMLElement = HTMLElement>(open: boolean, onClose: () => void) {
  const dialogRef = useRef<T>(null);
  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  useEffect(() => {
    if (!open) return;
    const dialog = dialogRef.current;
    if (!dialog) return;
    const prior = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const focusable = () => Array.from(dialog.querySelectorAll<HTMLElement>(SELECTOR)).filter(visible);
    const focusInitial = () => {
      // Do not automatically open a mobile keyboard. The close control is a safe first target.
      (focusable()[0] ?? dialog).focus({ preventScroll: true });
    };
    if (!dialog.contains(document.activeElement)) focusInitial();
    const isTop = () => {
      const openDialogs = Array.from(document.querySelectorAll<HTMLElement>('[role="dialog"],dialog[open]')).filter(visible);
      return openDialogs.at(-1) === dialog;
    };
    const handleKey = (e: KeyboardEvent) => {
      if (!isTop()) return;
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        closeRef.current();
        return;
      }
      if (e.key !== 'Tab') return;
      const elements = focusable();
      const first = elements[0], last = elements.at(-1);
      if (!first || !last) {
        e.preventDefault();
        dialog.focus();
      } else if (e.shiftKey && (document.activeElement === first || !dialog.contains(document.activeElement))) {
        e.preventDefault(); last.focus();
      } else if (!e.shiftKey && (document.activeElement === last || !dialog.contains(document.activeElement))) {
        e.preventDefault(); first.focus();
      }
    };
    const handleBack=(event:Event)=>{
      if(!isTop())return;
      event.preventDefault();
      closeRef.current();
    };
    document.addEventListener('swabhimaan:back',handleBack);
    document.addEventListener('keydown', handleKey, true);
    return () => {
      document.removeEventListener('swabhimaan:back',handleBack);
      document.removeEventListener('keydown', handleKey, true);
      queueMicrotask(() => {
        if (prior?.isConnected && !document.querySelector('[role="dialog"],dialog[open]')) prior.focus({ preventScroll: true });
      });
    };
  }, [open]);
  return dialogRef;
}
