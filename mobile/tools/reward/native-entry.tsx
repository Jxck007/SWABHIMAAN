import { useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import {rewardCardFrame} from '../../src/rewards/reward-motion';
import GiftBox, { type GiftBoxHandle } from '../../src/rewards/engine/GiftBox';

declare global {
  interface Window {
    ReactNativeWebView?: { postMessage: (message:string)=>void };
    swabhimaanReveal?: ()=>void;
    rewardAssets: {gift:string;voucher:string;sprite:string};
  }
}
const emit=(state:string)=>{
  const host=document.querySelector<HTMLElement>('[data-gift-state]');
  const rect = state==='revealed' && host ? ['left','top','width','height'].map(key=>parseFloat(host.style.getPropertyValue('--voucher-'+key))) : undefined;
  window.ReactNativeWebView?.postMessage(JSON.stringify({state,rect,mode:host?.dataset.giftMode}));
};
const preferences=window.matchMedia('(prefers-reduced-motion: reduce)');
function NativeScene() {
  const gift=useRef<GiftBoxHandle>(null);
  const measure=()=>Math.min(340,window.innerWidth*.86,window.innerHeight*.59);
  const [size,setSize]=useState(measure);
  useEffect(()=>{
    const resize=()=>setSize(measure());
    window.addEventListener('resize',resize);
    return ()=>window.removeEventListener('resize',resize);
  },[]);
  useEffect(()=>{
    window.swabhimaanReveal=()=>gift.current?.open();
    emit('mounted');
    return ()=>{ delete window.swabhimaanReveal; };
  },[]);
  const frame=rewardCardFrame(window.innerWidth,window.innerHeight);
  return <GiftBox ref={gift} neutralCard cardUI cardFace={window.rewardAssets.voucher}
    size={size} grow={1.16} fallbackSprite={window.rewardAssets.sprite} openOnClick={false} reduced={preferences.matches}
    onReady={()=>emit('sealed')} onOpen={()=>emit('opening')} onReveal={()=>emit('revealed')}
    fallback={<img src={window.rewardAssets.gift} alt="" style={{position:'absolute',top:'50%',left:'50%',width:size*.65,translate:'-50% -50%'}}/>}>
    <img src={window.rewardAssets.voucher} alt="" style={{position:'absolute',left:`var(--voucher-left,${frame.left}px)`,top:`var(--voucher-top,${frame.top}px)`,
      width:`var(--voucher-width,${frame.width}px)`,height:`var(--voucher-height,${frame.height}px)`,aspectRatio:'1070 / 581',
      translate:'var(--voucher-translate,0 0)',objectFit:'fill'}}/>
  </GiftBox>;
}
createRoot(document.getElementById('gift-root')!).render(<NativeScene/>);
