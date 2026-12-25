import type { RefObject } from 'react';
import type { View } from 'react-native';
import type { Locale } from '../onboarding/copy';

export type RewardProps = {
  visible: boolean;
  locale: Locale;
  presentationOnly?: boolean;
  onDismiss: () => void;
  profileTarget: RefObject<View | null>;
};
