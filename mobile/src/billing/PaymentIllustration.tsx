import { Image, StyleSheet, Text, View } from 'react-native';
import { LoadingMotion } from '../ui/LoadingMotion';
import { colors } from '../ui/tokens';

const poses={
  processing:require('../../assets/billing/focused.png'),
  pending:require('../../assets/billing/pending.png'),
  cancelled:require('../../assets/billing/cancelled.png'),
  failed:require('../../assets/billing/unsuccessful.png'),
  successful:require('../../assets/billing/success.png'),
  refunded:require('../../assets/billing/success.png'),
};
const states={
  processing:{mark:'···',ink:colors.secondary,tint:colors.border},
  pending:{mark:'◷',ink:'#684B0B',tint:'#F8EDD3'},
  cancelled:{mark:'−',ink:colors.danger,tint:colors.dangerSoft},
  failed:{mark:'×',ink:colors.danger,tint:colors.dangerSoft},
  successful:{mark:'✓',ink:colors.primary,tint:colors.primarySoft},
  refunded:{mark:'↶',ink:colors.primary,tint:colors.primarySoft},
};

export function PaymentIllustration({state,reducedMotion}:{state:keyof typeof poses;reducedMotion:boolean}) {
  const {ink,tint,mark}=states[state];
  return <View style={s.frame} aria-hidden accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
    <View style={[s.ring,{backgroundColor:tint,borderColor:ink+'45'}]}>
      <Image source={poses[state]} style={s.mascot} resizeMode="contain" fadeDuration={0}/>
      <View testID="billing-status-symbol" style={[s.badge,{backgroundColor:tint,borderColor:ink}]}>
        {state==='processing'&&!reducedMotion?<LoadingMotion variant="bouncy" size={22} color={ink}/>:<Text allowFontScaling={false} style={[s.mark,{color:ink}]}>{mark}</Text>}
      </View>
    </View>
  </View>;
}
const s=StyleSheet.create({
  frame:{width:136,height:136,alignItems:'center',justifyContent:'center'},
  ring:{width:124,height:124,borderRadius:62,borderWidth:1,alignItems:'center',justifyContent:'center'},
  mascot:{width:104,height:104},
  badge:{position:'absolute',width:30,height:30,borderRadius:15,borderWidth:1,right:-4,bottom:-4,alignItems:'center',justifyContent:'center'},
  mark:{fontSize:19,lineHeight:23,fontWeight:'bold',textAlign:'center'},
});
