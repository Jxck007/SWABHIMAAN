import { useMarketJourney } from '../../src/market/state';
import { reviewVariant } from '../../src/profile/benefits';
import { Redirect, useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Keyboard, Platform, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { AuthLayout } from '../../src/auth/AuthLayout';
import { CodeSlots, OTP_SYMBOL_MS } from '../../src/auth/CodeSlots';
import { authCopy } from '../../src/auth/copy';
import { completeOtp, editOtp, maskPhone } from '../../src/auth/format';
import { authService, previewAuth } from '../../src/auth/service';
import { entryFrom, useAuthDraft } from '../../src/auth/state';
import { useOperation } from '../../src/auth/useOperation';
import { languageFonts } from '../../src/onboarding/copy';
import { useOnboardingPreferences } from '../../src/onboarding/preferences';
import { OnboardingFooter } from '../../src/ui/OnboardingFooter';
import { PrimaryButton } from '../../src/ui/PrimaryButton';
import { colors, radius, space, type } from '../../src/ui/tokens';

type Failure = 'incorrect' | 'expired' | 'network' | 'rateLimited' | 'unavailable';

export default function OtpRoute() {
  const router = useRouter();
  const entry = entryFrom(useLocalSearchParams<{ entry?: string }>().entry);
  const { locale, role } = useOnboardingPreferences();
  const copy = authCopy[locale];
  const fonts = languageFonts(locale);
  const { verification, setVerification, next, setNext, marketReady, openMarket } = useAuthDraft();
  const { dispatch } = useMarketJourney();
  const { pending, run } = useOperation<'verify' | 'resend'>();
  const [focused, setFocused] = useState(false);
  const verified = Boolean(next && verification);
  const [rejectionFeedback, setRejectionFeedback] = useState<'symbol' | 'message' | null>(null);
  const [otp, setOtp] = useState('');
  const [error, setError] = useState<Failure | null>(null);
  const [lockedUntil, setLockedUntil] = useState(0);
  const [now, setNow] = useState(Date.now);
  const input = useRef<TextInput>(null);
  const selected = useRef<{ start: number; end: number }>(undefined);
  const focusAfter = useRef(false);
  const generation = useRef(0);
  const openMarketRef = useRef(openMarket);
  openMarketRef.current = openMarket;
  const phoneRoute = { pathname: '/auth/mobile' as const, params: { entry } };

  useFocusEffect(useCallback(() => {
    setOtp('');
    setRejectionFeedback(null);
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
    const timeout = setTimeout(() => { openMarketRef.current(); }, OTP_SYMBOL_MS + 850);
    return () => clearTimeout(timeout);
  }, [verified]);

  const seconds = Math.max(0, Math.ceil((Math.max(verification?.challenge.resendAtMs ?? 0, lockedUntil) - now) / 1000));
  const verifyLocked = lockedUntil > now;
  function change() {
    if (verified) return;
    generation.current += 1;
    Keyboard.dismiss();
    setOtp('');
    setRejectionFeedback(null);
    setError(null);
    setVerification(null);
    setNext(null);
    router.dismissTo(phoneRoute);
  }
  function verify() {
    if (!verification || !completeOtp(otp) || pending || verified || error === 'expired' || verifyLocked || !previewAuth) return;
    const current = generation.current;
    void run('verify', async signal => {
      setError(null);
      try {
        const result = await authService.verifyCode(verification.challenge.id, otp, signal, entry);
        if (signal.aborted || current !== generation.current) return;
        if (result.ok) {
          Keyboard.dismiss();
          setOtp('');
          // Clear any abandoned registration state before binding this authenticated journey.
          dispatch({ type: 'reset' });
          if (result.data.newlyRegistered && reviewVariant(process.env.EXPO_PUBLIC_SWABHIMAAN_BENEFITS_FIXTURE) !== 'no-reward') {
            dispatch({ type: 'registrationRewardEligible' });
          }
          setNext(result.data.next);
        } else {
          switch (result.error.kind) {
            case 'invalidCode':
              setRejectionFeedback('symbol');
              await holdRejection(signal, OTP_SYMBOL_MS);
              if (signal.aborted || current !== generation.current) return;
              setRejectionFeedback('message');
              await holdRejection(signal, 850);
              if (signal.aborted || current !== generation.current) return;
              setRejectionFeedback(null);
              setError('incorrect');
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
    ? <TextAction label={resendLabel} font={fonts.strong} onPress={resend}
        countdown={seconds > 0 && pending !== 'resend'} disabled={seconds > 0 || !!pending} />
    : undefined;
  if (marketReady) {
    if (role === 'grower') return <Redirect href="/grower" />;
    const fixture = reviewVariant(process.env.EXPO_PUBLIC_SWABHIMAAN_BENEFITS_FIXTURE);
    return <Redirect href={{pathname:'/market',params:fixture ? {benefits:fixture} : {}}} />;
  }
  return (
    <AuthLayout locale={locale} title={copy.otpTitle} helper={copy.otpHelp} backLabel={copy.backPhone} onBack={change}
      inputFocused={focused} verified={verified} resendAction={resendAction} footer={!verified ? <OnboardingFooter>
        <PrimaryButton label={pending === 'verify' ? copy.verifying : copy.verify}
          accessibilityLanguage={locale} labelFontFamily={locale === 'en' ? undefined : fonts.strong}
          onPress={verify}
          disabled={!verification || !completeOtp(otp) || !!pending || error === 'expired' || verifyLocked} />
      </OnboardingFooter> : undefined}>
      {verification ? <>
        <View style={styles.meta}>
          <Text nativeID="otp-destination" testID="otp-destination" style={styles.number}>{maskPhone(verification.phone)}</Text>
          {!verified && <TextAction label={copy.change} font={fonts.strong} onPress={change} disabled={!!pending} />}
        </View>
        <CodeSlots ref={input} fieldId="otp-code" label={copy.code} locale={locale} focused={focused}
          rejected={error === 'incorrect'} rejectionFeedback={rejectionFeedback} verified={verified}
          verifiedLabel={copy.verified} retryLabel={copy.tryAgain}
          error={error ? copy[error] : undefined} value={otp} editable={!pending && !verified}
          inputMode="numeric" keyboardType="number-pad"
          {...(Platform.OS === 'ios' ? { textContentType: 'oneTimeCode' as const } :
            { autoComplete: Platform.OS === 'android' ? 'sms-otp' as const : 'one-time-code' as const })}
          onSelectionChange={event => { selected.current = event.nativeEvent.selection; }}
          onChangeText={value => { setOtp(previous => editOtp(previous, value, selected.current)); if (error !== 'expired') setError(null); }}
          onFocus={() => setFocused(true)} onBlur={() => setFocused(false)} onSubmitEditing={verify} />
      </> : <TextAction label={copy.backPhone} font={fonts.strong} onPress={change} />}
    </AuthLayout>
  );
}

function holdRejection(signal: AbortSignal, duration: number) {
  return new Promise<void>(resolve => {
    if (signal.aborted) { resolve(); return; }
    const finish = () => {
      clearTimeout(timer);
      signal.removeEventListener('abort', finish);
      resolve();
    };
    const timer = setTimeout(finish, duration);
    signal.addEventListener('abort', finish, { once: true });
  });
}

function TextAction({ label, font, onPress, disabled = false, countdown = false }: { label: string; font: string; onPress: () => void; disabled?: boolean; countdown?: boolean }) {
  const [keyboardFocus, setKeyboardFocus] = useState(false);
  if (countdown) return <View style={styles.action}>
    <Text accessibilityRole="timer" style={[styles.actionText, { fontFamily: font }, styles.disabled]}>{label}</Text>
  </View>;
  return <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled }} disabled={disabled} onPress={onPress}
    onFocus={event => {
      const target = event.target as unknown as HTMLElement;
      setKeyboardFocus(Platform.OS !== 'web' || !!target?.matches?.(':focus-visible'));
    }} onBlur={() => setKeyboardFocus(false)}
    style={[styles.action, !disabled && keyboardFocus && styles.focus]}>
    <Text style={[styles.actionText, { fontFamily: font }, disabled && styles.disabled]}>{label}</Text>
  </Pressable>;
}
const styles = StyleSheet.create({
  meta: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    flexWrap: 'wrap',
    columnGap: space.md,
    backgroundColor: '#e7f7ed',
    borderWidth: 1,
    borderColor: '#dcece2',
    borderRadius: radius.control,
    paddingHorizontal: space.md,
    paddingVertical: space.xs,
  },
  number: { ...type.body, color: '#111e18' },
  action: { minHeight: 44, alignSelf: 'flex-start', justifyContent: 'center', paddingHorizontal: space.xs, borderRadius: radius.control, outlineWidth: 0, outlineColor: 'transparent', outlineStyle: 'solid' },
  actionText: { ...type.caption, color: '#005b3f', textDecorationLine: 'underline' },
  disabled: { color: '#3e4943', textDecorationLine: 'none' },
  focus: { outlineColor: colors.focus, outlineWidth: 2, outlineStyle: 'solid', outlineOffset: 2 },
});
