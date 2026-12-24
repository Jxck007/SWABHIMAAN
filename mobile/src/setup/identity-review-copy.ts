import type { Locale } from '../onboarding/copy';

const en = { title:'Aadhaar verification', review:'Review only · Test verification',
  explanation:'Use the sample check to review this flow. Do not enter or upload real identity details.',
  unavailable:'Identity verification is not connected. No identity has been verified.',
  failed:'The sample check was not confirmed. Try again.',
  verify:'Verify sample identity', checking:'Checking…', later:'Not now', completed:'Sample identity checked',
  pending:'Identity not verified', open:'Verify identity', businessSample:'Business verified · Sample only', businessReview:'Review only · Use fictional business and address details. This does not verify a real business.' };
export const identityReviewCopy: Record<Locale, typeof en> = {
  en,
  ta: { title:'ஆதார் சரிபார்ப்பு', review:'முன்னோட்டம் மட்டும் · மாதிரி சரிபார்ப்பு',
    explanation:'இந்தப் படியை மாதிரி மூலம் சோதிக்கவும். உண்மையான அடையாள விவரங்களை உள்ளிடவோ பதிவேற்றவோ வேண்டாம்.',
    unavailable:'அடையாளச் சரிபார்ப்பு இணைக்கப்படவில்லை. எந்த அடையாளமும் சரிபார்க்கப்படவில்லை.',
    failed:'மாதிரி சரிபார்ப்பு உறுதியாகவில்லை. மீண்டும் முயலவும்.', verify:'மாதிரி அடையாளத்தைச் சரிபார்', checking:'சரிபார்க்கப்படுகிறது…',
    later:'இப்போது வேண்டாம்', completed:'மாதிரி அடையாளம் சரிபார்க்கப்பட்டது', pending:'அடையாளம் சரிபார்க்கப்படவில்லை', open:'அடையாளத்தைச் சரிபார்', businessSample:'வணிகம் சரிபார்க்கப்பட்டது · மாதிரி மட்டும்',
    businessReview:'முன்னோட்டம் மட்டும் · கற்பனை வணிக மற்றும் முகவரி விவரங்களைப் பயன்படுத்தவும். இது உண்மையான வணிகத்தைச் சரிபார்க்காது.' },
  hi: { title:'आधार सत्यापन', review:'केवल पूर्वावलोकन · नमूना सत्यापन',
    explanation:'इस प्रक्रिया को देखने के लिए नमूना जाँच करें। असली पहचान विवरण दर्ज या अपलोड न करें।',
    unavailable:'पहचान सत्यापन जुड़ा नहीं है। किसी पहचान की पुष्टि नहीं हुई है.',
    failed:'नमूना जाँच की पुष्टि नहीं हुई। फिर कोशिश करें।', verify:'नमूना पहचान जाँचें', checking:'जाँच जारी है…',
    later:'अभी नहीं', completed:'नमूना पहचान जाँची गई', pending:'पहचान सत्यापित नहीं', open:'पहचान सत्यापित करें', businessSample:'व्यवसाय सत्यापित · केवल नमूना',
    businessReview:'केवल पूर्वावलोकन · काल्पनिक व्यवसाय और पते का विवरण इस्तेमाल करें। यह वास्तविक व्यवसाय सत्यापन नहीं है।' },
};
