import { Redirect, useRouter } from 'expo-router';
import { useState } from 'react';
import { Platform, StyleSheet, Text, View } from 'react-native';
import { previewAuth } from '../../src/auth/service';
import { useAuthDraft } from '../../src/auth/state';
import { useOperation } from '../../src/auth/useOperation';
import { useMarketJourney } from '../../src/market/state';
import { languageFonts } from '../../src/onboarding/copy';
import { useOnboardingPreferences } from '../../src/onboarding/preferences';
import { identityReviewCopy } from '../../src/setup/identity-review-copy';
import { identityReviewEnabled, identityVerification, type IdentityResult } from '../../src/setup/identity-verification';
import { SetupLayout } from '../../src/setup/SetupLayout';
import { setupCopy } from '../../src/setup/copy';
import { OnboardingFooter } from '../../src/ui/OnboardingFooter';
import { LoadingMotion } from '../../src/ui/LoadingMotion';
import { PrimaryButton } from '../../src/ui/PrimaryButton';
import { colors, radius, space, type } from '../../src/ui/tokens';

export default function AadhaarVerificationRoute() {
  const {marketReady}=useAuthDraft();
  const {locale,activeMode}=useOnboardingPreferences();
  const {journey,dispatch}=useMarketJourney();
  const router=useRouter();
  const {pending,run}=useOperation<'verify'>();
  const [result,setResult]=useState<IdentityResult|null>(null);
  const copy=identityReviewCopy[locale], setup=setupCopy[locale], fonts=languageFonts(locale, Platform.OS === 'web');
  const home=activeMode==='grower'?'/grower':'/market';
  const close=()=>router.dismissTo(home);
  if(!previewAuth||!marketReady) return <Redirect href="/" />;
  if(journey.aadhaarIdentityConfirmed) return <Redirect href={home} />;
  function verify() {
    if(!identityReviewEnabled||pending)return;
    setResult(null);
    void run('verify',async signal=>{
      try {
        const status=await identityVerification.verify(signal);
        if(signal.aborted)return;
        if(status!=='confirmed'){setResult(status);return;}
        dispatch({type:'aadhaarIdentityVerification',confirmed:true});
        close();
      } catch { if(!signal.aborted)setResult('unavailable'); }
    });
  }
  return <SetupLayout locale={locale} step={2} showProgress={false} title={copy.title} backLabel={setup.backMarket} onBack={close}
    footer={<OnboardingFooter><PrimaryButton testID="verify-sample-identity" label={identityReviewEnabled?(pending?copy.checking:copy.verify):copy.later}
      labelFontFamily={fonts.strong} accessibilityLanguage={locale} disabled={!!pending} onPress={identityReviewEnabled?verify:close}/></OnboardingFooter>}>
    <View style={styles.card} testID="aadhaar-verification">
      <View style={styles.statusLine}>
        {pending ? <LoadingMotion variant="bouncy" size={28} /> :
          <View style={styles.statusMark} aria-hidden><View style={styles.statusDot}/></View>}
        <Text accessibilityLiveRegion="polite" style={[styles.notice,{fontFamily:fonts.strong}]}>{pending?copy.checking:identityReviewEnabled?copy.review:copy.pending}</Text>
      </View>
      <Text style={[styles.body,{fontFamily:fonts.regular}]}>{identityReviewEnabled?copy.explanation:copy.unavailable}</Text>
      {!!result&&result!=='confirmed'&&<Text testID="aadhaar-verification-error" accessibilityRole="alert" style={[styles.error,{fontFamily:fonts.regular}]}>{result==='not-confirmed'?copy.failed:copy.unavailable}</Text>}
    </View>
  </SetupLayout>;
}
const styles=StyleSheet.create({
  card:{backgroundColor:colors.surface,borderWidth:1,borderColor:colors.border,borderRadius:radius.panel,padding:space.lg,gap:space.md},
  statusLine:{flexDirection:'row',alignItems:'center',gap:space.sm},
  statusMark:{width:24,height:24,borderRadius:12,borderWidth:1,borderColor:colors.controlBorder,alignItems:'center',justifyContent:'center'},
  statusDot:{width:8,height:8,borderRadius:4,backgroundColor:colors.secondary},
  notice:{...type.button,color:colors.text,flex:1,minWidth:0},body:{...type.body,color:colors.text},error:{...type.caption,color:colors.danger},
});
