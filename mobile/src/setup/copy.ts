import type { Locale } from '../onboarding/copy';

const en = {
  progress: 'Verification progress', businessTitle: 'Business details', yourName: 'Full name',
  role: 'Trading preference', required: 'Enter your full name.',
  identityTitle: 'Verify your identity', checking: 'Verifying…',
  backBusiness: 'Back to business details', backMarket: 'Back to marketplace',
};

export const setupCopy: Record<Locale, typeof en> = {
  en,
  ta: { progress: 'சரிபார்ப்பு நிலை', businessTitle: 'வணிக விவரங்கள்', yourName: 'முழுப் பெயர்',
    role: 'வர்த்தக விருப்பம்', required: 'உங்கள் முழுப் பெயரை உள்ளிடவும்.', identityTitle: 'அடையாளச் சரிபார்ப்பு',
    checking: 'சரிபார்க்கப்படுகிறது…', backBusiness: 'வணிக விவரங்களுக்குத் திரும்பு', backMarket: 'சந்தைக்குத் திரும்பு' },
  hi: { progress: 'सत्यापन की प्रगति', businessTitle: 'व्यवसाय की जानकारी', yourName: 'पूरा नाम',
    role: 'व्यापार की पसंद', required: 'अपना पूरा नाम डालें।', identityTitle: 'पहचान की पुष्टि',
    checking: 'सत्यापन हो रहा है…', backBusiness: 'व्यवसाय की जानकारी पर लौटें', backMarket: 'बाज़ार पर लौटें' },
};
