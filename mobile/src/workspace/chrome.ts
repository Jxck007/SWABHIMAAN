import type { ProduceCategory } from '../market/category';
import type { Workspace } from '../market/role-business';

/** The three places in the bottom bar. The middle one is Market for a buyer and Stock for a grower. */
export type WorkspaceTab = 'dashboard' | 'market' | 'bids';

/** What one workspace asks the shared shell to show around it. */
export type WorkspaceChrome = {
  tab: WorkspaceTab;
  /** A full-screen page of this workspace is open, with its own header. */
  hidden: boolean;
  /** Open layers a Back press would close, counted from this workspace's home tab. */
  depth: number;
  bids: number; unread: number;
  /** Home offers a way into search; the middle tab is the search itself. */
  search: 'button' | 'field' | 'none'; query: string;
  categories?: ProduceCategory[]; category?: ProduceCategory;
  filterLabel?: string; filtersActive?: boolean; filtersOpen?: boolean; savedCount?: number;
};
export type ChromeActions = {
  tab: (tab: WorkspaceTab) => void; bell: () => void; search: () => void; query: (text: string) => void; back: () => boolean;
  category?: (category: ProduceCategory) => void; filter?: () => void; saved?: () => void;
};
/** What the shell gives a workspace. */
export type WorkspaceHost = {
  active: boolean;
  /** Room to leave free at the top, where the shell's search lies over the page. */
  topInset: number;
  publish: (chrome: WorkspaceChrome, actions: ChromeActions) => void;
  onScroll: (y: number) => void;
  openProfile: () => void;
  profileOpen: boolean;
  growerBridge: GrowerBridge;
};
export type GrowerBridge = {
  post: (message: Record<string, unknown>) => void;
  /** Messages that already passed the origin and source check. */
  subscribe: (listener: (message: Record<string, unknown>) => void) => () => void;
};

export const emptyChrome: WorkspaceChrome = { tab: 'dashboard', hidden: false, depth: 0, bids: 0, unread: 0, search: 'button', query: '' };
const noActions: ChromeActions = { tab() {}, bell() {}, search() {}, query() {}, back: () => false };

/** Each workspace publishes after every render; only the shell redraws, and only when something it shows changed. */
export function createChromeStore() {
  const chrome: Record<Workspace, WorkspaceChrome> = { buyer: emptyChrome, grower: emptyChrome };
  const actions: Record<Workspace, ChromeActions> = { buyer: noActions, grower: noActions };
  const listeners = new Set<() => void>();
  return {
    chrome: (workspace: Workspace) => chrome[workspace],
    actions: (workspace: Workspace) => actions[workspace],
    publish(workspace: Workspace, next: WorkspaceChrome, nextActions: ChromeActions) {
      actions[workspace] = nextActions;
      const old = chrome[workspace];
      const keys = new Set([...Object.keys(old), ...Object.keys(next)]) as Set<keyof WorkspaceChrome>;
      if ([...keys].every(key => old[key] === next[key])) return;
      chrome[workspace] = next;
      listeners.forEach(listener => listener());
    },
    subscribe(listener: () => void) { listeners.add(listener); return () => { listeners.delete(listener); }; },
  };
}

/** The search slides away as the page moves down and comes back as soon as it moves up. */
export const slideOffset = (offset: number, before: number, y: number, room: number) =>
  Math.max(0, Math.min(offset + y - before, y, room));
