import { useEffect, useRef } from 'react';
import type { AnimationItem } from 'lottie-web';
import data from '../../assets/billing/coin-jar.json';

export function JarPlayer({done}:{done:()=>void}) {
  const host=useRef<HTMLDivElement>(null);
  useEffect(()=>{
    let player:AnimationItem|undefined;
    let disposed=false;
    void import('lottie-web').then(({default:lottie})=>{
      if(disposed||!host.current)return;
      player=lottie.loadAnimation({container:host.current,renderer:'svg',
        animationData:structuredClone(data),loop:false,autoplay:true});
      player.addEventListener('complete',done);
    }).catch(()=>{if(!disposed)done();});
    return ()=>{disposed=true;player?.destroy();};
  },[done]);
  return <div ref={host} style={{position:'absolute',inset:0}}/>;
}
