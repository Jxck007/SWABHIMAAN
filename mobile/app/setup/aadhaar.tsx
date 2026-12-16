import { Redirect } from 'expo-router';
import { previewAuth } from '../../src/auth/service';
import { useAuthDraft } from '../../src/auth/state';

// Keep old links harmless. The first-bid flow no longer requests personal ID.
export default function RetiredAadhaarRoute() {
  const {marketReady}=useAuthDraft();
  return <Redirect href={previewAuth&&marketReady?'/market':'/'} />;
}
