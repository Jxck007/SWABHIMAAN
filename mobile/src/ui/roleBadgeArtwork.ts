import type { ImageSourcePropType } from 'react-native';

export type RoleBadgeKind = 'buyer' | 'grower' | 'both';

export const tradingPreferenceBadgeSources = {
  buyer: require('../../assets/trading-preference/buyer.webp'),
  grower: require('../../assets/trading-preference/grower.webp'),
  both: require('../../assets/trading-preference/both.webp'),
} satisfies Record<RoleBadgeKind, ImageSourcePropType>;
