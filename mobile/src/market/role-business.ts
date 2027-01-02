import type { SavedBusiness } from './journey';

export type Workspace = 'buyer' | 'grower';
/** Where one role's business check stands. Identity and the other role are never part of it. */
export type RoleStatus = 'notStarted' | 'incomplete' | 'pending' | 'verified' | 'actionRequired' | 'reverify';
export type RoleBusiness = { profile?: SavedBusiness; status: RoleStatus };

export const businessKinds = {
  buyer: ['retailer', 'wholesaler', 'restaurant', 'distributor', 'processor', 'individual'],
  grower: ['farmer', 'tenant', 'fpo', 'cooperative', 'agribusiness'],
} as const satisfies Record<Workspace, readonly string[]>;
export type BusinessKind = typeof businessKinds[Workspace][number];

export const otherWorkspace = (workspace: Workspace): Workspace => workspace === 'buyer' ? 'grower' : 'buyer';
export const startedStatus = (status: RoleStatus): RoleStatus => status === 'notStarted' ? 'incomplete' : status;
/** The details a second role may reuse. What kind of business it is stays with each role. */
export const sharedDetails = ({ name, market, gst, location }: SavedBusiness): SavedBusiness => ({ name, market, gst, location });

/** True when an approval given for one set of details still describes the other. */
export function sameEvidence(a?: SavedBusiness, b?: SavedBusiness): boolean {
  if (!a || !b) return false;
  const from = a.location.address, to = b.location.address;
  return a.name === b.name && a.market === b.market && a.gst === b.gst &&
    (Array.from(new Set([...Object.keys(from), ...Object.keys(to)])) as (keyof typeof from)[]).every(key => (from[key] ?? '') === (to[key] ?? '')) &&
    a.location.pin?.x === b.location.pin?.x && a.location.pin?.y === b.location.pin?.y;
}
