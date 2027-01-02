import type { BusinessAddress } from '../setup/address';
import type { Camera } from '../setup/BusinessMap-provider';
import { isSessionAvatar } from '../profile/profile-photo.ts';
import type { VerificationFlow } from './verification-flow';
import { otherWorkspace, sameEvidence, sharedDetails, startedStatus, type BusinessKind, type RoleBusiness, type Workspace } from './role-business.ts';
export type SavedBusiness = { name: string; market: string; gst: string; location: { address: BusinessAddress; pin: Camera | null };
  /** Optional and never shared: what kind of buyer or grower this is. */
  kind?: BusinessKind };
export type LotId = 'tomato' | 'banana' | 'onion';
type Bid = { lot: LotId; amount: number };
export type OfferSurface = 'page' | 'sheet';
export type Journey = {
  lot: LotId | null;
  /** One account, two separate business records. Identity below belongs to the account. */
  businesses: Record<Workspace, RoleBusiness>;
  /** Both roles use one set of business details because the person ticked the box. */
  sharedBusiness?: boolean;
  accountName?: string;
  accountPhoto?: string;
  step: 'browse' | 'business';
  registrationRewardEligible?: boolean;
  registrationRewardGranted?: boolean;
  marketEntered?: boolean;
  aadhaarIdentityConfirmed?: boolean;
  /** DigiLocker has not answered yet. Never counts as confirmed. */
  identityPending?: boolean;
  verificationFromProfile?: boolean;
  /** The run the person started. Navigation only; it never counts as an approval. */
  verificationFlow?: VerificationFlow;
  /** Non-sensitive navigation intent; never grants eligibility or submits a bid. */
  pendingOfferLotId?: string;
  /** Where that offer was being typed: the full lot page, or the quick drawer. */
  pendingOfferFrom?: OfferSurface;
  reward: 'none' | 'available' | 'used';
  rewardUsedAt?: string;
  showReward: boolean;
  /** Presentation only: never causes an entitlement transition. */
  rewardPresentationSeen?: boolean;
  showRewardPresentation?: boolean;
  rewardUnread: boolean;
  bids: Partial<Record<LotId, Bid>>;
  unlockedLot: LotId | null;
  subscriptionContacts?: Partial<Record<LotId, true>>;
  subscribed?: boolean;
  /** Accepted bids whose contact was opened, and what paid for it. */
  openedContacts?: Record<string, 'membership' | 'ticket' | 'coins'>;
};
/** Actions about a business carry the workspace they belong to. The journey provider fills it in. */
export type JourneyAction = JourneyEvent & { workspace?: Workspace };
type JourneyEvent =
  | { type: 'saveBusiness'; profile: SavedBusiness; share?: boolean }
  | { type: 'businessSubmitted'; profile: SavedBusiness }
  | { type: 'businessNotApproved'; result: 'not-confirmed' | 'unavailable' }
  | { type: 'restoreRedeemedPass'; at?: string }
  | { type: 'restoreGrantedPass' }
  | { type: 'editAccount'; name: string; photo?: string | null }
  | { type: 'reset' }
  | { type: 'pick'; lot: LotId | null }
  | { type: 'begin' }
  | { type: 'beginProfileVerification'; flow?: Exclude<VerificationFlow, 'aadhaar'> }
  | { type: 'beginIdentityVerification'; flow: Exclude<VerificationFlow, 'business'> }
  | { type: 'rememberOfferIntent'; lotId: string; from?: OfferSurface }
  | { type: 'clearOfferIntent' }
  | { type: 'cancel' }
  /** `other` is the second role's details when both were checked together. */
  | { type: 'businessVerified'; profile: SavedBusiness; share?: boolean; other?: SavedBusiness }
  | { type: 'registrationRewardEligible' }
  | { type: 'marketEntered' }
  | { type: 'aadhaarIdentityVerification'; confirmed: boolean }
  | { type: 'identityPending'; pending: boolean }
  | { type: 'dismissReward' }
  | { type: 'initialRewardPresentation' }
  | { type: 'replayRewardPresentation' }
  | { type: 'dismissRewardPresentation' }
  | { type: 'readReward' }
  | { type: 'bid'; amount: number }
  | { type: 'redeem' }
  | { type: 'openContact'; bidId: string; with: 'membership' | 'ticket' | 'coins'; at?: string }
  | { type: 'subscriptionContact' }
  | { type: 'subscribe' };

export const initialJourney: Journey = {
  step: 'browse', businesses: { buyer: { status: 'notStarted' }, grower: { status: 'notStarted' } }, reward: 'none', showReward: false, rewardUnread: false,
  bids: {}, lot: null, unlockedLot: null,
};
const isValidBid = (amount: number) => Number.isSafeInteger(amount) && amount >= 1 && amount <= 999999;
/** What one workspace sees: the shared account plus its own business record. */
export type WorkspaceJourney = Journey & { businessVerified: boolean; businessProfile?: SavedBusiness; businessStatus: RoleBusiness['status'] };
export function forWorkspace(state: Journey, workspace: Workspace): WorkspaceJourney {
  const own = state.businesses[workspace];
  return { ...state, businessVerified: own.status === 'verified', businessProfile: own.profile, businessStatus: own.status };
}
const withBusiness = (state: Journey, workspace: Workspace, next: RoleBusiness): Journey =>
  ({ ...state, businesses: { ...state.businesses, [workspace]: next } });

/** Keep the other role's copy in step while the box is ticked. Its own approval falls only if the details it was based on changed. */
function share(state: Journey, workspace: Workspace, profile: SavedBusiness, wanted: boolean | undefined): Journey {
  if (wanted === undefined) {
    return state.sharedBusiness && !sameEvidence(profile, state.businesses[otherWorkspace(workspace)].profile)
      ? { ...state, sharedBusiness: false } : state;
  }
  if (!wanted) return { ...state, sharedBusiness: false };
  const other = otherWorkspace(workspace), old = state.businesses[other];
  const next = { ...sharedDetails(profile), kind: old.profile?.kind };
  const status = sameEvidence(next, old.profile) ? startedStatus(old.status) : old.status === 'verified' ? 'reverify' : startedStatus(old.status);
  return { ...withBusiness(state, other, { profile: next, status }), sharedBusiness: true };
}

// One pass per account: granted once, after identity and the first verified role, whichever role that is.
function grantRegistrationReward(state: Journey): Journey {
  if (!state.marketEntered || !state.registrationRewardEligible || state.registrationRewardGranted ||
      !state.aadhaarIdentityConfirmed || !Object.values(state.businesses).some(item => item.status === 'verified') || state.step !== 'browse') return state;
  return { ...state, registrationRewardGranted: true, reward: 'available', showReward: true, rewardUnread: true, showRewardPresentation: false };
}
export function updateJourney(state: Journey, action: JourneyAction): Journey {
  const workspace = action.workspace ?? 'buyer', own = state.businesses[workspace], verified = own.status === 'verified';
  switch (action.type) {
    case 'saveBusiness': {
      // A material edit must not carry forward approval for the old business.
      const unchanged = sameEvidence(action.profile, own.profile);
      const status = verified && !unchanged ? 'reverify' : startedStatus(own.status);
      const next = withBusiness(state, workspace, { profile: action.profile, status });
      return { ...share(next, workspace, action.profile, action.share), showReward: unchanged && state.showReward };
    }
    case 'editAccount': {
      const photo = action.photo === null ? undefined : isSessionAvatar(action.photo) ? action.photo : state.accountPhoto;
      return { ...state, accountName: action.name.trim(), accountPhoto: photo };
    }
    case 'reset': return initialJourney;
    case 'pick': return state.step === 'browse' && !state.showReward ? { ...state, lot: action.lot } : state;
    case 'begin': return state.lot && !verified && state.step === 'browse' ? { ...withBusiness(state, workspace, { ...own, status: startedStatus(own.status) }), step: 'business', verificationFromProfile:false, verificationFlow:'combined' } : state;
    case 'beginProfileVerification': return !verified && state.step==='browse' ? { ...withBusiness(state, workspace, { ...own, status: startedStatus(own.status) }), step:'business', verificationFromProfile:true,verificationFlow:action.flow??'combined',pendingOfferLotId:undefined } : state;
    case 'beginIdentityVerification': return !state.aadhaarIdentityConfirmed && state.step==='browse' ? { ...state, verificationFlow:action.flow } : state;
    case 'rememberOfferIntent': return action.lotId && state.step==='browse' ? {...state,pendingOfferLotId:action.lotId,pendingOfferFrom:action.from??'sheet'}:state;
    case 'clearOfferIntent': return state.pendingOfferLotId?{...state,pendingOfferLotId:undefined,pendingOfferFrom:undefined}:state;
    case 'businessSubmitted': return state.step === 'business' && !verified
      ? withBusiness(state, workspace, { profile: action.profile, status: 'pending' }) : state;
    case 'businessNotApproved': return own.status === 'pending'
      ? withBusiness(state, workspace, { ...own, status: action.result === 'not-confirmed' ? 'actionRequired' : 'incomplete' }) : state;
    // Leaving stops the check on this phone, so nothing is pending any more.
    case 'cancel': return state.step === 'browse' ? state : { ...(own.status === 'pending' ? withBusiness(state, workspace, { ...own, status: 'incomplete' }) : state), step: 'browse', verificationFromProfile:false,pendingOfferLotId:undefined };
    case 'businessVerified': {
      if (state.step !== 'business' || !action.profile || verified) return state;
      const next = withBusiness(state, workspace, { profile: action.profile, status: 'verified' });
      const both = action.other
        ? { ...withBusiness(next, otherWorkspace(workspace), { profile: action.other, status: 'verified' }), sharedBusiness: action.share === true }
        : share(next, workspace, action.profile, action.share);
      return grantRegistrationReward({...both,step:'browse',verificationFromProfile:false});
    }
    case 'registrationRewardEligible': return grantRegistrationReward({...state, registrationRewardEligible: true });
    case 'marketEntered': return state.marketEntered ? state : grantRegistrationReward({...state, marketEntered: true });
    case 'aadhaarIdentityVerification': return state.marketEntered
      ? grantRegistrationReward({...state,identityPending:false,aadhaarIdentityConfirmed:action.confirmed,showReward:action.confirmed&&state.showReward}) : state;
    case 'identityPending': return { ...state, identityPending: action.pending && !state.aadhaarIdentityConfirmed };
    // This account already spent its one pass, in an earlier sign-in on this phone.
    case 'restoreRedeemedPass': return state.reward === 'used' ? state : { ...state, registrationRewardGranted: true, reward: 'used', rewardUsedAt: action.at, showReward: false, rewardUnread: false };
    // Granted in an earlier run on this phone: the pass is back, without a second gift.
    case 'restoreGrantedPass': return state.registrationRewardGranted ? state : { ...state, registrationRewardGranted: true, reward: 'available', showReward: false };
    case 'dismissReward': return { ...state, showReward: false };
    case 'initialRewardPresentation':
      return state; // Legacy action: no pre-setup reward presentation.
    case 'replayRewardPresentation':
      return state.marketEntered && state.step === 'browse' && verified &&
        state.aadhaarIdentityConfirmed === true && !state.showReward
        ? { ...state, rewardPresentationSeen: true, showRewardPresentation: true } : state;
    case 'dismissRewardPresentation':
      return state.showRewardPresentation ? { ...state, showRewardPresentation: false } : state;
    case 'readReward': return state.rewardUnread ? { ...state, rewardUnread: false } : state;
    case 'bid': return verified && state.step === 'browse' && !state.showReward && state.lot && !state.bids[state.lot]
        && isValidBid(action.amount) ? { ...state, bids: { ...state.bids, [state.lot]: { lot: state.lot, amount: action.amount } } } : state;
    case 'subscriptionContact': return verified && !state.showReward && state.lot && state.bids[state.lot]
      ? { ...state, subscriptionContacts: { ...state.subscriptionContacts, [state.lot]: true } } : state;
    case 'redeem': return state.reward === 'available' && verified &&
      state.lot && state.bids[state.lot]
      ? { ...state, reward: 'used', rewardUnread: false, unlockedLot: state.lot } : state;
    case 'openContact': {
      // One contact is paid for once, and one ticket opens exactly one contact.
      if (!action.bidId || state.openedContacts?.[action.bidId]) return state;
      if (action.with === 'ticket' && (state.reward !== 'available' || !verified)) return state;
      const opened: Journey = { ...state, openedContacts: { ...state.openedContacts, [action.bidId]: action.with } };
      return action.with === 'ticket' ? { ...opened, reward: 'used', rewardUnread: false, rewardUsedAt: action.at } : opened;
    }
    case 'subscribe': return { ...state, subscribed: true };
    default: return state;
  }
}
