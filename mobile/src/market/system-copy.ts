import type { Locale } from '../onboarding/copy';
const translations:Record<string,[string,string]> = {
 'Confirmation Pending':['உறுதி நிலுவையில்','पुष्टि बाकी'],
 'Action Not Accepted':['நடவடிக்கை ஏற்கப்படவில்லை','कार्रवाई स्वीकार नहीं हुई'],
 'Offer Recorded Locally':['இந்த சாதனத்தில் விலை பதிவு','डिवाइस पर प्रस्ताव दर्ज'],
 'Local submission could not be saved.':['இந்த சாதனத்தில் பதிவைச் சேமிக்க முடியவில்லை.','डिवाइस पर प्रस्ताव सहेजा नहीं जा सका।'],
 'Bid confirmation unavailable.':['விலை உறுதிப்படுத்தப்படவில்லை.','बोली की पुष्टि नहीं हुई।'],
 'Action confirmation unavailable.':['நடவடிக்கை உறுதிப்படுத்தப்படவில்லை.','कार्रवाई की पुष्टि नहीं हुई।'],
 'Counteroffer Received':['எதிர் விலை வந்துள்ளது','नई दर मिली'],
 'Deal Accepted':['ஒப்பந்தம் ஏற்கப்பட்டது','सौदा स्वीकार हुआ'],
 'Bid Rejected':['ஏலம் நிராகரிக்கப்பட்டது','बोली अस्वीकार हुई'],
 'Bid Expired':['ஏலம் காலாவதி','बोली समाप्त'],
 'Bid Not Accepted':['ஏலம் ஏற்கப்படவில்லை','बोली स्वीकार नहीं हुई'],
 'Offer Invalid':['தவறான விலை','अमान्य पेशकश'],
 'Cannot Accept Bid':['ஏலத்தை ஏற்க முடியவில்லை','बोली स्वीकार नहीं हो सकी'],
 'Accept Failed':['ஏற்க முடியவில்லை','स्वीकार नहीं हुआ'],
 'Counteroffer Declined':['எதிர் விலை நிராகரிக்கப்பட்டது','नई दर अस्वीकार हुई'],
 'Bid Withdrawn':['ஏலம் திரும்பப் பெறப்பட்டது','बोली वापस ली गई'],
 'Just now':['இப்போது','अभी'],
 '10m ago':['10 நிமிடங்களுக்கு முன்','10 मिनट पहले'],
 '1d ago':['1 நாள் முன்','1 दिन पहले'],
 'Enter an offer rate in ₹/kg.':['ரூபாயில் அலகு விலையை உள்ளிடு.','प्रति इकाई रुपये में दर भरें।'],
 'Enter a whole ₹ amount (decimals are not supported).':['முழு ரூபாய் தொகையை உள்ளிடு; தசம எண் வேண்டாம்.','पूरे रुपये भरें, दशमलव नहीं।'],
 'Enter digits only for offer rate.':['விலைக்கு எண்கள் மட்டும் உள்ளிடு.','दर में केवल अंक भरें।'],
 'Offer rate must be between ₹1 and ₹9,99,999.':['₹1 முதல் ₹9,99,999 வரை விலை உள்ளிடு.','दर ₹1 से ₹9,99,999 के बीच भरें।'],
 'You cannot place a bid on your own listing.':['உங்கள் சரக்கிற்கே ஏலம் முன்வைக்க முடியாது.','अपनी खेप पर बोली नहीं लगा सकते।'],
 'This lot is currently out of stock.':['இந்தச் சரக்கு கையிருப்பில் இல்லை.','यह खेप अभी उपलब्ध नहीं है।'],
 'Enter a whole number quantity in Kg.':['முழு எண்ணில் அளவை உள்ளிடு.','मात्रा पूरी संख्या में भरें।'],
 'Lot stock or rate changed before submission.':['அனுப்பும் முன் இருப்பு அல்லது விலை மாறியது.','भेजने से पहले स्टॉक या दर बदल गई।'],
};
export function localizeBuyerSystemText(value:string,locale:Locale,unit:'kg'|'box'='kg') {
  if(locale==='en') return value.replace('₹/kg.',`₹/${unit}.`).replace(/\bKg\b/g,unit);
  const choose=(ta:string,hi:string)=>locale==='ta'?ta:hi;
  const translated=translations[value];
  if(translated) return choose(...translated);
  const min=value.match(/^Minimum bid quantity is (\d+) Kg\.$/);
  const max=value.match(/^Quantity cannot exceed available stock \((\d+) Kg\)\.$/);
  const u=unit==='box'?choose('பெட்டி','बक्से'):choose('கிலோ','किलो');
  if(min) return choose(`குறைந்தபட்ச அளவு ${min[1]} ${u}.`,`न्यूनतम मात्रा ${min[1]} ${u} है।`);
  if(max) return choose(`இருப்பை விட அதிகமாக வாங்க முடியாது (${max[1]} ${u}).`,`उपलब्ध स्टॉक से अधिक नहीं (${max[1]} ${u})।`);
  return value;
}
