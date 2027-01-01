import { createContext, useContext, useEffect, useState, type PropsWithChildren } from 'react';
import { Platform, StyleSheet, useWindowDimensions, View } from 'react-native';
import { usePathname } from 'expo-router';
import Animated, { ReduceMotion, useAnimatedStyle, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useWelcomeVisible } from '../launch/visibility';
import { colors, size } from '../ui/tokens';
import { HarvestLandscape } from './FreshScene';
import { fresh } from './fresh-theme';

type SceneGeometry = {width:number;height:number;header:number;setQuiet:(value:boolean)=>void};
const SceneContext=createContext<SceneGeometry>({width:390,height:203.125,header:96,setQuiet:()=>{}});
/** Bottom band of the Welcome scene that fades into the cream page instead of ending on a card edge. */
const FADE_STEPS=10;
function CreamFade({height}:{height:number}){
 const band=height*.34,step=band/FADE_STEPS;
 return <View pointerEvents="none" style={[styles.fade,{height:band}]}>
  {Array.from({length:FADE_STEPS},(_,i)=><View key={i} style={{height:step,backgroundColor:fresh.cream,opacity:((i+1)/FADE_STEPS)**1.6}}/>)}
 </View>;
}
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
 const dimensions=useWindowDimensions(),insets=useSafeAreaInsets(),visible=useWelcomeVisible();
 const [hydrated,setHydrated]=useState(Platform.OS!=='web');
 const [quiet,setQuiet]=useState(false);
 useEffect(()=>setHydrated(true),[]);
 const viewport=hydrated&&dimensions.width?dimensions:{width:390,height:844,fontScale:1};
 const usableWidth=viewport.width-insets.left-insets.right;
 const preferredWidth=Math.max(1,Math.min(size.contentMax,usableWidth));
 // Welcome is the only screen with the scene, so it can take more of the page instead of leaving an empty band.
 const height=Math.max(56,Math.min(300,preferredWidth*.78,viewport.height*(viewport.height<650?.27:.35)));
 // Extreme landscape heights narrow the scene symmetrically rather than
 // severing the sun or stretching the source. Portrait uses the full width.
 const width=Math.min(preferredWidth,height*2.65);
 // Identical chrome baseline across all routes. Large type or keyboard may
 // remove artwork from foreground, but may not construct a new scene.
 const header=viewport.height<500?82:96;
 // The farm scene belongs to Welcome only. Question steps sit on plain cream with a
 // small mascot and speech bubble, so the scene fades away as soon as Welcome is left.
 const onWelcome=usePathname()==='/';
 const sceneStyle=useAnimatedStyle(()=>({opacity:withTiming(onWelcome?1:0,{duration:220,reduceMotion:ReduceMotion.System})}),[onWelcome]);
 return <SceneContext.Provider value={{width,height,header,setQuiet}}>
   <View style={[styles.host,{backgroundColor:enabled?fresh.cream:colors.canvas}]}>
    {enabled&&<Animated.View testID="fresh-master-scene" pointerEvents="none" aria-hidden importantForAccessibility="no-hide-descendants"
      style={[styles.frame,{top:insets.top+header,left:insets.left+(usableWidth-width)/2,width,height},sceneStyle]}>
      <HarvestLandscape width={width} height={height} quiet={quiet||!visible||!onWelcome}/>
      {/* A light cream wash lowers the field saturation so the red apple stays the brightest thing on screen. */}
      <View style={styles.wash}/>
      <CreamFade height={height}/>
    </Animated.View>}
    <View style={styles.navigator}>{children}</View>
   </View>
 </SceneContext.Provider>;
}
const styles=StyleSheet.create({
 host:{flex:1,position:'relative'},
 navigator:{flex:1,backgroundColor:'transparent'},
 frame:{position:'absolute',overflow:'hidden'},
 wash:{...StyleSheet.absoluteFillObject,backgroundColor:fresh.cream,opacity:.16},
 fade:{position:'absolute',left:0,right:0,bottom:0},
 hero:{width:'100%',alignItems:'center',justifyContent:'center',overflow:'hidden'},
});
