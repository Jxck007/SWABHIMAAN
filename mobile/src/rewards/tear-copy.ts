import type { Locale } from '../onboarding/copy';

/** Stands in until the server releases real numbers. */
export const samplePhone = '+91 ••••• •••••';

export const tearCopy = {
  en: {
    title: 'Tear to unlock', hint: 'Pull the green end until it comes off.', auto: 'Tear it for me', later: 'Keep my voucher', close: 'Close',
    torn: 'Contact unlocked', used: 'Your one-time voucher is used.',
    unlock: 'Unlock contact', withTicket: 'Uses your one-time voucher', withMembership: 'Included in your membership', withCoins: 'Uses 25 coins', coinsUsed: '25 coins used', coinsLeft: 'coins left', opening: 'Opening the contact…',
    plans: 'See plans', needPlan: 'Membership or coins open this contact.', verify: 'Verify now', needVerify: 'Verify your details to get your one-time voucher.',
    sampleName: 'Sample grower', sampleNote: 'Sample contact. Real phone numbers appear here once growers are connected.',
  },
  ta: {
    title: 'கிழித்துத் திறக்கவும்', hint: 'பச்சைப் பகுதியை முழுவதும் பிரியும் வரை இழுக்கவும்.', auto: 'எனக்காகக் கிழி', later: 'வவுச்சரை வைத்திரு', close: 'மூடு',
    torn: 'தொடர்பு திறக்கப்பட்டது', used: 'உங்கள் ஒருமுறை வவுச்சர் பயன்படுத்தப்பட்டது.',
    unlock: 'தொடர்பைத் திற', withTicket: 'உங்கள் ஒருமுறை வவுச்சர் பயன்படும்', withMembership: 'உங்கள் உறுப்பினர் திட்டத்தில் அடங்கும்', withCoins: '25 நாணயங்கள் பயன்படும்', coinsUsed: '25 நாணயங்கள் பயன்படுத்தப்பட்டன', coinsLeft: 'நாணயங்கள் மீதம்', opening: 'தொடர்பு திறக்கப்படுகிறது…',
    plans: 'திட்டங்களைப் பார்', needPlan: 'உறுப்பினர் திட்டம் அல்லது நாணயங்கள் மூலம் திறக்கலாம்.', verify: 'இப்போது சரிபார்', needVerify: 'ஒருமுறை வவுச்சர் பெற உங்கள் விவரங்களைச் சரிபார்க்கவும்.',
    sampleName: 'மாதிரி விவசாயி', sampleNote: 'மாதிரித் தொடர்பு. விவசாயிகள் இணைந்த பிறகு உண்மையான எண் இங்கே தோன்றும்.',
  },
  hi: {
    title: 'फाड़कर खोलें', hint: 'हरे हिस्से को पूरा अलग होने तक खींचें।', auto: 'मेरे लिए फाड़ें', later: 'वाउचर रखें', close: 'बंद करें',
    torn: 'संपर्क खुल गया', used: 'आपका एक बार का वाउचर इस्तेमाल हो गया।',
    unlock: 'संपर्क खोलें', withTicket: 'आपका एक बार का वाउचर लगेगा', withMembership: 'आपकी सदस्यता में शामिल', withCoins: '25 कॉइन लगेंगे', coinsUsed: '25 कॉइन इस्तेमाल हुए', coinsLeft: 'कॉइन बाकी', opening: 'संपर्क खुल रहा है…',
    plans: 'प्लान देखें', needPlan: 'सदस्यता या कॉइन से यह संपर्क खुलेगा।', verify: 'अभी सत्यापित करें', needVerify: 'एक बार का वाउचर पाने के लिए अपना विवरण सत्यापित करें।',
    sampleName: 'नमूना किसान', sampleNote: 'नमूना संपर्क। किसानों के जुड़ने पर असली नंबर यहाँ दिखेगा।',
  },
} satisfies Record<Locale, Record<string, string>>;
