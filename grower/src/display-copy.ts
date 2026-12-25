import type { DashboardLocale } from './dashboard-copy';

export type Translate = (en:string,ta:string,hi:string)=>string;
export function translator(locale:DashboardLocale):Translate {
  return (en,ta,hi) => locale === 'ta' ? ta : locale === 'hi' ? hi : en;
}
export function displayUnit(value:string,t:Translate) {
  return value === 'kg' ? t('kg','கிலோ','किलो') : value === 'box' ? t('box','பெட்டி','बक्सा') : value;
}
export function displayTime(value:string,locale:DashboardLocale) {
  if(locale==='en') return value;
  const t=translator(locale);
  const relative=value.match(/^(\d+)(m|h|d) ago$/);
  if(relative){
    const [,n,u]=relative;
    return u==='m'?t(value,`${n} நிமிடங்களுக்கு முன்`,`${n} मिनट पहले`):u==='h'?t(value,`${n} மணி நேரத்திற்கு முன்`,`${n} घंटे पहले`):t(value,`${n} நாட்களுக்கு முன்`,`${n} दिन पहले`);
  }
  if(value==='Just now') return t(value,'இப்போது','अभी');
  const day=value.match(/^(Today|Yesterday)(?:, (.+))?$/);
  if(day) {
    const prefix=day[1]==='Today'?t('Today','இன்று','आज'):t('Yesterday','நேற்று','कल');
    if(!day[2])return prefix;
    // Preserve the reported clock reading without inventing a date/time zone.
    return `${prefix}, ${day[2].replace(/\bAM\b/,t('AM','காலை','सुबह')).replace(/\bPM\b/,t('PM','மாலை','शाम'))}`;
  }
  if(/^[A-Z][a-z]{2} \d{1,2}, \d{4}$/.test(value)) {
    const date=new Date(value+' 12:00:00 UTC');
    if(!Number.isNaN(date.valueOf()))return new Intl.DateTimeFormat(locale==='ta'?'ta-IN':'hi-IN',{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'}).format(date);
  }
  return value;
}
/** Translate only known app-generated suffixes, never rewrite grower-entered produce names or reasons. */
export function displayNotificationDetail(value:string,locale:DashboardLocale) {
  if(locale==='en')return value;
  const t=translator(locale), split=value.lastIndexOf(' · ');
  if(split<0)return value;
  const head=value.slice(0,split),suffix=value.slice(split+3);
  if(suffix==='Waiting on buyer response.')return `${head} · ${t(suffix,'வாங்குபவர் பதில் நிலுவையில்.','खरीदार के जवाब का इंतज़ार।')}`;
  const accepted=suffix.match(/^([\d,]+) (kg|box) @ (₹[\d,.]+)\/(kg|box)( accepted\.)?$/);
  if(accepted){const [,qty,unit,rate,rateUnit,isAccepted]=accepted;return `${head} · ${qty} ${displayUnit(unit,t)} @ ${rate}/${displayUnit(rateUnit,t)}${isAccepted?t(isAccepted,' ஏற்கப்பட்டது.',' स्वीकार हुआ।'):''}`;}
  const expired=suffix.match(/^([\d,]+) (kg|box) 12h timer ended\.$/);
  if(expired)return `${head} · ${expired[1]} ${displayUnit(expired[2],t)} ${t('12h timer ended.','12 மணி நேரம் முடிந்தது.','12 घंटे पूरे हुए।')}`;
  const counter=suffix.match(/^(₹[\d,.]+)\/(kg|box)$/);
  if(counter)return `${head} · ${counter[1]}/${displayUnit(counter[2],t)}`;
  return value;
}
export function samplePhotoName(value:string,t:Translate) {
  const names:Record<string,string>={
    'Shimla Apples':t('Shimla Apples','சிம்லா ஆப்பிள்','शिमला सेब'),
    'Nashik Tomatoes':t('Nashik Tomatoes','நாசிக் தக்காளி','नासिक टमाटर'),
    'Alphonso Mangoes':t('Alphonso Mangoes','அல்போன்சா மாம்பழம்','अल्फांसो आम'),
    'Kinnaur Pears':t('Kinnaur Pears','கின்னவுர் பேரிக்காய்','किन्नौर नाशपाती'),
    'Red Onions':t('Red Onions','சிவப்பு வெங்காயம்','लाल प्याज़'),
    'Basmati Paddy':t('Basmati Paddy','பாஸ்மதி நெல்','बासमती धान'),
  };
  return names[value]??value;
}
