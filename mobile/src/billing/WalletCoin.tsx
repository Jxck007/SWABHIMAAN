import { Image } from 'react-native';

// Exact owner-approved Crown Octagon token. A decorative identity mark only;
// numeric coin balances and payment amounts remain accessible as text.
export function WalletCoin({size=24,testID='wallet-coin'}:{size?:number;testID?:string}){
 return <Image testID={testID} source={require('../../assets/billing/wallet-coin-crown-octagon.png')}
   fadeDuration={0} accessible={false} aria-hidden importantForAccessibility="no-hide-descendants" resizeMode="contain"
   style={{width:size,height:size,flexShrink:0}}/>;
}
