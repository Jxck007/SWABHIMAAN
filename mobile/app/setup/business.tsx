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
import { businessVerification, sampleBusinessCheck, type VerificationResult } from '../../src/setup/business-verification';
import { verificationFlowCopy } from '../../src/setup/verification-flow-copy';
import { otherWorkspace } from '../../src/market/role-business';
import { afterConfirmed } from '../../src/market/verification-flow';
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
  const [continuing,setContinuing]=useState(false);
  const leave=useRef(()=>{});

  const home = '/market';
  const other=journey.businesses[otherWorkspace(activeMode)];
  leave.current=()=>router.dismissTo(home);
  // A Both account checks the two roles together until the other one already has its approval.
  const unified=role==='both'&&other.status!=='verified';
  // The approval is already saved here; the check only stays long enough to be seen.
  useEffect(()=>{
    if(answer!=='success')return;
    const timer=setTimeout(()=>leave.current(),verifyHold.success);
    return ()=>clearTimeout(timer);
  },[answer]);
  // System back leaves without onClose. Ending the step here lets either check start again later; it is a no-op once approved.
  useEffect(()=>()=>dispatch({type:'cancel'}),[dispatch]);

  if(!previewAuth || !marketReady) return <Redirect href="/" />;
  if(answer!=='success' && !continuing && ((!journey.lot && !journey.verificationFromProfile) || journey.businessVerified || journey.step!=='business'))
    return <Redirect href={home} />;

  function verify(profile:SavedBusiness,share?:boolean,second?:SavedBusiness){
    setError(null);setAnswer(null);
    dispatch({type:'businessSubmitted',profile});
    void run('verify',async signal=>{
      let result=await businessVerification.verify(profile,signal);
      // Separate details are two things to check. Either both roles pass or neither is recorded.
      if(result==='approved'&&second&&!share&&!signal.aborted)result=await businessVerification.verify(second,signal);
      if(signal.aborted)return;
      if(result!=='approved'){dispatch({type:'businessNotApproved',result});setError(result);setAnswer('error');return;}
      const following=afterConfirmed(journey.verificationFlow,'business',{business:true,aadhaar:journey.aadhaarIdentityConfirmed===true});
      if(following==='celebrate')setAnswer('success');
      else setContinuing(true);
      dispatch({type:'businessVerified',profile,share,other:second});
      if(following!=='celebrate')router.replace('/setup/aadhaar');
    });
  }

  const copy=identityReviewCopy[locale], flowCopy=verificationFlowCopy(locale);
  const successLabel=journey.verificationFlow==='combined'?flowCopy.both:sampleBusinessCheck?copy.businessSample:profileCopy[locale].businessVerified;
  return <View style={styles.screen}><BusinessDetailsEditor locale={locale} workspace={activeMode} initial={journey.businessProfile}
    shared={unified?journey.sharedBusiness!==false:undefined} unified={unified?{other:other.profile}:undefined}
    verification={{pending:!!pending||continuing||answer==='success',error}}
    onClose={()=>{dispatch({type:'cancel'});router.dismissTo(home);}} onSave={verify} />
    <VerifyOverlay state={pending||continuing?'checking':answer} size={144} fullScreen language={locale} fontFamily={languageFonts(locale,Platform.OS==='web').strong} onErrorShown={hideAnswer}
      label={continuing?flowCopy.businessNext:pending?copy.checking:answer==='success'?successLabel:undefined}/>
  </View>;
}
const styles=StyleSheet.create({screen:{flex:1}});
