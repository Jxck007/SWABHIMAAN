import { type ThemeColors, radius, space, type } from '../ui/tokens';
import { ThemedText as Text, useThemedStyles } from '../ui/theme';
import { useState } from 'react';
import { Platform, Pressable, StyleSheet, View } from 'react-native';
import { languageFonts, type Locale } from '../onboarding/copy';
import { addressSummary, type BusinessAddress } from './address';
import { addressCopy } from './address-copy';
import { businessCopy } from './business-copy';
import { BusinessMapPreview } from './BusinessMapPreview';

export function BusinessLocationPicker({locale,address,openMap,openManual,disabled=false}:{
  locale:Locale;address?:BusinessAddress;openMap?:()=>void;openManual:()=>void;disabled?:boolean;
}) {
  const styles = useThemedStyles(createStyles);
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
      style={({pressed})=>[styles.mapControl,pressed&&styles.mapPressed,focus==='map'&&styles.focus,disabled&&styles.disabled]}>
      <BusinessMapPreview/>
      <View style={styles.mapLink} aria-hidden>
        <Text style={[styles.mapLinkText,strong]}>{labels.chooseMap}</Text>
        <Text style={styles.mapLinkIcon}>⤢</Text>
      </View>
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
const createStyles=(colors: ThemeColors) => StyleSheet.create({
  group:{gap:space.xs},
  note:{...type.caption,color:colors.secondary},
  single:{borderTopWidth:0,minHeight:56},
  disabled:{opacity:0.6},
  card:{borderWidth:1,borderColor:colors.controlBorder,borderRadius:radius.control,backgroundColor:colors.surface,overflow:'hidden'},
  mapControl:{width:'100%'},
  mapPressed:{opacity:.88},
  pressed:{backgroundColor:colors.primarySoft},
  focus:{outlineStyle:'solid',outlineWidth:2,outlineColor:colors.focus,outlineOffset:-2},
  mapLink:{position:'absolute',left:space.md,bottom:space.md,maxWidth:'90%',minHeight:36,flexDirection:'row',alignItems:'center',gap:space.sm,
    paddingHorizontal:space.md,paddingVertical:space.xs,borderRadius:radius.pill,backgroundColor:colors.surface,borderWidth:1,borderColor:colors.border,
    shadowColor:'#143624',shadowOffset:{width:0,height:2},shadowOpacity:.14,shadowRadius:6,elevation:3},
  mapLinkText:{...type.button,fontSize:14,lineHeight:22,color:colors.primary,flexShrink:1},
  mapLinkIcon:{color:colors.primary,fontSize:16,lineHeight:20},
  icon:{color:colors.primary,fontSize:22,lineHeight:26},
  manual:{minHeight:48,borderTopWidth:1,borderColor:colors.border,paddingHorizontal:space.md,paddingVertical:space.sm,flexDirection:'row',alignItems:'center',gap:space.md},
  pencilBox:{width:24,height:24,justifyContent:'center',alignItems:'center'},
  pencil:{width:16,height:5,borderRadius:2,borderWidth:1.5,borderColor:colors.primary,transform:[{rotate:'-42deg'}]},
  manualText:{...type.body,color:colors.primary,flex:1,minWidth:0},
  summary:{flexDirection:'row',alignItems:'center',gap:space.md,backgroundColor:colors.primarySoft,padding:space.md,borderRadius:radius.control,minHeight:48},
  summaryText:{...type.body,color:colors.text,flex:1},
});
