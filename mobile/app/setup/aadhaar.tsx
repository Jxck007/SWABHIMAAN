import { Redirect } from 'expo-router';
import { previewAuth } from '../../src/auth/service';
import { useAuthDraft } from '../../src/auth/state';
import { useOnboardingPreferences } from '../../src/onboarding/preferences';

// Keep old links harmless. The first-bid flow no longer requests personal ID.
export default function RetiredAadhaarRoute() {
  const {marketReady}=useAuthDraft();
  const {role}=useOnboardingPreferences();
  return <Redirect href={previewAuth&&marketReady?(role==='grower'?'/grower':'/market'):'/'} />;
}
