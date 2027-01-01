import { type ThemeColors } from '../../src/ui/tokens';
import { ThemedText as Text, useTextStyle, useThemedStyles } from '../../src/ui/theme';
import { Redirect, useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useLayoutEffect, useRef, useState } from 'react';
import { Keyboard, Platform, StyleSheet, TextInput } from 'react-native';
import { AuthLayout } from '../../src/auth/AuthLayout';
import { FormField } from '../../src/auth/FormField';
import { authCopy, publicAccessCopy } from '../../src/auth/copy';
import { displayNationalPhone, editPhoneField, normalizePhone, PHONE_PREFIX } from '../../src/auth/format';
import { authService, previewAuth, publicAccessOnly } from '../../src/auth/service';
import { entryFrom, useAuthDraft } from '../../src/auth/state';
import { useOperation } from '../../src/auth/useOperation';
import { onboardingCopy } from '../../src/onboarding/copy';
import { useOnboardingPreferences } from '../../src/onboarding/preferences';
import { OnboardingFooter } from '../../src/ui/OnboardingFooter';
import { PrimaryButton } from '../../src/ui/PrimaryButton';

export default function MobileAuthRoute() {
  const styles = useThemedStyles(createStyles);
  const textStyle = useTextStyle();
  const router = useRouter();
  const entry = entryFrom(useLocalSearchParams<{ entry?: string }>().entry);
  const { locale, activeMode } = useOnboardingPreferences();
  const { raw, setRaw, setVerification, setNext, marketReady } = useAuthDraft();
  const { pending, run } = useOperation<'send'>();
  const copy = publicAccessOnly ? { ...authCopy[locale], ...publicAccessCopy[locale] } : authCopy[locale];
  const [focused, setFocused] = useState(false);
  const [touched, setTouched] = useState(false);
  const [failure, setFailure] = useState<'network' | 'rateLimited' | 'unavailable' | null>(null);
  const phone = normalizePhone(raw);
  const input = useRef<TextInput>(null);
  const selection = useRef<{start:number;end:number}>(undefined);
  const pendingSelection = useRef<{start:number;end:number}>(undefined);
  const [editRevision, setEditRevision] = useState(0);
  const display = displayNationalPhone(raw);
  useLayoutEffect(() => {
    const cursor = pendingSelection.current;
    if (!cursor) return;
    pendingSelection.current = undefined;
    selection.current = cursor;
    if (Platform.OS === 'web') {
      (input.current as unknown as HTMLInputElement | null)?.setSelectionRange(cursor.start, cursor.end);
    } else input.current?.setNativeProps({selection:cursor});
  }, [raw, editRevision]);
  const error = touched && !phone ? copy.invalidPhone : failure ? copy[failure] : undefined;
  useFocusEffect(useCallback(() => {
    setTouched(false);
    setFailure(null);
    setFocused(false);
  }, []));

  function back() {
    Keyboard.dismiss();
    setVerification(null);
    router.dismissTo(entry === 'trade' ? '/onboarding/trading-preference' : '/');
  }
  function submit() {
    setTouched(true);
    if (!phone || pending || !previewAuth) return;
    void run('send', async signal => {
      setFailure(null);
      try {
        const result = await authService.requestCode(phone, signal);
        if (signal.aborted) return;
        if (result.ok) {
          setVerification({ phone, challenge: result.data });
          setNext(null);
          Keyboard.dismiss();
          router.navigate({ pathname: '/auth/otp', params: { entry } });
        } else setFailure(result.error.kind === 'rateLimited' ? 'rateLimited' :
          result.error.kind === 'network' ? 'network' : 'unavailable');
      } catch { if (!signal.aborted) setFailure('network'); }
    });
  }
  if (marketReady) return <Redirect href={activeMode === 'grower' ? '/grower' : '/market'} />;
  return (
    <AuthLayout locale={locale} title={copy.phoneTitle} helper={publicAccessOnly ? copy.phoneHelp : previewAuth ? copy.previewPhoneHelp : copy.phoneHelp}
      backLabel={entry === 'trade' ? copy.backTrade : onboardingCopy[locale].backWelcome}
      onBack={back} inputFocused={focused} pending={!!pending} footer={
        <OnboardingFooter>
          <PrimaryButton freshTone label={pending ? copy.sending : copy.send} loading={!!pending} accessibilityLanguage={locale}
            onPress={submit} disabled={!phone || !!pending || !previewAuth} />
        </OnboardingFooter>
      }>
      <FormField ref={input} fieldId="phone-number" locale={locale} focused={focused} label={copy.phone}
        error={error} help={copy.phoneNote} accessibilityHint={copy.country} prefix={PHONE_PREFIX}
        keyboardType={publicAccessOnly ? "number-pad" : "phone-pad"} inputMode={publicAccessOnly ? "numeric" : "tel"} autoComplete={publicAccessOnly ? "off" : "tel-national"} returnKeyType="go"
        value={display} editable={!pending}
        onSelectionChange={event => { selection.current = event.nativeEvent.selection; }}
        onKeyPress={() => {
          if (Platform.OS !== 'web') return;
          const node = input.current as unknown as HTMLInputElement | null;
          if (node && node.selectionStart !== null && node.selectionEnd !== null)
            selection.current = { start:node.selectionStart,end:node.selectionEnd };
        }}
        onChangeText={value => {
          // Web reports its post-edit caret in the underlying input; native uses
          // the prior selection and the pure edit inference when needed.
          const webCaret = Platform.OS === 'web' ? (input.current as unknown as HTMLInputElement | null)?.selectionStart ?? undefined : undefined;
          const edit = editPhoneField(display, value, selection.current, webCaret);
          setRaw(edit.value);
          pendingSelection.current = edit.selection;
          setEditRevision(n => n + 1);
          setFailure(null);
        }}
        onFocus={() => setFocused(true)} onBlur={() => { setFocused(false); if (raw.trim()) setTouched(true); }}
        onSubmitEditing={submit} />
      {/* Say up front that offers need business verification, so it is not a surprise at the first offer. */}
      <Text testID="offer-verification-note" style={[styles.notice, textStyle('bodySmall', locale)]}>{copy.offerNote}</Text>
      {!publicAccessOnly && previewAuth && <Text testID="sample-access-note" style={[styles.notice, textStyle('bodySmall', locale)]}>{copy.preview}</Text>}
      {!previewAuth && <Text style={[styles.notice, textStyle('bodySmall', locale)]}>{copy.unavailable}</Text>}
    </AuthLayout>
  );
}
const createStyles = (colors: ThemeColors) => StyleSheet.create({ notice: { color: colors.secondary } });
