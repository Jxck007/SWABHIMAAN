import type { Locale } from '../onboarding/copy';

// Tamil and Hindi copy require native-speaker review before production release.
export const entitlementCopy = {
 en:{
   freePass:'Free pass',ready:'Ready',saved:'Saved',afterPass:'Used after your pass',oneContact:'1 free contact',
   addCoins:'Add coins',seePlan:'See plan',nextMembership:'Next contact: included in membership',nextPass:'Next contact: uses your free pass',
   nextCoins:'Next contact: uses 25 coins',nextPlans:'Next contact: choose membership or coins',nextVerify:'Verify to get one free pass',
   balanceUnavailable:'Balance unavailable',usedPass:'Free pass used',savedWhileActive:'Saved while your membership is active',
   shortfall:(n:string)=>'Add '+n+' more for a contact',
   savedPass:'Your free pass stays saved.',savedCoins:(n:string)=>'Your '+n+' coins stay saved.',
   savedBoth:(n:string)=>'Your free pass and '+n+' coins stay saved.',
 },
 ta:{
   freePass:'இலவச பாஸ்',ready:'பயன்படுத்தலாம்',saved:'சேமிக்கப்பட்டுள்ளது',afterPass:'பாஸுக்குப் பின் பயன்படுத்தலாம்',oneContact:'1 இலவசத் தொடர்பு',
   addCoins:'நாணயங்கள் சேர்',seePlan:'திட்டத்தைக் காண்க',nextMembership:'அடுத்த தொடர்பு: சந்தாவில் அடங்கும்',nextPass:'அடுத்த தொடர்பு: இலவச பாஸ் பயன்படும்',
   nextCoins:'அடுத்த தொடர்பு: 25 நாணயங்கள் பயன்படும்',nextPlans:'அடுத்த தொடர்பு: சந்தா அல்லது நாணயங்களைத் தேர்ந்தெடு',nextVerify:'ஒரு இலவச பாஸ் பெற சரிபார்',
   balanceUnavailable:'இருப்புத் தொகை கிடைக்கவில்லை',usedPass:'இலவச பாஸ் பயன்படுத்தப்பட்டது',savedWhileActive:'சந்தா செயலில் இருக்கும்போது சேமிக்கப்படும்',
   shortfall:(n:string)=>'தொடர்புக்கு மேலும் '+n+' நாணயங்கள் சேர்',
   savedPass:'உங்கள் இலவச பாஸ் சேமிக்கப்படும்.',savedCoins:(n:string)=>'உங்கள் '+n+' நாணயங்கள் சேமிக்கப்படும்.',
   savedBoth:(n:string)=>'உங்கள் இலவச பாஸ் மற்றும் '+n+' நாணயங்கள் சேமிக்கப்படும்.',
 },
 hi:{
   freePass:'मुफ़्त पास',ready:'तैयार',saved:'सुरक्षित',afterPass:'पास के बाद इस्तेमाल होगा',oneContact:'1 मुफ़्त संपर्क',
   addCoins:'कॉइन जोड़ें',seePlan:'प्लान देखें',nextMembership:'अगला संपर्क: सदस्यता में शामिल',nextPass:'अगला संपर्क: मुफ़्त पास लगेगा',
   nextCoins:'अगला संपर्क: 25 कॉइन लगेंगे',nextPlans:'अगला संपर्क: सदस्यता या कॉइन चुनें',nextVerify:'एक मुफ़्त पास पाने के लिए सत्यापित करें',
   balanceUnavailable:'बैलेंस उपलब्ध नहीं',usedPass:'मुफ़्त पास इस्तेमाल हुआ',savedWhileActive:'सक्रिय सदस्यता के दौरान सुरक्षित',
   shortfall:(n:string)=>'संपर्क के लिए '+n+' कॉइन और जोड़ें',
   savedPass:'आपका मुफ़्त पास सुरक्षित रहेगा।',savedCoins:(n:string)=>'आपके '+n+' कॉइन सुरक्षित रहेंगे।',
   savedBoth:(n:string)=>'आपका मुफ़्त पास और '+n+' कॉइन सुरक्षित रहेंगे।',
 },
} satisfies Record<Locale,unknown>;
