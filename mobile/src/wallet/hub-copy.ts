import type { Locale } from '../onboarding/copy';

const en = {
  title: 'Wallet, Passes & Vouchers', overview: 'Overview', history: 'History', plans: 'Plans',
  lockedRow: 'Verify to unlock voucher & wallet', voucherReady: '1 voucher ready', activePass: 'Active pass',
  pass: 'Active Pass', noPass: 'No active pass', seePlans: 'See plans', manage: 'Manage', autoRenewOff: 'Auto-renew: Off',
  vouchers: 'Vouchers', voucherName: '1 free contact voucher', voucherReadyState: 'Ready to use', voucherSaved: 'Saved until your pass ends',
  voucherLocked: 'Locked until you verify', noVouchers: 'No vouchers available', use: 'Use', verify: 'Verify',
  billing: 'Payment & Billing', methods: 'Payment methods', methodsNote: 'UPI or cards', renewal: 'Auto-renewal settings', receipts: 'Download receipts / invoices',
  methodsBody: 'You choose a UPI app or a card each time you pay. No payment method is saved in this app.',
  renewalBody: 'Auto-renewal is off. A plan ends on its expiry date and you are not charged again unless you buy it.',
  all: 'All', coins: 'Coins', passes: 'Passes', redeemed: 'Voucher redeemed', receipt: 'Receipt', share: 'Share receipt',
  sampleReceipt: 'Sample record from a demo payment. It is not a tax invoice.',
  current: 'Current plan', renew: 'Renew', get: 'Continue', later: (date: string) => 'You can renew or change plan after ' + date + '.',
};
type Copy = typeof en;

export const hubCopy: Record<Locale, Copy> = {
  en,
  ta: {
    title: 'வாலெட், பாஸ்கள் & வவுச்சர்கள்', overview: 'மேலோட்டம்', history: 'வரலாறு', plans: 'திட்டங்கள்',
    lockedRow: 'வவுச்சர், வாலெட்டைத் திறக்கச் சரிபார்க்கவும்', voucherReady: '1 வவுச்சர் தயார்', activePass: 'செயலில் உள்ள பாஸ்',
    pass: 'செயலில் உள்ள பாஸ்', noPass: 'செயலில் பாஸ் இல்லை', seePlans: 'திட்டங்களைப் பார்', manage: 'நிர்வகி', autoRenewOff: 'தானாகப் புதுப்பித்தல்: இல்லை',
    vouchers: 'வவுச்சர்கள்', voucherName: '1 இலவசத் தொடர்பு வவுச்சர்', voucherReadyState: 'பயன்படுத்தலாம்', voucherSaved: 'பாஸ் முடியும் வரை சேமிப்பில்',
    voucherLocked: 'சரிபார்க்கும் வரை பூட்டப்பட்டது', noVouchers: 'வவுச்சர் எதுவும் இல்லை', use: 'பயன்படுத்து', verify: 'சரிபார்',
    billing: 'கட்டணம் & பில்லிங்', methods: 'கட்டண முறைகள்', methodsNote: 'UPI அல்லது கார்டு', renewal: 'தானியங்கு புதுப்பிப்பு அமைப்பு', receipts: 'ரசீதுகள் / இன்வாய்ஸ்கள்',
    methodsBody: 'ஒவ்வொரு முறை செலுத்தும்போதும் UPI செயலி அல்லது கார்டைத் தேர்ந்தெடுப்பீர்கள். இந்தச் செயலியில் எந்தக் கட்டண முறையும் சேமிக்கப்படாது.',
    renewalBody: 'தானியங்கு புதுப்பிப்பு இல்லை. திட்டம் காலாவதி தேதியில் முடியும்; நீங்கள் வாங்காமல் மீண்டும் கட்டணம் வசூலிக்கப்படாது.',
    all: 'அனைத்தும்', coins: 'காயின்கள்', passes: 'பாஸ்கள்', redeemed: 'வவுச்சர் பயன்படுத்தப்பட்டது', receipt: 'ரசீது', share: 'ரசீதைப் பகிர்',
    sampleReceipt: 'இது மாதிரிக் கட்டணத்தின் பதிவு. வரி இன்வாய்ஸ் அல்ல.',
    current: 'தற்போதைய திட்டம்', renew: 'புதுப்பி', get: 'தொடர்க', later: date => date + ' பிறகு புதுப்பிக்கலாம் அல்லது திட்டத்தை மாற்றலாம்.',
  },
  hi: {
    title: 'वॉलेट, पास और वाउचर', overview: 'सारांश', history: 'इतिहास', plans: 'प्लान',
    lockedRow: 'वाउचर और वॉलेट खोलने के लिए सत्यापन करें', voucherReady: '1 वाउचर तैयार', activePass: 'चालू पास',
    pass: 'चालू पास', noPass: 'कोई चालू पास नहीं', seePlans: 'प्लान देखें', manage: 'प्रबंधित करें', autoRenewOff: 'ऑटो-रिन्यू: बंद',
    vouchers: 'वाउचर', voucherName: '1 मुफ़्त संपर्क वाउचर', voucherReadyState: 'इस्तेमाल के लिए तैयार', voucherSaved: 'पास खत्म होने तक सुरक्षित',
    voucherLocked: 'सत्यापन तक बंद', noVouchers: 'कोई वाउचर नहीं', use: 'इस्तेमाल करें', verify: 'सत्यापित करें',
    billing: 'भुगतान और बिलिंग', methods: 'भुगतान के तरीके', methodsNote: 'UPI या कार्ड', renewal: 'ऑटो-रिन्यू सेटिंग', receipts: 'रसीदें / इनवॉइस',
    methodsBody: 'हर भुगतान पर आप UPI ऐप या कार्ड चुनते हैं। इस ऐप में कोई भुगतान तरीका सेव नहीं होता।',
    renewalBody: 'ऑटो-रिन्यू बंद है। प्लान अपनी समाप्ति तारीख पर खत्म होता है और आपके खरीदे बिना दोबारा शुल्क नहीं लगता।',
    all: 'सभी', coins: 'कॉइन', passes: 'पास', redeemed: 'वाउचर इस्तेमाल हुआ', receipt: 'रसीद', share: 'रसीद साझा करें',
    sampleReceipt: 'यह नमूना भुगतान का रिकॉर्ड है, टैक्स इनवॉइस नहीं।',
    current: 'मौजूदा प्लान', renew: 'रिन्यू करें', get: 'आगे बढ़ें', later: date => date + ' के बाद आप रिन्यू या प्लान बदल सकते हैं।',
  },
};
