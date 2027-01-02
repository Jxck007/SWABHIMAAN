import { normalizeCategory } from './categories';
import { createContext, useContext } from 'react';
import { type DashboardLocale } from './dashboard-copy';
export const GrowerLocaleContext = createContext<{locale:DashboardLocale; changeLocale:(locale:DashboardLocale)=>void}>({locale:'en',changeLocale:()=>{}});
export function useGrowerLocale() {
  const {locale,changeLocale} = useContext(GrowerLocaleContext);
  const t = (en:string, ta:string, hi:string) => locale === 'ta' ? ta : locale === 'hi' ? hi : en;
  const unit = (value:string) => value === 'kg' ? t('kg','கிலோ','किलो') : value === 'box' ? t('box','பெட்டி','बक्सा') : value;
  const category = (value:string) => ({Fruits:t('Fruits','பழங்கள்','फल'),Vegetables:t('Vegetables','காய்கறிகள்','सब्ज़ियाँ'),Grains:t('Grains','தானியங்கள்','अनाज'),Pulses:t('Pulses','பருப்பு வகைகள்','दालें'),Spices:t('Spices','மசாலா','मसाले')} as Record<string,string>)[normalizeCategory(value)] ?? value;
  const grade = (value:string) => ({'Grade A':t('Grade A','தரம் A','ग्रेड A'),'Grade A+':t('Grade A+','தரம் A+','ग्रेड A+'),'Grade B':t('Grade B','தரம் B','ग्रेड B'),'Organic Certified':t('Organic Certified','இயற்கைச் சான்று','जैविक प्रमाणित')} as Record<string,string>)[value] ?? value;
  return {locale,t,unit,category,grade,changeLocale};
}
