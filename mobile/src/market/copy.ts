import type { Locale } from '../onboarding/copy';

const en = {
  market: 'Marketplace', inventory: 'Available lots', marketIntro: 'Browse produce from growers across Tamil Nadu.',
  back: 'Back to marketplace', bid: 'Place a bid', close: 'Not now', about: 'Lot details',
  verifyTitle: 'Verify your business to bid', verifyBody: 'Add and verify your business details before placing your first bid.',
  start: 'Verify business', verified: 'Business verified', ask: 'Asking price', unit: 'kg', weight: 'Available',
  rate: 'Your offer per kg', submit: 'Submit bid', bidDone: 'Bid submitted', bidRecorded: 'Your offer',
  badBid: 'Enter a whole amount between ₹1 and ₹999,999.', unlock: 'Use free contact unlock',
  unlocked: 'Contact unlocked', unlockedHelp: 'Your voucher was used on this bid.',
  rewardAvailable: '1 free contact available', lotStatus: 'Available', quantity: 'Quantity',
  dashboardTab: 'Home', marketTab: 'Market', offersTab: 'My Offers', makeOffer: 'Make an offer',
  lots: {
    tomato: ['Country tomatoes', 'Krishnagiri', 'Freshly harvested country tomatoes, packed in crates.'],
    banana: ['Nendran bananas', 'Coimbatore', 'Firm Nendran bananas, sorted and ready for pickup.'],
    onion: ['Red onions', 'Perambalur', 'Dry, cured red onions packed in mesh bags.'],
  },
};

export const marketCopy: Record<Locale, typeof en> = {
  en,
  ta: {
    market: 'சந்தை', inventory: 'கிடைக்கும் சரக்குகள்', marketIntro: 'தமிழ்நாட்டு விவசாயிகளின் விளைபொருட்களைப் பாருங்கள்.',
    back: 'சந்தைக்குத் திரும்பு', bid: 'விலை முன்வை', close: 'இப்போது வேண்டாம்', about: 'சரக்கு விவரங்கள்',
    verifyTitle: 'ஏலம் முன்வைக்க வணிகத்தைச் சரிபார்க்கவும்', verifyBody: 'முதல் ஏலத்தை முன்வைக்கும் முன் வணிக விவரங்களைச் சேர்த்து சரிபார்க்கவும்.',
    start: 'வணிகத்தைச் சரிபார்', verified: 'வணிகம் சரிபார்க்கப்பட்டது', ask: 'கேட்கும் விலை', unit: 'கிலோ', weight: 'இருப்பு',
    rate: 'கிலோவுக்கு உங்கள் விலை', submit: 'விலையைச் சமர்ப்பி', bidDone: 'விலை சமர்ப்பிக்கப்பட்டது', bidRecorded: 'உங்கள் விலை',
    badBid: '₹1 முதல் ₹999,999 வரை முழு எண்ணை உள்ளிடவும்.', unlock: 'இலவச தொடர்பைப் பயன்படுத்து',
    unlocked: 'தொடர்பு திறக்கப்பட்டது', unlockedHelp: 'இந்த விலைக்கு உங்கள் வவுச்சர் பயன்படுத்தப்பட்டது.',
    rewardAvailable: '1 இலவச தொடர்பு உள்ளது', lotStatus: 'கிடைக்கிறது', quantity: 'அளவு',
    dashboardTab: 'முகப்பு', marketTab: 'சந்தை', offersTab: 'என் விலைகள்', makeOffer: 'விலை முன்வை',
    lots: {
      tomato: ['நாட்டுத் தக்காளி', 'கிருஷ்ணகிரி', 'புதிய நாட்டுத் தக்காளி, பெட்டிகளில் அடுக்கப்பட்டுள்ளது.'],
      banana: ['நேந்திரன் வாழை', 'கோயம்புத்தூர்', 'தரம் பிரிக்கப்பட்ட நேந்திரன் வாழை, எடுத்துச் செல்லத் தயார்.'],
      onion: ['சிவப்பு வெங்காயம்', 'பெரம்பலூர்', 'உலர்த்திய சிவப்பு வெங்காயம், வலைப் பைகளில் அடைக்கப்பட்டுள்ளது.'],
    },
  },
  hi: {
    market: 'बाज़ार', inventory: 'उपलब्ध खेपें', marketIntro: 'तमिलनाडु के किसानों की उपज देखें।',
    back: 'बाज़ार पर लौटें', bid: 'बोली लगाएँ', close: 'अभी नहीं', about: 'खेप की जानकारी',
    verifyTitle: 'बोली लगाने के लिए व्यवसाय सत्यापित करें', verifyBody: 'पहली बोली से पहले अपने व्यवसाय की जानकारी जोड़ें और उसका सत्यापन करें।',
    start: 'व्यवसाय सत्यापित करें', verified: 'व्यवसाय सत्यापित है', ask: 'माँगी गई कीमत', unit: 'किलो', weight: 'उपलब्ध',
    rate: 'प्रति किलो आपकी बोली', submit: 'बोली भेजें', bidDone: 'बोली भेज दी गई', bidRecorded: 'आपकी बोली',
    badBid: '₹1 से ₹999,999 के बीच पूर्ण राशि डालें।', unlock: 'मुफ़्त संपर्क अनलॉक इस्तेमाल करें',
    unlocked: 'संपर्क अनलॉक हुआ', unlockedHelp: 'आपका वाउचर इस बोली पर इस्तेमाल हो गया।',
    rewardAvailable: '1 मुफ़्त संपर्क उपलब्ध', lotStatus: 'उपलब्ध', quantity: 'मात्रा',
    dashboardTab: 'होम', marketTab: 'बाज़ार', offersTab: 'मेरे प्रस्ताव', makeOffer: 'प्रस्ताव भेजें',
    lots: {
      tomato: ['देसी टमाटर', 'कृष्णगिरि', 'ताज़े देसी टमाटर, क्रेट में पैक किए गए हैं।'],
      banana: ['नेंद्रन केले', 'कोयंबटूर', 'छाँटे हुए नेंद्रन केले, लेने के लिए तैयार।'],
      onion: ['लाल प्याज़', 'पेरम्बलूर', 'सूखे लाल प्याज़, जालीदार बोरियों में पैक।'],
    },
  },
};
