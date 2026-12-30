import * as THREE from 'three';
import { faceSVG } from './voucherFace';
export const VOUCHER_FACE_URL = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(faceSVG);

export const CARD_WIDTH = 0.68;
export const CARD_HEIGHT = 0.425;
export const CARD_REVEAL = {
  lift: 0.27, clear: 1.02, retireStart: 0.99, retireEnd: 2.32, settle: 2.60,
} as const;
type CardSurfaces = { front?: THREE.Texture; back?: THREE.Texture; aspect?: number };
const unit = (v: number) => Math.min(1, Math.max(0, v));
export const reviewEase = (v: number) => { const x=unit(v); return x*x*(3-2*x); };
const lerp = (a: number,b: number,t: number) => a+(b-a)*t;

// Constant-speed centre section with soft acceleration at the two ends.
export function gentleTravel(t:number) {
  const u=unit(t), edge=.20;
  if(u<edge)return u*u/(2*edge*(1-edge));
  if(u>1-edge)return 1-(1-u)**2/(2*edge*(1-edge));
  return (u-edge/2)/(1-edge);
}

export function sampleRevealCard(afterLid: number) {
  const lift=reviewEase((afterLid-CARD_REVEAL.lift)/(CARD_REVEAL.clear-CARD_REVEAL.lift));
  const forward=gentleTravel((afterLid-0.53)/(CARD_REVEAL.settle-0.53));
  const growth=gentleTravel((afterLid-0.86)/(CARD_REVEAL.settle-0.86));
  const lower=reviewEase((afterLid-1.10)/(CARD_REVEAL.settle-1.10));
  return {
    visible:afterLid>=0, y:lerp(lerp(-0.25,0.95,lift),0.39,lower), z:lerp(0.02,0.84,forward),
    scale:lerp(0.80,2.08,growth), align:gentleTravel((afterLid-0.48)/(CARD_REVEAL.settle-0.48)),
    retire:reviewEase((afterLid-CARD_REVEAL.retireStart)/(CARD_REVEAL.retireEnd-CARD_REVEAL.retireStart))
  };
}

function ticketGeometry(height:number){
  const shape=new THREE.Shape();
  const x=(v:number)=>(v/640-.5)*CARD_WIDTH;
  const y=(v:number)=>(.5-v/400)*height;
  const m=(u:number,v:number)=>shape.moveTo(x(u),y(v));
  const l=(u:number,v:number)=>shape.lineTo(x(u),y(v));
  const q=(a:number,b:number,u:number,v:number)=>shape.quadraticCurveTo(x(a),y(b),x(u),y(v));
  const c=(a:number,b:number,d:number,e:number,u:number,v:number)=>
    shape.bezierCurveTo(x(a),y(b),x(d),y(e),x(u),y(v));
  m(20,0);l(474,0);c(474,9,481,16,490,16);c(499,16,506,9,506,0);
  l(620,0);q(640,0,640,20);l(640,380);q(640,400,620,400);l(506,400);
  c(506,391,499,384,490,384);c(481,384,474,391,474,400);
  l(20,400);q(0,400,0,380);l(0,20);q(0,0,20,0);shape.closePath();
  const geometry=new THREE.ExtrudeGeometry(shape,{depth:.022,bevelEnabled:false,curveSegments:16});
  geometry.translate(0,0,-.011);
  const position=geometry.getAttribute('position'),uv=geometry.getAttribute('uv');
  for(let i=0;i<position.count;i++)uv.setXY(i,position.getX(i)/CARD_WIDTH+.5,position.getY(i)/height+.5);
  uv.needsUpdate=true;
  return geometry;
}

export function createRevealCard(parent: THREE.Group, surfaces: CardSurfaces = {}, url = VOUCHER_FACE_URL) {
  const height=surfaces.aspect ? CARD_WIDTH/Math.max(1.15,Math.min(2.6,surfaces.aspect)) : CARD_HEIGHT;
  const geometry=ticketGeometry(height);
  const owned=surfaces.front ? null : new THREE.TextureLoader().load(url);
  if(owned){owned.colorSpace=THREE.SRGBColorSpace;owned.anisotropy=4;}
  // Flat printed colors match the accessible face at the exact handoff frame.
  // The thickness is a physically lit separate foil material.
  const front=new THREE.MeshBasicMaterial({color:'#ffffff',map:surfaces.front??owned,toneMapped:false,alphaTest:.5});
  const back=surfaces.back ? new THREE.MeshBasicMaterial({map:surfaces.back,toneMapped:false,alphaTest:.5}) : front;
  const edge=new THREE.MeshPhysicalMaterial({color:'#ad8251',roughness:.42,clearcoat:.18});
  // ExtrudeGeometry groups front and rear caps together; split them by normal.
  const cap=geometry.groups.find(g=>g.materialIndex===0)!;
  const rearCount=cap.count/2;
  geometry.clearGroups();
  geometry.addGroup(cap.start,rearCount,2);
  geometry.addGroup(cap.start+rearCount,rearCount,0);
  geometry.addGroup(cap.start+cap.count,geometry.getAttribute('position').count-cap.count,1);
  const mesh=new THREE.Mesh(geometry,[front,edge,back]);
  mesh.visible=false;
  parent.add(mesh);
  const faceCamera=new THREE.Quaternion(), initialTilt=new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.23,0.30,-0.09));
  function render(afterLid:number, rootYaw:number, cameraOrientation:THREE.Quaternion) {
    const p=sampleRevealCard(afterLid);
    mesh.visible=p.visible;
    if(!p.visible)return;
    // Move toward the camera without drifting sideways as the gift root is turned.
    mesh.position.set(-Math.sin(rootYaw)*p.z,p.y,Math.cos(rootYaw)*p.z);
    mesh.scale.setScalar(p.scale);
    parent.getWorldQuaternion(faceCamera).invert().multiply(cameraOrientation);
    mesh.quaternion.slerpQuaternions(initialTilt,faceCamera,p.align);
  }
  function reset(){mesh.visible=false;mesh.scale.setScalar(1);}
  function dispose(){mesh.removeFromParent();geometry.dispose();edge.dispose();front.dispose();if(back!==front)back.dispose();owned?.dispose();}
  return {mesh,render,reset,dispose};
}
