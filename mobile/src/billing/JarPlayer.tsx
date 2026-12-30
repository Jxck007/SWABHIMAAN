import LottieView from 'lottie-react-native';
import { StyleSheet } from 'react-native';

export function JarPlayer({done}:{done:()=>void}) {
  return <LottieView source={require('../../assets/billing/coin-jar.json')}
    style={StyleSheet.absoluteFill} autoPlay loop={false} resizeMode="contain"
    onAnimationFinish={cancelled=>{if(!cancelled) done();}} onAnimationFailure={done}/>;
}
