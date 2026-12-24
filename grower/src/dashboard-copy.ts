export const dashboardCopy = {
  en: {
    home: 'Home', inventory: 'Stock', incoming: 'Bids', market: 'Market', offers: 'My bids', account: 'Account',
    dashboardA11y: 'Dashboard', stockA11y: 'Inventory', bidsA11y: 'Incoming Bids', nav: 'Primary navigation',
    grower: 'Grower', notifications: 'Notifications', growerProfile: 'Grower profile', buyerAccount: 'Buyer account',
    add: 'Add Produce', active: 'Active lots', openBids: 'New bids', open: 'Open bids', ready: 'Ready', reserved: 'In bids',
    stockSummary: 'Stock at a glance', dealValue: 'Deal value', sold: 'Sold', recent: 'Recent deals', noDeals: 'No accepted deals yet.',
    accepted: 'Accepted', total: 'Total value', kg: 'kg', box: 'box',
    close: 'Close', item: 'Item details', produce: 'Produce', contact: 'Buyer contact', rate: 'Accepted rate',
    quantity: 'Quantity', call: 'Call buyer', message: 'WhatsApp', view: 'View',
  },
  ta: {
    home: 'முகப்பு', inventory: 'இருப்பு', incoming: 'ஏலம்', market: 'சந்தை', offers: 'என் ஏலம்', account: 'கணக்கு',
    dashboardA11y: 'முகப்பு', stockA11y: 'இருப்பு', bidsA11y: 'வரும் ஏலம்', nav: 'முதன்மை வழிசெலுத்தல்',
    grower: 'விவசாயி', notifications: 'அறிவிப்புகள்', growerProfile: 'விவசாயி விவரம்', buyerAccount: 'வாங்குபவர் கணக்கு',
    add: 'விளைபொருள் சேர்', active: 'செயலில் உள்ள சரக்கு', openBids: 'புதிய ஏலம்', open: 'ஏலம்', ready: 'தயார்', reserved: 'ஏலத்தில்',
    stockSummary: 'இருப்புச் சுருக்கம்', dealValue: 'ஒப்பந்த மதிப்பு', sold: 'விற்றது', recent: 'சமீப ஒப்பந்தங்கள்', noDeals: 'இன்னும் ஒப்பந்தம் இல்லை.',
    accepted: 'ஏற்கப்பட்டது', total: 'மொத்த மதிப்பு', kg: 'கிலோ', box: 'பெட்டி',
    close: 'மூடு', item: 'பொருள் விவரம்', produce: 'விளைபொருள்', contact: 'வாங்குபவர் தொடர்பு', rate: 'ஏற்ற விலை',
    quantity: 'அளவு', call: 'அழைக்கவும்', message: 'வாட்ஸ்அப்', view: 'பார்',
  },
  hi: {
    home: 'होम', inventory: 'स्टॉक', incoming: 'बोलियाँ', market: 'बाज़ार', offers: 'मेरी बोलियाँ', account: 'खाता',
    dashboardA11y: 'होम', stockA11y: 'स्टॉक', bidsA11y: 'आई बोलियाँ', nav: 'मुख्य नेविगेशन',
    grower: 'उत्पादक', notifications: 'सूचनाएँ', growerProfile: 'उत्पादक प्रोफ़ाइल', buyerAccount: 'खरीदार खाता',
    add: 'उपज जोड़ें', active: 'सक्रिय खेपें', openBids: 'नई बोलियाँ', open: 'बोलियाँ', ready: 'तैयार', reserved: 'बोली में',
    stockSummary: 'स्टॉक का सार', dealValue: 'सौदे का मूल्य', sold: 'बिकी उपज', recent: 'हालिया सौदे', noDeals: 'अभी कोई स्वीकृत सौदा नहीं।',
    accepted: 'स्वीकृत', total: 'कुल मूल्य', kg: 'किलो', box: 'बक्से',
    close: 'बंद करें', item: 'उपज विवरण', produce: 'उपज', contact: 'खरीदार का संपर्क', rate: 'तय दर',
    quantity: 'मात्रा', call: 'कॉल करें', message: 'व्हाट्सऐप', view: 'देखें',
  },
};
export type DashboardLocale = keyof typeof dashboardCopy;
export function parseDashboardLocale(value: unknown): DashboardLocale | null {
  return value === 'en' || value === 'ta' || value === 'hi' ? value : null;
}
