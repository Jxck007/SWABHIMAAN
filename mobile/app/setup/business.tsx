import { Redirect, useRouter } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import { previewAuth } from '../../src/auth/service';
import { useAuthDraft } from '../../src/auth/state';
import { useOperation } from '../../src/auth/useOperation';
import { useMarketJourney } from '../../src/market/state';
import type { SavedBusiness } from '../../src/market/journey';
import { useOnboardingPreferences } from '../../src/onboarding/preferences';
import { BusinessDetailsEditor } from '../../src/setup/BusinessDetailsEditor';
import { businessReviewEnabled, businessVerification, type VerificationResult } from '../../src/setup/business-verification';
import { identityReviewCopy } from '../../src/setup/identity-review-copy';
import { profileCopy } from '../../src/profile/copy';
import { languageFonts } from '../../src/onboarding/copy';
import { verifyHold, VerifyOverlay, type VerifyState } from '../../src/ui/VerifyStatus';

export default function BusinessPreview() {
  const router=useRouter();
  const {locale,role,activeMode}=useOnboardingPreferences();
  const {marketReady}=useAuthDraft();
  const {journey,dispatch}=useMarketJourney();
  const {pending,run}=useOperation<'verify'>();
  const [error,setError]=useState<Exclude<VerificationResult,'approved'>|null>(null);
  const [answer,setAnswer]=useState<Exclude<VerifyState,'checking'>|null>(null);
  const hideAnswer=useCallback(()=>setAnswer(null),[]);
  const next=useRef(()=>{});

  const home = activeMode === 'grower' ? '/grower' : '/market';
  next.current=()=>{
    if(!journey.aadhaarIdentityConfirmed) router.replace('/setup/aadhaar');
    else router.dismissTo(home);
  };
  // The approval is already saved here; the check only stays long enough to be seen.
  useEffect(()=>{
    if(answer!=='success')return;
    const timer=setTimeout(()=>next.current(),verifyHold.success);
    return ()=>clearTimeout(timer);
  },[answer]);

  if(!previewAuth || !marketReady) return <Redirect href="/" />;
  if(answer!=='success' && ((!journey.lot && !journey.verificationFromProfile) || journey.businessVerified || journey.step!=='business'))
    return <Redirect href={home} />;

  function verify(profile:SavedBusiness){
    setError(null);setAnswer(null);
    void run('verify',async signal=>{
      const result=await businessVerification.verify(profile,signal);
      if(signal.aborted)return;
      if(result!=='approved'){setError(result);setAnswer('error');return;}
      setAnswer('success');
      dispatch({type:'businessVerified',profile});
    });
  }

  const copy=identityReviewCopy[locale];
  return <View style={styles.screen}><BusinessDetailsEditor locale={locale} role={role} initial={journey.businessProfile}
    verification={{pending:!!pending||answer==='success',error}}
    onClose={()=>{dispatch({type:'cancel'});router.dismissTo(home);}} onSave={verify} />
    <VerifyOverlay state={pending?'checking':answer} size={144} fullScreen language={locale} fontFamily={languageFonts(locale,Platform.OS==='web').strong} onErrorShown={hideAnswer}
      label={pending?copy.checking:answer==='success'?(businessReviewEnabled?copy.businessSample:profileCopy[locale].businessVerified):undefined}/>
  </View>;
}
const styles=StyleSheet.create({screen:{flex:1}});
