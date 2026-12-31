import type { Locale } from '../onboarding/copy';

// Tamil and Hindi copy require native-speaker review before production release.
export const entitlementCopy = {
 en:{
   voucher:'One-time voucher',readyToUse:'Ready to use',savedForLater:'Saved for later',used:'Used',ready:'Ready to use',saved:'Saved',afterVoucher:'Used after your voucher',oneContact:'1 free contact',
   perContact:(n:string)=>n+' coins per contact',
   addCoins:'Add coins',seePlan:'See plan',manage:'Manage',manageMembership:'Manage membership',
   nextMembership:'Next contact: included in membership',nextVoucher:'Next contact: uses your one-time voucher',
   nextCoins:'Next contact: uses 25 coins',nextPlans:'Next contact: choose membership or coins',nextVerify:'Verify to get your one-time voucher',
   balanceUnavailable:'Balance unavailable',usedVoucher:'One-time voucher used',savedWhileActive:'Saved while your membership is active.',
   bothSaved:'Voucher and coins stay saved while membership is active.',
   shortfall:(n:string)=>'Add '+n+' more for a contact',
   savedVoucherLine:'Your one-time voucher stays saved.',savedCoins:(n:string)=>'Your '+n+' coins stay saved.',
   savedBoth:(n:string)=>'Your one-time voucher and '+n+' coins stay saved.',
 },
 ta:{
   voucher:'ஒருமுறை வவுச்சர்',readyToUse:'பயன்படுத்தலாம்',savedForLater:'பின்னர் பயன்படுத்த சேமிக்கப்பட்டது',used:'பயன்படுத்தப்பட்டது',ready:'பயன்படுத்தலாம்',saved:'சேமிப்பில் உள்ளது',afterVoucher:'வவுச்சருக்குப் பின் பயன்படும்',oneContact:'1 இலவசத் தொடர்பு',
   perContact:(n:string)=>'ஒரு தொடர்புக்கு '+n+' நாணயங்கள்',
   addCoins:'நாணயங்கள் சேர்',seePlan:'திட்டத்தைக் காண்க',manage:'நிர்வகி',manageMembership:'உறுப்பினர் திட்டத்தை நிர்வகி',
   nextMembership:'அடுத்த தொடர்பு: உறுப்பினர் திட்டத்தில் அடங்கும்',nextVoucher:'அடுத்த தொடர்பு: ஒருமுறை வவுச்சர் பயன்படும்',
   nextCoins:'அடுத்த தொடர்பு: 25 நாணயங்கள் பயன்படும்',nextPlans:'அடுத்த தொடர்பு: உறுப்பினர் திட்டம் அல்லது நாணயங்களைத் தேர்ந்தெடு',nextVerify:'ஒருமுறை வவுச்சர் பெற சரிபார்க்கவும்',
   balanceUnavailable:'இருப்புத் தொகை கிடைக்கவில்லை',usedVoucher:'ஒருமுறை வவுச்சர் பயன்படுத்தப்பட்டது',savedWhileActive:'உறுப்பினர் திட்டம் செயலில் இருக்கும்போது சேமிக்கப்படும்.',
   bothSaved:'உறுப்பினர் திட்டம் செயலில் இருக்கும்போது வவுச்சரும் நாணயங்களும் சேமிக்கப்படும்.',
   shortfall:(n:string)=>'தொடர்புக்கு மேலும் '+n+' நாணயங்கள் சேர்',
   savedVoucherLine:'உங்கள் ஒருமுறை வவுச்சர் சேமிக்கப்படும்.',savedCoins:(n:string)=>'உங்கள் '+n+' நாணயங்கள் சேமிக்கப்படும்.',
   savedBoth:(n:string)=>'உங்கள் ஒருமுறை வவுச்சரும் '+n+' நாணயங்களும் சேமிக்கப்படும்.',
 },
 hi:{
   voucher:'एक बार का वाउचर',readyToUse:'इस्तेमाल के लिए तैयार',savedForLater:'बाद के लिए सुरक्षित',used:'इस्तेमाल हुआ',ready:'इस्तेमाल के लिए तैयार',saved:'सुरक्षित',afterVoucher:'वाउचर के बाद लगेंगे',oneContact:'1 मुफ़्त संपर्क',
   perContact:(n:string)=>'हर संपर्क के '+n+' कॉइन',
   addCoins:'कॉइन जोड़ें',seePlan:'प्लान देखें',manage:'प्रबंधित करें',manageMembership:'सदस्यता प्रबंधित करें',
   nextMembership:'अगला संपर्क: सदस्यता में शामिल',nextVoucher:'अगला संपर्क: एक बार का वाउचर लगेगा',
   nextCoins:'अगला संपर्क: 25 कॉइन लगेंगे',nextPlans:'अगला संपर्क: सदस्यता या कॉइन चुनें',nextVerify:'एक बार का वाउचर पाने के लिए सत्यापित करें',
   balanceUnavailable:'बैलेंस उपलब्ध नहीं',usedVoucher:'एक बार का वाउचर इस्तेमाल हुआ',savedWhileActive:'सक्रिय सदस्यता के दौरान सुरक्षित।',
   bothSaved:'सक्रिय सदस्यता के दौरान वाउचर और कॉइन सुरक्षित रहते हैं।',
   shortfall:(n:string)=>'संपर्क के लिए '+n+' कॉइन और जोड़ें',
   savedVoucherLine:'आपका एक बार का वाउचर सुरक्षित रहेगा।',savedCoins:(n:string)=>'आपके '+n+' कॉइन सुरक्षित रहेंगे।',
   savedBoth:(n:string)=>'आपका एक बार का वाउचर और '+n+' कॉइन सुरक्षित रहेंगे।',
 },
} satisfies Record<Locale,unknown>;
