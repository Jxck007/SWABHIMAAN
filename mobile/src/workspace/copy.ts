import type { Locale } from '../onboarding/copy';

const en = {
  growerSearch: 'Search your stock', growerSearchLabel: 'Search your stock by crop or type', stock: 'Stock', growerBids: 'Bids', home: 'Home',
  clear: 'Clear search', waiting: 'waiting for your answer',
  loading: 'Loading your grower workspace…', failure: 'Unable to load the grower workspace.', retry: 'Try again', frame: 'Grower workspace',
};
export const workspaceCopy: Record<Locale, typeof en> = {
  en,
  ta: {
    growerSearch: 'உங்கள் இருப்பில் தேடு', growerSearchLabel: 'பயிர் அல்லது வகை மூலம் இருப்பில் தேடு', stock: 'இருப்பு', growerBids: 'ஏலம்', home: 'முகப்பு',
    clear: 'தேடலை அழி', waiting: 'உங்கள் பதிலுக்காக',
    loading: 'விவசாயிப் பகுதி திறக்கப்படுகிறது…', failure: 'விவசாயிப் பகுதியைத் திறக்க முடியவில்லை.', retry: 'மீண்டும் முயலவும்', frame: 'விவசாயிப் பகுதி',
  },
  hi: {
    growerSearch: 'अपने स्टॉक में खोजें', growerSearchLabel: 'फसल या किस्म से स्टॉक खोजें', stock: 'स्टॉक', growerBids: 'बोलियाँ', home: 'होम',
    clear: 'खोज हटाएँ', waiting: 'आपके जवाब का इंतज़ार',
    loading: 'उत्पादक का कार्यक्षेत्र खुल रहा है…', failure: 'उत्पादक का कार्यक्षेत्र नहीं खुल सका।', retry: 'फिर कोशिश करें', frame: 'उत्पादक कार्यक्षेत्र',
  },
};
