import { authCopy, publicAccessCopy } from '../auth/copy';
import { languages, onboardingCopy, roles, type Locale, type TradingRole } from './copy';

export const languageDialogue = {
  en: { initial: 'Hi! I’ll guide you.', selected: 'Let’s continue in English.' },
  ta: { initial: 'வணக்கம்! நான் உதவுகிறேன்.', selected: 'தமிழில் தொடரலாம்.' },
  hi: { initial: 'नमस्ते! मैं आपकी मदद करूँगा।', selected: 'हिन्दी में आगे बढ़ें।' },
} satisfies Record<Locale, { initial: string; selected: string }>;

export const tradeDialogue = {
  en: { buyer: 'Find produce and make offers.', grower: 'List produce and receive offers.', both: 'Buy and sell with one account.' },
  ta: { buyer: 'விளைச்சல் தேடி விலை பேசலாம்.', grower: 'பயிரைப் பதிவிட்டு விலை பேசலாம்.', both: 'ஒரே கணக்கில் வாங்கவும் விற்கவும்.' },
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

// One compact, shared guide envelope keeps controls stable across language,
// trading, phone, and OTP. All captions are now intentionally concise.
export const onboardingDialogueSamples = [
  ...languageSamples, ...tradingSamples,
  ...languages.flatMap(({ id: locale }) => [
    { locale, text: authCopy[locale].phoneHelp },
    { locale, text: authCopy[locale].otpHelp },
    { locale, text: authCopy[locale].previewPhoneHelp },
    { locale, text: authCopy[locale].previewOtpHelp },
    { locale, text: publicAccessCopy[locale].phoneHelp },
    { locale, text: publicAccessCopy[locale].otpHelp },
  ]),
];
