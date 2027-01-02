import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, type PropsWithChildren, useContext, useEffect, useRef, useState } from 'react';
import { languages, roles, type Locale, type TradingRole } from './copy';

import { resolveTradingMode, type TradingMode } from './trading-mode';

export const preferencesKey = 'swabhimaan.onboarding.preferences.v1';
type Preferences = { locale: Locale; role: TradingRole; activeMode: TradingMode };
const defaults: Preferences = { locale: 'en', role: 'grower', activeMode: 'grower' };

function decode(value: string | null): Preferences {
  try {
    const parsed = JSON.parse(value ?? 'null') as Partial<Preferences> | null;
    const role = roles.some(role => role === parsed?.role) ? parsed!.role! : defaults.role;
    return {
      locale: languages.some(option => option.id === parsed?.locale) ? parsed!.locale! : defaults.locale,
      role,
      activeMode: resolveTradingMode(role, parsed?.activeMode),
    };
  } catch { return defaults; }
}

const Context = createContext<(Preferences & {
  setLocale: (locale: Locale) => void; setRole: (role: TradingRole) => void; setActiveMode: (mode: TradingMode) => void; roleChosen: boolean; preferencesReady: boolean;
}) | null>(null);

export function OnboardingPreferences({ children }: PropsWithChildren) {
  const [preferences, setPreferences] = useState(defaults);
  const [roleChosen, setRoleChosen] = useState(false);
  const [preferencesReady, setPreferencesReady] = useState(false);
  const draft = useRef(defaults);
  const touched = useRef({ locale: false, role: false, mode: false });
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
      const role = touched.current.role ? draft.current.role : saved.role;
      const next = {
        locale: touched.current.locale ? draft.current.locale : saved.locale,
        role,
        activeMode: resolveTradingMode(role, touched.current.role || touched.current.mode ? draft.current.activeMode : saved.activeMode),
      };
      draft.current = next;
      loaded.current = true;
      setPreferences(next);
      setPreferencesReady(true);
      if (touched.current.locale || touched.current.role || touched.current.mode) persist(next);
    });
    return () => { live = false; };
  }, []);
  useEffect(() => {
    if (typeof document !== 'undefined') {
      document.documentElement.lang = preferences.locale;
      if(!document.title.trim()) document.title='SWABHIMAAN';
    }
  }, [preferences.locale]);
  return (
    <Context.Provider value={{
      ...preferences, roleChosen, preferencesReady,
      setLocale(locale) {
        touched.current.locale = true;
        draft.current = { ...draft.current, locale };
        setPreferences(draft.current);
        if (loaded.current) persist(draft.current);
      },
      setRole(role) {
        setRoleChosen(true);
        touched.current.role = true;
        draft.current = { ...draft.current, role, activeMode: resolveTradingMode(role, role===draft.current.role ? draft.current.activeMode : 'grower') };
        setPreferences(draft.current);
        if (loaded.current) persist(draft.current);
      },
      setActiveMode(mode) {
        if (draft.current.role !== 'both' || draft.current.activeMode===mode) return;
        touched.current.mode = true;
        draft.current = { ...draft.current, activeMode: mode };
        setPreferences(draft.current);
        if (loaded.current) persist(draft.current);
      },
    }}>{children}</Context.Provider>
  );
}

/** The chosen language, or undefined outside the provider (tests, isolated previews). */
export function useOptionalLocale(): Locale | undefined {
  return useContext(Context)?.locale;
}

export function useOnboardingPreferences() {
  const value = useContext(Context);
  if (!value) throw new Error('Missing onboarding preferences provider');
  return value;
}
