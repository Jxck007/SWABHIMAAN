import type { BusinessKind, RoleStatus, Workspace } from '../market/role-business';
import type { Locale } from '../onboarding/copy';
import { businessReviewEnabled } from './business-verification';

type RoleCopy = { title: string; businessName: string; businessRequired: string; location: string };
type Copy = Record<Workspace, RoleCopy> & {
  kind: string; kinds: Record<BusinessKind, string>;
  /** Asks about the other role while this one is being verified. */
  share: Record<Workspace, string>; shareHelp: string;
  /** The unified check for an account that trades in both roles. */ shareBoth: string; shareBothHelp: string; bothTitle: string;
  status: Record<RoleStatus, string>; /** Shown in place of `verified` while the check is only a sample. */ sample: string;
};
const en: Copy = {
  buyer: { title: 'Your buying business', businessName: 'Business or trading name', businessRequired: 'Enter your business or trading name.', location: 'Business location' },
  grower: { title: 'Your farm or growing business', businessName: 'Farm or business name', businessRequired: 'Enter your farm or business name.', location: 'Farm or operating location' },
  kind: 'Type (optional)',
  kinds: { retailer: 'Retailer', wholesaler: 'Wholesaler', restaurant: 'Restaurant', distributor: 'Distributor', processor: 'Processor', individual: 'Individual',
    farmer: 'Farmer', tenant: 'Tenant farmer', fpo: 'FPO', cooperative: 'Cooperative', agribusiness: 'Agri business' },
  share: { buyer: 'Use the same business details for Grower', grower: 'Use the same business details for Buyer' },
  shareHelp: 'The other role still has its own check.', shareBoth: 'Use the same business details for both roles', shareBothHelp: 'One check covers Buyer and Grower.', bothTitle: 'Your business details',
  status: { notStarted: 'Not started', incomplete: 'Incomplete', pending: 'Pending', verified: 'Verified', actionRequired: 'Action needed', reverify: 'Verify again' },
  sample: 'Sample check',
};
export const roleBusinessCopy: Record<Locale, Copy> = {
  en,
  ta: {
    buyer: { title: 'உங்கள் கொள்முதல் வணிகம்', businessName: 'வணிகப் பெயர்', businessRequired: 'வணிகப் பெயரை உள்ளிடவும்.', location: 'வணிக இடம்' },
    grower: { title: 'உங்கள் பண்ணை அல்லது வணிகம்', businessName: 'பண்ணை அல்லது வணிகப் பெயர்', businessRequired: 'பண்ணை அல்லது வணிகப் பெயரை உள்ளிடவும்.', location: 'பண்ணை அல்லது செயல்படும் இடம்' },
    kind: 'வகை (விருப்பம்)',
    kinds: { retailer: 'சில்லறை வியாபாரி', wholesaler: 'மொத்த வியாபாரி', restaurant: 'உணவகம்', distributor: 'விநியோகஸ்தர்', processor: 'பதப்படுத்துபவர்', individual: 'தனிநபர்',
      farmer: 'விவசாயி', tenant: 'குத்தகை விவசாயி', fpo: 'FPO', cooperative: 'கூட்டுறவு', agribusiness: 'வேளாண் வணிகம்' },
    share: { buyer: 'விவசாயி பகுதிக்கும் இதே வணிக விவரங்களைப் பயன்படுத்து', grower: 'வாங்குபவர் பகுதிக்கும் இதே வணிக விவரங்களைப் பயன்படுத்து' },
    shareHelp: 'மற்ற பகுதிக்குத் தனிச் சரிபார்ப்பு உண்டு.', shareBoth: 'இரு பகுதிகளுக்கும் ஒரே வணிக விவரங்கள்', shareBothHelp: 'ஒரே சரிபார்ப்பு வாங்குபவர், விவசாயி இரண்டுக்கும் போதும்.', bothTitle: 'உங்கள் வணிக விவரங்கள்',
    status: { notStarted: 'தொடங்கவில்லை', incomplete: 'முடிக்கவில்லை', pending: 'நிலுவையில்', verified: 'சரிபார்க்கப்பட்டது', actionRequired: 'கவனம் தேவை', reverify: 'மீண்டும் சரிபார்' },
    sample: 'மாதிரிச் சரிபார்ப்பு',
  },
  hi: {
    buyer: { title: 'आपका खरीद व्यवसाय', businessName: 'व्यवसाय का नाम', businessRequired: 'व्यवसाय का नाम दर्ज करें।', location: 'व्यवसाय का स्थान' },
    grower: { title: 'आपका खेत या व्यवसाय', businessName: 'खेत या व्यवसाय का नाम', businessRequired: 'खेत या व्यवसाय का नाम दर्ज करें।', location: 'खेत या काम का स्थान' },
    kind: 'प्रकार (वैकल्पिक)',
    kinds: { retailer: 'खुदरा विक्रेता', wholesaler: 'थोक विक्रेता', restaurant: 'रेस्तराँ', distributor: 'वितरक', processor: 'प्रोसेसर', individual: 'व्यक्तिगत',
      farmer: 'किसान', tenant: 'बटाईदार किसान', fpo: 'FPO', cooperative: 'सहकारी समिति', agribusiness: 'कृषि व्यवसाय' },
    share: { buyer: 'उत्पादक के लिए भी यही व्यवसाय विवरण इस्तेमाल करें', grower: 'खरीदार के लिए भी यही व्यवसाय विवरण इस्तेमाल करें' },
    shareHelp: 'दूसरी भूमिका की जाँच अलग से होगी।', shareBoth: 'दोनों भूमिकाओं के लिए एक जैसी व्यवसाय जानकारी', shareBothHelp: 'एक जाँच खरीदार और किसान दोनों के लिए।', bothTitle: 'आपके व्यवसाय की जानकारी',
    status: { notStarted: 'शुरू नहीं हुआ', incomplete: 'अधूरा', pending: 'लंबित', verified: 'सत्यापित', actionRequired: 'ध्यान दें', reverify: 'फिर सत्यापित करें' },
    sample: 'नमूना जाँच',
  },
};

export const roleStatusLabel = (locale: Locale, status: RoleStatus) => status === 'verified' && businessReviewEnabled ? roleBusinessCopy[locale].sample : roleBusinessCopy[locale].status[status];
