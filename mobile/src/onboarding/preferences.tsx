import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, type PropsWithChildren, useContext, useEffect, useRef, useState } from 'react';
import { languages, roles, type Locale, type TradingRole } from './copy';

export const preferencesKey = 'swabhimaan.onboarding.preferences.v1';
type Preferences = { locale: Locale; role: TradingRole };
const defaults: Preferences = { locale: 'en', role: 'buyer' };

function decode(value: string | null): Preferences {
  try {
    const parsed = JSON.parse(value ?? 'null') as Partial<Preferences> | null;
    return {
      locale: languages.some(option => option.id === parsed?.locale) ? parsed!.locale! : defaults.locale,
      role: roles.some(role => role === parsed?.role) ? parsed!.role! : defaults.role,
    };
  } catch { return defaults; }
}

const Context = createContext<(Preferences & {
  setLocale: (locale: Locale) => void; setRole: (role: TradingRole) => void; roleChosen: boolean;
}) | null>(null);

export function OnboardingPreferences({ children }: PropsWithChildren) {
  const [preferences, setPreferences] = useState(defaults);
  const [roleChosen, setRoleChosen] = useState(false);
  const draft = useRef(defaults);
  const touched = useRef({ locale: false, role: false });
  const loaded = useRef(false);
  const pending = useRef(Promise.resolve());
  function persist(next: Preferences) {
    pending.current = pending.current.then(() => AsyncStorage.setItem(preferencesKey, JSON.stringify(next))).catch(() => {});
  }
  useEffect(() => {
    let live = true;
    void AsyncStorage.getItem(preferencesKey).catch(() => null).then(value => {
      if (!live) return;
      const saved = decode(value);
      const next = {
        locale: touched.current.locale ? draft.current.locale : saved.locale,
        role: touched.current.role ? draft.current.role : saved.role,
      };
      draft.current = next;
      loaded.current = true;
      setPreferences(next);
      if (touched.current.locale || touched.current.role) persist(next);
    });
    return () => { live = false; };
  }, []);
  return (
    <Context.Provider value={{
      ...preferences, roleChosen,
      setLocale(locale) {
        touched.current.locale = true;
        draft.current = { ...draft.current, locale };
        setPreferences(draft.current);
        if (loaded.current) persist(draft.current);
      },
      setRole(role) {
        setRoleChosen(true);
        touched.current.role = true;
        draft.current = { ...draft.current, role };
        setPreferences(draft.current);
        if (loaded.current) persist(draft.current);
      },
    }}>{children}</Context.Provider>
  );
}

export function useOnboardingPreferences() {
  const value = useContext(Context);
  if (!value) throw new Error('Missing onboarding preferences provider');
  return value;
}
