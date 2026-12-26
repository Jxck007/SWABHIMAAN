import { useCallback,useEffect,useRef,useState } from 'react';
import { Animated,Easing,Image,Platform,Pressable,StyleSheet,Text,View } from 'react-native';
import { languageFonts,type Locale } from '../onboarding/copy';
import { giftArt } from '../rewards/reward-art';
import { GiftMedia } from '../rewards/GiftMedia';
import { useMotionPreference } from '../ui/useReducedMotion';
import { PrimaryButton } from '../ui/PrimaryButton';
import { colors,radius,space } from '../ui/tokens';
import { reviewBillingCopy } from './review-copy';
export function MembershipReveal({locale,onSave}:{locale:Locale;onSave:()=>void}){
 const c=reviewBillingCopy[locale],font=languageFonts(locale),preference=useMotionPreference(),reduced=preference!==false;
 const [phase,setPhase]=useState<'sealed'|'opening'|'revealed'>('sealed');
 useEffect(()=>{if(preference===true)setPhase('revealed');},[preference]);
 const [ready,setReady]=useState(false);
 const progress=useRef(new Animated.Value(0)).current;
 const mediaReady=useCallback((v:boolean)=>setReady(v),[]);
 const open=()=>{if(phase!=='sealed'||preference===null)return;if(reduced){setPhase('revealed');return;}setPhase('opening');};
 useEffect(()=>{if(phase!=='opening')return;if(reduced){setPhase('revealed');return;}
  const anim=Animated.timing(progress,{toValue:1,duration:760,easing:Easing.out(Easing.cubic),useNativeDriver:Platform.OS!=='web'});
  const fallback=setTimeout(()=>setPhase('revealed'),850);
  anim.start(({finished})=>{if(finished)setPhase('revealed');});return()=>{clearTimeout(fallback);anim.stop();};
 },[phase,progress,reduced]);
 return <View testID="membership-gift" style={styles.wrap}>
 {phase!=='revealed'?<>
 <Pressable accessibilityRole="button" accessibilityLabel={c.openGift} testID="membership-gift-open" onPress={open} disabled={phase==='opening'} style={styles.gift}>
   <Animated.View style={[StyleSheet.absoluteFill,{opacity:ready?0:progress.interpolate({inputRange:[0,1],outputRange:[1,0]}),transform:[{scale:progress.interpolate({inputRange:[0,1],outputRange:[1,1.05]})}]}]}>
      <Image source={giftArt} resizeMode="contain" style={styles.art}/>
   </Animated.View>
   <GiftMedia phase={phase} reduced={reduced} onReady={mediaReady}/>
 </Pressable>
 <Text style={[styles.label,{fontFamily:font.strong}]}>{c.openGift}</Text></>:<>
 <Pressable testID="membership-gift-card" accessibilityRole="button" accessibilityLabel={c.save} onPress={onSave} style={styles.card}>
   <Image source={require('../../assets/profile/subscription-foil.jpg')} style={StyleSheet.absoluteFill} resizeMode="cover" accessible={false}/>
   <Text style={[styles.brand,{fontFamily:font.strong}]}>SWABHIMAAN</Text>
   <Text style={[styles.title,{fontFamily:font.strong}]}>{c.card}</Text>
   <Text style={[styles.sub,{fontFamily:font.regular}]}>{c.included}</Text>
 </Pressable><PrimaryButton testID="membership-gift-save" label={c.save} onPress={onSave} labelFontFamily={font.strong}/></>}
 </View>;
}
const styles=StyleSheet.create({wrap:{gap:space.sm,alignItems:'center'},gift:{width:170,height:160,position:'relative'},art:{width:'100%',height:'100%'},label:{color:colors.text,fontSize:15,textAlign:'center'},card:{width:'100%',maxWidth:310,aspectRatio:1.75,borderRadius:radius.panel,overflow:'hidden',padding:space.base,backgroundColor:colors.primary,justifyContent:'space-between'},brand:{color:colors.onPrimary,fontSize:13},title:{color:colors.onPrimary,fontSize:21},sub:{color:colors.onPrimary,fontSize:13}});
