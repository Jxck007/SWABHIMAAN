import { useThemedStyles } from '../ui/theme';
import type { ThemeColors } from '../ui/tokens';
import { StyleSheet, View } from 'react-native';
import { BrandWordmark } from '../brand/BrandWordmark';
import { size, space } from '../ui/tokens';
import { type Locale } from './copy';
import { freshOf } from './fresh-theme';
import { useFreshScene } from './FreshSceneHost';
import { OnboardingHeader } from './OnboardingHeader';
import { StepProgress, type ProgressFlow } from './StepProgress';

/** Reserve identical top geometry, even on Welcome or returning sign-in
 * where progress is intentionally not shown. No invisible interactive item. */
export function FreshChrome({locale,backLabel,onBack,flow='onboarding',completed,compact=false}:{locale:Locale;backLabel?:string;onBack?:()=>void;flow?:ProgressFlow;completed?:number;compact?:boolean}){
  const styles = useThemedStyles(createStyles);

 const {header}=useFreshScene();
 return <View testID="fresh-common-chrome" style={[styles.chrome,{height:compact?60:header}]}>
  <View style={styles.top}>{onBack?<OnboardingHeader locale={locale} backLabel={backLabel??'Back'} onBack={onBack}/>:<BrandWordmark testID="welcome-brand"/>}</View>
  {!compact&&completed!==undefined&&flow!=='returning'&&<StepProgress freshTone locale={locale} flow={flow} completed={completed}/>}
 </View>;
}
const createStyles = (colors: ThemeColors) => {
  const fresh = freshOf(colors);
  return StyleSheet.create({
 chrome:{width:'100%',maxWidth:size.contentMax,alignSelf:'center',paddingHorizontal:space.xl,paddingTop:space.sm,gap:space.xs,backgroundColor:fresh.cream},
 top:{height:48,justifyContent:'center'},
});
};
