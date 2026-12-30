import {useEffect,useRef,useState} from 'react';
import {Platform} from 'react-native';

/** Mirror actual, currently visible in-route layers in browser history. Expo
 * owns real route entries; retain its state ID and only handle our same-route
 * entries. At workspace depth zero no guard entry is inserted or Back trapped.
 */
const FIELD='swabhimaanLocalBack';
const RETURN_CHECKS=20,RETURN_INTERVAL=50;
type Marker={scope:string;depth:number};
function currentPath(){return location.pathname+location.search;}
function stateMarker(value:unknown):Marker|undefined{
  if(!value||typeof value!=='object')return;
  const m=(value as Record<string,unknown>)[FIELD];
  if(!m||typeof m!=='object')return;
  const record=m as Record<string,unknown>;
  if(typeof record.scope==='string'&&Number.isSafeInteger(record.depth)&&Number(record.depth)>0)
    return {scope:record.scope,depth:Number(record.depth)};
}

export function useLocalBackHistory(focused:boolean,depth:number,onBack:()=>boolean){
  const scope=useRef('swab-'+Date.now().toString(36)+'-'+Math.random().toString(36).slice(2));
  const state=useRef({path:'',id:undefined as unknown,depth:0,programmatic:false,pending:false});
  const latest=useRef({depth,onBack,focused});latest.current={depth,onBack,focused};
  const [revision,update]=useState(0);
  const returning=useRef(0);
  useEffect(()=>{
    if(Platform.OS!=='web'||!focused)return;
    const pop=(event:PopStateEvent)=>{
      const tracked=state.current;
      // Expo unwinding the outgoing route, not a Back press on this one.
      if(returning.current>0)return;
      if(!tracked.path||!tracked.depth||currentPath()!==tracked.path||event.state?.id!==tracked.id)return;
      const mark=stateMarker(event.state);
      if(mark&&mark.scope!==scope.current)return;
      const target=mark?.depth??0;
      // A forward or unrelated route entry belongs to Expo/browser.
      if(target>=tracked.depth)return;
      const before=tracked.depth;
      tracked.depth=target;tracked.pending=false;
      // A history picker may intentionally jump several entries. Leave it to
      // Expo/browser; never refill or trap an explicit multi-entry navigation.
      if(!tracked.programmatic&&before-target!==1)return;
      event.stopImmediatePropagation();
      if(tracked.programmatic)tracked.programmatic=false;
      else latest.current.onBack();
      update(n=>n+1);
    };
    window.addEventListener('popstate',pop,true);
    return ()=>window.removeEventListener('popstate',pop,true);
  },[focused]);
  useEffect(()=>{
    if(Platform.OS!=='web')return;
    const tracked=state.current;
    if(!focused){if(tracked.path)returning.current=RETURN_CHECKS;return;}
    const path=currentPath(),id=history.state?.id;
    // On return from another route, focus arrives before Expo restores the URL.
    // Entries pushed on the outgoing URL would be popped by Expo and mistaken
    // for a Back press, closing a layer the person left open.
    if(returning.current>0&&path!==tracked.path){
      returning.current-=1;
      const timer=setTimeout(()=>update(n=>n+1),RETURN_INTERVAL);
      return ()=>clearTimeout(timer);
    }
    returning.current=0;
    if(tracked.path!==path||tracked.id!==id){
      tracked.path=path;tracked.id=id;
      const mark=stateMarker(history.state);
      tracked.depth=mark?.scope===scope.current?mark.depth:0;
      tracked.pending=false;tracked.programmatic=false;
    }
    if(tracked.pending)return;
    const desired=Math.max(0,Math.min(16,Math.floor(depth)));
    if(desired>tracked.depth){
      // Each push represents an actual open sheet, detail screen or tab.
      for(let d=tracked.depth+1;d<=desired;d++){
        history.pushState({...history.state,[FIELD]:{scope:scope.current,depth:d}},'',location.href);
      }
      tracked.depth=desired;
    }else if(desired<tracked.depth){
      const mark=stateMarker(history.state);
      // Clicking an on-screen Close/Back consumes precisely the corresponding
      // local entry, rather than leaving a stale extra press in history.
      if(mark?.scope===scope.current&&mark.depth===tracked.depth){
        tracked.pending=true;tracked.programmatic=true;
        history.go(desired-tracked.depth);
      }else tracked.depth=desired;
    }
  },[focused,depth,revision]);
}
