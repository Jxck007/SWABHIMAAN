import type { Locale } from '../onboarding/copy';

const en = {
  or: 'OR', attach: 'Upload Aadhaar document', uploadHelp: 'Attach the sample document to try this step.', remove: 'Remove', attached: 'Document attached',
  input: 'Sample Aadhaar number', invalidNumber: 'Enter 12 fictional digits starting with zero. Do not use a real ID.',
  submit: 'Check sample', verified: 'Sample check complete',
};

export const identityCopy: Record<Locale, typeof en> = {
  en,
  ta: { or: 'அல்லது', attach: 'ஆதார் ஆவணத்தைப் பதிவேற்று', uploadHelp: 'இந்தப் படியை முயற்சிக்க மாதிரி ஆவணத்தை இணைக்கவும்.', remove: 'நீக்கு', attached: 'ஆவணம் இணைக்கப்பட்டது',
    input: 'மாதிரி ஆதார் எண்', invalidNumber: 'இந்த முன்னோட்டத்திற்கு 12 மாதிரி இலக்கங்களை உள்ளிடவும். உண்மையான எண்ணைப் பயன்படுத்த வேண்டாம்.',
    submit: 'மாதிரியைச் சரிபார்', verified: 'மாதிரி சரிபார்ப்பு முடிந்தது' },
  hi: { or: 'या', attach: 'आधार दस्तावेज़ अपलोड करें', uploadHelp: 'इस चरण को आज़माने के लिए नमूना दस्तावेज़ जोड़ें।', remove: 'हटाएँ', attached: 'दस्तावेज़ जुड़ गया',
    input: 'नमूना आधार नंबर', invalidNumber: 'पूर्वावलोकन के लिए 12 काल्पनिक अंक डालें। असली नंबर न डालें।',
    submit: 'नमूना जाँचें', verified: 'नमूने की जाँच पूरी हुई' },
};
