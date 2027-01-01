import { type ThemeColors, radius, space } from '../../src/ui/tokens';
import { ThemedText as Text, useTextStyle, useThemedStyles } from '../../src/ui/theme';
import { useMarketJourney } from '../../src/market/state';
import { reviewVariant } from '../../src/profile/benefits';
import { Redirect, useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Keyboard, Platform, Pressable, StyleSheet, TextInput, View } from 'react-native';
import { AuthLayout } from '../../src/auth/AuthLayout';
import { CodeSlots } from '../../src/auth/CodeSlots';
import { authCopy, publicAccessCopy } from '../../src/auth/copy';
import { completeOtp, enteredWholeCode, maskPhone } from '../../src/auth/format';
import { authService, previewAuth, publicAccessOnly } from '../../src/auth/service';
import { entryFrom, useAuthDraft } from '../../src/auth/state';
import { useOperation } from '../../src/auth/useOperation';
import { type Locale } from '../../src/onboarding/copy';
import { useOnboardingPreferences } from '../../src/onboarding/preferences';
import { OnboardingFooter } from '../../src/ui/OnboardingFooter';
import { PrimaryButton } from '../../src/ui/PrimaryButton';
import { LoadingMotion } from '../../src/ui/LoadingMotion';
import { VerifyOverlay, VerifyStatus } from '../../src/ui/VerifyStatus';

type Failure = 'incorrect' | 'expired' | 'network' | 'rateLimited' | 'unavailable';

export default function OtpRoute() {
  const styles = useThemedStyles(createStyles);
  const textStyle = useTextStyle();
  const router = useRouter();
  const entry = entryFrom(useLocalSearchParams<{ entry?: string }>().entry);
  const { locale, activeMode } = useOnboardingPreferences();
  const copy = publicAccessOnly ? { ...authCopy[locale], ...publicAccessCopy[locale], unavailable:publicAccessCopy[locale].otpUnavailable } : authCopy[locale];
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
  const generation = useRef(0);
  const openMarketRef = useRef(openMarket);
  openMarketRef.current = openMarket;
  const phoneRoute = { pathname: '/auth/mobile' as const, params: { entry } };

  useFocusEffect(useCallback(() => {
    setOtp('');
    setError(null);
    setLockedUntil(0);
    setNow(Date.now());
    return () => { focusAfter.current = false; generation.current += 1; };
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
    if (!verified || !previewAuth) return;
    // Backend sends the next step. Phone verification lets both signup and sign-in
    // browse; the registration voucher separately requires both post-login checks.
    const timeout = setTimeout(() => { openMarketRef.current(); }, 1000);
    return () => clearTimeout(timeout);
  }, [verified]);

  const seconds = Math.max(0, Math.ceil((Math.max(verification?.challenge.resendAtMs ?? 0, lockedUntil) - now) / 1000));
  const verifyLocked = lockedUntil > now;
  function change() {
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
    if (!verification || !completeOtp(code) || pending || verified || error === 'expired' || verifyLocked || !previewAuth) return;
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
    if (!verification || pending || verified || seconds > 0 || !previewAuth) return;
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
    ? <TextAction label={resendLabel} locale={locale} onPress={resend}
        countdown={seconds > 0 && pending !== 'resend'} loading={pending==='resend'} disabled={seconds > 0 || !!pending} />
    : undefined;
  if (marketReady) {
    if (activeMode === 'grower') return <Redirect href="/grower" />;
    const fixture = reviewVariant(process.env.EXPO_PUBLIC_SWABHIMAAN_BENEFITS_FIXTURE);
    return <Redirect href={{pathname:'/market',params:fixture ? {benefits:fixture} : {}}} />;
  }
  return (
    <AuthLayout locale={locale} title={verified?confirmation.title:copy.otpTitle} helper={verified?{en:'Your number is verified.',ta:'உங்கள் எண் சரிபார்க்கப்பட்டது.',hi:'आपका नंबर सत्यापित है।'}[locale]:publicAccessOnly ? copy.otpHelp : previewAuth ? copy.previewOtpHelp : copy.otpHelp} backLabel={copy.backPhone} onBack={change}
      inputFocused={focused} pending={pending==='verify'} feedbackId={error ? "otp-code-error" : undefined} verified={verified} resendAction={resendAction} footer={!verified ? <OnboardingFooter>
        <PrimaryButton freshTone label={pending === 'verify' ? copy.verifying : copy.verify} loading={pending === 'verify'}
          accessibilityLanguage={locale}
          onPress={() => verify()}
          disabled={!verification || !completeOtp(otp) || !!pending || error === 'expired' || verifyLocked} />
      </OnboardingFooter> : undefined}>
      {verification ? verified ? (
        <View testID="otp-success" style={styles.verifiedCard}>
          <VerifyStatus testID="otp-success-tick" state="success" size={120} />
          <Text testID="otp-verified-status" accessibilityRole="text" accessibilityLiveRegion="polite"
            style={[styles.verifiedTitle, textStyle('title', locale)]}>{copy.verified}</Text>
          <View style={styles.verifiedMeta}>
            <Text nativeID="otp-destination" testID="otp-destination" style={[styles.verifiedNumber, textStyle('bodySmall', locale, 'medium')]}>{maskPhone(verification.phone)}</Text>
          </View>
          <Text style={[styles.verifiedHint, textStyle('bodySmall', locale)]}>{confirmation.helper}</Text>
        </View>
      ) : <>
        <View style={styles.meta}>
          <Text nativeID="otp-destination" testID="otp-destination" numberOfLines={1} style={[styles.number, textStyle('bodySmall', locale, 'medium')]}>{maskPhone(verification.phone)}</Text>
          <TextAction label={copy.change} locale={locale} onPress={change} disabled={!!pending} />
        </View>
        <CodeSlots ref={input} fieldId="otp-code" label={copy.code} locale={locale} focused={focused}
          rejected={error === 'incorrect' && !crossShown} verified={false}
          verifiedLabel={copy.verified}
          error={error ? copy[error] : otp.length > 6 ? copy.invalidLength : undefined} value={otp} editable={!pending}
          inputMode="numeric" keyboardType="number-pad"
          {...(publicAccessOnly ? {autoComplete:'off' as const} : Platform.OS === 'ios' ? { textContentType: 'oneTimeCode' as const } :
            { autoComplete: Platform.OS === 'android' ? 'sms-otp' as const : 'one-time-code' as const })}
          onChangeText={value => { setOtp(value); setCrossShown(false); if (error !== 'expired') setError(null);
            if (enteredWholeCode(otp, value)) verify(value); }}
          onFocus={() => setFocused(true)} onBlur={() => setFocused(false)} onSubmitEditing={() => verify()} />
        <VerifyOverlay state={pending === 'verify' ? 'checking' : crossShown ? 'error' : null}
          label={pending === 'verify' ? copy.verifying : undefined} fontFamily={textStyle('label', locale, 'strong').fontFamily as string} language={locale} onErrorShown={hideCross} />
      </> : <TextAction label={copy.backPhone} locale={locale} onPress={change} />}
    </AuthLayout>
  );
}

function TextAction({ label, locale, onPress, disabled = false, countdown = false, loading = false }: { label: string; locale: Locale; onPress: () => void; disabled?: boolean; countdown?: boolean; loading?: boolean }) {
  const styles = useThemedStyles(createStyles);
  const textStyle = useTextStyle();
  const [keyboardFocus, setKeyboardFocus] = useState(false);
  // Links use the same small size as every other note on the step, in the language's own font.
  const font = textStyle('bodySmall', locale, 'medium');
  if (countdown) return <View style={styles.action}>
    <Text accessibilityRole="timer" style={[styles.actionText, font, styles.disabled]}>{label}</Text>
  </View>;
  return <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled, busy:loading }} disabled={disabled} onPress={onPress}
    onFocus={event => {
      const target = event.target as unknown as HTMLElement;
      setKeyboardFocus(Platform.OS !== 'web' || !!target?.matches?.(':focus-visible'));
    }} onBlur={() => setKeyboardFocus(false)}
    style={[styles.action, !disabled && keyboardFocus && styles.focus]}>
    {loading && <LoadingMotion />}
    <Text style={[styles.actionText, font, disabled && styles.disabled]}>{label}</Text>
  </Pressable>;
}
const createStyles = (colors: ThemeColors) => StyleSheet.create({
  meta: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    flexWrap: 'nowrap',
    columnGap: space.sm,
    backgroundColor: colors.primarySoft,
    borderWidth: 1,
    borderColor: colors.border,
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
    color: colors.primary,
    textAlign: 'center',
  },
  verifiedMeta: {
    backgroundColor: colors.primarySoft,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.pill,
    paddingHorizontal: space.base,
    paddingVertical: 6,
    minHeight: 36,
    justifyContent: 'center',
    alignItems: 'center',
  },
  verifiedNumber: {
    color: colors.text,
    fontVariant: ['tabular-nums'],
  },
  verifiedHint: {
    color: colors.secondary,
    textAlign: 'center',
    marginTop: 2,
  },
  // The masked number stays on one line; a long link label may wrap inside its own space instead.
  number: { color: colors.text, flexShrink: 0 },
  action: { minHeight: 48, alignSelf: 'flex-start', flexShrink: 1, flexDirection:'row', alignItems:'center', gap:space.xs, justifyContent: 'center', paddingHorizontal: space.xs, borderRadius: radius.control, outlineWidth: 0, outlineColor: 'transparent', outlineStyle: 'solid' },
  actionText: { color: colors.primary, textDecorationLine: 'underline' },
  disabled: { color: colors.secondary, textDecorationLine: 'none' },
  focus: { outlineColor: colors.focus, outlineWidth: 2, outlineStyle: 'solid', outlineOffset: 2 },
});
