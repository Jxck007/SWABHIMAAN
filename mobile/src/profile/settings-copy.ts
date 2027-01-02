import type { Locale } from '../onboarding/copy';

const en={
  title:'Settings', businessOwner:'Full name', manage:'Manage', subscriptionSubtitle:'Plan and payment history', walletSubtitle:'Balance and transactions', accountSubtitle:'Mobile number and business details',
  search:'Search settings', clearSearch:'Clear search', noResults:'No settings found.',
  saved:'Saved', saveFailed:'Couldn’t save this change. Try again.', updatesOn:'{on} of {all} updates on', permissionsSummary:'Location and photos', apply:'Apply', registeredAs:'Registered as', requestChange:'Request change', changeNote:'You can’t change this in the app. Ask support to change it; you may need to verify again.', optionalUpdates:'Optional updates', essentialNotices:'Account and security notices',
  essentialHelp:'These notices are separate and can’t be turned off here.',
  location:'Location', photos:'Photos',photoFilePicker:'Only selected images', notificationPermission:'Device notifications', notUsed:'Not used by this version',
  granted:'Allowed', denied:'Not allowed', prompt:'Not requested', unknown:'Status unavailable',
  browserHelp:'To change location access, open this site’s permissions in your browser.',
  settings:'Open device settings', settingsFailed:'Couldn’t open settings. Open the app’s settings on your device.',
  version:'Version', mapCredits:'Map credits', licenses:'Open-source font licenses', linkFailed:'Couldn’t open the link.',
};

export const settingsCopy:Record<Locale,typeof en>={
  en,
  ta:{
    title:'அமைப்புகள்', businessOwner:'முழுப் பெயர்', manage:'நிர்வகி', subscriptionSubtitle:'திட்டம் மற்றும் கட்டண வரலாறு', walletSubtitle:'இருப்புத் தொகை மற்றும் பரிவர்த்தனைகள்', accountSubtitle:'கைப்பேசி எண் மற்றும் வணிக விவரங்கள்',
    search:'அமைப்புகளைத் தேடு', clearSearch:'தேடலை அழி', noResults:'அமைப்புகள் எதுவும் கிடைக்கவில்லை.',
    saved:'சேமிக்கப்பட்டது', saveFailed:'இந்த மாற்றத்தைச் சேமிக்க முடியவில்லை. மீண்டும் முயலவும்.', updatesOn:'{all}-இல் {on} அறிவிப்புகள் இயக்கத்தில்', permissionsSummary:'இருப்பிடம் மற்றும் படங்கள்', apply:'பயன்படுத்து', registeredAs:'பதிவு செய்தது', requestChange:'மாற்றக் கோரு', changeNote:'இதைச் செயலியில் மாற்ற முடியாது. மாற்ற ஆதரவுக் குழுவிடம் கேளுங்கள்; மீண்டும் சரிபார்க்க வேண்டியிருக்கலாம்.',optionalUpdates:'விருப்ப அறிவிப்புகள்',essentialNotices:'கணக்கு மற்றும் பாதுகாப்பு அறிவிப்புகள்',
    essentialHelp:'இந்த அறிவிப்புகள் தனியானவை. இங்கே அவற்றை நிறுத்த முடியாது.',
    location:'இருப்பிடம்',photos:'படங்கள்',photoFilePicker:'தேர்ந்தெடுத்த படங்கள் மட்டும்',notificationPermission:'சாதன அறிவிப்புகள்',notUsed:'இந்தப் பதிப்பில் பயன்படுத்தப்படவில்லை',
    granted:'அனுமதி உள்ளது',denied:'அனுமதி இல்லை',prompt:'அனுமதி கேட்கப்படவில்லை',unknown:'நிலை தெரியவில்லை',
    browserHelp:'இருப்பிட அனுமதியை மாற்ற உலாவியில் இந்தத் தளத்தின் அனுமதிகளைத் திறக்கவும்.',
    settings:'சாதன அமைப்புகளைத் திற',settingsFailed:'அமைப்புகளைத் திறக்க முடியவில்லை. சாதனத்தில் செயலி அமைப்புகளைத் திறக்கவும்.',
    version:'பதிப்பு',mapCredits:'வரைபட ஆதாரங்கள்',licenses:'திறந்த மூல எழுத்துரு உரிமங்கள்',linkFailed:'இணைப்பைத் திறக்க முடியவில்லை.',
  },
  hi:{
    title:'सेटिंग्स', businessOwner:'पूरा नाम', manage:'प्रबंधन', subscriptionSubtitle:'प्लान और भुगतान का इतिहास', walletSubtitle:'शेष राशि और लेनदेन', accountSubtitle:'मोबाइल नंबर और व्यवसाय का विवरण',
    search:'सेटिंग खोजें', clearSearch:'खोज साफ़ करें', noResults:'कोई सेटिंग नहीं मिली।',
    saved:'सहेजा गया', saveFailed:'यह बदलाव सहेजा नहीं जा सका। फिर कोशिश करें।', updatesOn:'{all} में से {on} सूचनाएँ चालू', permissionsSummary:'लोकेशन और फ़ोटो', apply:'लागू करें', registeredAs:'पंजीकृत रूप', requestChange:'बदलाव का अनुरोध', changeNote:'इसे ऐप में नहीं बदला जा सकता। बदलने के लिए सहायता टीम से कहें; दोबारा सत्यापन लग सकता है।',optionalUpdates:'वैकल्पिक सूचनाएँ',essentialNotices:'खाता और सुरक्षा सूचनाएँ',
    essentialHelp:'ये सूचनाएँ अलग हैं। इन्हें यहाँ बंद नहीं किया जा सकता।',
    location:'लोकेशन',photos:'फ़ोटो',photoFilePicker:'केवल चुने गए चित्र',notificationPermission:'डिवाइस सूचनाएँ',notUsed:'इस संस्करण में उपयोग नहीं होता',
    granted:'अनुमति है',denied:'अनुमति नहीं है',prompt:'अनुमति नहीं माँगी गई',unknown:'स्थिति उपलब्ध नहीं है',
    browserHelp:'लोकेशन की अनुमति बदलने के लिए ब्राउज़र में इस साइट की अनुमतियाँ खोलें।',
    settings:'डिवाइस सेटिंग खोलें',settingsFailed:'सेटिंग नहीं खुली। अपने डिवाइस पर इस ऐप की सेटिंग खोलें।',
    version:'संस्करण',mapCredits:'मैप स्रोत',licenses:'ओपन-सोर्स फ़ॉन्ट लाइसेंस',linkFailed:'लिंक नहीं खुल सका।',
  },
};

export const appearanceCopy = {
  en: {
    title: 'Appearance', preview: 'Preview', theme: 'Theme', textSize: 'Text size',
    reset: 'Reset to default', resetDone: 'Restored defaults', sample: 'Sample offer',
    themes: { system: 'System', light: 'Light', dark: 'Dark' },
    sizes: { system: 'System', standard: 'Standard', large: 'Large', extraLarge: 'Extra large' },
  },
  ta: {
    title: 'தோற்றம்', preview: 'முன்னோட்டம்', theme: 'நிறத் தோற்றம்', textSize: 'எழுத்து அளவு',
    reset: 'இயல்புநிலைக்கு மீட்டமை', resetDone: 'இயல்புநிலை மீட்டமைக்கப்பட்டது', sample: 'மாதிரி சலுகை',
    themes: { system: 'சாதனம்', light: 'வெளிர்', dark: 'இருள்' },
    sizes: { system: 'சாதனம்', standard: 'வழக்கம்', large: 'பெரியது', extraLarge: 'மிகப் பெரியது' },
  },
  hi: {
    title: 'दिखावट', preview: 'झलक', theme: 'थीम', textSize: 'अक्षर का आकार',
    reset: 'डिफ़ॉल्ट पर लौटाएँ', resetDone: 'डिफ़ॉल्ट बहाल हो गए', sample: 'नमूना प्रस्ताव',
    themes: { system: 'सिस्टम', light: 'हल्की', dark: 'गहरी' },
    sizes: { system: 'सिस्टम', standard: 'सामान्य', large: 'बड़ा', extraLarge: 'बहुत बड़ा' },
  },
} satisfies Record<Locale, {
  title: string; preview: string; theme: string; textSize: string; reset: string; resetDone: string; sample: string;
  themes: Record<'system' | 'light' | 'dark', string>;
  sizes: Record<'system' | 'standard' | 'large' | 'extraLarge', string>;
}>;
