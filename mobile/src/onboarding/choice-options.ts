import { languages, onboardingCopy, roles, type Locale } from './copy';

const badges={en:'A',ta:'அ',hi:'अ'} as const;
const roleIcons={
  buyer:require('../../assets/trading-preference/buyer.webp'),
  grower:require('../../assets/trading-preference/grower.webp'),
  both:require('../../assets/trading-preference/both.webp'),
} as const;

export const languageOptions=languages.map(option=>({
  ...option,locale:option.id,artwork:{kind:'letter' as const,text:badges[option.id]},
}));

export const tradingOptions=(locale:Locale)=>roles.map(id=>({
  id,label:onboardingCopy[locale].roleLabels[id],locale,artwork:{kind:'icon' as const,source:roleIcons[id]},
}));
