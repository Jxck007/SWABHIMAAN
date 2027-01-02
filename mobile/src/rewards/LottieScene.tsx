import LottieView from 'lottie-react-native';
import { StyleSheet } from 'react-native';
import type { LottieFile } from './coin-lottie';

/** Plays once and rests on the last frame, or goes straight to it. `loop` keeps playing. */
export function LottieScene({ source, atEnd, loop = false }: { source: LottieFile; atEnd: boolean; loop?: boolean }) {
  return atEnd
    ? <LottieView key="end" source={source as never} progress={1} loop={false} resizeMode="contain" style={StyleSheet.absoluteFill}/>
    : <LottieView key="play" source={source as never} autoPlay loop={loop} resizeMode="contain" style={StyleSheet.absoluteFill}/>;
}
