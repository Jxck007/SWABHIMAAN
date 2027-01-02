import type { BuyerBid } from './buyer-data';
import type { Workspace } from './role-business';

export type NotificationKind = 'accepted' | 'rejected' | 'counteroffer' | 'withdrawn' | 'expired' | 'verified' | 'payment';
export type NotificationType = 'bid' | 'counteroffer' | 'deal' | 'listing' | 'payment' | 'verification';
export type NotificationDestination = 'bid' | 'deal' | 'lot' | 'bids' | 'profile';

export interface BuyerNotification {
  id: string;
  kind: NotificationKind;
  type: NotificationType;
  /** The bid or lot the event is about. Missing when the event is not about one record. */
  entityId?: string;
  destination: NotificationDestination;
  workspace: Workspace;
  title: string;
  detail: string;
  time: string;
  /** When it happened, in milliseconds. */
  at: number;
  read: boolean;
}

const typeFor: Record<NotificationKind, NotificationType> = { accepted: 'deal', rejected: 'bid', counteroffer: 'counteroffer', withdrawn: 'bid', expired: 'bid', verified: 'verification', payment: 'payment' };

export function makeNotification(kind: NotificationKind, title: string, detail: string, entityId?: string, at = Date.now()): BuyerNotification {
  const type = typeFor[kind];
  const destination: NotificationDestination = type === 'verification' || type === 'payment' ? 'profile' : !entityId ? 'bids' : type === 'deal' ? 'deal' : 'bid';
  return { id: `notif-${at}-${Math.random().toString(36).slice(2, 6)}`, kind, type, entityId, destination, workspace: 'buyer', title, detail, time: 'Just now', at, read: false };
}

/** Rows saved by earlier versions have no destination: they open the bids list. */
export function restoreNotifications(raw: unknown): BuyerNotification[] | null {
  if (!Array.isArray(raw)) return null;
  return raw.filter(item => typeof item?.id === 'string' && typeof item?.read === 'boolean').slice(0, 100).map(item => {
    const kind: NotificationKind = item.kind in typeFor ? item.kind : 'rejected';
    return { ...item, kind, type: item.type ?? typeFor[kind], destination: item.destination ?? 'bids', workspace: item.workspace === 'grower' ? 'grower' : 'buyer', at: typeof item.at === 'number' ? item.at : 0 };
  });
}

export type NotificationProblem = 'unavailable' | 'offline' | 'forbidden';

export type NotificationTarget =
  | { open: 'bid' | 'deal'; bid: BuyerBid }
  | { open: 'lot'; lotId: string }
  | { open: 'bids' | 'profile' | 'workspace' }
  | { problem: NotificationProblem };

export function resolveNotification(item: BuyerNotification, context: {
  bids: BuyerBid[];
  lotIds: string[];
  workspaces: Workspace[];
  /** Why the last server refresh failed, if it did. */
  syncFailure: 'offline' | 'forbidden' | null;
}): NotificationTarget {
  if (!context.workspaces.includes(item.workspace)) return { problem: 'forbidden' };
  if (item.workspace !== 'buyer') return { open: 'workspace' };
  if (item.destination === 'profile' || item.destination === 'bids') return { open: item.destination };
  if (item.destination === 'lot') {
    if (item.entityId && context.lotIds.includes(item.entityId)) return { open: 'lot', lotId: item.entityId };
  } else {
    const bid = context.bids.find(entry => entry.id === item.entityId);
    if (bid) return { open: bid.status === 'accepted' ? 'deal' : 'bid', bid };
  }
  // Not on this device: say why it may be missing instead of guessing it is gone.
  return { problem: context.syncFailure ?? 'unavailable' };
}
