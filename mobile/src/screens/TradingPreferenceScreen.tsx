import { useState } from 'react';
import { anchoredMascot } from '../onboarding/anchoredMascot';
import { tradeDialogue } from '../onboarding/dialogueCopy';
import { tradingOptions } from '../onboarding/choice-options';
import { ChoiceGroup } from '../onboarding/ChoiceGroup';
import { onboardingCopy } from '../onboarding/copy';
import { useFreshScene } from '../onboarding/FreshSceneHost';
import { OnboardingStep } from '../onboarding/OnboardingStep';
import { useOnboardingPreferences } from '../onboarding/preferences';
import { RoleMascotStage } from '../onboarding/RoleMascotStage';

export function TradingPreferenceScreen({ onBack, onContinue }: { onBack: () => void; onContinue: () => void }) {
  const { locale, role, setRole, roleChosen } = useOnboardingPreferences();
  const [revision, setRevision] = useState(0);
  const stage = useFreshScene().height;
  const changed = revision > 0;
  const copy = onboardingCopy[locale];
  const options=tradingOptions(locale);
  // The mascot waits for a tap; the list already shows the saved or default choice, so Continue works at once.
  const selectedRole = roleChosen ? role : null;
  const event = changed ? 'choiceCommit' : 'tradeIntroMount';
  return (
    <OnboardingStep
      locale={locale}
      title={copy.trading}
      dialogue={changed ? tradeDialogue[locale][role] : copy.tradingGuide}
      completed={1}
      event={event}
      revision={revision}
      backLabel={copy.backLanguage}
      onBack={onBack}
      onContinue={() => { if (!roleChosen) setRole(role); onContinue(); }}
      hero={
        <RoleMascotStage
          size={Math.floor(stage * 0.74)}
          role={selectedRole}
          source={anchoredMascot}
          event={event}
          eventRevision={revision}
        />
      }
    >
      <ChoiceGroup freshTone label={copy.trading} options={options} selected={role} onSelect={choice => { if (!roleChosen || choice !== role) { setRole(choice); setRevision(n => n + 1); } }} />
    </OnboardingStep>
  );
}
