import { useEffect, useRef, useState, type ReactNode } from 'react';
import { ArrowLeftRight, Bell, Check, Clock, X } from 'lucide-react';
import type { AppNotification } from '../types';
import { displayNotificationDetail, displayTime } from '../display-copy';
import type { DashboardLocale } from '../dashboard-copy';

const copy = {
  en: { title: 'Notifications', close: 'Close', markRead: 'Mark all as read', empty: 'No notifications yet', emptySub: 'Updates on your bids and deals will show here.', unread: 'Unread', unreadCount: (n: number) => `${n} unread`, edit: 'Edit', done: 'Done', remove: 'Delete', removed: 'Notification deleted', undo: 'Undo', unavailable: 'This update is no longer available.' },
  ta: { title: 'அறிவிப்புகள்', close: 'மூடு', markRead: 'அனைத்தையும் படித்ததாகக் குறி', empty: 'இன்னும் அறிவிப்புகள் இல்லை', emptySub: 'உங்கள் ஏலம் மற்றும் ஒப்பந்த புதுப்பிப்புகள் இங்கே வரும்.', unread: 'படிக்காதது', unreadCount: (n: number) => `${n} படிக்காதது`, edit: 'திருத்து', done: 'முடிந்தது', remove: 'நீக்கு', removed: 'அறிவிப்பு நீக்கப்பட்டது', undo: 'மீட்டெடு', unavailable: 'இந்தப் புதுப்பிப்பு இனி கிடைக்காது.' },
  hi: { title: 'सूचनाएँ', close: 'बंद करें', markRead: 'सभी को पढ़ा हुआ चिह्नित करें', empty: 'अभी कोई सूचना नहीं', emptySub: 'आपकी बोलियों और सौदों के अपडेट यहाँ दिखेंगे।', unread: 'अपठित', unreadCount: (n: number) => `${n} अपठित`, edit: 'बदलें', done: 'हो गया', remove: 'हटाएँ', removed: 'सूचना हटा दी गई', undo: 'वापस लाएँ', unavailable: 'यह अपडेट अब उपलब्ध नहीं है।' },
} as const;

function NoticeIcon({ kind }: { kind: AppNotification['kind'] }) {
  if (kind === 'countered') return <span className="notification-icon notification-icon--counter" aria-hidden="true"><ArrowLeftRight size={16} strokeWidth={2.2} /></span>;
  if (kind === 'accepted') return <span className="notification-icon notification-icon--accepted" aria-hidden="true"><Check size={17} strokeWidth={2.5} /></span>;
  if (kind === 'rejected' || kind === 'withdrawn') return <span className="notification-icon notification-icon--rejected" aria-hidden="true"><X size={16} strokeWidth={2.4} /></span>;
  if (kind === 'expired') return <span className="notification-icon notification-icon--expired" aria-hidden="true"><Clock size={16} strokeWidth={2.2} /></span>;
  return <span className="notification-icon notification-icon--general" aria-hidden="true"><Bell size={16} strokeWidth={2.2} /></span>;
}

/** Swipe left to show Delete, or most of the way across to delete at once. */
function SwipeRow({ label, onDelete, children }: { label: string; onDelete: () => void; children: ReactNode }) {
  const start = useRef<{ x: number; y: number; from: number } | null>(null);
  const swiped = useRef(false);
  const [x, setX] = useState(0);
  const end = (width: number) => {
    if (!start.current) return;
    start.current = null;
    if (-x > width * .6) onDelete();
    else setX(-x > 48 ? -96 : 0);
  };
  return <div className="notification-swipe">
    {x < 0 && <button type="button" className="notification-swipe-delete" data-testid="swipe-delete" onClick={onDelete}>{label}</button>}
    <div className="notification-swipe-front" style={{ transform: `translateX(${x}px)` }} data-dragging={start.current ? true : undefined}
      onPointerDown={e => { swiped.current = false; if (e.isPrimary && e.button === 0) start.current = { x: e.clientX, y: e.clientY, from: x }; }}
      onPointerMove={e => {
        const s = start.current;
        if (!s) return;
        const dx = e.clientX - s.x;
        if (!swiped.current) {
          if (Math.abs(dx) < 10 || Math.abs(dx) < Math.abs(e.clientY - s.y) * 1.5) return;
          swiped.current = true;
          e.currentTarget.setPointerCapture(e.pointerId);
        }
        setX(Math.min(0, s.from + dx));
      }}
      onPointerUp={e => end(e.currentTarget.clientWidth)}
      onPointerCancel={() => { start.current = null; setX(0); }}
      onClickCapture={e => { if (swiped.current) { e.stopPropagation(); e.preventDefault(); swiped.current = false; } }}>
      {children}
    </div>
  </div>;
}

export function NotificationsSheet({ open, locale, notifications, onClose, onMarkRead, onOpen, onDelete, onRestore }: {
  open: boolean;
  locale: DashboardLocale;
  notifications: AppNotification[];
  onClose: () => void;
  onMarkRead: () => void;
  /** Marks it read and goes there; false when the record is gone. */
  onOpen: (item: AppNotification) => boolean;
  onDelete: (id: string) => void;
  onRestore: (item: AppNotification, index: number) => void;
}) {
  const [editing, setEditing] = useState(false);
  const [missing, setMissing] = useState(false);
  const [removed, setRemoved] = useState<{ item: AppNotification; index: number } | null>(null);
  useEffect(() => { if (!open) { setEditing(false); setMissing(false); setRemoved(null); } }, [open]);
  useEffect(() => {
    if (!removed) return;
    const timer = window.setTimeout(() => setRemoved(null), 8000);
    return () => window.clearTimeout(timer);
  }, [removed]);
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
        {notifications.length > 0 && (
          <div className="notification-toolbar">
            {unreadCount > 0 ? <>
              <span className="notification-count-pill">
                <span className="notification-count-dot" aria-hidden="true" />
                {c.unreadCount(unreadCount)}
              </span>
              <button className="notification-mark-read" type="button" onClick={() => { onMarkRead(); close.current?.focus({preventScroll:true}); }}>{c.markRead}</button>
            </> : <span />}
            <button className="notification-mark-read" type="button" data-testid="notification-edit" aria-pressed={editing} onClick={() => setEditing(value => !value)}>{editing ? c.done : c.edit}</button>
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
            {notifications.map((item, index) => {
              const remove = () => { setMissing(false); setRemoved({ item, index }); onDelete(item.id); };
              return (
              <SwipeRow key={item.id} label={c.remove} onDelete={remove}>
              <article tabIndex={0} role="button" onClick={() => setMissing(!onOpen(item))}
                onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setMissing(!onOpen(item)); } else if (e.key === 'Delete') remove(); }} data-testid={item.read ? 'notification-read' : 'notification-unread'} className={item.read ? 'notification-item' : 'notification-item notification-unread'}>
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
                {editing && <button type="button" className="notification-delete" data-testid="notification-delete" aria-label={`${c.remove}: ${item.detail}`}
                  onClick={e => { e.stopPropagation(); remove(); }} onKeyDown={e => e.stopPropagation()}><X size={18} aria-hidden="true" /></button>}
              </article>
              </SwipeRow>
              );
            })}
          </div>
        )}
      </div>
      {(missing || removed) && <div className="notification-messages" aria-live="polite">
        {missing && <p role="alert" data-testid="notification-problem">{c.unavailable}</p>}
        {removed && <div><span>{c.removed}</span>
          <button type="button" className="notification-mark-read" data-testid="notification-undo" onClick={() => { onRestore(removed.item, removed.index); setRemoved(null); }}>{c.undo}</button>
        </div>}
      </div>}
    </dialog>
  );
}
