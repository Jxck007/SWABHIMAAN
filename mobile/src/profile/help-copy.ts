import { contactCoins } from '../billing/domain';
import type { Locale } from '../onboarding/copy';

type Faq = { q: string; a: string };
type HelpCopy = {
  detailsTitle: string; detailsSummary: string; identityTile: string;
  helpGroup: string; legalGroup: string;
  faq: string; faqSummary: string; contact: string; contactSummary: string;
  terms: string; termsSummary: string; privacy: string; privacySummary: string;
  questions: Faq[];
  email: string; call: string; whatsapp: string; hours: string; noContact: string;
  lockLabel: string; lockToast: string; dismissToast: string; skipUnlock: string;
  upgradeTitle: string; renewTitle: string; upgradeLine: string; memberTitle: string; memberChip: string;
  aboutLegal: string; aboutLegalSummary: string;
};

const coins = String(contactCoins);

const en: HelpCopy = {
  identityTile: 'Aadhaar & number', detailsTitle: 'Business & Aadhaar', detailsSummary: 'Business details, Aadhaar and mobile number',
  helpGroup: 'Help & support', legalGroup: 'About & legal',
  faq: 'Help & FAQ', faqSummary: 'Answers to common questions',
  contact: 'Contact us', contactSummary: 'Reach the support team',
  terms: 'Terms of Service', termsSummary: 'Payments and seller contacts',
  privacy: 'Privacy', privacySummary: 'Photos, location and alerts',
  questions: [
    { q: 'How do I get verified?', a: 'Tap Verify on your Profile card. One check covers both your business details and Aadhaar.' },
    { q: 'What is the one-time voucher?', a: 'One free seller contact. It unlocks after your business and Aadhaar checks are done.' },
    { q: 'How do coins work?', a: `₹1 adds 1 coin. Each seller contact uses ${coins} coins.` },
    { q: 'What does membership include?', a: 'While your membership is active, you can unlock any number of seller contacts without spending coins.' },
    { q: 'How do I switch between buying and selling?', a: 'Tap Trading mode on your Profile card and choose Buyer, Grower or Both.' },
    { q: 'How do I change the app language?', a: 'Open Preferences, then Language, and pick the language you want.' },
    { q: 'Can I change my mobile number?', a: 'Changing your number requires an OTP on the new number.' },
  ],
  email: 'Email', call: 'Call', whatsapp: 'WhatsApp', hours: 'Support hours',
  noContact: 'Support contact details aren’t available in this version yet.',
  lockLabel: 'Voucher locked. Tap to see how to unlock it.',
  lockToast: 'Verify your business and Aadhaar to unlock this voucher.', dismissToast: 'Dismiss',
  skipUnlock: 'Voucher unlocked. Tap to skip the animation.', upgradeTitle: 'Upgrade to Monthly', renewTitle: 'Renew Monthly', upgradeLine: 'Unlimited seller contact unlocks', memberTitle: 'Monthly member', memberChip: 'Member', aboutLegal: 'About & legal', aboutLegalSummary: 'Terms, privacy, permissions, version',
};

const ta: HelpCopy = {
  identityTile: 'ஆதார் மற்றும் எண்', detailsTitle: 'வணிகம் மற்றும் ஆதார்', detailsSummary: 'வணிக விவரங்கள், ஆதார், கைப்பேசி எண்',
  helpGroup: 'உதவி மற்றும் தொடர்பு', legalGroup: 'பற்றி மற்றும் விதிமுறைகள்',
  faq: 'உதவி மற்றும் கேள்விகள்', faqSummary: 'பொதுவான கேள்விகளுக்குப் பதில்கள்',
  contact: 'எங்களைத் தொடர்புகொள்ள', contactSummary: 'உதவிக் குழுவை அணுகுங்கள்',
  terms: 'சேவை விதிமுறைகள்', termsSummary: 'கட்டணங்கள் மற்றும் விற்பனையாளர் தொடர்புகள்',
  privacy: 'தனியுரிமை', privacySummary: 'படங்கள், இருப்பிடம், அறிவிப்புகள்',
  questions: [
    { q: 'சரிபார்ப்பை எப்படி முடிப்பது?', a: 'சுயவிவர அட்டையில் உள்ள சரிபார் என்பதைத் தட்டவும். ஒரே சரிபார்ப்பில் வணிக விவரங்களும் ஆதாரும் அடங்கும்.' },
    { q: 'ஒருமுறை வவுச்சர் என்றால் என்ன?', a: 'ஒரு இலவச விற்பனையாளர் தொடர்பு. வணிகம் மற்றும் ஆதார் சரிபார்ப்பு முடிந்ததும் இது திறக்கும்.' },
    { q: 'நாணயங்கள் எப்படிச் செயல்படும்?', a: `₹1-க்கு 1 நாணயம் சேரும். ஒவ்வொரு விற்பனையாளர் தொடர்புக்கும் ${coins} நாணயங்கள் பயன்படும்.` },
    { q: 'உறுப்பினர் திட்டத்தில் என்ன அடங்கும்?', a: 'உறுப்பினர் திட்டம் செயலில் உள்ளபோது, காயின் செலவில்லாமல் எத்தனை விற்பனையாளர் தொடர்புகளையும் திறக்கலாம்.' },
    { q: 'வாங்குதல் மற்றும் விற்பனைக்கு இடையே எப்படி மாறுவது?', a: 'சுயவிவர அட்டையில் வர்த்தக முறையைத் தட்டி, வாங்குபவர், விவசாயி அல்லது இரண்டும் என்பதைத் தேர்ந்தெடுக்கவும்.' },
    { q: 'செயலியின் மொழியை எப்படி மாற்றுவது?', a: 'விருப்பங்களில் மொழியைத் திறந்து, வேண்டிய மொழியைத் தேர்ந்தெடுக்கவும்.' },
    { q: 'கைப்பேசி எண்ணை மாற்ற முடியுமா?', a: 'எண்ணை மாற்ற புதிய எண்ணுக்கு அனுப்பப்படும் OTP தேவை.' },
  ],
  email: 'மின்னஞ்சல்', call: 'அழைக்க', whatsapp: 'WhatsApp', hours: 'உதவி நேரம்',
  noContact: 'உதவிக் குழுவின் தொடர்பு விவரங்கள் இந்தப் பதிப்பில் இன்னும் இல்லை.',
  lockLabel: 'வவுச்சர் பூட்டியுள்ளது. திறக்கும் வழியைக் காணத் தட்டவும்.',
  lockToast: 'வவுச்சரைத் திறக்க வணிகம், ஆதாரைச் சரிபார்க்கவும்.', dismissToast: 'மூடு',
  skipUnlock: 'வவுச்சர் திறந்தது. அசைவைத் தவிர்க்கத் தட்டவும்.', upgradeTitle: 'மாதாந்திரத் திட்டம் பெறுக', renewTitle: 'மாதாந்திரத் திட்டத்தைப் புதுப்பி', upgradeLine: 'வரம்பற்ற விற்பனையாளர் தொடர்புத் திறப்புகள்', memberTitle: 'மாதாந்திர உறுப்பினர்', memberChip: 'உறுப்பினர்', aboutLegal: 'பற்றி மற்றும் விதிமுறைகள்', aboutLegalSummary: 'விதிமுறைகள், தனியுரிமை, அனுமதிகள், பதிப்பு',
};

const hi: HelpCopy = {
  identityTile: 'आधार और नंबर', detailsTitle: 'व्यवसाय और आधार', detailsSummary: 'व्यवसाय विवरण, आधार और मोबाइल नंबर',
  helpGroup: 'सहायता और संपर्क', legalGroup: 'जानकारी और नियम',
  faq: 'मदद और सवाल', faqSummary: 'आम सवालों के जवाब',
  contact: 'हमसे संपर्क करें', contactSummary: 'सहायता टीम से बात करें',
  terms: 'सेवा की शर्तें', termsSummary: 'भुगतान और विक्रेता संपर्क',
  privacy: 'गोपनीयता', privacySummary: 'फ़ोटो, लोकेशन और सूचनाएँ',
  questions: [
    { q: 'सत्यापन कैसे करें?', a: 'प्रोफ़ाइल कार्ड पर सत्यापित करें पर टैप करें। एक ही जाँच में व्यवसाय विवरण और आधार दोनों होते हैं।' },
    { q: 'एक बार का वाउचर क्या है?', a: 'एक मुफ़्त विक्रेता संपर्क। व्यवसाय और आधार की जाँच पूरी होने के बाद यह खुलता है।' },
    { q: 'कॉइन कैसे काम करते हैं?', a: `₹1 से 1 कॉइन जुड़ता है। हर विक्रेता संपर्क में ${coins} कॉइन लगते हैं।` },
    { q: 'सदस्यता में क्या शामिल है?', a: 'सदस्यता चालू रहने तक आप बिना कॉइन खर्च किए जितने चाहें विक्रेता संपर्क खोल सकते हैं।' },
    { q: 'खरीदने और बेचने के बीच कैसे बदलें?', a: 'प्रोफ़ाइल कार्ड पर व्यापार का तरीका टैप करें और खरीदार, उत्पादक या दोनों चुनें।' },
    { q: 'ऐप की भाषा कैसे बदलें?', a: 'प्राथमिकताओं में भाषा खोलें और अपनी भाषा चुनें।' },
    { q: 'क्या मैं मोबाइल नंबर बदल सकता हूँ?', a: 'नंबर बदलने के लिए नए नंबर पर OTP ज़रूरी है।' },
  ],
  email: 'ईमेल', call: 'कॉल करें', whatsapp: 'WhatsApp', hours: 'सहायता का समय',
  noContact: 'इस संस्करण में सहायता टीम के संपर्क विवरण अभी उपलब्ध नहीं हैं।',
  lockLabel: 'वाउचर लॉक है। इसे खोलने का तरीका देखने के लिए टैप करें।',
  lockToast: 'वाउचर खोलने के लिए व्यवसाय और आधार सत्यापित करें।', dismissToast: 'बंद करें',
  skipUnlock: 'वाउचर खुल गया। एनिमेशन छोड़ने के लिए टैप करें।', upgradeTitle: 'मासिक सदस्यता लें', renewTitle: 'मासिक सदस्यता फिर से लें', upgradeLine: 'असीमित विक्रेता संपर्क अनलॉक', memberTitle: 'मासिक सदस्य', memberChip: 'सदस्य', aboutLegal: 'जानकारी और नियम', aboutLegalSummary: 'शर्तें, गोपनीयता, अनुमतियाँ, संस्करण',
};

export const helpCopy: Record<Locale, HelpCopy> = { en, ta, hi };

/** Support channels come from app config (expo.extra.support), so nothing here is made up. */
export type SupportContact = { email?: string; phone?: string; whatsapp?: string; hours?: string };
export function readSupportContact(extra: unknown): SupportContact {
  const raw = (extra && typeof extra === 'object' ? (extra as Record<string, unknown>).support : undefined);
  if (!raw || typeof raw !== 'object') return {};
  const pick = (key: string) => { const value = (raw as Record<string, unknown>)[key]; return typeof value === 'string' && value.trim() ? value.trim() : undefined; };
  return { email: pick('email'), phone: pick('phone'), whatsapp: pick('whatsapp'), hours: pick('hours') };
}
