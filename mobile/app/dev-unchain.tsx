// Temporary route on the screenshot branch only: plays the voucher's chain break in isolation.
import { useState } from 'react';
import { View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { LockedVoucher } from '../src/profile/LockedVoucher';

export default function DevUnchain() {
  const locale = (useLocalSearchParams<{ l?: string }>().l ?? 'en') as 'en' | 'ta' | 'hi';
  const [w, setW] = useState(0);
  const [done, setDone] = useState(false);
  return <View style={{ flex: 1, padding: 16, backgroundColor: '#FFF9EA' }}>
    <View testID="dev-stage" onLayout={e => setW(e.nativeEvent.layout.width)}>
      {w > 0 && <LockedVoucher locale={locale} width={w} breaking onBroken={() => setDone(true)}/>}
    </View>
    {done && <View testID="dev-done"/>}
  </View>;
}
