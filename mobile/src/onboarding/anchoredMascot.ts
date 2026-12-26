import { type MascotGuideProps } from '../brand/mascot-types';

type KeyValue = {a:number;k:unknown};
type RigLayer = {nm?:string;ks?:Record<string,KeyValue>};
type RigAsset = {id?:string;layers?:RigLayer[]};
type Playback = {assets:RigAsset[]};
const approved = require('../../assets/mascot/onboarding-player.json') as Playback;

// Use the exact approved painted rig and authored internal eyelids, irises,
// mouth and hand frames. Suppress only the shared root's translation and scale
// so every gesture is based on the same planted feet rather than a body bounce.
// Keep the original asset unchanged for the other app surfaces.
function rest(property:KeyValue):KeyValue {
 const keyframes=property.k as Array<{s:unknown}>;
 return property.a===1?{a:0,k:keyframes[0].s}:property;
}
export const anchoredMascot = {
 ...approved,
 assets:approved.assets.map(asset=>asset.id==='character'?{
  ...asset,
  layers:asset.layers?.map(layer=>layer.nm==='Rig | feet planted'&&layer.ks?{
   ...layer,
   ks:{...layer.ks,p:rest(layer.ks.p),s:rest(layer.ks.s)},
  }:layer),
 }:asset),
} as unknown as NonNullable<MascotGuideProps['source']>;
