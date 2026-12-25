import { CheckCircle2 } from 'lucide-react';

interface ToastProps {
  message: string | null;
}

export function Toast({ message }: ToastProps) {
  if (!message) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-24 left-1/2 -translate-x-1/2 z-[45] pointer-events-none bg-inverse-surface text-inverse-on-surface px-4 py-2.5 rounded-xl shadow-lg flex items-center gap-2 text-[13px] font-semibold max-w-[92vw] animate-dialog-pop"
    >
      <CheckCircle2 aria-hidden="true" className="w-4 h-4 text-inverse-primary shrink-0" />
      <span className="truncate">{message}</span>
    </div>
  );
}
