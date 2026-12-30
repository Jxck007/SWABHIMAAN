import { Redirect, useRouter } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Keyboard, Platform, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { previewAuth } from '../../src/auth/service';
import { useAuthDraft } from '../../src/auth/state';
import { useOperation } from '../../src/auth/useOperation';
import { useMarketJourney } from '../../src/market/state';
import { languageFonts } from '../../src/onboarding/copy';
import { useOnboardingPreferences } from '../../src/onboarding/preferences';
import { identityReviewCopy } from '../../src/setup/identity-review-copy';
import { identityReviewEnabled, identityVerification, type IdentityResult } from '../../src/setup/identity-verification';
import { useKeyboardViewport } from '../../src/auth/useKeyboardViewport';
import { OnboardingHeader } from '../../src/onboarding/OnboardingHeader';
import { OnboardingLayout } from '../../src/ui/OnboardingLayout';
import { setupCopy } from '../../src/setup/copy';
import { OnboardingFooter } from '../../src/ui/OnboardingFooter';
import { PrimaryButton } from '../../src/ui/PrimaryButton';
import { colors, size, space, type } from '../../src/ui/tokens';
import { aadhaarCopy } from '../../src/setup/aadhaar-copy';
import { AadhaarNumber, numberError } from '../../src/setup/AadhaarNumber';
import { AadhaarPhotos } from '../../src/setup/AadhaarPhotos';
import { CodeSlots } from '../../src/auth/CodeSlots';
import { enteredWholeCode } from '../../src/auth/format';
import { verifyHold, VerifyOverlay, type VerifyState } from '../../src/ui/VerifyStatus';

export default function AadhaarVerificationRoute() {
  const { marketReady } = useAuthDraft();
  const { locale, activeMode } = useOnboardingPreferences();
  const { journey, dispatch } = useMarketJourney();
  const router = useRouter();
  const { pending, run } = useOperation<'verify'>();
  const [result, setResult] = useState<IdentityResult | null>(null);
  const copy = identityReviewCopy[locale], setup = setupCopy[locale], fonts = languageFonts(locale, Platform.OS === 'web');
  const home = activeMode === 'grower' ? '/grower' : '/market';
  const close = () => router.dismissTo(home);
  const t = aadhaarCopy[locale];
  const [summary, setSummary] = useState<string | null>(null);
  const [value, setValue] = useState('');
  const [hasPhoto, setHasPhoto] = useState(false);
  const [error, setError] = useState<keyof typeof t>();
  const [seconds, setSeconds] = useState(0);
  const [focused, setFocused] = useState(false);
  const { keyboardOpen, webHeight } = useKeyboardViewport(focused);
  const input = useRef<TextInput>(null);
  const [answer, setAnswer] = useState<Exclude<VerifyState, 'checking'> | null>(null);
  const hideAnswer = useCallback(() => setAnswer(null), []);
  const leave = useRef(() => {});
  leave.current = close;
  const otp = summary !== null;
  const ready = otp ? /^\d{6}$/.test(value) : hasPhoto || !numberError(value);
  const resendLabel = seconds ? t.again + ' 0:' + String(seconds).padStart(2, '0') : t.resend;
  const regular = { fontFamily: fonts.regular };
  const strong = { fontFamily: fonts.strong };
  const buttonProps = { labelFontFamily: fonts.strong, accessibilityLanguage: locale };

  useEffect(() => {
    if (!seconds) return;
    const timer = setTimeout(() => setSeconds(seconds - 1), 1000);
    return () => clearTimeout(timer);
  }, [seconds]);

  // The result is already saved here; the check only stays long enough to be seen.
  useEffect(() => {
    if (answer !== 'success') return;
    const timer = setTimeout(() => leave.current(), verifyHold.success);
    return () => clearTimeout(timer);
  }, [answer]);

  if (!previewAuth || !marketReady) return <Redirect href="/" />;
  if (journey.aadhaarIdentityConfirmed && answer !== 'success') return <Redirect href={home} />;

  function reset(next: string | null) {
    setValue('');
    setHasPhoto(false);
    setSummary(next);
    setError(undefined);
    setResult(null);
    setSeconds(next ? 30 : 0);
  }

  function submit(code = value) {
    if (pending || answer === 'success' || (otp ? !/^\d{6}$/.test(code) : !ready)) return;
    setAnswer(null);
    setError(undefined);
    if (!otp) return reset(hasPhoto ? t.selected : 'XXXX XXXX ' + value.slice(-4));
    const correct = code === '246810';
    setValue('');
    if (!correct) {
      setError('wrong');
      setAnswer('error');
      input.current?.focus();
      return;
    }
    if (!identityReviewEnabled) return close();
    void run('verify', async signal => {
      try {
        const status = await identityVerification.verify(signal);
        if (signal.aborted) return;
        if (status !== 'confirmed') {
          setAnswer('error');
          return setResult(status);
        }
        Keyboard.dismiss();
        setAnswer('success');
        dispatch({ type: 'aadhaarIdentityVerification', confirmed: true });
      } catch { if (!signal.aborted) { setAnswer('error'); setResult('unavailable'); } }
    });
  }

  // Native compact mode scrolls to the end. Keep the number above the upload area in view.
  return <View style={styles.screen}><OnboardingLayout dockFooter webHeight={webHeight} revealEnd={hasPhoto ? 1 : 0}
    compactKeyboard={keyboardOpen && (otp || Platform.OS === 'web')}
    headerChrome={<OnboardingHeader locale={locale} backLabel={setup.backMarket} onBack={close}/> }
    footer={<OnboardingFooter>
      <PrimaryButton {...buttonProps} testID="verify-sample-identity" disabled={!!pending || !ready || answer === 'success'} loading={!!pending}
        label={pending ? copy.checking : otp ? t.verify : t.next} onPress={() => submit()}/>
    </OnboardingFooter>}>
    <View testID="aadhaar-verification" style={[styles.form, keyboardOpen && styles.compact]}>
      <Text accessibilityRole="header" style={[styles.title, strong]}>{copy.title}</Text>
      {!otp ? <>
        <AadhaarNumber locale={locale} value={value} onChange={setValue} focused={focused}
          onFocusChange={setFocused} onSubmit={() => submit()}/>
        <AadhaarPhotos locale={locale} onSelected={setHasPhoto}/>
        <Text style={[styles.notice, regular]}>{t.notice}</Text>
      </> : <>
        <View style={styles.row}>
          <Text style={[styles.summary, strong]}>{summary}</Text>
          <Pressable accessibilityRole="button" accessibilityLabel={t.change} style={styles.link}
            disabled={!!pending} onPress={() => reset(null)}>
            <Text style={[styles.action, strong]}>{t.change}</Text>
          </Pressable>
        </View>
        <View style={styles.group}>
          <Text style={[styles.note, regular]} accessibilityLiveRegion="polite">{t.hint}</Text>
          <CodeSlots ref={input} fieldId="aadhaar-otp" label={t.otp} locale={locale}
            focused={focused} rejected={error === 'wrong' && answer !== 'error'} verifiedLabel={copy.completed}
            error={error ? t[error] : result === 'not-confirmed' ? copy.failed : result ? copy.unavailable : undefined}
            value={value} editable={!pending} autoFocus inputMode="numeric" keyboardType="number-pad"
            autoComplete="off" importantForAutofill="no" accessibilityHint={t.hint}
            onChangeText={code => {
              setValue(code);
              setError(undefined);
              setAnswer(null);
              setResult(null);
              if (enteredWholeCode(value, code)) submit(code);
            }}
            onFocus={() => setFocused(true)} onBlur={() => setFocused(false)} onSubmitEditing={() => submit()}/>
        </View>
        <Pressable style={styles.link} disabled={!!seconds || !!pending} accessibilityRole="button"
          accessibilityLabel={resendLabel}
          onPress={() => { reset(summary); input.current?.focus(); }}>
          <Text style={seconds ? [styles.note, regular] : [styles.action, strong]}>
            {resendLabel}
          </Text>
        </Pressable>
      </>}
    </View>
  </OnboardingLayout>
    <VerifyOverlay state={pending ? 'checking' : answer} size={144} fullScreen fontFamily={fonts.strong} language={locale} onErrorShown={hideAnswer}
      label={pending ? copy.checking : answer === 'success' ? copy.completed : undefined}/>
  </View>;
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  form: { gap: space.lg, paddingTop: space.xl, paddingBottom: space.base },
  compact: { gap: space.base, paddingTop: space.sm },
  title: { ...type.headline, color: colors.text },
  group: { gap: space.sm },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  notice: { ...type.caption, color: colors.secondary, textAlign: 'center' },
  summary: { ...type.button, color: colors.text, flex: 1 },
  note: { ...type.body, color: colors.secondary },
  link: { minHeight: size.touch, minWidth: size.touch, justifyContent: 'center', alignSelf: 'flex-start' },
  action: { ...type.button, color: colors.primary, textDecorationLine: 'underline' },
});
