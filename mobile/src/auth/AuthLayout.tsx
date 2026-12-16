import type { PropsWithChildren, ReactNode } from 'react';
import { View } from 'react-native';
import { useLocalSearchParams, usePathname } from 'expo-router';
import type { Locale } from '../onboarding/copy';
import { OnboardingShell } from '../onboarding/OnboardingShell';
import { useKeyboardViewport } from './useKeyboardViewport';
import { previewAuth } from './service';
import { entryFrom } from './state';

type Props = PropsWithChildren<{
  locale: Locale; title: string; helper: string; backLabel: string; onBack: () => void;
  inputFocused: boolean; footer: ReactNode; verified?: boolean; resendAction?: ReactNode;
}>;
export function AuthLayout({ children, locale, title, helper, backLabel, onBack, inputFocused, footer, verified = false, resendAction }: Props) {
  const { keyboardOpen, webHeight } = useKeyboardViewport(inputFocused);
  const { entry: rawEntry } = useLocalSearchParams<{ entry?: string }>();
  const entry = entryFrom(rawEntry);
  const isOtp = usePathname().endsWith('/otp');
  const completed = (entry === 'trade' ? 2 : 0) + Number(isOtp) + Number(isOtp && verified);
  const resend = resendAction ? <View testID="otp-resend-region">{resendAction}</View> : null;
  return <OnboardingShell auth locale={locale} title={title} dialogue={helper} event={isOtp ? 'otpArrival' : 'phoneGesture'}
    backLabel={backLabel} onBack={onBack} flow={entry === 'trade' ? 'onboarding' : 'returning'}
    completed={completed} webHeight={webHeight} compact={keyboardOpen} footer={keyboardOpen ? <>{resend}{footer}</> : footer} preview={previewAuth}>
    {children}
    {!keyboardOpen && resend}
  </OnboardingShell>;
}
