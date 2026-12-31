import * as THREE from 'three';

export const CARD_WIDTH = 0.68;
/** Same proportions as the ticket plate in assets/cards/voucher.webp. */
export const CARD_HEIGHT = CARD_WIDTH * 581 / 1070;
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

// The printed ticket's outline in its own 1070 x 581 pixels, a hair inside the art so no edge shows a gap.
const OUTLINE:readonly (readonly [number,number])[]=[
  [58,4],[772,4],[783,20],[797,30],[806,18],[820,6],[1016,6],[1028,22],[1044,36],[1062,44],[1066,54],
  [1066,238],[1050,254],[1036,276],[1034,296],[1042,318],[1056,332],[1066,340],
  [1066,522],[1048,534],[1036,546],[1030,562],[1014,574],[820,574],[806,560],[796,560],[786,572],[772,577],[58,577],
  [44,558],[24,542],[6,534],[4,524],[4,352],[26,338],[44,316],[48,292],[36,260],[18,244],[4,238],[4,54],[28,40],[44,24],
];
function ticketGeometry(height:number){
  const shape=new THREE.Shape(OUTLINE.map(([u,v])=>new THREE.Vector2((u/1070-.5)*CARD_WIDTH,(.5-v/581)*height)));
  const geometry=new THREE.ExtrudeGeometry(shape,{depth:.022,bevelEnabled:false,curveSegments:16});
  geometry.translate(0,0,-.011);
  const position=geometry.getAttribute('position'),uv=geometry.getAttribute('uv');
  for(let i=0;i<position.count;i++)uv.setXY(i,position.getX(i)/CARD_WIDTH+.5,position.getY(i)/height+.5);
  uv.needsUpdate=true;
  return geometry;
}

export function createRevealCard(parent: THREE.Group, surfaces: CardSurfaces = {}, url = '') {
  const height=surfaces.aspect ? CARD_WIDTH/Math.max(1.15,Math.min(2.6,surfaces.aspect)) : CARD_HEIGHT;
  const geometry=ticketGeometry(height);
  const owned=surfaces.front || !url ? null : new THREE.TextureLoader().load(url);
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
