import { Redirect, useRouter } from 'expo-router';
import { useState } from 'react';
import { previewAuth } from '../../src/auth/service';
import { useAuthDraft } from '../../src/auth/state';
import { useOperation } from '../../src/auth/useOperation';
import { useMarketJourney } from '../../src/market/state';
import type { SavedBusiness } from '../../src/market/journey';
import { useOnboardingPreferences } from '../../src/onboarding/preferences';
import { BusinessDetailsEditor } from '../../src/setup/BusinessDetailsEditor';
import { businessVerification, type VerificationResult } from '../../src/setup/business-verification';

export default function BusinessPreview() {
  const router=useRouter();
  const {locale,role,activeMode}=useOnboardingPreferences();
  const {marketReady}=useAuthDraft();
  const {journey,dispatch}=useMarketJourney();
  const {pending,run}=useOperation<'verify'>();
  const [error,setError]=useState<Exclude<VerificationResult,'approved'>|null>(null);

  const home = activeMode === 'grower' ? '/grower' : '/market';
  if(!previewAuth || !marketReady) return <Redirect href="/" />;
  if((!journey.lot && !journey.verificationFromProfile) || journey.businessVerified || journey.step!=='business')
    return <Redirect href={home} />;

  function verify(profile:SavedBusiness){
    setError(null);
    void run('verify',async signal=>{
      const result=await businessVerification.verify(profile,signal);
      if(signal.aborted)return;
      if(result!=='approved'){setError(result);return;}
      dispatch({type:'businessVerified',profile});
      if(journey.registrationRewardEligible && !journey.aadhaarIdentityConfirmed) router.replace('/setup/aadhaar');
      else router.dismissTo(home);
    });
  }

  return <BusinessDetailsEditor locale={locale} role={role} initial={journey.businessProfile}
    verification={{pending:!!pending,error}}
    onClose={()=>{dispatch({type:'cancel'});router.dismissTo(home);}} onSave={verify} />;
}
