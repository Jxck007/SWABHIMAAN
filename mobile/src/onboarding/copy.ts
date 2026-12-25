export const languages = [
  { id: 'en', label: 'English' },
  { id: 'ta', label: 'தமிழ்' },
  { id: 'hi', label: 'हिन्दी' },
] as const;
export type Locale = typeof languages[number]['id'];
export const roles = ['buyer', 'grower', 'both'] as const;
export type TradingRole = typeof roles[number];

export const onboardingCopy = {
  en: {
    language: 'Choose your language', languageGuide: 'Choose the language you’re comfortable with.',
    trading: 'Trading preference', tradingGuide: 'Buy, sell, or both?',
    continue: 'Continue', backWelcome: 'Back to Welcome', backLanguage: 'Back to Language',
    backTrading: 'Back to Trading preference',
    roleLabels: { buyer: 'Buyer', grower: 'Grower', both: 'Both' },
    introduction: 'Trading introduction', placeholder: '',
    next: 'Your preference is stored on this device, not in an account. Mobile verification is not connected yet.',
  },
  ta: {
    language: 'மொழித் தேர்வு', languageGuide: 'உங்களுக்கு வசதியான மொழியைத் தேர்வு செய்யுங்கள்.',
    trading: 'வர்த்தக விருப்பம்', tradingGuide: 'வாங்கவா, விற்கவா, இரண்டுமா?',
    continue: 'தொடரவும்', backWelcome: 'வரவேற்புத் திரைக்குத் திரும்பு', backLanguage: 'மொழித் தேர்வுக்குத் திரும்பு',
    backTrading: 'வர்த்தக விருப்பத்துக்குத் திரும்பு',
    roleLabels: { buyer: 'வாங்குபவர்', grower: 'விவசாயி', both: 'இரண்டும்' },
    introduction: 'வர்த்தக அறிமுகம்', placeholder: '',
    next: 'உங்கள் விருப்பம் இந்தச் சாதனத்தில் மட்டுமே இருக்கும். மொபைல் எண் சரிபார்ப்பு இன்னும் இணைக்கப்படவில்லை.',
  },
  hi: {
    language: 'भाषा चुनें', languageGuide: 'वह भाषा चुनें जिसमें आप सहज हों।',
    trading: 'व्यापार की पसंद', tradingGuide: 'खरीदें, बेचें, या दोनों?',
    continue: 'जारी रखें', backWelcome: 'स्वागत स्क्रीन पर लौटें', backLanguage: 'भाषा चयन पर लौटें',
    backTrading: 'व्यापार की पसंद पर लौटें',
    roleLabels: { buyer: 'खरीदार', grower: 'उत्पादक', both: 'दोनों' },
    introduction: 'व्यापार का परिचय', placeholder: '',
    next: 'आपकी पसंद सिर्फ़ इस डिवाइस पर रहती है। मोबाइल नंबर की पुष्टि अभी उपलब्ध नहीं है।',
  },
} satisfies Record<Locale, { roleLabels: Record<TradingRole, string> } & Record<string, unknown>>;

export function languageFonts(locale: Locale, webFallback = false) {
  const fonts = locale === 'ta' ? { strong: 'NotoTamil700', regular: 'NotoTamil400' } :
    locale === 'hi' ? { strong: 'NotoDevanagari700', regular: 'NotoDevanagari400' } :
      { strong: 'Manrope700', regular: 'NotoSans400' };
  // Use CSS font fallback only on web. Native takes the original registered family.
  // Tamil/Hindi assets don't contain every Latin glyph, so mixed GST/address text
  // must fall back to Noto Sans, not the browser's serif default.
  return webFallback && locale !== 'en'
    ? { strong: fonts.strong + ', NotoSans600, sans-serif', regular: fonts.regular + ', NotoSans400, sans-serif' }
    : fonts;
}
