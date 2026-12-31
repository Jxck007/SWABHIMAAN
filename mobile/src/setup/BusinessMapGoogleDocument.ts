import { googleScriptUrl } from './BusinessMap-google';
import { liveMaxZoom, liveMinZoom, type Camera } from './BusinessMap-provider';

const google = 'https://*.googleapis.com https://*.gstatic.com https://*.google.com https://*.ggpht.com https://*.googleusercontent.com';
const policy = `default-src 'none'; base-uri 'none'; form-action 'none'; script-src 'unsafe-inline' 'unsafe-eval' blob: ${google}; style-src 'unsafe-inline' https://fonts.googleapis.com; font-src https://fonts.gstatic.com; img-src data: blob: ${google}; connect-src data: blob: ${google}; frame-src https://*.google.com; worker-src blob:`;
const json = (value: unknown) => JSON.stringify(value).replace(/</g, '\\u003c');

/** Google map page for the Android and iOS WebView. Keep in step with BusinessMapGoogleSurface.web.tsx. */
export function googleMapDocument(camera: Camera, locale: string) {
  return `<!doctype html><html><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="${policy}">
<style>html,body,#map{width:100%;height:100%;margin:0;overflow:hidden;background:#edf0e7}</style></head><body><div id="map"></div><script>
const send=(event,data)=>window.ReactNativeWebView.postMessage(JSON.stringify({event,data}));
window.gm_authFailure=()=>send('failure');
window.startMap=()=>{try{
const element=document.getElementById('map');
let last=${json({ x: camera.x, y: camera.y, zoom: camera.zoom })},ready=false,moving=false,height=element.clientHeight,heading=0;
const map=new google.maps.Map(element,{center:{lat:last.y,lng:last.x},zoom:last.zoom,minZoom:${liveMinZoom},maxZoom:${liveMaxZoom},mapTypeId:'roadmap',
 renderingType:'VECTOR',headingInteractionEnabled:true,tiltInteractionEnabled:false,disableDefaultUI:true,keyboardShortcuts:false,clickableIcons:false,gestureHandling:'greedy',
 restriction:{latLngBounds:{west:67,east:98,south:6,north:38},strictBounds:false}});
const begin=()=>{if(ready&&!moving){moving=true;send('moving');}};
const settle=()=>{height=element.clientHeight;map.setCenter({lat:last.y,lng:last.x});};
map.addListener('dragstart',begin);
map.addListener('zoom_changed',begin);
map.addListener('heading_changed',()=>{begin();const next=Math.round(map.getHeading()||0);if(next!==heading){heading=next;send('rotate',next);}});
map.addListener('idle',()=>{
 if(!ready){ready=true;send('ready');return;}
 const center=map.getCenter(),shifted=Math.abs(center.lng()-last.x)>0.000001||Math.abs(center.lat()-last.y)>0.000001;
 if(moving||(shifted&&element.clientHeight===height)){moving=false;last={x:center.lng(),y:center.lat(),zoom:map.getZoom()};send('move',last);}
 if(element.clientHeight!==height)settle();
});
new ResizeObserver(()=>{if(!moving&&element.clientHeight!==height)settle();}).observe(element);
window.mapCommand=command=>{
 if(command.action==='center'){last={x:command.camera.x,y:command.camera.y,zoom:command.camera.zoom};map.moveCamera({center:{lat:last.y,lng:last.x},zoom:last.zoom});send('move',last);}
 if(command.action==='zoom')map.setZoom(Math.round(map.getZoom())+command.amount);
 if(command.action==='pan'){begin();map.panBy(command.dx,command.dy);}
 if(command.action==='north')map.setHeading(0);
 if(command.action==='style')map.setMapTypeId(command.mode==='street'?'roadmap':'hybrid');
};
}catch{send('failure');}};
</script><script src="${googleScriptUrl(locale, 'startMap').replace(/&/g, '&amp;')}" async onerror="send('failure')"></script></body></html>`;
}
