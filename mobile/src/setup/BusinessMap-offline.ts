import type { Camera, Place } from './BusinessMap-provider';
import { towns } from './BusinessMap-offline-data.ts';
import type { Locale } from '../onboarding/copy';

// Static, country-level map for network-denied review only. No device location,
// address queries, pin coordinates or other data are sent to any map service.
export const offlineMap = false;
export const offlineInitialCamera: Camera = { x: 80.2707, y: 13.0827, zoom: 6.5 };
export const offlineMinZoom = 4.5;
export const offlineMaxZoom = 8;
export const offlineCopy = {
  en: { search: 'Search a major city', field: 'City or state', scope: 'Offline · Major cities only. No GPS or street lookup.', hint: 'Tap or drag to select a pin. Pinch or use +/− to zoom.', none: 'Not in this offline city list. Move the pin or enter the address manually.', gps: 'Device location and street search are unavailable offline.', name: 'Natural Earth', pin: 'Map pin' },
  ta: { search: 'முக்கிய நகரத்தைத் தேடுங்கள்', field: 'நகரம் அல்லது மாநிலம்', scope: 'இணையமின்றி முக்கிய நகரங்கள் மட்டும். GPS, தெருத் தேடல் இல்லை.', hint: 'குறியீட்டைத் தேர்வுசெய்ய தட்டவும் அல்லது இழுக்கவும். பெரிதாக்க இரண்டு விரல்கள் அல்லது +/− பயன்படுத்தவும்.', none: 'இந்த நகரப் பட்டியலில் இல்லை. குறியீட்டை நகர்த்தவும் அல்லது முகவரியை உள்ளிடவும்.', gps: 'இணையமின்றி சாதன இருப்பிடமும் தெருத் தேடலும் கிடைக்காது.', name: 'Natural Earth', pin: 'வரைபடக் குறியீடு' },
  hi: { search: 'प्रमुख शहर खोजें', field: 'शहर या राज्य', scope: 'ऑफ़लाइन · प्रमुख शहर। GPS या सड़क खोज नहीं।', hint: 'पिन चुनने के लिए टैप करें या खिसकाएँ। ज़ूम के लिए पिंच या +/− दबाएँ।', none: 'यह शहर ऑफ़लाइन सूची में नहीं है। पिन खिसकाएँ या पता भरें।', gps: 'ऑफ़लाइन डिवाइस स्थान और सड़क की खोज उपलब्ध नहीं हैं।', name: 'Natural Earth', pin: 'नक्शे का पिन' },
} as const;
const aliases: Record<string, [string,string,string?]> = {
  Chennai:['சென்னை','चेन्नई','Madras'], Coimbatore:['கோயம்புத்தூர்','कोयंबटूर','Kovai'], Madurai:['மதுரை','मदुरै'],
  Tiruchirappalli:['திருச்சிராப்பள்ளி','तिरुचिरापल्ली','Trichy'], Salem:['சேலம்','सेलम'], Tirunelveli:['திருநெல்வேலி','तिरुनेलवेली'],
  Bengaluru:['பெங்களூரு','बेंगलुरु','Bangalore'], Hyderabad:['ஹைதராபாத்','हैदराबाद'], Mumbai:['மும்பை','मुंबई','Bombay'],
  Delhi:['டெல்லி','दिल्ली'], 'New Delhi':['புது டெல்லி','नई दिल्ली'], Kolkata:['கொல்கத்தா','कोलकाता','Calcutta'],
  Kochi:['கொச்சி','कोच्चि','Cochin'], Puducherry:['புதுச்சேரி','पुदुचेरी','Pondicherry'],
};
export const townLabel = (name:string, locale:Locale) => locale==='ta' ? aliases[name]?.[0] || name : locale==='hi' ? aliases[name]?.[1] || name : name;
export function searchOfflinePlaces(raw:string,locale:Locale):Place[] {
  const q=raw.trim().toLocaleLowerCase();
  if(q.length<2)return [];
  const matches=towns.filter(row=>[row[0],row[1],row[2],...(aliases[row[0]]||[])].some(v=>v?.toLocaleLowerCase().includes(q)));
  return matches.sort((a,b)=>Number(b[0].toLowerCase()===q)-Number(a[0].toLowerCase()===q)||b[5]-a[5]).slice(0,6).map(([name,,state,x,y])=>({
    label:townLabel(name,locale),detail:state,longitude:x,latitude:y,
    // City/state are known for an explicitly picked city. Never invent anything else.
    fields:{line:'',city:name,state,postcode:''},
  }));
}
export function normalizeOfflineCamera(point:Camera):Camera {
  return {...point,x:Math.min(98,Math.max(67,point.x)),y:Math.min(38,Math.max(6,point.y)),zoom:Math.min(offlineMaxZoom,Math.max(offlineMinZoom,point.zoom))};
}
