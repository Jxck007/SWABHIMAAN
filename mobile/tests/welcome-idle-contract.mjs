import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const asset=name=>JSON.parse(readFileSync(new URL('../assets/mascot/'+name,import.meta.url),'utf8'));
const approved=asset('approved-player.json');
const player=asset('onboarding-player.json');
const contract=asset('approved-events.json');
const rig=j=>j.assets.find(a=>a.id==='character').layers.find(x=>x.nm==='Rig | feet planted');
const tracks=j=>[rig(j).ks.p.k,rig(j).ks.s.k,j.layers[0].ks.o.k];
const [position,scale,opacity]=tracks(player);
const [start,end]=contract.states.idle;
const key=(t,f)=>t.find(k=>k.t===f);

test('idle down/up cycle closes at the same position, scale and opacity through the exclusive boundary',()=>{
  assert.deepEqual([start,end],[0,132]);
  assert.deepEqual(key(position,start).s,key(position,end-1).s);
  assert.notDeepEqual(key(position,66).s,key(position,start).s,'idle movement must not be replaced by a still');
  assert.deepEqual(key(position,66).s,key(tracks(approved)[0],end).s,'preserve approved downward amplitude');
  for(const track of [position,scale,opacity]){
    assert.deepEqual(key(track,start).s,key(track,end-1).s);
    assert.equal(key(track,end-1).h,1,'hold neutral through fractional frames at seam');
  }
  for(const time of [0,66]){
    const ease=key(position,time);
    assert.deepEqual(ease.o.y,[0]);assert.deepEqual(ease.i.y,[1]);
  }
});

test('the approved artwork and separate welcome/non-idle cue keys are not redesigned',()=>{
  const meaningful=track=>track.filter(k=>k.t>=end&&k.t<486).map(({t,s,h})=>({t,s,h}));
  tracks(player).forEach((track,index)=>assert.deepEqual(meaningful(track),meaningful(tracks(approved)[index])));
  assert.deepEqual(player.layers[0].ks.a,approved.layers[0].ks.a);
  assert.equal(player.fr,approved.fr);
});
