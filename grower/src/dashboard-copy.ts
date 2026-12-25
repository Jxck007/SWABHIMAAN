export const dashboardCopy = {
  en: {
    home: 'Home', inventory: 'Stock', incoming: 'Bids', market: 'Market', offers: 'Bids', account: 'Account',
    dashboardA11y: 'Dashboard', stockA11y: 'Inventory', bidsA11y: 'Incoming Bids', nav: 'Primary navigation',
    grower: 'Grower', notifications: 'Notifications', growerProfile: 'Grower profile', buyerAccount: 'Buyer account',
    completeProfile:'Complete profile',profileProgress:'Profile progress',profileStep:(n:number)=>`Step ${n} of 3`,verifyBusiness:'Verify business',verifyIdentity:'Verify identity',
    add: 'Add Produce', active: 'Active lots', openBids: 'New bids', open: 'Open bids', ready: 'Ready', reserved: 'In bids',
    overview: 'Trading overview', stockSummary: 'Stock at a glance', inventoryTotal:'Total in inventory', unreserved:'Not reserved', noStock:'No stock remaining.', dealValue: 'Deal value', sold: 'Sold', recent: 'Recent deals', noDeals: 'No accepted deals yet.',
    accepted: 'Accepted', total: 'Total value', kg: 'kg', box: 'box',
    close: 'Close', item: 'Item details', produce: 'Produce', contact: 'Buyer contact', rate: 'Accepted rate',
    quantity: 'Quantity', phoneUnavailable: 'Phone unavailable', call: 'Call buyer', message: 'WhatsApp', view: 'View',
  },
  ta: {
    home: 'முகப்பு', inventory: 'இருப்பு', incoming: 'ஏலம்', market: 'சந்தை', offers: 'ஏலம்', account: 'கணக்கு',
    dashboardA11y: 'முகப்பு', stockA11y: 'இருப்பு', bidsA11y: 'வரும் ஏலம்', nav: 'முதன்மை வழிசெலுத்தல்',
    grower: 'விவசாயி', notifications: 'அறிவிப்புகள்', growerProfile: 'விவசாயி விவரம்', buyerAccount: 'வாங்குபவர் கணக்கு',
    completeProfile:'சுயவிவரத்தை நிறைவு செய்',profileProgress:'சுயவிவர முன்னேற்றம்',profileStep:(n:number)=>`3 படிகளில் ${n}வது படி`,verifyBusiness:'வணிகத்தைச் சரிபார்',verifyIdentity:'அடையாளத்தைச் சரிபார்',
    add: 'விளைபொருள் சேர்', active: 'செயலில் உள்ள சரக்கு', openBids: 'புதிய ஏலம்', open: 'ஏலம்', ready: 'தயார்', reserved: 'ஏலத்தில்',
    overview: 'வர்த்தகச் சுருக்கம்', stockSummary: 'இருப்புச் சுருக்கம்', inventoryTotal:'மொத்த இருப்பு', unreserved:'முன்பதிவு செய்யாதவை', noStock:'இருப்பு இல்லை.', dealValue: 'ஒப்பந்த மதிப்பு', sold: 'விற்றது', recent: 'சமீப ஒப்பந்தங்கள்', noDeals: 'இன்னும் ஒப்பந்தம் இல்லை.',
    accepted: 'ஏற்கப்பட்டது', total: 'மொத்த மதிப்பு', kg: 'கிலோ', box: 'பெட்டி',
    close: 'மூடு', item: 'பொருள் விவரம்', produce: 'விளைபொருள்', contact: 'வாங்குபவர் தொடர்பு', rate: 'ஏற்ற விலை',
    quantity: 'அளவு', phoneUnavailable: 'தொலைபேசி எண் கிடைக்கவில்லை', call: 'அழைக்கவும்', message: 'வாட்ஸ்அப்', view: 'பார்',
  },
  hi: {
    home: 'होम', inventory: 'स्टॉक', incoming: 'बोलियाँ', market: 'बाज़ार', offers: 'बोलियाँ', account: 'खाता',
    dashboardA11y: 'होम', stockA11y: 'स्टॉक', bidsA11y: 'आई बोलियाँ', nav: 'मुख्य नेविगेशन',
    grower: 'उत्पादक', notifications: 'सूचनाएँ', growerProfile: 'उत्पादक प्रोफ़ाइल', buyerAccount: 'खरीदार खाता',
    completeProfile:'प्रोफ़ाइल पूरी करें',profileProgress:'प्रोफ़ाइल प्रगति',profileStep:(n:number)=>`3 में से चरण ${n}`,verifyBusiness:'व्यवसाय सत्यापित करें',verifyIdentity:'पहचान सत्यापित करें',
    add: 'उपज जोड़ें', active: 'सक्रिय खेपें', openBids: 'नई बोलियाँ', open: 'बोलियाँ', ready: 'तैयार', reserved: 'बोली में',
    overview: 'व्यापार का सार', stockSummary: 'स्टॉक का सार', inventoryTotal:'स्टॉक में कुल', unreserved:'आरक्षित नहीं', noStock:'स्टॉक शेष नहीं है।', dealValue: 'सौदे का मूल्य', sold: 'बिकी उपज', recent: 'हालिया सौदे', noDeals: 'अभी कोई स्वीकृत सौदा नहीं।',
    accepted: 'स्वीकृत', total: 'कुल मूल्य', kg: 'किलो', box: 'बक्से',
    close: 'बंद करें', item: 'उपज विवरण', produce: 'उपज', contact: 'खरीदार का संपर्क', rate: 'तय दर',
    quantity: 'मात्रा', phoneUnavailable: 'फ़ोन उपलब्ध नहीं', call: 'कॉल करें', message: 'व्हाट्सऐप', view: 'देखें',
  },
};
export type DashboardLocale = keyof typeof dashboardCopy;
export function parseDashboardLocale(value: unknown): DashboardLocale | null {
  return value === 'en' || value === 'ta' || value === 'hi' ? value : null;
}
