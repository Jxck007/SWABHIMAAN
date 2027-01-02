import type { ImageSourcePropType } from 'react-native';

export type RoleBadgeKind = 'buyer' | 'grower' | 'both';

/** The one set of approved Buyer, Grower and Both badges, used before and after sign-in. */
export const roleBadgeSources = {
  buyer: require('../../assets/trading-preference/buyer.webp'),
  grower: require('../../assets/trading-preference/grower.webp'),
  both: require('../../assets/trading-preference/both.webp'),
} satisfies Record<RoleBadgeKind, ImageSourcePropType>;
