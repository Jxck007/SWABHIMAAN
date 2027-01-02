import * as THREE from 'three';

export const CARD_WIDTH = 0.68;
/** Same proportions as the ticket plate in assets/cards/voucher.webp. */
export const CARD_HEIGHT = CARD_WIDTH * 581 / 1070;
/** Seconds after the lid lets go. The box stays put until the voucher is nearly settled. */
export const CARD_REVEAL = {
  lift: 0.22, clear: 0.86, retireStart: 1.34, retireEnd: 2.02, settle: 2.05,
} as const;
const SCALE_FINAL = 1.9;
type CardSurfaces = { front?: THREE.Texture; back?: THREE.Texture; aspect?: number };
const unit = (v: number) => Math.min(1, Math.max(0, v));
export const reviewEase = (v: number) => { const x=unit(v); return x*x*(3-2*x); };
const lerp = (a: number,b: number,t: number) => a+(b-a)*t;

/** Damped spring from 0 to 1 that overshoots once by about 7%, so the voucher's scale goes 0.3, 1.05, 1.0. */
export function settleSpring(v: number) {
  const u=unit(v), zeta=0.645, omega=7.6, damped=omega*Math.sqrt(1-zeta*zeta);
  const at=(t:number)=>1-Math.exp(-zeta*omega*t)*(Math.cos(damped*t)+zeta*omega/damped*Math.sin(damped*t));
  return at(u)/at(1);
}

export function sampleRevealCard(afterLid: number) {
  const lift=reviewEase((afterLid-CARD_REVEAL.lift)/(CARD_REVEAL.clear-CARD_REVEAL.lift));
  // Nothing comes forward until the voucher is above the rim, so the front wall covers it on the way out.
  const over=(from:number)=>reviewEase((afterLid-from)/(CARD_REVEAL.settle-0.15-from));
  const grown=settleSpring((afterLid-CARD_REVEAL.lift)/(CARD_REVEAL.settle-CARD_REVEAL.lift));
  return {
    visible:afterLid>=CARD_REVEAL.lift*0.5, y:lerp(lerp(-0.2,0.95,lift),0.46,over(CARD_REVEAL.clear)), z:lerp(0.02,1.3,over(CARD_REVEAL.clear-0.12)),
    scale:SCALE_FINAL*lerp(0.3,1,grown), align:reviewEase((afterLid-0.4)/1.1),
    glow:reviewEase((afterLid-CARD_REVEAL.clear+0.1)/0.5),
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
  const light=new THREE.Mesh(new THREE.PlaneGeometry(CARD_WIDTH*1.8,CARD_WIDTH*1.8),new THREE.ShaderMaterial({
    uniforms:{uOpacity:{value:0}},transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,
    vertexShader:'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}',
    fragmentShader:'uniform float uOpacity;varying vec2 vUv;void main(){float r=length(vUv-0.5)*2.0;float a=pow(max(0.0,1.0-r),2.0)*uOpacity;gl_FragColor=vec4(1.0,0.8,0.42,a);}',
  }));
  light.visible=false;
  parent.add(light);
  const faceCamera=new THREE.Quaternion(), initialTilt=new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.23,0.30,-0.09));
  function render(afterLid:number, rootYaw:number, cameraOrientation:THREE.Quaternion) {
    const p=sampleRevealCard(afterLid);
    mesh.visible=p.visible;
    light.visible=p.visible&&p.glow>0;
    if(!p.visible)return;
    // Move toward the camera without drifting sideways as the gift root is turned.
    mesh.position.set(-Math.sin(rootYaw)*p.z,p.y,Math.cos(rootYaw)*p.z);
    mesh.scale.setScalar(p.scale);
    parent.getWorldQuaternion(faceCamera).invert().multiply(cameraOrientation);
    mesh.quaternion.slerpQuaternions(initialTilt,faceCamera,p.align);
    light.position.set(mesh.position.x+Math.sin(rootYaw)*0.08,p.y,mesh.position.z-Math.cos(rootYaw)*0.08);
    light.quaternion.copy(mesh.quaternion);
    light.scale.setScalar(p.scale*0.6);
    light.material.uniforms.uOpacity.value=0.55*p.glow;
  }
  function reset(){mesh.visible=false;light.visible=false;mesh.scale.setScalar(1);}
  function dispose(){light.removeFromParent();light.geometry.dispose();light.material.dispose();mesh.removeFromParent();geometry.dispose();edge.dispose();front.dispose();if(back!==front)back.dispose();owned?.dispose();}
  return {mesh,render,reset,dispose};
}
