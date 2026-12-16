import { Image, StyleSheet, View } from 'react-native';
import type { Locale } from '../onboarding/copy';
import { usedVoucherArt, voucherArt } from './reward-art';
import { rewardCopy } from './reward-copy';

export function ProfileRewards({locale,reward}:{locale:Locale;reward:'available'|'used'}) {
  const copy=rewardCopy[locale];
  return <View testID="profile-voucher" style={styles.ticket}>
    <View testID="profile-voucher-art" accessible accessibilityRole="image" accessibilityLanguage={locale}
      accessibilityLabel={`${copy.contact}. ${copy.terms}${reward==='used'?' '+copy.used+'.':''}`} style={styles.art}>
      <Image source={(reward==='used'?usedVoucherArt:voucherArt)[locale]} resizeMode="contain"
        accessible={false} aria-hidden style={styles.art}/>
    </View>
  </View>;
}
const styles=StyleSheet.create({
  ticket:{width:'100%',maxWidth:360,aspectRatio:1.6,alignSelf:'center'},
  art:{width:'100%',height:'100%'},
});
