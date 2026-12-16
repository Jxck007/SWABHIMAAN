import { useEffect, useRef, useState } from 'react';
import type { AnimationItem } from 'lottie-web';
import { useReducedMotion } from '../ui/useReducedMotion';
import { cues, holdsPose, segments, type Segment } from './mascot-playback';
import { MascotStage } from './MascotStage';
import type { MascotGuideProps } from './mascot-types';

export function MascotGuide({ size, label, fallback, source, event='idle', eventRevision=0 }: MascotGuideProps) {
  const reduced=useReducedMotion();
  const host=useRef<HTMLDivElement>(null);
  const [active,setActive]=useState(false);
  const runner=useRef<((segment: Segment)=>void)|null>(null);
  const requested=useRef<Segment>(cues[event]);
  useEffect(()=>{
    requested.current=cues[event];
    runner.current?.(requested.current);
  },[event,eventRevision]);
  useEffect(()=>{
    if (!source||reduced||typeof source!=='object') return;
    let alive=true;
    let player:AnimationItem|undefined;
    const hostElement=host.current;
    if(!hostElement)return;
    let current: Segment = 'idle';
    const run=(cue: Segment)=>{
      current=cue;
      const [start,end]=segments[cue];
      hostElement.dataset.mascotSegment=cue;
      player?.setLoop(cue==='idle');
      player?.playSegments([start,end],true);
    };
    const failure=()=>{
      if(!alive)return;
      runner.current=null;
      player?.destroy();
      player=undefined;
      delete hostElement.dataset.mascotSegment;
      setActive(false);
    };
    const visibility=()=>{
      if(document.hidden)player?.pause();else if(player && (current==='idle'||player.currentFrame<player.totalFrames-1))player.play();
    };
    void import('lottie-web').then(({default:lottie})=>{
      if(!alive)return;
      player=lottie.loadAnimation({container:hostElement,animationData:structuredClone(source),
        renderer:'svg',rendererSettings:{preserveAspectRatio:'xMidYMid meet'},autoplay:false,loop:false});
      player.addEventListener('DOMLoaded',()=>{
        if(!alive)return;
        runner.current=run;run(requested.current);setActive(!!player);if(document.hidden)player?.pause();
      });
      player.addEventListener('complete',()=>{if(alive&&!holdsPose(current))run('idle');});
      player.addEventListener('data_failed',failure);
      player.addEventListener('error',()=>failure());
      document.addEventListener('visibilitychange',visibility);
    }).catch(failure);
    return ()=>{
      alive=false;
      document.removeEventListener('visibilitychange',visibility);
      runner.current=null;
      player?.destroy();
      delete hostElement.dataset.mascotSegment;
      setActive(false);
    };
  },[reduced,source]);
  return <MascotStage size={size} label={label} fallback={fallback} active={active&&!reduced&&!!source}>
    {source&&!reduced&&<div ref={host} data-testid="mascot-motion" aria-hidden
      style={{position:'absolute',inset:0,opacity:active?1:0,pointerEvents:'none'}}/>}
  </MascotStage>;
}
