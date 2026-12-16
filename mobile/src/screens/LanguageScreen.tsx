import { useState } from 'react';
import { languageDialogue } from '../onboarding/dialogueCopy';
import { languageOptions } from '../onboarding/choice-options';
import { ChoiceGroup } from '../onboarding/ChoiceGroup';
import { onboardingCopy } from '../onboarding/copy';
import { OnboardingStep } from '../onboarding/OnboardingStep';
import { useOnboardingPreferences } from '../onboarding/preferences';

export function LanguageScreen({ onBack, onContinue }: { onBack: () => void; onContinue: () => void }) {
  const { locale, setLocale } = useOnboardingPreferences();
  const [revision, setRevision] = useState(0);
  const changed = revision > 0;
  const copy = onboardingCopy[locale];
  return (
    <OnboardingStep locale={locale} title={copy.language} dialogue={languageDialogue[locale][changed ? 'selected' : 'initial']} completed={0} event={changed ? 'choiceCommit' : 'languageSpeak'}
      revision={revision} backLabel={copy.backWelcome} onBack={onBack} onContinue={onContinue}>
      <ChoiceGroup label={copy.language} options={languageOptions} selected={locale} onSelect={choice => { if (choice !== locale) { setLocale(choice); setRevision(n => n + 1); } }} />
    </OnboardingStep>
  );
}
