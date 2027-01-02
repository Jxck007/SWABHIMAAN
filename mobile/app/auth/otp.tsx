import { useThemedStyles } from '../../src/ui/theme';
import type { ThemeColors } from '../../src/ui/tokens';
import { useMarketJourney } from '../../src/market/state';
import { reviewVariant } from '../../src/profile/benefits';
import { Redirect, useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Keyboard, Platform, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { AuthLayout } from '../../src/auth/AuthLayout';
import { CodeSlots } from '../../src/auth/CodeSlots';
import { authCopy, publicAccessCopy } from '../../src/auth/copy';
import { completeOtp, enteredWholeCode, maskPhone } from '../../src/auth/format';
import { authEnabled, authService, liveAuth, previewAuth, publicAccessOnly } from '../../src/auth/service';
import { entryFrom, useAuthDraft } from '../../src/auth/state';
import { useOperation } from '../../src/auth/useOperation';
import { languageFonts } from '../../src/onboarding/copy';
import { useOnboardingPreferences } from '../../src/onboarding/preferences';
import { OnboardingFooter } from '../../src/ui/OnboardingFooter';
import { PrimaryButton } from '../../src/ui/PrimaryButton';
import { LoadingMotion } from '../../src/ui/LoadingMotion';
import { VerifyOverlay, VerifyStatus } from '../../src/ui/VerifyStatus';
import { radius, space, type } from '../../src/ui/tokens';
import { freshOf } from '../../src/onboarding/fresh-theme';

type Failure = 'incorrect' | 'expired' | 'network' | 'rateLimited' | 'unavailable';

export default function OtpRoute() {
  const styles = useThemedStyles(createStyles);

  const router = useRouter();
  const entry = entryFrom(useLocalSearchParams<{ entry?: string }>().entry);
  const { locale } = useOnboardingPreferences();
  const copy = publicAccessOnly ? { ...authCopy[locale], ...publicAccessCopy[locale], unavailable:publicAccessCopy[locale].otpUnavailable } : authCopy[locale];
  const fonts = languageFonts(locale, Platform.OS === 'web');
  const { verification, setVerification, next, setNext, marketReady, openMarket } = useAuthDraft();
  const { dispatch } = useMarketJourney();
  const { pending, run } = useOperation<'verify' | 'resend'>();
  const [focused, setFocused] = useState(false);
  const verified = Boolean(next && verification);
  const confirmation={en:{title:'You’re all set',helper:'Opening your marketplace…'},ta:{title:'தயாராகிவிட்டது',helper:'உங்கள் சந்தை திறக்கப்படுகிறது…'},hi:{title:'सब तैयार है',helper:'आपका बाज़ार खुल रहा है…'}}[locale];
  const [otp, setOtp] = useState('');
  const [error, setError] = useState<Failure | null>(null);
  const [crossShown, setCrossShown] = useState(false);
  const hideCross = useCallback(() => setCrossShown(false), []);
  const [lockedUntil, setLockedUntil] = useState(0);
  const [now, setNow] = useState(Date.now);
  const input = useRef<TextInput>(null);
  const focusAfter = useRef(false);
  const autoVerify = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const generation = useRef(0);
  const openMarketRef = useRef(openMarket);
  openMarketRef.current = openMarket;
  const phoneRoute = { pathname: '/auth/mobile' as const, params: { entry } };

  useFocusEffect(useCallback(() => {
    setOtp('');
    setError(null);
    setLockedUntil(0);
    setNow(Date.now());
    return () => { clearTimeout(autoVerify.current); focusAfter.current = false; generation.current += 1; };
  }, []));
  useEffect(() => {
    if (!verification) return;
    const tick = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(tick);
  }, [verification]);
  useEffect(() => {
    if (!pending && focusAfter.current) {
      focusAfter.current = false;
      input.current?.focus();
    }
  }, [pending]);

  useEffect(() => {
    if (!verified || !authEnabled) return;
    // Backend sends the next step. Phone verification lets both signup and sign-in
    // browse; the registration voucher separately requires both post-login checks.
    const timeout = setTimeout(() => { openMarketRef.current(); }, 1000);
    return () => clearTimeout(timeout);
  }, [verified]);

  const seconds = Math.max(0, Math.ceil((Math.max(verification?.challenge.resendAtMs ?? 0, lockedUntil) - now) / 1000));
  const verifyLocked = lockedUntil > now;
  function change() {
    clearTimeout(autoVerify.current);
    if (verified) return;
    generation.current += 1;
    Keyboard.dismiss();
    setOtp('');
    setError(null);
    setVerification(null);
    setNext(null);
    router.dismissTo(phoneRoute);
  }
  function verify(code = otp) {
    clearTimeout(autoVerify.current);
    if (!verification || !completeOtp(code) || pending || verified || error === 'expired' || verifyLocked || !authEnabled) return;
    const current = generation.current;
    void run('verify', async signal => {
      setError(null);
      try {
        const result = await authService.verifyCode(verification.challenge.id, code, signal, entry);
        if (signal.aborted || current !== generation.current) return;
        if (result.ok) {
          Keyboard.dismiss();
          setOtp('');
          // Clear any abandoned registration state before binding this authenticated journey.
          if (result.data.newlyRegistered) dispatch({ type: 'reset' });
          // Finishing both checks earns the free contact once, on sign-in as well as sign-up.
          if (reviewVariant(process.env.EXPO_PUBLIC_SWABHIMAAN_BENEFITS_FIXTURE) !== 'no-reward') {
            dispatch({ type: 'registrationRewardEligible' });
          }
          setNext(result.data.next);
        } else {
          switch (result.error.kind) {
            case 'invalidCode':
              setError('incorrect');
              setCrossShown(true);
              focusAfter.current = true;
              break;
            case 'expiredCode': setError('expired'); break;
            case 'rateLimited': setError('rateLimited'); setLockedUntil(result.error.retryAtMs); break;
            case 'network': setError('network'); break;
            default: setError('unavailable');
          }
        }
      } catch { if (!signal.aborted && current === generation.current) setError('network'); }
    });
  }
  function resend() {
    clearTimeout(autoVerify.current);
    if (!verification || pending || verified || seconds > 0 || !authEnabled) return;
    const current = generation.current;
    void run('resend', async signal => {
      try {
        const result = await authService.resendCode(verification.challenge.id, signal);
        if (signal.aborted || current !== generation.current) return;
        if (result.ok) {
          setVerification({ ...verification, challenge: result.data });
          setLockedUntil(0);
          setNow(Date.now());
          setError(null);
          setOtp('');
        } else if (result.error.kind === 'rateLimited') {
          setLockedUntil(result.error.retryAtMs);
          setError('rateLimited');
        } else setError(result.error.kind === 'network' ? 'network' : 'unavailable');
      } catch { if (!signal.aborted && current === generation.current) setError('network'); }
    });
  }
  const resendLabel = pending === 'resend' ? copy.resending : seconds > 0 ?
    copy.resendIn.replace('{seconds}', String(seconds)) : copy.resend;
  const resendAction = verification && !verified
    ? <TextAction label={resendLabel} font={fonts.strong} onPress={resend}
        countdown={seconds > 0 && pending !== 'resend'} loading={pending==='resend'} disabled={!authEnabled || seconds > 0 || !!pending} />
    : undefined;
  if (marketReady) {
    const fixture = reviewVariant(process.env.EXPO_PUBLIC_SWABHIMAAN_BENEFITS_FIXTURE);
    return <Redirect href={{pathname:'/market',params:fixture ? {benefits:fixture} : {}}} />;
  }
  return (
    <AuthLayout locale={locale} title={verified?confirmation.title:copy.otpTitle} helper={verified?{en:'Your number is verified.',ta:'உங்கள் எண் சரிபார்க்கப்பட்டது.',hi:'आपका नंबर सत्यापित है।'}[locale]:publicAccessOnly ? copy.otpHelp : previewAuth ? copy.previewOtpHelp : liveAuth ? copy.whatsappHelp : copy.otpHelp} backLabel={copy.backPhone} onBack={change}
      inputFocused={focused} pending={pending==='verify'} feedbackId={error ? "otp-code-error" : undefined} verified={verified} resendAction={resendAction} footer={!verified ? <OnboardingFooter>
        <PrimaryButton freshTone label={pending === 'verify' ? copy.verifying : copy.verify} loading={pending === 'verify'}
          accessibilityLanguage={locale} labelFontFamily={locale === 'en' ? undefined : fonts.strong}
          onPress={() => verify()}
          disabled={!authEnabled || !verification || !completeOtp(otp) || !!pending || error === 'expired' || verifyLocked} />
      </OnboardingFooter> : undefined}>
      {verification ? verified ? (
        <View testID="otp-success" style={styles.verifiedCard}>
          <VerifyStatus testID="otp-success-tick" state="success" size={120} />
          <Text testID="otp-verified-status" accessibilityRole="text" accessibilityLiveRegion="polite"
            style={[styles.verifiedTitle, { fontFamily: fonts.strong }]}>{copy.verified}</Text>
          <View style={styles.verifiedMeta}>
            <Text nativeID="otp-destination" testID="otp-destination" style={[styles.verifiedNumber, { fontFamily: fonts.strong }]}>{maskPhone(verification.phone)}</Text>
          </View>
          <Text style={[styles.verifiedHint, { fontFamily: fonts.regular }]}>{confirmation.helper}</Text>
        </View>
      ) : <>
        <View style={styles.meta}>
          <Text nativeID="otp-destination" testID="otp-destination" style={styles.number}>{maskPhone(verification.phone)}</Text>
          <TextAction label={copy.change} font={fonts.strong} onPress={change} disabled={!!pending} />
        </View>
        <CodeSlots ref={input} fieldId="otp-code" label={copy.code} locale={locale} focused={focused}
          rejected={error === 'incorrect' && !crossShown} verified={false}
          verifiedLabel={copy.verified}
          error={error ? copy[error] : otp.length > 6 ? copy.invalidLength : undefined} value={otp} editable={!pending}
          inputMode="numeric" keyboardType="number-pad"
          {...(publicAccessOnly ? {autoComplete:'off' as const} : Platform.OS === 'ios' ? { textContentType: 'oneTimeCode' as const } :
            { autoComplete: Platform.OS === 'android' ? 'sms-otp' as const : 'one-time-code' as const })}
          onChangeText={value => {
            clearTimeout(autoVerify.current);
            setOtp(value);
            setCrossShown(false);
            if (error !== 'expired') setError(null);
            // Give users a moment to correct the last digit before spending an attempt.
            if (enteredWholeCode(otp, value)) autoVerify.current = setTimeout(() => verify(value), 600);
          }}
          onFocus={() => setFocused(true)} onBlur={() => setFocused(false)} onSubmitEditing={() => verify()} />
        <VerifyOverlay state={pending === 'verify' ? 'checking' : crossShown ? 'error' : null}
          label={pending === 'verify' ? copy.verifying : undefined} fontFamily={fonts.strong} language={locale} onErrorShown={hideCross} />
      </> : <TextAction label={copy.backPhone} font={fonts.strong} onPress={change} />}
    </AuthLayout>
  );
}

function TextAction({ label, font, onPress, disabled = false, countdown = false, loading = false }: { label: string; font: string; onPress: () => void; disabled?: boolean; countdown?: boolean; loading?: boolean }) {
  const styles = useThemedStyles(createStyles);

  const [keyboardFocus, setKeyboardFocus] = useState(false);
  if (countdown) return <View style={styles.action}>
    <Text accessibilityRole="timer" style={[styles.actionText, { fontFamily: font }, styles.disabled]}>{label}</Text>
  </View>;
  return <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled, busy:loading }} disabled={disabled} onPress={onPress}
    onFocus={event => {
      const target = event.target as unknown as HTMLElement;
      setKeyboardFocus(Platform.OS !== 'web' || !!target?.matches?.(':focus-visible'));
    }} onBlur={() => setKeyboardFocus(false)}
    style={[styles.action, !disabled && keyboardFocus && styles.focus]}>
    {loading && <LoadingMotion />}
    <Text style={[styles.actionText, { fontFamily: font }, disabled && styles.disabled]}>{label}</Text>
  </Pressable>;
}
const createStyles = (colors: ThemeColors) => {
  const fresh = freshOf(colors);
  return StyleSheet.create({
  meta: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    flexWrap: 'wrap',
    columnGap: space.xs,
    backgroundColor: fresh.limeSoft,
    borderWidth: 1,
    borderColor: fresh.edge,
    borderRadius: radius.control,
    paddingHorizontal: space.md,
    paddingVertical: 0,
    minHeight: 48,
  },
  verifiedCard: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: space.md,
    paddingHorizontal: space.sm,
    gap: space.sm,
  },
  verifiedTitle: {
    ...type.headline,
    fontSize: 22,
    lineHeight: 28,
    color: fresh.forest,
    textAlign: 'center',
  },
  verifiedMeta: {
    backgroundColor: fresh.limeSoft,
    borderWidth: 1,
    borderColor: fresh.edge,
    borderRadius: radius.pill,
    paddingHorizontal: space.base,
    paddingVertical: 6,
    minHeight: 36,
    justifyContent: 'center',
    alignItems: 'center',
  },
  verifiedNumber: {
    ...type.caption,
    fontSize: 14,
    lineHeight: 20,
    color: fresh.ink,
    fontVariant: ['tabular-nums'],
  },
  verifiedHint: {
    ...type.caption,
    fontSize: 14,
    lineHeight: 20,
    color: fresh.muted,
    textAlign: 'center',
    marginTop: 2,
  },
  number: { ...type.caption, fontSize: 14, lineHeight: 20, color: colors.text },
  action: { minHeight: 48, alignSelf: 'flex-start', flexDirection:'row', alignItems:'center', gap:space.xs, justifyContent: 'center', paddingHorizontal: space.xs, borderRadius: radius.control, outlineWidth: 0, outlineColor: 'transparent', outlineStyle: 'solid' },
  actionText: { ...type.caption, color: fresh.forest, textDecorationLine: 'underline' },
  disabled: { color: colors.secondary, textDecorationLine: 'none' },
  focus: { outlineColor: colors.focus, outlineWidth: 2, outlineStyle: 'solid', outlineOffset: 2 },
});
};
