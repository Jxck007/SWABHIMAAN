import { Redirect, useRouter } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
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
import { colors, radius, size, space, type } from '../../src/ui/tokens';
import { aadhaarCopy } from '../../src/setup/aadhaar-copy';
import { AadhaarNumber, numberError } from '../../src/setup/AadhaarNumber';
import { AadhaarPhotos } from '../../src/setup/AadhaarPhotos';
import { localDigits } from '../../src/auth/format';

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
  const [photos, setPhotos] = useState(0);
  const [error, setError] = useState<keyof typeof t>();
  const [seconds, setSeconds] = useState(0);
  const [focused, setFocused] = useState(false);
  const { keyboardOpen, webHeight } = useKeyboardViewport(focused);
  const input = useRef<TextInput>(null);
  const otp = summary !== null;
  const ready = otp ? value.length === 6 : !!photos || !numberError(value);
  const resendLabel = seconds ? t.again + ' 0:' + String(seconds).padStart(2, '0') : t.resend;
  const regular = { fontFamily: fonts.regular };
  const strong = { fontFamily: fonts.strong };
  const buttonProps = { labelFontFamily: fonts.strong, accessibilityLanguage: locale };

  useEffect(() => {
    if (!seconds) return;
    const timer = setTimeout(() => setSeconds(seconds - 1), 1000);
    return () => clearTimeout(timer);
  }, [seconds]);

  if (!previewAuth || !marketReady) return <Redirect href="/" />;
  if (journey.aadhaarIdentityConfirmed) return <Redirect href={home} />;

  function reset(next: string | null) {
    setValue('');
    setPhotos(0);
    setSummary(next);
    setError(undefined);
    setResult(null);
    setSeconds(next ? 30 : 0);
  }

  function submit() {
    if (pending || !ready) return;
    setError(undefined);
    if (!otp) return reset(photos ? t.selected : 'XXXX XXXX ' + value.slice(-4));
    const correct = value === '246810';
    setValue('');
    if (!correct) {
      setError('wrong');
      input.current?.focus();
      return;
    }
    if (!identityReviewEnabled) return close();
    void run('verify', async signal => {
      try {
        const status = await identityVerification.verify(signal);
        if (signal.aborted) return;
        if (status !== 'confirmed') return setResult(status);
        dispatch({ type: 'aadhaarIdentityVerification', confirmed: true });
        close();
      } catch { if (!signal.aborted) setResult('unavailable'); }
    });
  }

  // Native compact mode scrolls to the end. Keep the number above the upload area in view.
  return <OnboardingLayout dockFooter webHeight={webHeight} revealEnd={photos}
    compactKeyboard={keyboardOpen && (otp || Platform.OS === 'web')}
    headerChrome={<OnboardingHeader locale={locale} backLabel={setup.backMarket} onBack={close}/> }
    footer={<OnboardingFooter>
      <PrimaryButton {...buttonProps} testID="verify-sample-identity" disabled={!!pending || !ready}
        label={pending ? copy.checking : otp ? t.verify : t.next} onPress={submit}/>
    </OnboardingFooter>}>
    <View testID="aadhaar-verification" style={[styles.form, keyboardOpen && styles.compact]}>
      <Text accessibilityRole="header" style={[styles.title, strong]}>{copy.title}</Text>
      {!otp ? <>
        <AadhaarNumber locale={locale} value={value} onChange={setValue} focused={focused}
          onFocusChange={setFocused} onSubmit={submit}/>
        <AadhaarPhotos locale={locale} onCount={setPhotos}/>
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
          <Text style={[styles.label, strong]}>{t.otp}</Text>
          <Text style={[styles.note, regular]} accessibilityLiveRegion="polite">{t.hint}</Text>
          <TextInput ref={input} autoFocus inputMode="numeric" keyboardType="number-pad"
            autoComplete="off" textContentType="none" importantForAutofill="no" autoCorrect={false} returnKeyType="done"
            accessibilityLabel={t.otp} accessibilityLanguage={locale} accessibilityHint={t.hint}
            testID="aadhaar-otp" value={value}
            editable={!pending} onChangeText={raw => {
              setValue(localDigits(raw).replace(/\D/g, '').slice(0, 6));
              setError(undefined);
              setResult(null);
            }} onSubmitEditing={submit} submitBehavior="submit"
            onFocus={() => setFocused(true)} onBlur={() => setFocused(false)}
            style={[styles.input, focused && styles.focus, !!error && styles.invalid]}/>
          {(error || result) && <Text accessibilityRole="alert" accessibilityLiveRegion="assertive"
            style={[styles.error, regular]}>{error ? t[error] : result === 'not-confirmed' ? copy.failed : copy.unavailable}</Text>}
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
  </OnboardingLayout>;
}

const styles = StyleSheet.create({
  form: { gap: space.lg, paddingTop: space.xl, paddingBottom: space.base },
  compact: { gap: space.base, paddingTop: space.sm },
  title: { ...type.headline, color: colors.text },
  group: { gap: space.sm },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  notice: { ...type.caption, color: colors.secondary, textAlign: 'center' },
  summary: { ...type.button, color: colors.text, flex: 1 },
  label: { ...type.button, color: colors.text },
  note: { ...type.body, color: colors.secondary },
  input: { ...type.body, fontSize: 20, letterSpacing: 1, color: colors.text, minHeight: size.action,
    paddingHorizontal: space.base, borderRadius: radius.control, borderWidth: 2,
    borderColor: colors.controlBorder, backgroundColor: colors.surface, outlineWidth: 0 },
  focus: { borderColor: colors.primary },
  invalid: { borderColor: colors.danger },
  error: { ...type.body, color: colors.danger },
  link: { minHeight: size.touch, minWidth: size.touch, justifyContent: 'center', alignSelf: 'flex-start' },
  action: { ...type.button, color: colors.primary, textDecorationLine: 'underline' },
});
