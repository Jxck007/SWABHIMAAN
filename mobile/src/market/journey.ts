import type { BusinessAddress } from '../setup/address';
import type { Camera } from '../setup/BusinessMap-provider';
export type SavedBusiness = { name: string; market: string; gst: string; location: { address: BusinessAddress; pin: Camera | null } };
export type LotId = 'tomato' | 'banana' | 'onion';
type Bid = { lot: LotId; amount: number };
export type Journey = {
  lot: LotId | null;
  businessProfile?: SavedBusiness;
  accountName?: string;
  step: 'browse' | 'business';
  businessVerified: boolean;
  registrationRewardEligible?: boolean;
  registrationRewardGranted?: boolean;
  marketEntered?: boolean;
  aadhaarIdentityConfirmed?: boolean;
  verificationFromProfile?: boolean;
  reward: 'none' | 'available' | 'used';
  showReward: boolean;
  rewardUnread: boolean;
  bids: Partial<Record<LotId, Bid>>;
  unlockedLot: LotId | null;
  rewardUnlockedBidId?: string;
  subscriptionContacts?: Partial<Record<LotId, true>>;
  subscribed?: boolean;
};
export type JourneyAction =
  | { type: 'saveBusiness'; profile: SavedBusiness }
  | { type: 'editAccount'; name: string }
  | { type: 'reset' }
  | { type: 'pick'; lot: LotId | null }
  | { type: 'begin' }
  | { type: 'beginProfileVerification' }
  | { type: 'cancel' }
  | { type: 'businessVerified'; profile: SavedBusiness }
  | { type: 'registrationRewardEligible' }
  | { type: 'marketEntered' }
  | { type: 'aadhaarIdentityVerification'; confirmed: boolean }
  | { type: 'dismissReward' }
  | { type: 'readReward' }
  | { type: 'bid'; amount: number }
  | { type: 'redeem' }
  | { type:'confirmedContactUnlock'; bidId:string }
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
  return { ...state, registrationRewardGranted: true, reward: 'available', showReward: true, rewardUnread: true };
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
      return { ...state, businessProfile: next, businessVerified:state.businessVerified&&unchanged };
    }
    case 'editAccount': return { ...state, accountName: action.name.trim() };
    case 'reset': return initialJourney;
    case 'pick': return state.step === 'browse' && !state.showReward ? { ...state, lot: action.lot } : state;
    case 'begin': return state.lot && !state.businessVerified && state.step === 'browse' ? { ...state, step: 'business', verificationFromProfile:false } : state;
    case 'beginProfileVerification': return !state.businessVerified && state.step==='browse' ? { ...state, step:'business', verificationFromProfile:true } : state;
    case 'cancel': return state.step === 'browse' ? state : { ...state, step: 'browse', verificationFromProfile:false };
    case 'businessVerified': {
      if (state.step !== 'business' || !action.profile || state.businessVerified) return state;
      return grantRegistrationReward({...state,step:'browse',verificationFromProfile:false,businessProfile:action.profile,businessVerified:true});
    }
    case 'registrationRewardEligible': return grantRegistrationReward({...state, registrationRewardEligible: true });
    case 'marketEntered': return state.marketEntered ? state : grantRegistrationReward({...state, marketEntered: true });
    case 'aadhaarIdentityVerification': return state.marketEntered
      ? grantRegistrationReward({...state,aadhaarIdentityConfirmed:action.confirmed,showReward:action.confirmed&&state.showReward}) : state;
    case 'dismissReward': return { ...state, showReward: false };
    case 'readReward': return state.rewardUnread ? { ...state, rewardUnread: false } : state;
    case 'bid': return state.businessVerified && state.step === 'browse' && !state.showReward && state.lot && !state.bids[state.lot]
        && isValidBid(action.amount) ? { ...state, bids: { ...state.bids, [state.lot]: { lot: state.lot, amount: action.amount } } } : state;
    case 'subscriptionContact': return state.businessVerified && !state.showReward && state.lot && state.bids[state.lot]
      ? { ...state, subscriptionContacts: { ...state.subscriptionContacts, [state.lot]: true } } : state;
    case 'confirmedContactUnlock': return state.marketEntered && state.businessVerified && state.aadhaarIdentityConfirmed &&
      state.reward==='available' && !state.rewardUnlockedBidId && action.bidId.trim()
      ? {...state,reward:'used',rewardUnread:false,rewardUnlockedBidId:action.bidId}
      : state;
    // Legacy callers cannot redeem merely by placing an offer.
    case 'redeem': return state;
    case 'subscribe': return { ...state, subscribed: true };
    default: return state;
  }
}
