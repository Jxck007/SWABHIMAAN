import { useEffect, useState } from 'react';
import { AppState } from 'react-native';

/** Keep the display and gate current when a membership expires while open. */
export function useEntitlementNow(expires?: string) {
  const [now,setNow]=useState(Date.now);
  useEffect(()=>{
    let timer:ReturnType<typeof setTimeout>|undefined;
    const refresh=()=>{
      clearTimeout(timer);
      const time=Date.now();setNow(time);
      const expiry=Date.parse(expires??'');
      if(expiry>time)timer=setTimeout(refresh,Math.min(expiry-time+1,2_147_483_647));
    };
    refresh();
    const listener=AppState.addEventListener('change',v=>{if(v==='active')refresh();});
    return()=>{clearTimeout(timer);listener.remove();};
  },[expires]);
  return now;
}
