import { type ThemeColors, radius, size, space, type } from '../../src/ui/tokens';
import { ThemedText as Text, useThemedStyles } from '../../src/ui/theme';
import { Redirect, useRouter } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Platform, Pressable, StyleSheet, View } from 'react-native';
import { previewAuth } from '../../src/auth/service';
import { useAuthDraft } from '../../src/auth/state';
import { useOperation } from '../../src/auth/useOperation';
import { useMarketJourney } from '../../src/market/state';
import { afterConfirmed } from '../../src/market/verification-flow';
import { languageFonts } from '../../src/onboarding/copy';
import { OnboardingHeader } from '../../src/onboarding/OnboardingHeader';
import { useOnboardingPreferences } from '../../src/onboarding/preferences';
import { SettingsSheets } from '../../src/profile/SettingsSheets';
import { setupCopy } from '../../src/setup/copy';
import { digilockerCopy } from '../../src/setup/digilocker-copy';
import { identityReviewEnabled, identityVerification, sandboxOutcomes, type IdentityResult } from '../../src/setup/identity-verification';
import { verificationFlowCopy } from '../../src/setup/verification-flow-copy';
import { OnboardingFooter } from '../../src/ui/OnboardingFooter';
import { OnboardingLayout } from '../../src/ui/OnboardingLayout';
import { PrimaryButton } from '../../src/ui/PrimaryButton';
import { verifyHold, VerifyOverlay } from '../../src/ui/VerifyStatus';

export default function IdentityVerificationRoute() {
  const styles = useThemedStyles(createStyles);
  const { marketReady } = useAuthDraft();
  const { locale, role } = useOnboardingPreferences();
  const { journey, dispatch } = useMarketJourney();
  const router = useRouter();
  const { pending, run } = useOperation<'verify'>();
  const copy = digilockerCopy[locale], flowCopy = verificationFlowCopy(locale), fonts = languageFonts(locale, Platform.OS === 'web');
  const [result, setResult] = useState<Exclude<IdentityResult, 'confirmed'> | null>(journey.identityPending ? 'pending' : null);
  const [sandbox, setSandbox] = useState<IdentityResult | undefined>();
  const [help, setHelp] = useState(false);
  const [confirmed, setConfirmed] = useState(false);
  const [continuing, setContinuing] = useState(false);
  const leave = useRef(() => {});
  leave.current = () => router.dismissTo('/market');
  const combined = journey.verificationFlow === 'combined';
  const strong = { fontFamily: fonts.strong }, regular = { fontFamily: fonts.regular };
  const hideAnswer = useCallback(() => {}, []);

  // The result is already saved here; the check only stays long enough to be seen.
  useEffect(() => {
    if (!confirmed) return;
    const timer = setTimeout(() => leave.current(), verifyHold.success);
    return () => clearTimeout(timer);
  }, [confirmed]);

  if (!previewAuth || !marketReady) return <Redirect href="/" />;
  if (journey.aadhaarIdentityConfirmed && !confirmed && !continuing) return <Redirect href="/market" />;

  function start() {
    if (pending || confirmed) return;
    setResult(null);
    void run('verify', async signal => {
      let status: IdentityResult;
      try { status = await identityVerification.verify(signal, sandbox); } catch { status = 'interrupted'; }
      if (signal.aborted) return;
      if (status !== 'confirmed') {
        setResult(status);
        dispatch({ type: 'identityPending', pending: status === 'pending' });
        return;
      }
      const following = afterConfirmed(journey.verificationFlow, 'aadhaar', { business: journey.businessVerified, aadhaar: true });
      if (following === 'celebrate') setConfirmed(true);
      else setContinuing(true);
      dispatch({ type: 'aadhaarIdentityVerification', confirmed: true });
      if (following === 'celebrate') return;
      dispatch({ type: 'beginProfileVerification', flow: 'combined' });
      router.replace('/setup/business');
    });
  }

  return <View style={styles.screen}><OnboardingLayout dockFooter
    headerChrome={<OnboardingHeader locale={locale} backLabel={setupCopy[locale].backMarket} onBack={() => leave.current()} />}
    footer={<OnboardingFooter>
      {result && <View testID={'identity-result-' + result} accessibilityRole="alert" accessibilityLiveRegion="polite" style={styles.result}>
        <Text style={[styles.body, regular]}>{copy.results[result]}</Text>
      </View>}
      <PrimaryButton testID="verify-digilocker" labelFontFamily={fonts.strong} accessibilityLanguage={locale}
        disabled={!!pending || confirmed} loading={!!pending}
        label={pending ? copy.waiting : result === 'pending' ? copy.check : result ? copy.retry : copy.verify} onPress={start} />
      <Pressable testID="identity-help" accessibilityRole="button" accessibilityLanguage={locale} style={styles.link} onPress={() => setHelp(true)}>
        <Text style={[styles.action, strong]}>{copy.help}</Text>
      </Pressable>
    </OnboardingFooter>}>
    <View testID="identity-verification" style={styles.form}>
      {combined && journey.businessVerified && <View testID="verification-progress" accessible accessibilityLiveRegion="polite"
        accessibilityLabel={flowCopy.businessNext} style={styles.progress}>
        <Text accessibilityLanguage={locale} style={[styles.progressText, strong]}>{flowCopy.businessNext}</Text>
      </View>}
      <Text accessibilityRole="header" accessibilityLanguage={locale} style={[styles.title, strong]}>{copy.title}</Text>
      <Text style={[styles.body, regular]}>{copy.why}</Text>
      <View style={styles.card}>
        <Text accessibilityRole="header" style={[styles.heading, strong]}>{copy.howTitle}</Text>
        {copy.how.map((step, index) => <View key={step} style={styles.step}>
          <View style={styles.number}><Text style={[styles.numberText, strong]}>{index + 1}</Text></View>
          <Text style={[styles.body, styles.stepText, regular]}>{step}</Text>
        </View>)}
      </View>
      <View style={styles.card}>
        <Text accessibilityRole="header" style={[styles.heading, strong]}>{copy.consentTitle}</Text>
        <Text style={[styles.body, regular]}>{copy.consent}</Text>
      </View>
      {identityReviewEnabled && <View testID="identity-sandbox" style={styles.sandbox}>
        <Text style={[styles.heading, strong]}>{copy.sandbox}</Text>
        <Text style={[styles.note, regular]}>{copy.sandboxNote}</Text>
        <View style={styles.chips} accessibilityRole="radiogroup" accessibilityLabel={copy.sandbox}>
          {sandboxOutcomes.map(outcome => <Pressable key={outcome} testID={'sandbox-' + outcome} accessibilityRole="radio"
            accessibilityState={{ checked: sandbox === outcome }} aria-checked={sandbox === outcome} disabled={!!pending}
            onPress={() => setSandbox(sandbox === outcome ? undefined : outcome)} style={[styles.chip, sandbox === outcome && styles.chipOn]}>
            <Text style={[styles.note, strong]}>{copy.outcomes[outcome]}</Text>
          </Pressable>)}
        </View>
      </View>}
    </View>
  </OnboardingLayout>
    <VerifyOverlay state={pending || continuing ? 'checking' : confirmed ? 'success' : null} size={144} fullScreen fontFamily={fonts.strong} language={locale} onErrorShown={hideAnswer}
      label={pending ? copy.waiting : confirmed ? combined ? flowCopy.both : copy.done : undefined} />
    {help && <SettingsSheets panel="contact" note={copy.helpNote} locale={locale} role={role} onSelectLanguage={() => {}}
      preferences={{ trading: false, deals: false, renewals: false, optional: false }} onPreference={() => {}} preferenceError={false} onClose={() => setHelp(false)} />}
  </View>;
}

const createStyles = (colors: ThemeColors) => StyleSheet.create({
  screen: { flex: 1 },
  form: { gap: space.base, paddingTop: space.lg, paddingBottom: space.base },
  progress: { paddingHorizontal: space.md, paddingVertical: space.sm, borderRadius: radius.control, backgroundColor: colors.primarySoft },
  progressText: { ...type.caption, color: colors.primary },
  title: { ...type.headline, color: colors.text },
  heading: { ...type.button, color: colors.text },
  body: { ...type.body, color: colors.secondary },
  note: { ...type.caption, color: colors.secondary },
  result: { padding: space.md, borderRadius: radius.control, borderWidth: 1, borderColor: colors.danger },
  card: { gap: space.sm, padding: space.base, borderRadius: radius.control, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface },
  step: { flexDirection: 'row', gap: space.md, alignItems: 'flex-start' },
  stepText: { flex: 1 },
  number: { minWidth: 24, height: 24, borderRadius: 12, backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center' },
  numberText: { ...type.caption, color: colors.primary },
  sandbox: { gap: space.sm, padding: space.base, borderRadius: radius.control, borderWidth: 1, borderStyle: 'dashed', borderColor: colors.controlBorder },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  chip: { minHeight: size.touch, justifyContent: 'center', paddingHorizontal: space.md, borderRadius: radius.pill, borderWidth: 1, borderColor: colors.controlBorder, backgroundColor: colors.surface },
  chipOn: { borderColor: colors.primary, backgroundColor: colors.primarySoft },
  link: { minHeight: size.touch, justifyContent: 'center', alignItems: 'center', alignSelf: 'center' },
  action: { ...type.button, color: colors.primary, textDecorationLine: 'underline', textAlign: 'center' },
});
