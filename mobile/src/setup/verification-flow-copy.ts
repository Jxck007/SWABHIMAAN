import type { Locale } from '../onboarding/copy';
import { sampleBusinessCheck } from './business-verification';
import { identityProviderConnected } from './identity-verification';

const en = {
  businessNext: { live: 'Business verified · Aadhaar next', sample: 'Business sample check done · Aadhaar next' },
  both: { live: 'Business and Aadhaar verified', sample: 'Both sample checks done · not verified' },
};
const all: Record<Locale, typeof en> = {
  en,
  ta: {
    businessNext: { live: 'வணிகம் சரிபார்க்கப்பட்டது · அடுத்து ஆதார்', sample: 'வணிக மாதிரிச் சரிபார்ப்பு முடிந்தது · அடுத்து ஆதார்' },
    both: { live: 'வணிகமும் ஆதாரும் சரிபார்க்கப்பட்டன', sample: 'இரண்டு மாதிரிச் சரிபார்ப்புகளும் முடிந்தன · உண்மையான சரிபார்ப்பு அல்ல' },
  },
  hi: {
    businessNext: { live: 'व्यवसाय सत्यापित · अब आधार', sample: 'व्यवसाय की नमूना जाँच पूरी · अब आधार' },
    both: { live: 'व्यवसाय और आधार सत्यापित', sample: 'दोनों नमूना जाँच पूरी · सत्यापित नहीं' },
  },
};

/** A sample check never reads as a real approval. */
export function verificationFlowCopy(locale: Locale) {
  const copy = all[locale];
  return {
    businessNext: copy.businessNext[sampleBusinessCheck ? 'sample' : 'live'],
    both: copy.both[sampleBusinessCheck || !identityProviderConnected ? 'sample' : 'live'],
  };
}
