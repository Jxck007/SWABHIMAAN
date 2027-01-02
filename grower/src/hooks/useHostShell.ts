import {useCallback,useEffect,useLayoutEffect,useRef,useState,type RefObject} from 'react';
import {isTrustedHostEvent,postToHost} from './useAgriStore';
import type {SellerTab} from '../types';

const embedded=window.parent!==window||typeof (window as unknown as {ReactNativeWebView?:{postMessage?:unknown}}).ReactNativeWebView?.postMessage==='function';
/** The app draws the header, the search and the bottom bar around this page. */
export const inShell=embedded&&new URLSearchParams(window.location.search).get('shell')==='1';
export type ContactWay='ticket'|'membership'|'none';
const size=(value:unknown)=>typeof value==='number'&&Number.isFinite(value)&&value>=0&&value<=600;

/** What the app tells this page, and what this page tells the app, when both share one screen. */
export function useHostShell({tab,bids,unread,layer,onTab,onNotifications,scroller}:{
  tab:SellerTab;bids:number;unread:number;layer:boolean;onTab:(tab:SellerTab)=>void;onNotifications:()=>void;scroller:RefObject<HTMLElement|null>;
}){
  const [frame,setFrame]=useState({top:0,bottom:0,room:0,query:'',active:false});
  const [way,setWay]=useState<ContactWay>('none');
  const offset=useRef(0),lastY=useRef(0),[clip,setClip]=useState(0);
  const room=useRef(0);room.current=frame.room;
  const slide=useCallback((next:number)=>{if(offset.current===next)return;offset.current=next;postToHost({type:'agriconnect:shell-slide',offset:next});},[]);
  const latest=useRef({onTab,onNotifications});latest.current={onTab,onNotifications};
  useEffect(()=>{
    const receive=(event:MessageEvent)=>{
      if(!isTrustedHostEvent(event)||!event.data||typeof event.data!=='object')return;
      const data=event.data;
      if(data.type==='agriconnect:theme'&&(data.theme==='light'||data.theme==='dark')){
        document.documentElement.dataset.theme=data.theme;
        postToHost({type:'agriconnect:theme-applied',theme:data.theme});
      }
      if(!inShell)return;
      if(data.type==='agriconnect:shell'&&size(data.top)&&size(data.bottom)&&size(data.room)&&typeof data.query==='string'&&typeof data.active==='boolean')
        setFrame({top:data.top,bottom:data.bottom,room:data.room,query:data.query.slice(0,80),active:data.active});
      if(data.type==='agriconnect:navigate'&&(data.tab==='dashboard'||data.tab==='stock'||data.tab==='bids'))latest.current.onTab(data.tab);
      if(data.type==='agriconnect:open-notifications')latest.current.onNotifications();
      if(data.type==='agriconnect:contact-access'&&(data.way==='ticket'||data.way==='membership'||data.way==='none'))setWay(data.way);
    };
    window.addEventListener('message',receive);
    return ()=>window.removeEventListener('message',receive);
  },[]);
  // The app keeps this page covered until it has made room for the bars.
  const placed=frame.top>0;
  useEffect(()=>{if(inShell)postToHost({type:'agriconnect:shell-state',tab,bids,unread,layer,placed});},[tab,bids,unread,layer,placed]);
  // A change of tab, or coming back to this side, shows the app's search again.
  useEffect(()=>{if(inShell){offset.current=-1;slide(0);lastY.current=scroller.current?.scrollTop??0;}},[tab,frame.active,frame.room,slide,scroller]);
  useLayoutEffect(()=>{if(layer)setClip(Math.max(0,offset.current));},[layer]);
  const onScroll=(y:number)=>{
    if(!inShell)return;
    slide(Math.max(0,Math.min(Math.max(0,offset.current)+y-lastY.current,y,room.current)));
    lastY.current=y;
  };
  return {
    query:frame.query,way,onScroll,
    // While a dialog is open this page lies above the app's bars, so its own content must stay out from over them.
    style:inShell?{paddingTop:frame.top,paddingBottom:frame.bottom,scrollPaddingTop:frame.top+8,scrollPaddingBottom:frame.bottom+8,
      ...(layer?{clipPath:`inset(${frame.top-clip}px 0 ${frame.bottom}px 0)`}:{})}:undefined,
  };
}
