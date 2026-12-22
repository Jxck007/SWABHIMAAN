import { useFocusEffect } from 'expo-router';
import { useCallback } from 'react';
import { useMarketJourney } from '../market/state';

/** Only the authenticated, focused marketplace can enable registration rewards. */
export function useRegistrationRewardGate(enabled: boolean) {
  const { dispatch } = useMarketJourney();
  useFocusEffect(useCallback(() => {
    if (enabled) dispatch({ type: 'marketEntered' });
  }, [enabled, dispatch]));
}
