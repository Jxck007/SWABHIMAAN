import Rive from '@rive-app/canvas-advanced-single';
import {readFile} from 'node:fs/promises';
const [path,index='1',bone='Arm']=process.argv.slice(2);
if(!path){console.error('Usage: node timeline-check.mjs file.riv [animation-index] [bone-name]');process.exit(2)}
const rive=await Rive();
// Logic-only: embedded images intentionally not decoded; no visual claim.
const loader=new rive.CustomFileAssetLoader({loadContents:()=>true});
const file=await rive.load(await readFile(path),loader,false), art=file.defaultArtboard();
const animation=new rive.LinearAnimationInstance(art.animationByIndex(Number(index)),art);
const samples=[];
for(let frame=0;frame<105;frame++){animation.advance(1/60);animation.apply(1);art.advance(1/60);if([15,30,90].includes(frame)) samples.push({frame,rotation:art.bone(bone).rotation});}
console.log(JSON.stringify({file:path,artboard:art.name,animationIndex:Number(index),bone,embeddedAssetsDecoded:false,samples},null,2));
if(samples.length!==3 || Math.abs(samples[0].rotation)<0.05 || Math.abs(samples[1].rotation)<0.05 || Math.abs(samples[2].rotation)>0.01) process.exitCode=1;
animation.delete();art.delete();file.delete();loader.delete();
