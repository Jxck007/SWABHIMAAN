import { useState } from 'react';
import { tradeDialogue } from '../onboarding/dialogueCopy';
import { tradingOptions } from '../onboarding/choice-options';
import { ChoiceGroup } from '../onboarding/ChoiceGroup';
import { onboardingCopy } from '../onboarding/copy';
import { OnboardingStep } from '../onboarding/OnboardingStep';
import { useOnboardingPreferences } from '../onboarding/preferences';

export function TradingPreferenceScreen({ onBack, onContinue }: { onBack: () => void; onContinue: () => void }) {
  const { locale, role, setRole, roleChosen } = useOnboardingPreferences();
  const [revision, setRevision] = useState(0);
  const changed = revision > 0;
  const copy = onboardingCopy[locale];
  const options=tradingOptions(locale);
  return (
    <OnboardingStep locale={locale} title={copy.trading} dialogue={changed ? tradeDialogue[locale][role] : copy.tradingGuide} completed={1} event={changed ? 'choiceCommit' : 'tradeIntroMount'}
      revision={revision} backLabel={copy.backLanguage} onBack={onBack} onContinue={onContinue} disabled={!roleChosen}>
      <ChoiceGroup freshTone label={copy.trading} options={options} selected={roleChosen ? role : null} onSelect={choice => { if (!roleChosen || choice !== role) { setRole(choice); setRevision(n => n + 1); } }} />
    </OnboardingStep>
  );
}
