import { land,towns } from './BusinessMap-offline-data.ts';
import { normalizeOfflineCamera,townLabel } from './BusinessMap-offline.ts';
import type { Camera, MapSurfaceProps } from './BusinessMap-provider';

// Entirely bundled regional map. No routes, GPS, street lookup, network or
// executable external content; a picked city is the only known address data.
export function offlineMapDocument(camera:Camera,locale:MapSurfaceProps['locale']='en') {
 const initial=JSON.stringify(normalizeOfflineCamera(camera));
 const shapes=JSON.stringify(land);
 const cities=JSON.stringify([...towns].sort((a,b)=>b[5]-a[5]).map(row=>[townLabel(row[0],locale),row[3],row[4]]));
 return `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; connect-src 'none'; form-action 'none'; base-uri 'none'">
<style>html,body,svg{margin:0;width:100%;height:100%;overflow:hidden;touch-action:none;user-select:none;background:#dce9e7}svg{display:block}</style></head>
<body><svg id="map" aria-hidden="true"></svg><script>
const map=document.getElementById('map'),ns='http://www.w3.org/2000/svg',land=${shapes},cities=${cities};
let camera=${initial},drag=null,pinch=null;
const pointers=new Map(),send=(event,data)=>window.ReactNativeWebView.postMessage(JSON.stringify({event,data}));
const scale=()=>2**(camera.zoom-4)*8,clamp=(n,min,max)=>Math.max(min,Math.min(max,n));
const clean=c=>({x:clamp(c.x,67,98),y:clamp(c.y,6,38),zoom:clamp(c.zoom,4.5,8)});
function element(name,attrs,text){const el=document.createElementNS(ns,name);for(const [k,v] of Object.entries(attrs))el.setAttribute(k,v);if(text)el.textContent=text;map.appendChild(el)}
function render(){
 const w=map.clientWidth,h=map.clientHeight,s=scale();map.replaceChildren();map.setAttribute('viewBox','0 0 '+w+' '+h);
 const project=(x,y)=>[w/2+(x-camera.x)*s,h/2-(y-camera.y)*s];
 for(const poly of land)element('polygon',{points:poly.map(p=>project(...p).join(',')).join(' '),fill:'#e8eddb',stroke:'#9eaf98','stroke-width':1.1});
 const step=camera.zoom>7.2?1:camera.zoom>5.8?2:5;
 for(let x=65;x<=101;x++)if(x%step===0){const [px]=project(x,0);element('line',{x1:px,x2:px,y1:0,y2:h,stroke:'#afc2b5',opacity:.45,'stroke-dasharray':'3 5'})}
 for(let y=5;y<=41;y++)if(y%step===0){const [,py]=project(0,y);element('line',{x1:0,x2:w,y1:py,y2:py,stroke:'#afc2b5',opacity:.45,'stroke-dasharray':'3 5'})}
 const visible=[];for(const [name,lon,lat] of cities){const [x,y]=project(lon,lat);if(x<12||x>w-40||y<12||y>h-14||visible.some(p=>Math.abs(p.x-x)<78&&Math.abs(p.y-y)<20))continue;visible.push({x,y});element('circle',{cx:x,cy:y,r:3,fill:'#536f55'});element('text',{x:x+5,y:y+3,'font-size':10,fill:'#344c40','paint-order':'stroke',stroke:'#f8f8f3','stroke-width':2.5,'font-family':'sans-serif'},name)}
}
function commit(c,notify=true,selected=false){camera=clean(c);render();if(notify)send('move',{...camera,selected})}
function distance(){const [a,b]=[...pointers.values()];return a&&b?Math.max(1,Math.hypot(a.x-b.x,a.y-b.y)):1}
map.addEventListener('pointerdown',e=>{if(e.button!==0)return;pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});map.setPointerCapture(e.pointerId);if(pointers.size===2){pinch={distance:distance(),camera};drag=null;send('moving');return}if(pointers.size!==1)return;drag={id:e.pointerId,x:e.clientX,y:e.clientY,camera,scale:scale()};send('moving')});
map.addEventListener('pointermove',e=>{if(!pointers.has(e.pointerId))return;pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});if(pinch){commit({...pinch.camera,zoom:pinch.camera.zoom+Math.log2(distance()/pinch.distance)},false);return}if(!drag||drag.id!==e.pointerId)return;commit({x:drag.camera.x-(e.clientX-drag.x)/drag.scale,y:drag.camera.y+(e.clientY-drag.y)/drag.scale,zoom:drag.camera.zoom},false)});
function finish(e,cancel){if(!pointers.has(e.pointerId))return;pointers.delete(e.pointerId);if(pinch){const p=pinch;pinch=null;drag=null;commit(cancel?p.camera:camera);return}const d=drag;if(!d||d.id!==e.pointerId)return;drag=null;if(cancel){commit(d.camera);return}const r=map.getBoundingClientRect();if(Math.hypot(e.clientX-d.x,e.clientY-d.y)<5)commit({x:d.camera.x+(e.clientX-r.left-r.width/2)/d.scale,y:d.camera.y-(e.clientY-r.top-r.height/2)/d.scale,zoom:d.camera.zoom},true,true);else commit(camera,true,true)}
map.addEventListener('pointerup',e=>finish(e,false));map.addEventListener('pointercancel',e=>finish(e,true));
window.mapCommand=c=>{if(c.action==='center')commit(c.camera);else if(c.action==='zoom')commit({...camera,zoom:camera.zoom+c.amount});else if(c.action==='pan')commit({x:camera.x+c.dx/scale(),y:camera.y-c.dy/scale(),zoom:camera.zoom},true,true)};
new ResizeObserver(render).observe(map);render();send('ready');
</script></body></html>`;
}
