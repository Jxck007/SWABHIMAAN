import type { BusinessAddress } from '../setup/address';
import type { Camera } from '../setup/BusinessMap-provider';
import { isSessionAvatar } from '../profile/profile-photo.ts';
import type { VerificationFlow } from './verification-flow';
export type SavedBusiness = { name: string; market: string; gst: string; location: { address: BusinessAddress; pin: Camera | null } };
export type LotId = 'tomato' | 'banana' | 'onion';
type Bid = { lot: LotId; amount: number };
export type Journey = {
  lot: LotId | null;
  businessProfile?: SavedBusiness;
  accountName?: string;
  accountPhoto?: string;
  step: 'browse' | 'business';
  businessVerified: boolean;
  registrationRewardEligible?: boolean;
  registrationRewardGranted?: boolean;
  marketEntered?: boolean;
  aadhaarIdentityConfirmed?: boolean;
  verificationFromProfile?: boolean;
  /** The run the person started. Navigation only; it never counts as an approval. */
  verificationFlow?: VerificationFlow;
  /** Non-sensitive navigation intent; never grants eligibility or submits a bid. */
  pendingOfferLotId?: string;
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
export type JourneyAction =
  | { type: 'saveBusiness'; profile: SavedBusiness }
  | { type: 'editAccount'; name: string; photo?: string | null }
  | { type: 'reset' }
  | { type: 'pick'; lot: LotId | null }
  | { type: 'begin' }
  | { type: 'beginProfileVerification'; flow?: Exclude<VerificationFlow, 'aadhaar'> }
  | { type: 'beginIdentityVerification'; flow: Exclude<VerificationFlow, 'business'> }
  | { type: 'rememberOfferIntent'; lotId: string }
  | { type: 'clearOfferIntent' }
  | { type: 'cancel' }
  | { type: 'businessVerified'; profile: SavedBusiness }
  | { type: 'registrationRewardEligible' }
  | { type: 'marketEntered' }
  | { type: 'aadhaarIdentityVerification'; confirmed: boolean }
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
  step: 'browse', businessVerified: false, reward: 'none', showReward: false, rewardUnread: false,
  bids: {}, lot: null, unlockedLot: null,
};
const isValidBid = (amount: number) => Number.isSafeInteger(amount) && amount >= 1 && amount <= 999999;
// The voucher is awarded only once in an authenticated journey after both checks.
function grantRegistrationReward(state: Journey): Journey {
  if (!state.marketEntered || !state.registrationRewardEligible || state.registrationRewardGranted ||
      !state.aadhaarIdentityConfirmed || !state.businessVerified || state.step !== 'browse') return state;
  return { ...state, registrationRewardGranted: true, reward: 'available', showReward: true, rewardUnread: true, showRewardPresentation: false };
}
export function updateJourney(state: Journey, action: JourneyAction): Journey {
  switch (action.type) {
    case 'saveBusiness': {
      // A material edit must not carry forward approval for the old business.
      const old=state.businessProfile;
      const next=action.profile;
      const before=old?.location.address, after=next.location.address;
      const unchanged=!!old&&old.name===next.name&&old.market===next.market&&old.gst===next.gst&&!!before&&
        (Array.from(new Set([...Object.keys(before),...Object.keys(after)])) as (keyof BusinessAddress)[]).every(key=>(before[key]??'')===(after[key]??''))&&
        old.location.pin?.x===next.location.pin?.x&&old.location.pin?.y===next.location.pin?.y;
      return { ...state, businessProfile: next, businessVerified:state.businessVerified&&unchanged, showReward: unchanged&&state.showReward };
    }
    case 'editAccount': {
      const photo = action.photo === null ? undefined : isSessionAvatar(action.photo) ? action.photo : state.accountPhoto;
      return { ...state, accountName: action.name.trim(), accountPhoto: photo };
    }
    case 'reset': return initialJourney;
    case 'pick': return state.step === 'browse' && !state.showReward ? { ...state, lot: action.lot } : state;
    case 'begin': return state.lot && !state.businessVerified && state.step === 'browse' ? { ...state, step: 'business', verificationFromProfile:false, verificationFlow:'combined' } : state;
    case 'beginProfileVerification': return !state.businessVerified && state.step==='browse' ? { ...state, step:'business', verificationFromProfile:true,verificationFlow:action.flow??'combined',pendingOfferLotId:undefined } : state;
    case 'beginIdentityVerification': return !state.aadhaarIdentityConfirmed && state.step==='browse' ? { ...state, verificationFlow:action.flow } : state;
    case 'rememberOfferIntent': return action.lotId && state.step==='browse' ? {...state,pendingOfferLotId:action.lotId}:state;
    case 'clearOfferIntent': return state.pendingOfferLotId?{...state,pendingOfferLotId:undefined}:state;
    case 'cancel': return state.step === 'browse' ? state : { ...state, step: 'browse', verificationFromProfile:false,pendingOfferLotId:undefined };
    case 'businessVerified': {
      if (state.step !== 'business' || !action.profile || state.businessVerified) return state;
      return grantRegistrationReward({...state,step:'browse',verificationFromProfile:false,businessProfile:action.profile,businessVerified:true});
    }
    case 'registrationRewardEligible': return grantRegistrationReward({...state, registrationRewardEligible: true });
    case 'marketEntered': return state.marketEntered ? state : grantRegistrationReward({...state, marketEntered: true });
    case 'aadhaarIdentityVerification': return state.marketEntered
      ? grantRegistrationReward({...state,aadhaarIdentityConfirmed:action.confirmed,showReward:action.confirmed&&state.showReward}) : state;
    case 'dismissReward': return { ...state, showReward: false };
    case 'initialRewardPresentation':
      return state; // Legacy action: no pre-setup reward presentation.
    case 'replayRewardPresentation':
      return state.marketEntered && state.step === 'browse' && state.businessVerified &&
        state.aadhaarIdentityConfirmed === true && !state.showReward
        ? { ...state, rewardPresentationSeen: true, showRewardPresentation: true } : state;
    case 'dismissRewardPresentation':
      return state.showRewardPresentation ? { ...state, showRewardPresentation: false } : state;
    case 'readReward': return state.rewardUnread ? { ...state, rewardUnread: false } : state;
    case 'bid': return state.businessVerified && state.step === 'browse' && !state.showReward && state.lot && !state.bids[state.lot]
        && isValidBid(action.amount) ? { ...state, bids: { ...state.bids, [state.lot]: { lot: state.lot, amount: action.amount } } } : state;
    case 'subscriptionContact': return state.businessVerified && !state.showReward && state.lot && state.bids[state.lot]
      ? { ...state, subscriptionContacts: { ...state.subscriptionContacts, [state.lot]: true } } : state;
    case 'redeem': return state.reward === 'available' && state.businessVerified &&
      state.lot && state.bids[state.lot]
      ? { ...state, reward: 'used', rewardUnread: false, unlockedLot: state.lot } : state;
    case 'openContact': {
      // One contact is paid for once, and one ticket opens exactly one contact.
      if (!action.bidId || state.openedContacts?.[action.bidId]) return state;
      if (action.with === 'ticket' && (state.reward !== 'available' || !state.businessVerified)) return state;
      const opened: Journey = { ...state, openedContacts: { ...state.openedContacts, [action.bidId]: action.with } };
      return action.with === 'ticket' ? { ...opened, reward: 'used', rewardUnread: false, rewardUsedAt: action.at } : opened;
    }
    case 'subscribe': return { ...state, subscribed: true };
    default: return state;
  }
}
