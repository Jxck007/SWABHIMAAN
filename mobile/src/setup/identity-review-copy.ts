import type { Locale } from '../onboarding/copy';

const en = { title:'Aadhaar verification', review:'Identity check',
  explanation:'Identity verification is unavailable. Do not enter or upload real identity details.',
  unavailable:'Identity verification is not connected. No identity has been verified.',
  failed:'The local check was not completed. Try again.',
  verify:'Continue', checking:'Checking…', later:'Not now', completed:'Local check complete · identity not verified',
  pending:'Identity not verified', open:'Verify identity', businessSample:'Business details saved · not verified', businessReview:'Details stay on this device. Business verification is unavailable.' };
export const identityReviewCopy: Record<Locale, typeof en> = {
  en,
  ta: { title:'ஆதார் சரிபார்ப்பு', review:'அடையாளச் சரிபார்ப்பு',
    explanation:'அடையாளச் சரிபார்ப்பு கிடைக்கவில்லை. உண்மையான அடையாள விவரங்களை உள்ளிடவோ பதிவேற்றவோ வேண்டாம்.',
    unavailable:'அடையாளச் சரிபார்ப்பு இணைக்கப்படவில்லை. எந்த அடையாளமும் சரிபார்க்கப்படவில்லை.',
    failed:'சரிபார்ப்பு முடியவில்லை. மீண்டும் முயலவும்.', verify:'தொடரவும்', checking:'சரிபார்க்கப்படுகிறது…',
    later:'இப்போது வேண்டாம்', completed:'செயல்முறை முடிந்தது · அடையாளம் சரிபார்க்கப்படவில்லை', pending:'அடையாளம் சரிபார்க்கப்படவில்லை', open:'அடையாளத்தைச் சரிபார்', businessSample:'வணிக விவரங்கள் சேமிக்கப்பட்டன · சரிபார்க்கப்படவில்லை',
    businessReview:'விவரங்கள் இந்தச் சாதனத்தில் இருக்கும். வணிகச் சரிபார்ப்பு கிடைக்கவில்லை.' },
  hi: { title:'आधार सत्यापन', review:'पहचान जाँच',
    explanation:'पहचान सत्यापन उपलब्ध नहीं है। असली पहचान विवरण दर्ज या अपलोड न करें।',
    unavailable:'पहचान सत्यापन जुड़ा नहीं है। किसी पहचान की पुष्टि नहीं हुई है.',
    failed:'स्थानीय जाँच पूरी नहीं हुई। फिर कोशिश करें।', verify:'जारी रखें', checking:'जाँच जारी है…',
    later:'अभी नहीं', completed:'स्थानीय जाँच पूरी · पहचान सत्यापित नहीं', pending:'पहचान सत्यापित नहीं', open:'पहचान सत्यापित करें', businessSample:'व्यवसाय विवरण सहेजे गए · सत्यापित नहीं',
    businessReview:'विवरण इसी डिवाइस पर रहते हैं। व्यवसाय सत्यापन उपलब्ध नहीं है।' },
};
