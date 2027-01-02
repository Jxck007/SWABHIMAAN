import { Redirect } from 'expo-router';
import { previewAuth } from '../../src/auth/service';
import { useAuthDraft } from '../../src/auth/state';
import { useMarketJourney } from '../../src/market/state';

// Legacy link: there is no separate verification review screen.
export default function RetiredBusinessReviewRoute() {
  const {marketReady}=useAuthDraft();
  const {journey}=useMarketJourney();
  return <Redirect href={!previewAuth||!marketReady?'/':journey.step==='business'?'/setup/business':'/market'} />;
}
