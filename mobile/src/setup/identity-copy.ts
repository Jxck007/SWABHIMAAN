import type { Locale } from '../onboarding/copy';

const en = {
  or: 'OR', attach: 'Upload Aadhaar document', uploadHelp: 'Do not upload real identity documents.', remove: 'Remove', attached: 'Document attached',
  input: 'Aadhaar number', invalidNumber: 'Enter 12 fictional digits starting with zero. Do not use a real ID.',
  submit: 'Continue', verified: 'Local check complete · identity not verified',
};

export const identityCopy: Record<Locale, typeof en> = {
  en,
  ta: { or: 'அல்லது', attach: 'ஆதார் ஆவணத்தைப் பதிவேற்று', uploadHelp: 'உண்மையான அடையாள ஆவணங்களைப் பதிவேற்ற வேண்டாம்.', remove: 'நீக்கு', attached: 'ஆவணம் இணைக்கப்பட்டது',
    input: 'ஆதார் எண்', invalidNumber: 'பூஜ்ஜியத்தில் தொடங்கும் 12 இலக்கங்களை உள்ளிடவும். உண்மையான எண்ணைப் பயன்படுத்த வேண்டாம்.',
    submit: 'தொடரவும்', verified: 'செயல்முறை முடிந்தது · அடையாளம் சரிபார்க்கப்படவில்லை' },
  hi: { or: 'या', attach: 'आधार दस्तावेज़ अपलोड करें', uploadHelp: 'असली पहचान दस्तावेज़ अपलोड न करें।', remove: 'हटाएँ', attached: 'दस्तावेज़ जुड़ गया',
    input: 'आधार नंबर', invalidNumber: 'शून्य से शुरू होने वाले 12 अंक डालें। असली नंबर न डालें।',
    submit: 'जारी रखें', verified: 'स्थानीय जाँच पूरी · पहचान सत्यापित नहीं' },
};
