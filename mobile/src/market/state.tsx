import { createContext, type Dispatch, type PropsWithChildren, useContext, useReducer } from 'react';
import { initialJourney, updateJourney, type Journey, type JourneyAction } from './journey';

const Context = createContext<{ journey: Journey; dispatch: Dispatch<JourneyAction> } | null>(null);

export function MarketJourneyProvider({ children }: PropsWithChildren) {
  const [journey, dispatch] = useReducer(updateJourney, initialJourney);
  return <Context.Provider value={{ journey, dispatch }}>{children}</Context.Provider>;
}
export function useMarketJourney() {
  const store = useContext(Context);
  if (!store) throw new Error('Missing market journey provider');
  return store;
}
