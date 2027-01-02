import { useTheme } from '../ui/theme';
import { createContext, useContext, useEffect, useState, type PropsWithChildren } from 'react';
import { Platform, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useWelcomeVisible } from '../launch/visibility';
import { size } from '../ui/tokens';
import { HarvestLandscape } from './FreshScene';
import { freshOf } from './fresh-theme';

type SceneGeometry = {width:number;height:number;header:number;setQuiet:(value:boolean)=>void};
const SceneContext=createContext<SceneGeometry>({width:390,height:203.125,header:96,setQuiet:()=>{}});
export function useFreshScene(){return useContext(SceneContext);}
export function FreshHeroSlot({children}:PropsWithChildren){
 const {height}=useFreshScene();
 return <View testID="fresh-hero-slot" pointerEvents="none" style={[styles.hero,{height}]}>{children}</View>;
}

/**
 * One persistent scenic layer behind the protected prelogin navigator.
 * Coordinates come from viewport + safe area only, never a route or card.
 * The 960:500 authored artboard is uniformly covered and center-cropped.
 */
export function FreshSceneHost({enabled,children}:PropsWithChildren<{enabled:boolean}>){
  const { colors, scheme } = useTheme();
  const fresh = freshOf(colors);

 const dimensions=useWindowDimensions(),insets=useSafeAreaInsets(),visible=useWelcomeVisible();
 const [hydrated,setHydrated]=useState(Platform.OS!=='web');
 const [quiet,setQuiet]=useState(false);
 useEffect(()=>setHydrated(true),[]);
 const viewport=hydrated&&dimensions.width?dimensions:{width:390,height:844,fontScale:1};
 const usableWidth=viewport.width-insets.left-insets.right;
 const preferredWidth=Math.max(1,Math.min(size.contentMax,usableWidth));
 const height=Math.max(56,Math.min(220,preferredWidth*.58,viewport.height*(viewport.height<650?.213:.26)));
 // Extreme landscape heights narrow the scene symmetrically rather than
 // severing the sun or stretching the source. Portrait uses the full width.
 const width=Math.min(preferredWidth,height*2.65);
 // Identical chrome baseline across all routes. Large type or keyboard may
 // remove artwork from foreground, but may not construct a new scene.
 const header=viewport.height<500?82:96;
 return <SceneContext.Provider value={{width,height,header,setQuiet}}>
   <View style={[styles.host,{backgroundColor:enabled?fresh.cream:colors.canvas}]}>
    {enabled&&<View testID="fresh-master-scene" pointerEvents="none" aria-hidden importantForAccessibility="no-hide-descendants"
      style={[styles.frame,scheme==='dark'&&styles.frameDusk,{top:insets.top+header,left:insets.left+(usableWidth-width)/2,width,height}]}>
      <HarvestLandscape width={width} height={height} quiet={quiet||!visible}/>
    </View>}
    <View style={styles.navigator}>{children}</View>
   </View>
 </SceneContext.Provider>;
}
const styles=StyleSheet.create({
 host:{flex:1,position:'relative'},
 navigator:{flex:1,backgroundColor:'transparent'},
 frame:{position:'absolute',overflow:'hidden',borderBottomLeftRadius:26,borderBottomRightRadius:26},
 // At dusk the painting has already faded out, and a rounded clip only leaves a pale rim.
 frameDusk:{borderBottomLeftRadius:0,borderBottomRightRadius:0},
 hero:{width:'100%',alignItems:'center',justifyContent:'center',overflow:'hidden'},
});
