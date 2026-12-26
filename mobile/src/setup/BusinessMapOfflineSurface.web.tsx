import { useEffect, useImperativeHandle, useRef, useState, type Ref, type PointerEvent } from 'react';
import { land,towns } from './BusinessMap-offline-data';
import { normalizeOfflineCamera,townLabel } from './BusinessMap-offline';
import type { Camera, MapSurfaceProps } from './BusinessMap-provider';
import type { MapHandle } from './BusinessMapSurface.web';

export function OfflineMapSurface({ref,...props}:MapSurfaceProps&{ref:Ref<MapHandle>}) {
  const node=useRef<HTMLDivElement>(null);
  const latest=useRef(props);latest.current=props;
  const [camera,setCamera]=useState(()=>normalizeOfflineCamera(props.camera));
  const current=useRef(camera);
  const [size,setSize]=useState({width:320,height:400});
  const drag=useRef<{id:number;x:number;y:number;camera:Camera;scale:number}|null>(null);
  const pointers=useRef(new Map<number,{x:number;y:number}>());
  const pinch=useRef<{distance:number;camera:Camera}|null>(null);
  const distance=()=>{const [a,b]=[...pointers.current.values()];return a&&b?Math.max(1,Math.hypot(a.x-b.x,a.y-b.y)):1};
  const scale=2**(camera.zoom-4)*8;
  function commit(next:Camera,notify=true,selected=false) {
    const point=normalizeOfflineCamera(next);
    current.current=point;setCamera(point);
    if(notify)latest.current.onMove(point,selected);
  }
  useImperativeHandle(ref,()=>({send(command){
    switch(command.action){
      case 'center':commit(command.camera);break;
      case 'zoom':commit({...current.current,zoom:current.current.zoom+command.amount});break;
      case 'pan':{const s=2**(current.current.zoom-4)*8;commit({x:current.current.x+command.dx/s,y:current.current.y-command.dy/s,zoom:current.current.zoom});break;}
    }
  }}),[]);
  useEffect(()=>{
    const el=node.current;if(!el)return;
    const update=()=>setSize({width:Math.max(1,el.clientWidth),height:Math.max(1,el.clientHeight)});
    update();const observer=new ResizeObserver(update);observer.observe(el);latest.current.onReady();
    return()=>observer.disconnect();
  },[]);
  const project=(xy:number[])=>[size.width/2+(xy[0]-camera.x)*scale,size.height/2-(xy[1]-camera.y)*scale];
  const gridStep=camera.zoom>7.2?1:camera.zoom>5.8?2:5;
  const gridLon=Array.from({length:37},(_,i)=>65+i).filter(n=>n%gridStep===0);
  const gridLat=Array.from({length:37},(_,i)=>5+i).filter(n=>n%gridStep===0);
  const visible: {x:number;y:number;label:string}[]=[];
  for(const [label,, ,lon,lat] of [...towns].sort((a,b)=>b[5]-a[5])){
    const [x,y]=project([lon,lat]);
    if(x<12||x>size.width-40||y<12||y>size.height-14||visible.some(t=>Math.abs(t.x-x)<78&&Math.abs(t.y-y)<20))continue;
    visible.push({x,y,label:townLabel(label,props.locale??'en')});
  }
  function down(e:PointerEvent<HTMLDivElement>){
    if(e.button!==0)return;
    pointers.current.set(e.pointerId,{x:e.clientX,y:e.clientY});e.currentTarget.setPointerCapture(e.pointerId);
    if(pointers.current.size===2){pinch.current={distance:distance(),camera:current.current};drag.current=null;latest.current.onMoving();return;}
    if(pointers.current.size!==1)return;
    drag.current={id:e.pointerId,x:e.clientX,y:e.clientY,camera:current.current,scale:2**(current.current.zoom-4)*8};latest.current.onMoving();
  }
  function move(e:PointerEvent<HTMLDivElement>){
    if(!pointers.current.has(e.pointerId))return;pointers.current.set(e.pointerId,{x:e.clientX,y:e.clientY});
    if(pinch.current){const p=pinch.current;commit({...p.camera,zoom:p.camera.zoom+Math.log2(distance()/p.distance)},false);return;}
    const d=drag.current;if(!d||d.id!==e.pointerId)return;
    commit({x:d.camera.x-(e.clientX-d.x)/d.scale,y:d.camera.y+(e.clientY-d.y)/d.scale,zoom:d.camera.zoom},false);
  }
  function finish(e:PointerEvent<HTMLDivElement>,cancelled=false){
    if(!pointers.current.has(e.pointerId))return;pointers.current.delete(e.pointerId);
    if(pinch.current){const p=pinch.current;pinch.current=null;drag.current=null;commit(cancelled?p.camera:current.current);return;}
    const d=drag.current;if(!d||d.id!==e.pointerId)return;drag.current=null;
    if(cancelled){commit(d.camera);return;}const rect=e.currentTarget.getBoundingClientRect();
    if(Math.hypot(e.clientX-d.x,e.clientY-d.y)<5)commit({x:d.camera.x+(e.clientX-rect.left-rect.width/2)/d.scale,y:d.camera.y-(e.clientY-rect.top-rect.height/2)/d.scale,zoom:d.camera.zoom},true,true);else commit(current.current,true,true);
  }
  return <div ref={node} role="application" tabIndex={0} aria-label={props.mapLabel} data-testid="business-map-pan"
    onPointerDown={down} onPointerMove={move} onPointerUp={e=>finish(e)} onPointerCancel={e=>finish(e,true)}
    onKeyDown={event=>{const delta:Record<string,[number,number]>={ArrowUp:[0,40],ArrowDown:[0,-40],ArrowLeft:[-40,0],ArrowRight:[40,0]};const v=delta[event.key];if(!v)return;event.preventDefault();commit({x:current.current.x+v[0]/scale,y:current.current.y+v[1]/scale,zoom:current.current.zoom},true,true);}}
    style={{position:'relative',width:'100%',height:'100%',background:'#dce9e7',overflow:'hidden',cursor:'grab',touchAction:'none',userSelect:'none',outlineOffset:-3}}>
    <svg width="100%" height="100%" viewBox={`0 0 ${size.width} ${size.height}`} aria-hidden="true" style={{display:'block',pointerEvents:'none'}}>
      {land.map((polygon,i)=><polygon key={i} points={polygon.map(pt=>project(pt).join(',')).join(' ')} fill="#e8eddb" stroke="#9eaf98" strokeWidth={1.1}/>)}
      {gridLon.map(n=>{const [x]=project([n,0]);return <line key={n} x1={x} x2={x} y1={0} y2={size.height} stroke="#afc2b5" opacity=".45" strokeDasharray="3 5"/>;})}
      {gridLat.map(n=>{const [,y]=project([0,n]);return <line key={n} x1={0} x2={size.width} y1={y} y2={y} stroke="#afc2b5" opacity=".45" strokeDasharray="3 5"/>;})}
      {visible.map(({x,y,label})=><g key={label}><circle cx={x} cy={y} r={3} fill="#536f55"/><text x={x+5} y={y+3} fontSize={10} fill="#344c40" paintOrder="stroke" stroke="#f8f8f3" strokeWidth={2.5} fontFamily="sans-serif">{label}</text></g>)}
    </svg>
  </div>;
}
