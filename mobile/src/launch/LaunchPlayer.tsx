import LottieView from 'lottie-react-native';
import { useMemo } from 'react';
import { StyleSheet } from 'react-native';
import { useTheme } from '../ui/theme';
import { launchArt } from './art';
import type { LaunchPlayerProps } from './types';

const sources = {
  first: require('../../assets/launch/swabhimaan_first_launch.json'),
  returning: require('../../assets/launch/swabhimaan_quick_logo_pop.json'),
};

export function LaunchPlayer({ variant, ready, finished, failed }: LaunchPlayerProps) {
  const dark = useTheme().scheme === 'dark';
  const source = useMemo(() => launchArt(sources[variant], dark), [variant, dark]);
  return <LottieView source={source} autoPlay loop={false} resizeMode="contain"
    style={StyleSheet.absoluteFill} onAnimationLoaded={ready}
    onAnimationFinish={cancelled => { if (!cancelled) finished(); }} onAnimationFailure={failed} />;
}
