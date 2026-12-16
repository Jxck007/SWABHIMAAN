import { createContext, type PropsWithChildren, useContext, useState } from 'react';
import type { Challenge, PhoneAuthService } from './contract';

export type Entry = 'trade' | 'signin';
type Verification = { phone: string; challenge: Challenge };
export type NextStep = Extract<Awaited<ReturnType<PhoneAuthService['verifyCode']>>, { ok: true }>['data']['next'];
const Context = createContext<{
  raw: string; setRaw: (raw: string) => void;
  verification: Verification | null; setVerification: (value: Verification | null) => void;
  next: NextStep | null; setNext: (next: NextStep | null) => void;
  marketReady: boolean; openMarket: () => void; phoneHint: string; signOut: () => void;
} | null>(null);

export function AuthDraftProvider({ children }: PropsWithChildren) {
  const [raw, setRaw] = useState('');
  const [phoneHint,setPhoneHint]=useState('');
  const [verification, setVerification] = useState<Verification | null>(null);
  const [next, setStep] = useState<NextStep | null>(null);
  const [marketReady, setMarketReady] = useState(false);
  const setNext = (step: NextStep | null) => { setStep(step); if (!step) setMarketReady(false); };
  const openMarket = () => { setPhoneHint(verification?.phone.slice(-4) ?? ''); setRaw(''); setVerification(null); setMarketReady(true); };
  const signOut = () => { setRaw(''); setPhoneHint(''); setVerification(null); setNext(null); };
  return <Context.Provider value={{ raw, setRaw, verification, setVerification, next, setNext, marketReady, openMarket, phoneHint, signOut }}>{children}</Context.Provider>;
}

export function useAuthDraft() {
  const value = useContext(Context);
  if (!value) throw new Error('Missing auth draft provider');
  return value;
}

export function entryFrom(value?: string | string[]): Entry {
  return value === 'trade' ? 'trade' : 'signin';
}
