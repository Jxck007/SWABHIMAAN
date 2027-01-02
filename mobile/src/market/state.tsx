import { createContext, type Dispatch, type PropsWithChildren, useCallback, useContext, useEffect, useMemo, useReducer } from 'react';
import { previewAuth } from '../auth/service';
import { useAuthDraft } from '../auth/state';
import { useOnboardingPreferences } from '../onboarding/preferences';
import { grantedPass, redeemedPassAt, rememberGrantedPass, rememberRedeemedPass, watchRedeemedPass } from '../rewards/redeemed-pass';
import type { Workspace } from './role-business';
import { forWorkspace, initialJourney, updateJourney, type Journey, type JourneyAction } from './journey';

const Context = createContext<{ account: Journey; dispatch: Dispatch<JourneyAction> } | null>(null);

export function MarketJourneyProvider({ children }: PropsWithChildren) {
  const [account, dispatch] = useReducer(updateJourney, initialJourney);
  const { marketReady, phoneHint } = useAuthDraft();
  const sampleAccount = previewAuth && marketReady ? phoneHint : '';
  const { reward, rewardUsedAt, registrationRewardGranted } = account;
  useEffect(() => {
    if (!sampleAccount) return;
    let live = true;
    const restore = () => void Promise.all([redeemedPassAt(sampleAccount), grantedPass(sampleAccount)]).then(([at, granted]) => {
      if (!live) return;
      if (at) dispatch({ type: 'restoreRedeemedPass', at });
      else if (granted) dispatch({ type: 'restoreGrantedPass' });
    });
    restore();
    const stop = watchRedeemedPass(restore);
    return () => { live = false; stop(); };
  }, [sampleAccount]);
  useEffect(() => {
    if (sampleAccount && reward === 'used') void rememberRedeemedPass(sampleAccount, rewardUsedAt ?? new Date().toISOString());
  }, [sampleAccount, reward, rewardUsedAt]);
  useEffect(() => {
    if (sampleAccount && registrationRewardGranted) void rememberGrantedPass(sampleAccount);
  }, [sampleAccount, registrationRewardGranted]);
  const value = useMemo(() => ({ account, dispatch }), [account]);
  return <Context.Provider value={value}>{children}</Context.Provider>;
}

/** The account as the open workspace sees it. Business details and their check always belong to that workspace. */
export function useMarketJourney(workspace?: Workspace) {
  const store = useContext(Context);
  if (!store) throw new Error('Missing market journey provider');
  const { account, dispatch: send } = store;
  const { activeMode } = useOnboardingPreferences();
  const own = workspace ?? activeMode;
  const journey = useMemo(() => forWorkspace(account, own), [account, own]);
  const dispatch = useCallback((action: JourneyAction) => send({ workspace: own, ...action }), [send, own]);
  return { journey, dispatch };
}
