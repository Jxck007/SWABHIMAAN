import { useEffect, useRef, useState } from 'react';
import { ArrowLeftRight, Bell, Check, Clock, X } from 'lucide-react';
import type { AppNotification } from '../types';
import { displayNotificationDetail, displayTime } from '../display-copy';
import type { DashboardLocale } from '../dashboard-copy';

const copy = {
  en: { title: 'Notifications', close: 'Close', markRead: 'Mark all as read', empty: 'No notifications yet', emptySub: 'Updates on your bids and deals will show here.', unread: 'Unread', unreadCount: (n: number) => `${n} unread` },
  ta: { title: 'அறிவிப்புகள்', close: 'மூடு', markRead: 'அனைத்தையும் படித்ததாகக் குறி', empty: 'இன்னும் அறிவிப்புகள் இல்லை', emptySub: 'உங்கள் ஏலம் மற்றும் ஒப்பந்த புதுப்பிப்புகள் இங்கே வரும்.', unread: 'படிக்காதது', unreadCount: (n: number) => `${n} படிக்காதது` },
  hi: { title: 'सूचनाएँ', close: 'बंद करें', markRead: 'सभी को पढ़ा हुआ चिह्नित करें', empty: 'अभी कोई सूचना नहीं', emptySub: 'आपकी बोलियों और सौदों के अपडेट यहाँ दिखेंगे।', unread: 'अपठित', unreadCount: (n: number) => `${n} अपठित` },
} as const;

function NoticeIcon({ kind }: { kind: AppNotification['kind'] }) {
  if (kind === 'countered') return <span className="notification-icon notification-icon--counter" aria-hidden="true"><ArrowLeftRight size={16} strokeWidth={2.2} /></span>;
  if (kind === 'accepted') return <span className="notification-icon notification-icon--accepted" aria-hidden="true"><Check size={17} strokeWidth={2.5} /></span>;
  if (kind === 'rejected' || kind === 'withdrawn') return <span className="notification-icon notification-icon--rejected" aria-hidden="true"><X size={16} strokeWidth={2.4} /></span>;
  if (kind === 'expired') return <span className="notification-icon notification-icon--expired" aria-hidden="true"><Clock size={16} strokeWidth={2.2} /></span>;
  return <span className="notification-icon notification-icon--general" aria-hidden="true"><Bell size={16} strokeWidth={2.2} /></span>;
}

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
  const unreadCount = notifications.reduce((acc, item) => acc + (item.read ? 0 : 1), 0);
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
        <button ref={close} className="notification-close" type="button" aria-label={c.close} onClick={onClose}>
          <X size={20} strokeWidth={2.2} aria-hidden="true" />
        </button>
      </header>
      <div className="notification-scroll">
        {unreadCount > 0 && (
          <div className="notification-toolbar">
            <span className="notification-count-pill">
              <span className="notification-count-dot" aria-hidden="true" />
              {c.unreadCount(unreadCount)}
            </span>
            <button className="notification-mark-read" type="button" onClick={() => { onMarkRead(); close.current?.focus({preventScroll:true}); }}>{c.markRead}</button>
          </div>
        )}
        {notifications.length === 0 ? (
          <div className="notification-empty">
            <span className="notification-empty-icon" aria-hidden="true"><Bell size={22} strokeWidth={2} /></span>
            <strong>{c.empty}</strong>
            <p>{c.emptySub}</p>
          </div>
        ) : (
          <div className="notification-cards">
            {notifications.map(item => (
              <article key={item.id} data-testid={item.read ? 'notification-read' : 'notification-unread'} className={item.read ? 'notification-item' : 'notification-item notification-unread'}>
                <NoticeIcon kind={item.kind} />
                <div className="notification-body">
                  <div className="notification-top-row">
                    <h4>
                      {!item.read && <span className="notification-unread-dot" aria-hidden="true" />}
                      {({
                        withdrawn:t('Bid Withdrawn','ஏலம் திரும்பப் பெறப்பட்டது','बोली वापस ली गई'),
                        accepted:t('Deal Accepted','ஒப்பந்தம் ஏற்கப்பட்டது','सौदा स्वीकार हुआ'),
                        countered:item.title === 'Counteroffer Sent' ? t('Counteroffer Sent','எதிர் விலை அனுப்பப்பட்டது','नई दर भेजी गई') : t('Counteroffer','எதிர் விலை','नई दर'),
                        expired:t('Bid Expired','ஏலம் காலாவதி','बोली समाप्त'),
                        rejected:t('Bid Rejected','ஏலம் நிராகரிக்கப்பட்டது','बोली अस्वीकार हुई'),
                      })[item.kind] ?? item.title}
                    </h4>
                    <time>{displayTime(item.timestamp,locale)}</time>
                  </div>
                  <p>{displayNotificationDetail(item.detail,locale)}</p>
                  {!item.read && <span className="sr-only">{c.unread}</span>}
                </div>
              </article>
            ))}
          </div>
        )}
      </div>
    </dialog>
  );
}
