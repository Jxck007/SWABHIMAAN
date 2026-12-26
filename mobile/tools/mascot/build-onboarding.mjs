import { readFileSync, writeFileSync } from 'node:fs';

const asset = (name) => new URL('../../assets/mascot/' + name, import.meta.url);
const input = JSON.parse(readFileSync(asset('approved-player.json')));
const end = 658;
const speech = [486, 526], decide = [526, 580], phone = [580, 618], otp = [618, end];
const ease = { i: { x: [.37], y: [1] }, o: { x: [.25], y: [0] } };
const p = k => ({ a: 0, k });
const keys = values => ({ a: 1, k: values.map(([t,s],i) => ({ t, s: Array.isArray(s) ? s : [s], ...(i < values.length - 1 ? ease : {}) })) });
const trans = (xy = p([0,0,0]), scale = p([100,100,100]), opacity = p(100), rotation = 0) =>
  ({ p:xy, a:p([0,0,0]), s:scale, r:p(rotation), o:opacity });
const rgb = (r,g,b) => [r/255,g/255,b/255,1];
const yellow=rgb(255,181,24), golden=rgb(216,117,7), inner=rgb(255,204,69);
const green=rgb(25,65,45), dark=rgb(12,36,25), mint=rgb(233,248,217);
const fill = c => ({ ty:'fl', c:p(c), o:p(100), r:1 });
const stroke = (c,w) => ({ ty:'st',c:p(c),o:p(100),w:p(w),lc:2,lj:2,ml:4 });
const rect = (x,y,w,h,r) => ({ ty:'rc', p:p([x,y]),s:p([w,h]),r:p(r),d:1 });
const ellipse = (x,y,w,h) => ({ ty:'el', p:p([x,y]),s:p([w,h]),d:1 });
const path = (v,i,o) => ({ ty:'sh',ks:p({v,i,o,c:false}) });
const group = (...it) => ({ ty:'gr',it:[...it,{ty:'tr',p:p([0,0]),a:p([0,0]),s:p([100,100]),r:p(0),o:p(100),sk:p(0),sa:p(0)}] });
const character = input.assets.find(a => a.id === 'character');
let index = Math.max(...character.layers.map(l=>l.ind));
const layer = (nm,shapes,[ip,op],ks=trans()) => ({
  ddd:0,ind:++index,ty:4,nm,sr:1,ks,ao:0,ip,op,st:0,bm:0,parent:1,shapes,
});
const approvedArm = character.layers.find(l => l.nm === 'Wave arm | locked shoulder 0');
// Idle is [0,132), while frame 132 starts the separate welcome entrance.
// Prevent the interpolator from borrowing the next cue's down/hidden pose.
// Keep the approved neutral pose, downward amplitude and duration; the body
// now eases out and back to neutral instead of jumping once per idle cycle.
const idleEnd = 131;
const rig = character.layers.find(l => l.nm === 'Rig | feet planted');
const idlePosition = rig.ks.p.k;
const neutralPosition = idlePosition.find(k => k.t === 0);
const welcomePosition = idlePosition.find(k => k.t === 132);
idlePosition.splice(1, 0,
  { ...structuredClone(neutralPosition), t: 66, s: [...welcomePosition.s] },
  { t: idleEnd, s: [...neutralPosition.s], h: 1 }
);
// The web renderer samples fractional frames, so a hold is necessary through
// the exclusive upper boundary; native integer playback gets the same pose.
for (const track of [rig.ks.s.k, input.layers[0].ks.o.k]) {
  const boundary = track.find(k => k.t === idleEnd);
  if (!boundary) throw new Error('Missing approved idle boundary');
  boundary.h = 1;
}

const maskPatches = (value) => {
  if (!value || typeof value !== 'object') return;
  if (value.a === 1 && Array.isArray(value.k) && value.k[0]?.t !== undefined) {
    const original = value.k.slice();
    function replay(from,to,target,ratio=1) {
      for(const k of original.filter(k => k.t>=from && k.t<to)) {
        if(k.s) value.k.push({...k,t:target+Math.round((k.t-from)*ratio),i:ease.i,o:ease.o});
      }
    }
    replay(368,419,526);
    // Reuse the approved downward eye track; hold that expression while typing.
    if (original.some(k => k.t === 342) && original.some(k => k.t === 356)) {
      for (const start of [580,618]) {
        replay(334,357,start);
        const hold=original.find(k=>k.t===356);
        value.k.push({...hold,t:start===580?617:657});
      }
    }
    value.k.sort((a,b)=>a.t-b.t);
    for (const k of value.k.slice(0,-1)) if(!k.h) { k.i ??= ease.i; k.o ??= ease.o; }
    return;
  }
  for(const nested of Object.values(value)) maskPatches(nested);
};
for (const l of [...character.layers,...input.assets.filter(a=>a.id!=='character').flatMap(a=>a.layers??[])]) {
  if(l.op===486 && !l.nm.startsWith('Wave arm')) l.op=end;
  maskPatches(l);
}
const plate=character.layers.find(l=>l.nm.startsWith('Concern | local'));
const talk=[[486,0],[491,100],[518,100],[525,0]];
plate.ks.o.k.push(...keys(talk).k);
for(const k of plate.ks.o.k.slice(0,-1)) { k.i ??= ease.i; k.o ??= ease.o; }
const mouth=layer('Language | speaking',[
  group(ellipse(0,13,65,31),fill(rgb(233,77,81))),
  group(ellipse(0,0,112,67),fill(rgb(99,13,21))),
],speech,trans(p([568,680,0]),keys([[486,[75,28,100]],[492,[94,88,100]],[497,[100,36,100]],[502,[92,82,100]],[508,[103,47,100]],[514,[91,72,100]],[523,[75,25,100]]]),keys(talk)));
const arm = (points, i, o) => group(path(points,i,o),stroke(yellow,64),stroke(golden,76));
const tapPath = (y,x) => ({v:[[380,659],[431,765],[x,y]],i:[[0,0],[-52,2],[-68,10]],o:[[-18,61],[65,4],[0,0]],c:false});
const movingArm = (name,span,articulation) => layer(name,[
  group({ty:'sh',ks:keys(articulation.map(([t,y,x])=>[t,[tapPath(y,x)]]))},stroke(yellow,64),stroke(golden,76)),
],span);
const chin = movingArm('Trading | hand to chin',decide,[[526,750,501],[538,732,532],[553,733,529],[567,738,500],[579,751,498]]);
const phoneCase = (span, pos, rotation) => layer('Auth | phone in right hand',[
  group(rect(0,96,32,5,2),fill(mint)),
  group(rect(0,-6,108,173,11),fill(mint)),
  group(rect(0,0,139,226,24),fill(green),stroke(dark,9)),
],span,trans(pos,p([100,100,100]),p(100),rotation));
const phoneScreen = (span,pos,rotation,notified)=>layer(notified?'OTP | message lands':'Phone | typing marks',[
  group(rect(0,-30,65,43,8),fill(green)),
  group(rect(0,29,61,9,4),fill(green)),
  group(rect(-9,50,45,7,4),fill(green)),
],span,trans(pos,notified?keys([[618,[45,45,100]],[625,[45,45,100]],[631,[108,108,100]],[637,[100,100,100]]]):p([100,100,100]),p(100),rotation));
const posPhone=keys([[580,[844,790,0]],[592,[822,739,0]],[610,[822,739,0]]]);
const posOtp=keys([[618,[822,739,0]],[626,[819,729,0]],[636,[822,739,0]]]);
for(const [span,pos,r,notif] of [[phone,posPhone,15,false],[otp,posOtp,15,true]]) {
  const [start] = span;
  const thumb=layer('Auth | holding thumb',[
    group(ellipse(864,781,51,73),fill(yellow),stroke(golden,6)),
    group(ellipse(858,767,19,29),fill(inner)),
  ],span,trans(keys([[start,[12,37,0]],[start+12,[0,0,0]],[start+25,[0,0,0]]])));
  const reach= movingArm('Auth | opposite hand taps',span,notif?
    [[618,797,690],[632,784,705],[646,797,690]] :
    [[580,801,642],[591,774,711],[597,754,756],[605,782,710],[615,797,690]]);
  character.layers.unshift(thumb,reach,phoneScreen(span,pos,r,notif),phoneCase(span,pos,r));
}
character.layers.unshift(chin,mouth);
character.layers.push({...approvedArm,ind:++index,ip:speech[0],op:speech[1]});
input.op=end; input.layers[0].op=end;
const states={ speech, decide, phone, otp };
input.markers.push(...Object.entries(states).map(([cm,[tm,op]])=>({cm,tm,dr:op-tm})));
writeFileSync(asset('onboarding-player.json'),JSON.stringify(input));
