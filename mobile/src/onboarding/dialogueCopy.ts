import { authCopy } from '../auth/copy';
import { languages, onboardingCopy, roles, type Locale, type TradingRole } from './copy';

export const languageDialogue = {
  en: { initial: 'Hi! I’ll guide you.', selected: 'Let’s continue in English.' },
  ta: { initial: 'வணக்கம்! நான் வழிகாட்டுகிறேன்.', selected: 'தமிழில் தொடரலாம்.' },
  hi: { initial: 'नमस्ते! मैं आपकी मदद करूँगा।', selected: 'हिन्दी में आगे बढ़ें।' },
} satisfies Record<Locale, { initial: string; selected: string }>;

export const tradeDialogue = {
  en: { buyer: 'Find produce and make offers.', grower: 'List produce and receive offers.', both: 'Buy and sell with one account.' },
  ta: { buyer: 'விளைபொருட்களைத் தேடி விலை பேசலாம்.', grower: 'விளைபொருட்களைப் பதிவிட்டு விலை பேசுங்கள்.', both: 'ஒரே கணக்கில் வாங்கவும் விற்கவும்.' },
  hi: { buyer: 'उपज ढूँढें और बोली लगाएँ।', grower: 'उपज दर्ज करें, बोलियाँ पाएँ।', both: 'एक खाते से खरीदें और बेचें।' },
} satisfies Record<Locale, Record<TradingRole, string>>;


const languageSamples = languages.flatMap(({ id: locale }) => [
  { locale, text: languageDialogue[locale].initial },
  { locale, text: languageDialogue[locale].selected },
]);

const tradingSamples = languages.flatMap(({ id: locale }) => [
  { locale, text: onboardingCopy[locale].tradingGuide },
  ...roles.map(role => ({ locale, text: tradeDialogue[locale][role] })),
]);

// Reserve each stage’s appropriate localized caption envelope, not unrelated auth and trade text.
export const onboardingDialogueSamples = [...languageSamples, ...tradingSamples];
export const authDialogueSamples = {
  phone: languages.map(({ id: locale }) => ({ locale, text: authCopy[locale].phoneHelp })),
  otp: languages.map(({ id: locale }) => ({ locale, text: authCopy[locale].otpHelp })),
};
