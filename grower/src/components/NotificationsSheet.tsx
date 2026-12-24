import { useEffect, useRef, useState } from 'react';
import type { AppNotification } from '../types';
import type { DashboardLocale } from '../dashboard-copy';

const copy = {
  en: { title: 'Notifications', close: 'Close', markRead: 'Mark all as read', empty: 'No notifications yet', unread: 'Unread' },
  ta: { title: 'அறிவிப்புகள்', close: 'மூடு', markRead: 'அனைத்தையும் படித்ததாகக் குறி', empty: 'இன்னும் அறிவிப்புகள் இல்லை', unread: 'படிக்காதது' },
  hi: { title: 'सूचनाएँ', close: 'बंद करें', markRead: 'सभी को पढ़ा हुआ चिह्नित करें', empty: 'अभी कोई सूचना नहीं', unread: 'अपठित' },
} as const;

export function NotificationsSheet({ open, locale, notifications, onClose, onMarkRead }: {
  open: boolean;
  locale: DashboardLocale;
  notifications: AppNotification[];
  onClose: () => void;
  onMarkRead: () => void;
}) {
  const c = copy[locale];
  const t = (en: string, ta: string, hi: string) => locale === 'ta' ? ta : locale === 'hi' ? hi : en;
  const dialog = useRef<HTMLDialogElement>(null);
  const close = useRef<HTMLButtonElement>(null);
  const [closing, setClosing] = useState(false);
  const returnFocus = useRef<HTMLElement | null>(null);
  const pointerStart = useRef<number | null>(null);
  const hasUnread = notifications.some(item => !item.read);
  useEffect(() => {
    const element = dialog.current;
    if (!element) return;
    if (open) {
      if (!element.open) {
        returnFocus.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
        element.showModal();
        close.current?.focus({ preventScroll:true });
      }
      setClosing(false);
    } else if (element.open) {
      if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
        element.close();
        returnFocus.current?.focus({ preventScroll:true });
        return;
      }
      setClosing(true);
      const timer=window.setTimeout(() => {
        element.close();
        returnFocus.current?.focus({ preventScroll:true });
        setClosing(false);
      }, 245);
      return () => window.clearTimeout(timer);
    }
  }, [open]);

  return (
    <dialog ref={dialog} className="notification-sheet" data-closing={closing || undefined}
      aria-labelledby="notification-sheet-title" data-testid="grower-notification-sheet"
      onCancel={event => { event.preventDefault(); onClose(); }}
      onClick={event => {
        if (event.target !== event.currentTarget) return;
        const rect = event.currentTarget.getBoundingClientRect();
        if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) onClose();
      }}>
      <div className="notification-grab-area" aria-hidden="true"
        onPointerDown={e => { if (!e.isPrimary || e.button!==0) return; pointerStart.current=e.clientY; e.currentTarget.setPointerCapture(e.pointerId); }}
        onPointerUp={e => { const start=pointerStart.current; pointerStart.current=null; if (start!==null && e.clientY-start>55) onClose(); }}
        onPointerCancel={() => { pointerStart.current=null; }}>
        <span />
      </div>
      <header className="notification-header">
        <h3 id="notification-sheet-title">{c.title}</h3>
        <button ref={close} className="notification-close" type="button" aria-label={c.close} onClick={onClose}>×</button>
      </header>
      <div className="notification-scroll">
        {hasUnread && <button className="notification-mark-read" type="button" onClick={() => { onMarkRead(); close.current?.focus({preventScroll:true}); }}>{c.markRead}</button>}
        {notifications.length === 0 ? <p className="notification-empty">{c.empty}</p> : notifications.map(item => (
          <article key={item.id} data-testid={item.read ? 'notification-read' : 'notification-unread'} className={item.read ? 'notification-item' : 'notification-item notification-unread'}>
            <h4>{({
              withdrawn:t('Bid Withdrawn','ஏலம் திரும்பப் பெறப்பட்டது','बोली वापस ली गई'),
              accepted:t('Deal Accepted','ஒப்பந்தம் ஏற்கப்பட்டது','सौदा स्वीकार हुआ'),
              countered:item.title === 'Counteroffer Sent' ? t('Counteroffer Sent','எதிர் விலை அனுப்பப்பட்டது','नई दर भेजी गई') : t('Counteroffer','எதிர் விலை','नई दर'),
              expired:t('Bid Expired','ஏலம் காலாவதி','बोली समाप्त'),
              rejected:t('Bid Rejected','ஏலம் நிராகரிக்கப்பட்டது','बोली अस्वीकार हुई'),
            })[item.kind] ?? item.title}</h4>
            <p>{item.detail
              .replace('Waiting on buyer response.',t('Waiting on buyer response.','வாங்குபவர் பதில் நிலுவையில்.','खरीदार के जवाब का इंतज़ार।'))
              .replace('12h timer ended.',t('12h timer ended.','12 மணி நேரம் முடிந்தது.','12 घंटे पूरे हुए।'))
              .replace(/ accepted\.$/,t(' accepted.',' ஏற்கப்பட்டது.',' स्वीकार हुआ।'))
              .replace(/\b(?:Kg|kg)\b/g,t('kg','கிலோ','किलो'))
              .replace(/\bbox\b/g,t('box','பெட்டி','बक्सा'))}</p>
            <footer>
              <time>{item.timestamp==='Yesterday' ? t('Yesterday','நேற்று','कल') : item.timestamp==='Just now' ? t('Just now','இப்போது','अभी') : item.timestamp==='2h ago' ? t('2h ago','2 மணி நேரத்திற்கு முன்','2 घंटे पहले') : item.timestamp}</time>
              {!item.read && <strong>{c.unread}</strong>}
            </footer>
          </article>
        ))}
      </div>
    </dialog>
  );
}
