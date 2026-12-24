import type { Locale } from '../onboarding/copy';

const en = { title:'Aadhaar verification', review:'Sample identity check',
  explanation:'Sample check only. Do not enter or upload real identity details.',
  unavailable:'Identity verification is not connected. No identity has been verified.',
  failed:'The sample check was not confirmed. Try again.',
  verify:'Verify sample identity', checking:'Checking…', later:'Not now', completed:'Sample identity checked',
  pending:'Identity not verified', open:'Verify identity', businessSample:'Sample business check complete', businessReview:'Use fictional details. No real business verification occurs.' };
export const identityReviewCopy: Record<Locale, typeof en> = {
  en,
  ta: { title:'ஆதார் சரிபார்ப்பு', review:'மாதிரி அடையாளச் சரிபார்ப்பு',
    explanation:'மாதிரி சரிபார்ப்பு மட்டுமே. உண்மையான அடையாள விவரங்களை உள்ளிடவோ பதிவேற்றவோ வேண்டாம்.',
    unavailable:'அடையாளச் சரிபார்ப்பு இணைக்கப்படவில்லை. எந்த அடையாளமும் சரிபார்க்கப்படவில்லை.',
    failed:'மாதிரி சரிபார்ப்பு உறுதியாகவில்லை. மீண்டும் முயலவும்.', verify:'மாதிரி அடையாளத்தைச் சரிபார்', checking:'சரிபார்க்கப்படுகிறது…',
    later:'இப்போது வேண்டாம்', completed:'மாதிரி அடையாளம் சரிபார்க்கப்பட்டது', pending:'அடையாளம் சரிபார்க்கப்படவில்லை', open:'அடையாளத்தைச் சரிபார்', businessSample:'மாதிரி வணிகச் சரிபார்ப்பு முடிந்தது',
    businessReview:'கற்பனை விவரங்களைப் பயன்படுத்தவும். உண்மையான வணிகச் சரிபார்ப்பு செய்யப்படாது.' },
  hi: { title:'आधार सत्यापन', review:'नमूना पहचान जाँच',
    explanation:'केवल नमूना जाँच। असली पहचान विवरण दर्ज या अपलोड न करें।',
    unavailable:'पहचान सत्यापन जुड़ा नहीं है। किसी पहचान की पुष्टि नहीं हुई है.',
    failed:'नमूना जाँच की पुष्टि नहीं हुई। फिर कोशिश करें।', verify:'नमूना पहचान जाँचें', checking:'जाँच जारी है…',
    later:'अभी नहीं', completed:'नमूना पहचान जाँची गई', pending:'पहचान सत्यापित नहीं', open:'पहचान सत्यापित करें', businessSample:'नमूना व्यवसाय जाँच पूरी',
    businessReview:'काल्पनिक विवरण भरें। वास्तविक व्यवसाय सत्यापन नहीं होता।' },
};
