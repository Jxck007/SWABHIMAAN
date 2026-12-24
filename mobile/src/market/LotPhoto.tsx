import { useState } from 'react';
import { Image, type ImageSourcePropType, type ImageStyle, type StyleProp, StyleSheet, Text, View, type ViewStyle } from 'react-native';
import { harvestTheme } from './buyer-data';

/** A missing/failed stock photo is not replaced by a different crop.
 * Thumbnail crops are intentional; detail views can use contain. */
export function LotPhoto({source,style,resizeMode='cover',label,missingLabel,testID}:{
 source:ImageSourcePropType;style:StyleProp<ImageStyle>;resizeMode?:'cover'|'contain';label:string;missingLabel:string;testID?:string;
}) {
 const key=typeof source==='number'?String(source):!Array.isArray(source)&&source&&'uri' in source?source.uri??'':'';
 const [failedKey,setFailedKey]=useState<string|null>(null);
 if(!key||failedKey===key)return <View testID={testID} accessible accessibilityRole="image" accessibilityLabel={missingLabel}
   style={[style as StyleProp<ViewStyle>,styles.missing]}><Text style={styles.label}>{missingLabel}</Text></View>;
 return <Image testID={testID} source={source} style={style} resizeMode={resizeMode} accessibilityLabel={label}
   onError={()=>setFailedKey(key)}/>;
}
const styles=StyleSheet.create({
 missing:{backgroundColor:harvestTheme.surfaceContainer,alignItems:'center',justifyContent:'center',padding:6},
 label:{fontSize:12,lineHeight:17,color:harvestTheme.muted,textAlign:'center'},
});
