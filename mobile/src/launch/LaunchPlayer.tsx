import LottieView from 'lottie-react-native';
import { StyleSheet } from 'react-native';
import type { LaunchPlayerProps } from './types';

const sources = {
  first: require('../../assets/launch/swabhimaan_first_launch.json'),
  returning: require('../../assets/launch/swabhimaan_quick_logo_pop.json'),
};

export function LaunchPlayer({ variant, ready, finished, failed }: LaunchPlayerProps) {
  return <LottieView source={sources[variant]} autoPlay loop={false} resizeMode="contain"
    style={StyleSheet.absoluteFill} onAnimationLoaded={ready}
    onAnimationFinish={cancelled => { if (!cancelled) finished(); }} onAnimationFailure={failed} />;
}
