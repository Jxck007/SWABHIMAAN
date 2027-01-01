import type { Locale } from '../onboarding/copy';

export const rewardCopy = {
  en: {
    previewTitle: 'Your reward', previewNote: 'Verify your business and identity to receive the voucher. No voucher has been issued.', previewReplayNote: 'No new voucher.',
    newReward: 'New reward', showRewards: 'Go to rewards',
    eyebrow: 'FIRST BID REWARD', surprise: 'Your first reward', opening: 'Opening your reward…',
    special: 'Something special for you', yours: 'It’s all yours!',
    open: 'Open gift', skipAnimation: 'Skip animation', skip: 'Skip', close: 'Close', voucher: 'ONE-TIME VOUCHER',
    first: 'First bid free', unlockTerms: 'Unlock one seller contact on one bid.', save: 'Save to Profile', profile: 'Profile', rewards: 'Rewards', available: 'Available', used: 'Used', empty: 'No vouchers yet.',
    contact: 'One free contact', terms: 'Use it on one bid.', done: 'Got it',
    flipToDetails: 'Tap to see voucher details', flipToFront: 'Tap to return to voucher',
    titleFont: 'Manrope700', bodyFont: 'NotoSans400',
  },
  ta: {
    previewTitle: 'உங்கள் பரிசு', previewNote: 'சலுகையைப் பெற வணிகத்தையும் அடையாளத்தையும் சரிபார்க்கவும். இதுவரை சலுகை வழங்கப்படவில்லை.', previewReplayNote: 'புதிய சலுகை இல்லை.',
    newReward: 'புதிய பரிசு', showRewards: 'பரிசுகளைப் பார்க்கவும்',
    eyebrow: 'முதல் ஏலப் பரிசு', surprise: 'உங்கள் முதல் பரிசு', opening: 'உங்கள் பரிசு திறக்கப்படுகிறது…',
    special: 'உங்களுக்காகச் சிறப்பான ஒன்று', yours: 'இது உங்களுக்கே!',
    open: 'பரிசைத் திற', skipAnimation: 'அசைவுக் காட்சியைத் தவிர்', skip: 'தவிர்', close: 'மூடு', voucher: 'ஒருமுறை சலுகை',
    first: 'முதல் ஏலம் இலவசம்', unlockTerms: 'ஓர் ஏலத்தில் விற்பனையாளரின் தொடர்பைத் திறக்கலாம்.', save: 'சுயவிவரத்தில் சேமி', profile: 'சுயவிவரம்', rewards: 'பரிசுகள்', available: 'பயன்படுத்தலாம்', used: 'பயன்படுத்தப்பட்டது', empty: 'இதுவரை சலுகைகள் இல்லை.',
    contact: 'ஒரு இலவசத் தொடர்பு', terms: 'ஒரு ஏலத்திற்குப் பயன்படுத்தலாம்.', done: 'புரிந்தது',
    flipToDetails: 'சலுகை விவரங்களைப் பார்க்க தட்டவும்', flipToFront: 'சலுகைக்குத் திரும்ப தட்டவும்',
    titleFont: 'NotoTamil700', bodyFont: 'NotoTamil400',
  },
  hi: {
    previewTitle: 'आपका इनाम', previewNote: 'वाउचर पाने के लिए अपने व्यवसाय और पहचान की पुष्टि करें। अभी कोई वाउचर जारी नहीं हुआ है।', previewReplayNote: 'कोई नया वाउचर नहीं।',
    newReward: 'नया इनाम', showRewards: 'इनाम देखें',
    eyebrow: 'पहली बोली का इनाम', surprise: 'आपका पहला इनाम', opening: 'आपका इनाम खुल रहा है…',
    special: 'आपके लिए कुछ ख़ास', yours: 'यह आपका है!',
    open: 'इनाम खोलें', skipAnimation: 'ऐनिमेशन छोड़ें', skip: 'छोड़ें', close: 'बंद करें', voucher: 'एक बार का वाउचर',
    first: 'पहली बोली मुफ़्त', unlockTerms: 'एक बोली पर विक्रेता का संपर्क खोलें।', save: 'प्रोफ़ाइल में सहेजें', profile: 'प्रोफ़ाइल', rewards: 'इनाम', available: 'उपलब्ध', used: 'इस्तेमाल हुआ', empty: 'अभी कोई वाउचर नहीं है।',
    contact: 'एक मुफ़्त संपर्क', terms: 'इसे एक बोली पर इस्तेमाल करें।', done: 'समझ गया',
    flipToDetails: 'वाउचर का विवरण देखने के लिए टैप करें', flipToFront: 'वाउचर पर वापस जाने के लिए टैप करें',
    titleFont: 'NotoDevanagari700', bodyFont: 'NotoDevanagari400',
  },
} satisfies Record<Locale, Record<string, string>>;
