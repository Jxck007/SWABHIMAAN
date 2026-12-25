import { useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { languageFonts, type Locale } from '../onboarding/copy';
import { colors, radius, space, type } from '../ui/tokens';
import { addressSummary, type BusinessAddress } from './address';
import { addressCopy } from './address-copy';
import { businessCopy } from './business-copy';

export function BusinessLocationPicker({locale,address,openMap,openManual,disabled=false}:{
  locale:Locale;address?:BusinessAddress;openMap?:()=>void;openManual:()=>void;disabled?:boolean;
}) {
  const [focus,setFocus]=useState<'map'|'manual'|'edit'|null>(null);
  const details=businessCopy[locale], labels=addressCopy[locale], font=languageFonts(locale, Platform.OS === 'web');
  const strong={fontFamily:font.strong}, regular={fontFamily:font.regular};
  if(address) return <Pressable testID="business-location-edit" accessibilityRole="button"
    accessibilityLabel={labels.edit+': '+addressSummary(address)} accessibilityLanguage={locale} accessibilityState={{disabled}}
    disabled={disabled} onPress={openManual} onFocus={e=>{if(Platform.OS!=='web'||(e.target as unknown as HTMLElement)?.matches?.(':focus-visible'))setFocus('edit');}} onBlur={()=>setFocus(null)}
    style={({pressed})=>[styles.summary,pressed&&styles.pressed,focus==='edit'&&styles.focus,disabled&&styles.disabled]}>
    <Text testID="business-location-summary" style={[styles.summaryText,regular]}>{addressSummary(address)}</Text>
    <Text aria-hidden style={styles.icon}>›</Text>
  </Pressable>;
  return <View style={styles.group}>
    {!openMap && <Text testID="business-map-unavailable" style={[styles.note,regular]}>{details.offlineMap}</Text>}
    <View style={styles.card}>
    {!!openMap && <Pressable testID="business-map-expand" accessibilityRole="button" accessibilityLabel={labels.chooseMap}
      onPress={openMap} disabled={disabled} accessibilityLanguage={locale} accessibilityState={{disabled}}
      onFocus={e=>{if(Platform.OS!=='web'||(e.target as unknown as HTMLElement)?.matches?.(':focus-visible'))setFocus('map');}}
      onBlur={()=>setFocus(null)}
      style={({pressed})=>[styles.mapControl,pressed&&styles.pressed,focus==='map'&&styles.focus,disabled&&styles.disabled]}>
      <View testID="business-map-thumbnail" style={styles.preview} aria-hidden pointerEvents="none">
        <View style={styles.park}/><View style={styles.water}/>
        <View style={[styles.street,styles.main]}/><View style={[styles.street,styles.cross]}/>
        <View style={[styles.street,styles.side]}/><View style={[styles.street,styles.side2]}/>
        <View style={styles.pin}><View style={styles.dot}/></View>
      </View>
      <Text style={[styles.choose,strong]}>{labels.chooseMap}</Text>
      <Text aria-hidden style={styles.icon}>⤢</Text>
    </Pressable>}
    <Pressable testID="business-location-manual" accessibilityRole="button" accessibilityLabel={details.manual} onPress={openManual} disabled={disabled} accessibilityLanguage={locale} accessibilityState={{disabled}}
      onFocus={e=>{if(Platform.OS!=='web'||(e.target as unknown as HTMLElement)?.matches?.(':focus-visible'))setFocus('manual');}}
      onBlur={()=>setFocus(null)}
      style={({pressed})=>[styles.manual,!openMap&&styles.single,pressed&&styles.pressed,focus==='manual'&&styles.focus,disabled&&styles.disabled]}>
      <View style={styles.pencilBox} aria-hidden><View style={styles.pencil} /></View>
      <Text style={[styles.manualText,strong]}>{details.manual}</Text><Text aria-hidden style={styles.icon}>›</Text>
    </Pressable>
    </View>
  </View>;
}
const styles=StyleSheet.create({
  group:{gap:space.xs},
  note:{...type.caption,color:colors.secondary},
  single:{borderTopWidth:0,minHeight:56},
  disabled:{opacity:0.6},
  card:{borderWidth:1,borderColor:colors.controlBorder,borderRadius:radius.control,backgroundColor:colors.surface,overflow:'hidden'},
  mapControl:{minHeight:68,paddingHorizontal:space.md,paddingVertical:space.sm,flexDirection:'row',alignItems:'center',gap:space.md},
  pressed:{backgroundColor:colors.primarySoft},
  focus:{outlineStyle:'solid',outlineWidth:2,outlineColor:colors.focus,outlineOffset:-2},
  preview:{width:68,height:50,backgroundColor:'#E7ECE1',borderRadius:8,overflow:'hidden',alignItems:'center',justifyContent:'center'},
  park:{position:'absolute',width:'33%',height:26,top:4,right:3,backgroundColor:'#D5E4CF',borderRadius:12,transform:[{rotate:'-14deg'}]},
  water:{position:'absolute',width:16,height:85,left:8,top:-15,backgroundColor:'#D2E5E3',transform:[{rotate:'28deg'}]},
  street:{position:'absolute',backgroundColor:'#FAFBF6'},
  main:{height:7,width:'120%',top:28,transform:[{rotate:'-13deg'}]},
  cross:{height:6,width:'120%',top:17,transform:[{rotate:'21deg'}]},
  side:{width:5,height:90,left:'27%',top:-20,transform:[{rotate:'10deg'}]},
  side2:{width:4,height:95,right:'25%',top:-20,transform:[{rotate:'-16deg'}]},
  pin:{width:21,height:21,backgroundColor:colors.primary,borderWidth:2,borderColor:colors.surface,
    borderTopLeftRadius:18,borderTopRightRadius:18,borderBottomLeftRadius:18,borderBottomRightRadius:4,
    transform:[{rotate:'45deg'}],alignItems:'center',justifyContent:'center',marginBottom:4},
  dot:{width:5,height:5,borderRadius:5,backgroundColor:colors.surface},
  icon:{color:colors.primary,fontSize:22,lineHeight:26},
  choose:{...type.button,color:colors.primary,flex:1,minWidth:0},
  manual:{minHeight:48,borderTopWidth:1,borderColor:colors.border,paddingHorizontal:space.md,paddingVertical:space.sm,flexDirection:'row',alignItems:'center',gap:space.md},
  pencilBox:{width:24,height:24,justifyContent:'center',alignItems:'center'},
  pencil:{width:16,height:5,borderRadius:2,borderWidth:1.5,borderColor:colors.primary,transform:[{rotate:'-42deg'}]},
  manualText:{...type.body,color:colors.primary,flex:1,minWidth:0},
  summary:{flexDirection:'row',alignItems:'center',gap:space.md,backgroundColor:colors.primarySoft,padding:space.md,borderRadius:radius.control,minHeight:48},
  summaryText:{...type.body,color:colors.text,flex:1},
});
