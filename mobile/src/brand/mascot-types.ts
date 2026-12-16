import type { ImageSourcePropType } from 'react-native';
import type { LottieViewProps } from 'lottie-react-native';
import type { cues } from './mascot-playback';

export type MascotEvent = keyof typeof cues;
export type MascotGuideProps = {
  size: number;
  label?: string;
  fallback?: ImageSourcePropType;
  source?: LottieViewProps['source'];
  event?: MascotEvent;
  /** Semantic one-shot events can be replayed by incrementing this value. */
  eventRevision?: number;
};
