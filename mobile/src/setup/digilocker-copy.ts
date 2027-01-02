import type { Locale } from '../onboarding/copy';
import type { IdentityResult } from './identity-verification';

type Outcome = Exclude<IdentityResult, 'confirmed'>;
export type DigilockerCopy = {
  title: string; why: string; howTitle: string; how: readonly string[]; consentTitle: string; consent: string;
  verify: string; retry: string; check: string; help: string; helpNote: string; waiting: string; done: string;
  sandbox: string; sandboxNote: string; outcomes: Record<IdentityResult, string>; results: Record<Outcome, string>;
};

const en: DigilockerCopy = {
  title: 'Verify your identity', why: 'Buyers and growers need to know who they are trading with. One check covers your whole account.',
  howTitle: 'What happens', how: ['DigiLocker opens and you sign in there.', 'You choose whether to share your details.', 'Our server confirms the answer. Then you are back here.'],
  consentTitle: 'Your consent', consent: 'We ask only for your identity details from your Aadhaar record in DigiLocker. We never ask for your Aadhaar number or a photo of your card. Nothing is shared unless you allow it.',
  verify: 'Verify with DigiLocker', retry: 'Try again', check: 'Check status', help: 'Can’t use DigiLocker? Get help', helpNote: 'Ask support for another way to verify your identity.',
  waiting: 'Waiting for DigiLocker', done: 'Identity check complete',
  sandbox: 'Sandbox', sandboxNote: 'Test only. DigiLocker is not connected and nothing here verifies anyone. Choose the answer to simulate.',
  outcomes: { confirmed: 'Success', declined: 'Declined', interrupted: 'Interrupted', pending: 'Pending', 'not-confirmed': 'Failed', unavailable: 'Unavailable' },
  results: { declined: 'You did not give consent, so nothing was shared.', interrupted: 'The check stopped before it finished. Try again.', pending: 'DigiLocker is still checking. Come back in a while.', 'not-confirmed': 'We could not confirm your identity. Try again or get help.', unavailable: 'DigiLocker verification is unavailable right now. Try later or get help.' },
};
const ta: DigilockerCopy = {
  title: 'உங்கள் அடையாளத்தைச் சரிபார்க்கவும்', why: 'யாருடன் வர்த்தகம் செய்கிறோம் என்பதை வாங்குபவர்களும் விவசாயிகளும் அறிய வேண்டும். ஒரு சரிபார்ப்பு உங்கள் முழுக் கணக்குக்கும் போதும்.',
  howTitle: 'என்ன நடக்கும்', how: ['DigiLocker திறக்கும்; அங்கு உள்நுழையவும்.', 'விவரங்களைப் பகிர வேண்டுமா என்று நீங்கள் முடிவு செய்யுங்கள்.', 'எங்கள் சேவையகம் பதிலை உறுதிசெய்யும். பிறகு இங்கே திரும்புவீர்கள்.'],
  consentTitle: 'உங்கள் ஒப்புதல்', consent: 'DigiLocker-இல் உள்ள ஆதார் பதிவிலிருந்து அடையாள விவரங்களை மட்டுமே கேட்கிறோம். ஆதார் எண்ணையோ அட்டையின் புகைப்படத்தையோ கேட்கமாட்டோம். நீங்கள் அனுமதிக்காமல் எதுவும் பகிரப்படாது.',
  verify: 'DigiLocker மூலம் சரிபார்', retry: 'மீண்டும் முயலவும்', check: 'நிலையைப் பார்', help: 'DigiLocker பயன்படுத்த முடியவில்லையா? உதவி பெறுக', helpNote: 'அடையாளத்தைச் சரிபார்க்க வேறு வழியை ஆதரவுக் குழுவிடம் கேளுங்கள்.',
  waiting: 'DigiLocker-க்காகக் காத்திருக்கிறது', done: 'அடையாளச் சரிபார்ப்பு முடிந்தது',
  sandbox: 'சோதனை முறை', sandboxNote: 'சோதனைக்கு மட்டும். DigiLocker இணைக்கப்படவில்லை; இங்கு எதுவும் யாரையும் சரிபார்க்காது. உருவகப்படுத்த ஒரு பதிலைத் தேர்ந்தெடுக்கவும்.',
  outcomes: { confirmed: 'வெற்றி', declined: 'மறுப்பு', interrupted: 'தடைப்பட்டது', pending: 'நிலுவை', 'not-confirmed': 'தோல்வி', unavailable: 'கிடைக்கவில்லை' },
  results: { declined: 'நீங்கள் ஒப்புதல் அளிக்கவில்லை; எதுவும் பகிரப்படவில்லை.', interrupted: 'சரிபார்ப்பு முடியும் முன் நின்றுவிட்டது. மீண்டும் முயலவும்.', pending: 'DigiLocker இன்னும் சரிபார்க்கிறது. சிறிது நேரம் கழித்துப் பாருங்கள்.', 'not-confirmed': 'அடையாளத்தை உறுதிசெய்ய முடியவில்லை. மீண்டும் முயலவும் அல்லது உதவி பெறவும்.', unavailable: 'DigiLocker சரிபார்ப்பு இப்போது கிடைக்கவில்லை. பின்னர் முயலவும் அல்லது உதவி பெறவும்.' },
};
const hi: DigilockerCopy = {
  title: 'अपनी पहचान सत्यापित करें', why: 'खरीदारों और किसानों को पता होना चाहिए कि वे किससे व्यापार कर रहे हैं। एक जाँच पूरे खाते के लिए काफ़ी है।',
  howTitle: 'आगे क्या होगा', how: ['DigiLocker खुलेगा, वहाँ साइन इन करें।', 'आप तय करते हैं कि जानकारी साझा करनी है या नहीं।', 'हमारा सर्वर जवाब की पुष्टि करेगा। फिर आप यहाँ लौटेंगे।'],
  consentTitle: 'आपकी सहमति', consent: 'हम DigiLocker में मौजूद आपके आधार रिकॉर्ड से सिर्फ़ पहचान की जानकारी माँगते हैं। आधार नंबर या कार्ड की फ़ोटो कभी नहीं माँगते। आपकी अनुमति के बिना कुछ साझा नहीं होता।',
  verify: 'DigiLocker से सत्यापित करें', retry: 'फिर कोशिश करें', check: 'स्थिति देखें', help: 'DigiLocker इस्तेमाल नहीं कर सकते? मदद लें', helpNote: 'पहचान सत्यापित करने का दूसरा तरीका सहायता टीम से पूछें।',
  waiting: 'DigiLocker की प्रतीक्षा', done: 'पहचान जाँच पूरी हुई',
  sandbox: 'सैंडबॉक्स', sandboxNote: 'सिर्फ़ परीक्षण के लिए। DigiLocker जुड़ा नहीं है और यहाँ किसी का सत्यापन नहीं होता। आज़माने के लिए जवाब चुनें।',
  outcomes: { confirmed: 'सफल', declined: 'अस्वीकार', interrupted: 'बाधित', pending: 'लंबित', 'not-confirmed': 'असफल', unavailable: 'अनुपलब्ध' },
  results: { declined: 'आपने सहमति नहीं दी, इसलिए कुछ साझा नहीं हुआ।', interrupted: 'जाँच पूरी होने से पहले रुक गई। फिर कोशिश करें।', pending: 'DigiLocker अभी जाँच कर रहा है। थोड़ी देर बाद देखें।', 'not-confirmed': 'आपकी पहचान की पुष्टि नहीं हो सकी। फिर कोशिश करें या मदद लें।', unavailable: 'DigiLocker सत्यापन अभी उपलब्ध नहीं है। बाद में कोशिश करें या मदद लें।' },
};
export const digilockerCopy: Record<Locale, DigilockerCopy> = { en, ta, hi };
