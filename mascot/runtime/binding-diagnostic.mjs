import Rive from '@rive-app/canvas-advanced-single';
import {readFile} from 'node:fs/promises';
const bytes=await readFile(process.argv[2]);
const r=await Rive();const loader=new r.CustomFileAssetLoader({loadContents:()=>true});const f=await r.load(bytes,loader,false);
for (const mode of ['sm-only','advance-zero-before-bind','artboard-and-sm','artboard-only']) {
 const a=f.defaultArtboard();const sm=new r.StateMachineInstance(a.stateMachineByName('MascotStateMachine'),a);const vm=f.defaultArtboardViewModel(a).defaultInstance();
 if(mode==='advance-zero-before-bind') sm.advanceAndApply(0);
 if(mode==='artboard-and-sm'||mode==='artboard-only') a.bindViewModelInstance(vm);
 if(mode!=='artboard-only') sm.bindViewModelInstance(vm);
 const state=vm.string('state'),trig=vm.trigger('Wave');
 const tick=n=>{for(let i=0;i<n;i++)sm.advanceAndApply(1/60)};
 tick(2);const before=state.value;trig.trigger();tick(20);const during=state.value;const arm=a.bone('Arm').rotation;tick(160);const after=state.value;
 console.log(JSON.stringify({mode,before,during,arm,after}));sm.delete();a.delete();
}
f.delete();loader.delete();
