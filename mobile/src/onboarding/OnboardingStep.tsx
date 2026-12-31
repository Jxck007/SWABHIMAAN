import type { PropsWithChildren, ReactNode } from 'react';
import type { MascotEvent } from '../brand/mascot-types';
import { OnboardingFooter } from '../ui/OnboardingFooter';
import { PrimaryButton } from '../ui/PrimaryButton';
import { languageFonts, onboardingCopy, type Locale } from './copy';
import { OnboardingShell } from './OnboardingShell';

export function OnboardingStep({ children, locale, title, dialogue, backLabel, onBack, onContinue, completed, event, revision, disabled, hero }: PropsWithChildren<{
  locale: Locale; title: string; dialogue: string; backLabel: string; completed: number; event?: MascotEvent; revision?: number;
  onBack: () => void; onContinue: () => void; disabled?: boolean; hero?: ReactNode;
}>) {
  return <OnboardingShell locale={locale} title={title} dialogue={dialogue} event={event} revision={revision} completed={completed} hero={hero}
    backLabel={backLabel} onBack={onBack} footer={<OnboardingFooter>
      <PrimaryButton freshTone accessibilityLanguage={locale} labelFontFamily={locale === 'en' ? undefined : languageFonts(locale).strong}
        label={onboardingCopy[locale].continue} onPress={onContinue} disabled={disabled} />
    </OnboardingFooter>}>
    {children}
  </OnboardingShell>;
}
