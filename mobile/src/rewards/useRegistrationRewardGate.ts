import { useFocusEffect } from 'expo-router';
import { useCallback } from 'react';
import { useMarketJourney } from '../market/state';
import { identityVerification } from '../setup/identity-verification';

/** Mount on authenticated marketplace routes only. Reconcile on return from verification. */
export function useRegistrationRewardGate(enabled: boolean) {
  const { dispatch } = useMarketJourney();
  useFocusEffect(useCallback(() => {
    if (!enabled) return;
    const controller = new AbortController();
    dispatch({ type: 'marketEntered' });
    void identityVerification.read(controller.signal).then(result => {
      if (!controller.signal.aborted) dispatch({ type: 'aadhaarIdentityVerification', confirmed: result === 'confirmed' });
    }, () => {
      if (!controller.signal.aborted) dispatch({ type: 'aadhaarIdentityVerification', confirmed: false });
    });
    return () => controller.abort();
  }, [enabled, dispatch]));
}
