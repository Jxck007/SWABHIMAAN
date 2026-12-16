import { authCopy } from '../auth/copy';
import { languages, onboardingCopy, roles, type Locale, type TradingRole } from './copy';

export const languageDialogue = {
  en: { initial: 'Hi! Which language would you prefer?', selected: 'Great! Let’s continue in English.' },
  ta: { initial: 'வணக்கம்! எந்த மொழியில் தொடர விரும்புகிறீர்கள்?', selected: 'சரி! தமிழில் தொடரலாம்.' },
  hi: { initial: 'नमस्ते! आप किस भाषा में आगे बढ़ना चाहेंगे?', selected: 'बढ़िया! हिन्दी में आगे बढ़ते हैं।' },
} satisfies Record<Locale, { initial: string; selected: string }>;

export const tradeDialogue = {
  en: { buyer: 'I’ll help you find produce and connect with growers.', grower: 'I’ll help you list your produce and connect with buyers.', both: 'You can buy and sell with the same account.' },
  ta: { buyer: 'விளைபொருட்களைக் கண்டறிந்து விவசாயிகளுடன் தொடர்புகொள்ள உதவுகிறேன்.', grower: 'உங்கள் விளைபொருட்களைப் பட்டியலிட்டு வாங்குபவர்களைச் சந்திக்க உதவுகிறேன்.', both: 'ஒரே கணக்கில் வாங்கவும் விற்கவும் முடியும்.' },
  hi: { buyer: 'मैं आपको उपज ढूँढने और उत्पादकों से जुड़ने में मदद करूँगा।', grower: 'मैं आपकी उपज सूचीबद्ध करने और खरीदारों से जुड़ने में मदद करूँगा।', both: 'एक ही खाते से आप खरीद और बिक्री कर सकते हैं।' },
} satisfies Record<Locale, Record<TradingRole, string>>;


const languageSamples = languages.flatMap(({ id: locale }) => [
  { locale, text: languageDialogue[locale].initial },
  { locale, text: languageDialogue[locale].selected },
]);

const tradingSamples = languages.flatMap(({ id: locale }) => [
  { locale, text: onboardingCopy[locale].tradingGuide },
  ...roles.map(role => ({ locale, text: tradeDialogue[locale][role] })),
]);

// Size every visible guide to the same envelope across onboarding routes and locales.
export const onboardingDialogueSamples = [
  ...languageSamples,
  ...tradingSamples,
  ...languages.flatMap(({ id: locale }) => [
    { locale, text: authCopy[locale].phoneHelp },
    { locale, text: authCopy[locale].otpHelp },
  ]),
];
