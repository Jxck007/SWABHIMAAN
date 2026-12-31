import LottieView from 'lottie-react-native';
import { StyleSheet } from 'react-native';
import type { LottieFile } from './coin-lottie';

/** Plays once and rests on the last frame, or goes straight to it. */
export function LottieScene({ source, atEnd }: { source: LottieFile; atEnd: boolean }) {
  return atEnd
    ? <LottieView key="end" source={source as never} progress={1} loop={false} resizeMode="contain" style={StyleSheet.absoluteFill}/>
    : <LottieView key="play" source={source as never} autoPlay loop={false} resizeMode="contain" style={StyleSheet.absoluteFill}/>;
}
