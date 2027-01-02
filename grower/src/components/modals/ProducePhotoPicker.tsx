import { useEffect, useRef, useState } from 'react';
import type { Dispatch, SetStateAction } from 'react';
import { Camera, ImagePlus, Plus, RotateCw, X, Check } from 'lucide-react';
import { MAX_PRODUCE_PHOTOS, prepareProducePhoto, cropPreparedProducePhotoRect, normalizeProduceRotation, PRODUCE_IMAGE_ACCEPT, ProducePhotoError, reviewProducePhotosSessionOnly, type FreeCropRect, type PhotoFailure, type ProduceRotation } from '../../domain/producePhotos';
import { ProduceImage } from '../ProduceImage';
import { photoLocale, producePhotoCopy } from './produce-photo-copy';
export function ProducePhotoPicker({photos,onChange,onBusy,requiredError=false}:{photos:string[];onChange:Dispatch<SetStateAction<string[]>>;onBusy:(busy:boolean)=>void;requiredError?:boolean}) {
 const [locale,setLocale]=useState(()=>photoLocale(document.documentElement.lang));
 const [busy,setBusy]=useState(false);
 const [error,setError]=useState<PhotoFailure|null>(null);
 const input=useRef<HTMLInputElement>(null),camera=useRef<HTMLInputElement>(null),alive=useRef(true),processing=useRef(false);
 const c=producePhotoCopy[locale];
 const [cropQueue,setCropQueue]=useState<string[]>([]),[cropping,setCropping]=useState(false);
 const canCamera=typeof navigator!=='undefined'&&(/Android|iPhone|iPad|iPod/i.test(navigator.userAgent)||(/Mac/i.test(navigator.userAgent)&&navigator.maxTouchPoints>1));
 const addControl=useRef<HTMLButtonElement>(null),restorePhotoFocus=useRef(false);
 useEffect(()=>{
   if(restorePhotoFocus.current){restorePhotoFocus.current=false;addControl.current?.focus({preventScroll:true});}
 },[photos.length]);
 useEffect(()=>{
   alive.current=true;
   const observer=new MutationObserver(()=>setLocale(photoLocale(document.documentElement.lang)));
   observer.observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
   return ()=>{alive.current=false;observer.disconnect();onBusy(false);};
 },[onBusy]);
 function release(){processing.current=false;setBusy(false);onBusy(false);}
 async function select(files:File[]) {
   if(!files.length||processing.current)return;
   processing.current=true;setBusy(true);onBusy(true);setError(null);
   const candidates:string[]=[];
   try{
     for(const file of files){
       if(!alive.current)return;
       if(photos.length+candidates.length>=MAX_PRODUCE_PHOTOS){setError('limit');break;}
       try{candidates.push(await prepareProducePhoto(file));}
       catch(err){if(alive.current)setError(err instanceof ProducePhotoError?err.reason:'decode');}
     }
   }finally{if(alive.current){if(candidates.length)setCropQueue(candidates);else release();}}
 }
 function nextCrop(){setCropQueue(prev=>prev.slice(1));if(cropQueue.length<=1)release();}
 async function confirmCrop(rect:FreeCropRect, rotation:ProduceRotation){
   if(cropping||!cropQueue[0])return;
   setCropping(true);
   try{
     const data=await cropPreparedProducePhotoRect(cropQueue[0],rect,rotation);
     if(!alive.current)return;
     if(photos.includes(data))setError('duplicate');
     else{onChange(prev=>prev.length<MAX_PRODUCE_PHOTOS&&!prev.includes(data)?[...prev,data]:prev);setError(null);}
     nextCrop();
   }catch(err){if(alive.current)setError(err instanceof ProducePhotoError?err.reason:'compress');}
   finally{if(alive.current)setCropping(false);}
 }
 const canAdd=photos.length<MAX_PRODUCE_PHOTOS&&!busy;
 function choose(){if(canAdd)input.current?.click();}
 const onFiles=(event:React.ChangeEvent<HTMLInputElement>)=>{const files=Array.from(event.currentTarget.files??[]);event.currentTarget.value='';void select(files);};
 function makeCover(index:number){onChange(prev=>[prev[index],...prev.filter((_,i)=>i!==index)]);}
 return <section aria-labelledby="produce-photo-label" data-testid="produce-photo-picker" className="space-y-2">
   <h3 id="produce-photo-label" className="font-display text-[16px] font-bold text-on-surface flex items-center justify-between gap-2">{c.title} <span className="font-normal text-on-surface-variant tabular-nums">{photos.length} / {MAX_PRODUCE_PHOTOS}</span></h3>
   <input ref={input} data-testid="produce-photo-input" type="file" accept={PRODUCE_IMAGE_ACCEPT} multiple className="hidden" onChange={onFiles}/>
   {canCamera&&<input ref={camera} data-testid="produce-camera-input" type="file" accept="image/*" capture="environment" className="hidden" onChange={onFiles}/>}
   {cropQueue[0]&&<ProduceCropEditor key={cropQueue[0]} src={cropQueue[0]} locale={locale} busy={cropping} onConfirm={confirmCrop} onCancel={nextCrop}/>}
   <div className={`grid gap-2 ${photos.length===0?'grid-cols-2':'grid-cols-3'}`}>
     {photos.map((src,index)=><div key={src} className="relative min-w-0 aspect-square">
       <button type="button" disabled={busy} aria-label={`${index===0?c.cover:c.makeCover} ${index+1}`} aria-pressed={index===0}
         onClick={()=>{if(index!==0)makeCover(index);}}
         className="relative block w-full h-full rounded-xl overflow-hidden border-2 border-outline-variant aria-pressed:border-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary active:opacity-80 disabled:opacity-60">
         <ProduceImage src={src} alt={`${c.photo} ${index+1}`} fit="contain" className="w-full h-full"/>
         {index===0&&<span data-testid="produce-photo-cover" className="absolute bottom-1 left-1 right-1 w-fit max-w-[calc(100%-0.5rem)] rounded-md bg-photo-label/85 px-1.5 py-0.5 text-[11px] leading-tight font-semibold text-white break-words">{c.cover}</span>}
       </button>
       <button type="button" disabled={busy} aria-label={`${c.remove} ${index+1}`}
         onClick={()=>{restorePhotoFocus.current=true;onChange(prev=>prev.filter((_,i)=>i!==index));setError(null);}}
         className="absolute z-10 top-0 right-0 w-12 h-12 flex items-start justify-end p-1.5 rounded-xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary active:opacity-70 disabled:opacity-50">
         <span className="grid place-items-center w-6 h-6 rounded-full bg-photo-label/90 text-white shadow-sm"><X size={14} strokeWidth={2.5} aria-hidden="true"/></span>
       </button>
     </div>)}
     {!cropQueue.length&&photos.length<MAX_PRODUCE_PHOTOS&&<button ref={addControl} type="button" disabled={!canAdd} onClick={choose} aria-label={c.choose} aria-describedby={requiredError&&photos.length===0&&!error?"produce-photo-required":undefined} data-testid="produce-photo-add"
       className={`min-h-12 rounded-xl border border-dashed border-outline bg-surface-container-lowest text-primary font-semibold flex items-center gap-2 text-[13px] leading-tight focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary active:bg-secondary-container disabled:opacity-50 ${photos.length===0?(canCamera?'min-h-[90px] flex-col justify-center px-2':'col-span-2 min-h-[82px] flex-col justify-center px-4'):'aspect-square flex-col justify-center px-1'}`}>
       {busy?<span aria-hidden="true" className="w-4 h-4 rounded-full border-2 border-current border-r-transparent motion-safe:animate-spin"/>:photos.length?<Plus size={22} aria-hidden="true"/>:<ImagePlus size={22} aria-hidden="true"/>}
       <span className="min-w-0 max-w-full text-center break-words [overflow-wrap:anywhere]">{busy?c.processing:photos.length?c.add:locale==='ta'?'படங்கள் தேர்வு':locale==='hi'?'फ़ोटो चुनें':'Choose photos'}</span>
     </button>}
     {!cropQueue.length&&canCamera&&photos.length===0&&<button type="button" disabled={!canAdd} data-testid="produce-photo-camera" aria-label={c.camera} onClick={()=>camera.current?.click()} className="min-h-[90px] rounded-xl border border-dashed border-outline bg-surface-container-lowest text-primary font-semibold flex flex-col items-center justify-center gap-1 text-[12px] leading-tight px-1 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary active:bg-secondary-container disabled:opacity-50">
       <Camera size={20} aria-hidden="true"/>{c.camera}
     </button>}
   </div>
   {!cropQueue.length&&canCamera&&photos.length>0&&photos.length<MAX_PRODUCE_PHOTOS&&<button type="button" data-testid="produce-photo-camera" disabled={!canAdd} aria-label={c.camera} onClick={()=>camera.current?.click()} className="min-h-12 flex items-center gap-2 text-[13px] font-semibold text-primary focus-visible:outline-2 focus-visible:outline-primary"><Camera size={18} aria-hidden="true"/>{c.camera}</button>}
   {(busy&&!cropQueue.length)||cropping?<p role="status" aria-live="polite" className="text-[12px] text-primary">{c.processing}</p>:<p className="text-[12px] text-on-surface-variant">{photos.length===0?(locale==='ta'?'3 படங்கள் வரை சேர்க்கலாம். முதல் படம் முதன்மைப் படம்.':locale==='hi'?'3 फ़ोटो तक जोड़ें। पहली फ़ोटो मुख्य होगी।':'Add up to 3 photos. First photo is the cover.'):photos.length>1?c.hint:''} <span>{reviewProducePhotosSessionOnly?c.sessionLocal:c.local}</span></p>}
   {requiredError&&photos.length===0&&!error&&<p id="produce-photo-required" role="alert" className="text-[12px] font-semibold text-error">{c.required}</p>}
   {error&&<p role="alert" className="text-[12px] font-semibold text-error" data-testid="produce-photo-error">{c.errors[error]}</p>}
 </section>;
}

type Handle = 'nw' | 'ne' | 'sw' | 'se' | 'n' | 's' | 'w' | 'e';
const MAX_STAGE_W = 304;
const MAX_STAGE_H = 300;
const MIN_FRAC = 0.2;
const FULL_CROP: FreeCropRect = { x: 0, y: 0, w: 1, h: 1 };

function fitInside(natW: number, natH: number) {
  const scale = Math.min(MAX_STAGE_W / natW, MAX_STAGE_H / natH);
  return { w: Math.max(1, Math.round(natW * scale)), h: Math.max(1, Math.round(natH * scale)) };
}

function clampRect(r: FreeCropRect): FreeCropRect {
  const w = Math.min(1, Math.max(MIN_FRAC, r.w));
  const h = Math.min(1, Math.max(MIN_FRAC, r.h));
  const x = Math.min(1 - w, Math.max(0, r.x));
  const y = Math.min(1 - h, Math.max(0, r.y));
  return { x, y, w, h };
}

function scaleRectAroundCenter(r: FreeCropRect, factor: number): FreeCropRect {
  const cx = r.x + r.w / 2;
  const cy = r.y + r.h / 2;
  const w = Math.min(1, Math.max(MIN_FRAC, r.w * factor));
  const h = Math.min(1, Math.max(MIN_FRAC, r.h * factor));
  return clampRect({ x: cx - w / 2, y: cy - h / 2, w, h });
}

function ProduceCropEditor({ src, locale, busy, onConfirm, onCancel }: { src: string; locale: 'en' | 'ta' | 'hi'; busy: boolean; onConfirm: (rect: FreeCropRect, rotation: ProduceRotation) => void; onCancel: () => void }) {
  const copy = {
    en: {
      title: 'Crop photo',
      hint: 'Drag edges or corners to crop. Drag inside to move.',
      grip: {
        nw: 'Resize top-left corner', ne: 'Resize top-right corner',
        sw: 'Resize bottom-left corner', se: 'Resize bottom-right corner',
        n: 'Adjust top edge', s: 'Adjust bottom edge',
        w: 'Adjust left edge', e: 'Adjust right edge',
      },
      cancel: 'Cancel crop',
      rotate: 'Rotate 90°',
      done: 'Confirm crop',
    },
    ta: {
      title: 'படத்தை வெட்டு',
      hint: 'வெட்ட ஓரங்கள் அல்லது மூலைகளை இழுக்கவும். நகர்த்த உள்ளே இழுக்கவும்.',
      grip: {
        nw: 'மேல் இடது மூலையை இழு', ne: 'மேல் வலது மூலையை இழு',
        sw: 'கீழ் இடது மூலையை இழு', se: 'கீழ் வலது மூலையை இழு',
        n: 'மேல் ஓரத்தை மாற்று', s: 'கீழ் ஓரத்தை மாற்று',
        w: 'இடது ஓரத்தை மாற்று', e: 'வலது ஓரத்தை மாற்று',
      },
      cancel: 'வெட்டுதலை ரத்து செய்',
      rotate: '90° சுழற்று',
      done: 'வெட்டுதலை உறுதிசெய்',
    },
    hi: {
      title: 'फ़ोटो क्रॉप करें',
      hint: 'क्रॉप करने के लिए किनारे या कोने खींचें। जगह बदलने के लिए अंदर खींचें।',
      grip: {
        nw: 'ऊपर बायाँ कोना खींचें', ne: 'ऊपर दायाँ कोना खींचें',
        sw: 'नीचे बायाँ कोना खींचें', se: 'नीचे दायाँ कोना खींचें',
        n: 'ऊपरी किनारा बदलें', s: 'निचला किनारा बदलें',
        w: 'बायाँ किनारा बदलें', e: 'दायाँ किनारा बदलें',
      },
      cancel: 'क्रॉप रद्द करें',
      rotate: '90° घुमाएँ',
      done: 'क्रॉप की पुष्टि करें',
    },
  }[locale];

  const [rect, setRect] = useState<FreeCropRect>(FULL_CROP);
  const [rotation, setRotation] = useState<ProduceRotation>(0);
  const [nat, setNat] = useState<{ w: number; h: number } | null>(null);
  const [active, setActive] = useState(false);

  const stageRef = useRef<HTMLDivElement>(null);
  const previewCanvas = useRef<HTMLCanvasElement>(null);
  const loadedImg = useRef<HTMLImageElement | null>(null);
  const pointers = useRef<Map<number, { x: number; y: number }>>(new Map());
  const gesture = useRef<
    | { kind: 'pan'; pointerId: number; px: number; py: number; rect: FreeCropRect }
    | { kind: 'resize'; pointerId: number; handle: Handle; px: number; py: number; rect: FreeCropRect }
    | { kind: 'pinch'; dist: number; rect: FreeCropRect }
    | null
  >(null);

  const rectRef = useRef(rect);
  rectRef.current = rect;

  useEffect(() => {
    let alive = true;
    const img = new Image();
    img.onload = () => {
      if (!alive) return;
      loadedImg.current = img;
      setNat({ w: img.naturalWidth, h: img.naturalHeight });
    };
    img.src = src;
    return () => { alive = false; img.onload = null; loadedImg.current = null; };
  }, [src]);

  const disp = nat
    ? fitInside(rotation === 90 || rotation === 270 ? nat.h : nat.w, rotation === 90 || rotation === 270 ? nat.w : nat.h)
    : null;

  useEffect(() => {
    const img = loadedImg.current;
    const cvs = previewCanvas.current;
    if (!img || !cvs || !disp) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    cvs.width = Math.max(1, Math.round(disp.w * dpr));
    cvs.height = Math.max(1, Math.round(disp.h * dpr));
    const ctx = cvs.getContext('2d');
    if (!ctx) return;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, cvs.width, cvs.height);
    ctx.translate(cvs.width / 2, cvs.height / 2);
    ctx.rotate((rotation * Math.PI) / 180);
    const drawW = rotation === 90 || rotation === 270 ? cvs.height : cvs.width;
    const drawH = rotation === 90 || rotation === 270 ? cvs.width : cvs.height;
    ctx.drawImage(img, -drawW / 2, -drawH / 2, drawW, drawH);
  }, [disp, rotation]);

  function handleRotate() {
    if (busy || !nat) return;
    setRotation(current => normalizeProduceRotation(current + 90));
    setRect(FULL_CROP);
  }

  // Non-passive wheel zoom so desktop trackpad/mouse wheel zooms smoothly without scrolling the sheet.
  useEffect(() => {
    const el = stageRef.current;
    if (!el || !disp) return;
    const onWheel = (e: WheelEvent) => {
      if (busy) return;
      e.preventDefault();
      const factor = Math.exp(e.deltaY * 0.0022);
      setRect(scaleRectAroundCenter(rectRef.current, factor));
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, [busy, disp]);

  function beginPinch() {
    if (pointers.current.size < 2) return;
    const [a, b] = Array.from(pointers.current.values());
    const dist = Math.max(12, Math.hypot(b.x - a.x, b.y - a.y));
    gesture.current = { kind: 'pinch', dist, rect: rectRef.current };
    setActive(true);
  }

  function startPan(e: React.PointerEvent<HTMLDivElement>) {
    if (busy || !disp) return;
    e.stopPropagation();
    stageRef.current?.setPointerCapture(e.pointerId);
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.current.size >= 2) { beginPinch(); return; }
    gesture.current = { kind: 'pan', pointerId: e.pointerId, px: e.clientX, py: e.clientY, rect: rectRef.current };
    setActive(true);
  }

  function startResize(handle: Handle) {
    return (e: React.PointerEvent<HTMLButtonElement>) => {
      if (busy || !disp) return;
      e.stopPropagation();
      stageRef.current?.setPointerCapture(e.pointerId);
      pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pointers.current.size >= 2) { beginPinch(); return; }
      gesture.current = { kind: 'resize', pointerId: e.pointerId, handle, px: e.clientX, py: e.clientY, rect: rectRef.current };
      setActive(true);
    };
  }

  function onStagePointerDown(e: React.PointerEvent<HTMLDivElement>) {
    if (busy || !disp) return;
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.current.size >= 2) {
      e.currentTarget.setPointerCapture(e.pointerId);
      beginPinch();
    }
  }

  function onStagePointerMove(e: React.PointerEvent<HTMLDivElement>) {
    if (!disp || busy) return;
    if (pointers.current.has(e.pointerId)) {
      pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    }
    const g = gesture.current;
    if (!g) return;

    if (g.kind === 'pinch' && pointers.current.size >= 2) {
      const [a, b] = Array.from(pointers.current.values());
      const dist = Math.max(12, Math.hypot(b.x - a.x, b.y - a.y));
      setRect(scaleRectAroundCenter(g.rect, g.dist / dist));
      return;
    }

    if (g.kind === 'pan' && g.pointerId === e.pointerId) {
      const dx = (e.clientX - g.px) / disp.w;
      const dy = (e.clientY - g.py) / disp.h;
      setRect(clampRect({ x: g.rect.x + dx, y: g.rect.y + dy, w: g.rect.w, h: g.rect.h }));
      return;
    }

    if (g.kind === 'resize' && g.pointerId === e.pointerId) {
      const dx = (e.clientX - g.px) / disp.w;
      const dy = (e.clientY - g.py) / disp.h;
      let left = g.rect.x;
      let right = g.rect.x + g.rect.w;
      let top = g.rect.y;
      let bottom = g.rect.y + g.rect.h;
      if (g.handle.includes('w')) left = Math.max(0, Math.min(right - MIN_FRAC, left + dx));
      if (g.handle.includes('e')) right = Math.min(1, Math.max(left + MIN_FRAC, right + dx));
      if (g.handle.includes('n')) top = Math.max(0, Math.min(bottom - MIN_FRAC, top + dy));
      if (g.handle.includes('s')) bottom = Math.min(1, Math.max(top + MIN_FRAC, bottom + dy));
      setRect({ x: left, y: top, w: right - left, h: bottom - top });
    }
  }

  function endPointer(e: React.PointerEvent<HTMLDivElement>) {
    pointers.current.delete(e.pointerId);
    if (pointers.current.size < 2 && gesture.current?.kind === 'pinch') {
      gesture.current = null;
      setActive(false);
      return;
    }
    if (gesture.current && gesture.current.kind !== 'pinch' && gesture.current.pointerId === e.pointerId) {
      gesture.current = null;
      setActive(false);
    }
  }

  function onKeyDown(e: React.KeyboardEvent<HTMLDivElement>) {
    if (busy || !disp) return;
    const step = e.shiftKey ? 0.12 : 0.05;
    const cur = rectRef.current;
    if (e.key === 'ArrowLeft') { e.preventDefault(); setRect(clampRect({ ...cur, x: cur.x - step })); }
    else if (e.key === 'ArrowRight') { e.preventDefault(); setRect(clampRect({ ...cur, x: cur.x + step })); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setRect(clampRect({ ...cur, y: cur.y - step })); }
    else if (e.key === 'ArrowDown') { e.preventDefault(); setRect(clampRect({ ...cur, y: cur.y + step })); }
    else if (e.key === 'Home') { e.preventDefault(); setRect(clampRect({ ...cur, x: 0, y: 0 })); }
    else if (e.key === 'End') { e.preventDefault(); setRect(clampRect({ ...cur, x: 1 - cur.w, y: 1 - cur.h })); }
    else if (e.key === '+' || e.key === '=') { e.preventDefault(); setRect(scaleRectAroundCenter(cur, 0.85)); }
    else if (e.key === '-' || e.key === '_') { e.preventDefault(); setRect(scaleRectAroundCenter(cur, 1.18)); }
  }

  const corners: { id: 'nw' | 'ne' | 'sw' | 'se'; pos: string; cursor: string; arm: string }[] = [
    { id: 'nw', pos: '-top-3 -left-3 items-start justify-start p-2.5', cursor: 'cursor-nwse-resize', arm: 'border-t-[3.5px] border-l-[3.5px]' },
    { id: 'ne', pos: '-top-3 -right-3 items-start justify-end p-2.5', cursor: 'cursor-nesw-resize', arm: 'border-t-[3.5px] border-r-[3.5px]' },
    { id: 'sw', pos: '-bottom-3 -left-3 items-end justify-start p-2.5', cursor: 'cursor-nesw-resize', arm: 'border-b-[3.5px] border-l-[3.5px]' },
    { id: 'se', pos: '-bottom-3 -right-3 items-end justify-end p-2.5', cursor: 'cursor-nwse-resize', arm: 'border-b-[3.5px] border-r-[3.5px]' },
  ];

  const edges: { id: 'n' | 's' | 'w' | 'e'; pos: string; cursor: string; bar: string }[] = [
    { id: 'n', pos: '-top-5 left-1/2 -translate-x-1/2 w-14 h-10 items-center justify-center', cursor: 'cursor-ns-resize', bar: 'w-8 h-[3.5px]' },
    { id: 's', pos: '-bottom-5 left-1/2 -translate-x-1/2 w-14 h-10 items-center justify-center', cursor: 'cursor-ns-resize', bar: 'w-8 h-[3.5px]' },
    { id: 'w', pos: '-left-5 top-1/2 -translate-y-1/2 w-10 h-14 items-center justify-center', cursor: 'cursor-ew-resize', bar: 'h-8 w-[3.5px]' },
    { id: 'e', pos: '-right-5 top-1/2 -translate-y-1/2 w-10 h-14 items-center justify-center', cursor: 'cursor-ew-resize', bar: 'h-8 w-[3.5px]' },
  ];

  return (
    <section data-testid="produce-crop-editor" aria-label={copy.title} className="bg-surface-container-lowest rounded-2xl border border-outline p-3 space-y-3">
      <h4 className="font-display text-[16px] font-bold text-on-surface">{copy.title}</h4>
      <div
        ref={stageRef}
        data-testid="produce-crop-stage"
        onPointerDown={onStagePointerDown}
        onPointerMove={onStagePointerMove}
        onPointerUp={endPointer}
        onPointerCancel={endPointer}
        className="mx-auto w-full max-w-[340px] min-h-[220px] rounded-xl bg-[#0D1510] p-4 flex items-center justify-center overflow-hidden select-none touch-none"
      >
        {disp ? (
          <div className="relative shrink-0" style={{ width: disp.w, height: disp.h }}>
            <canvas
              ref={previewCanvas}
              aria-hidden="true"
              className="block w-full h-full pointer-events-none select-none"
            />
            <div
              data-testid="produce-crop-frame"
              role="application"
              tabIndex={0}
              aria-label={copy.title}
              aria-describedby="produce-crop-hint"
              onPointerDown={startPan}
              onKeyDown={onKeyDown}
              style={{
                left: rect.x * disp.w,
                top: rect.y * disp.h,
                width: rect.w * disp.w,
                height: rect.h * disp.h,
                boxShadow: '0 0 0 9999px rgba(8, 15, 11, 0.62)',
              }}
              className={`absolute border border-white/85 touch-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-container ${active ? 'cursor-grabbing' : 'cursor-grab'}`}
            >
              {/* 3×3 rule-of-thirds grid (WhatsApp-style) */}
              <div aria-hidden="true" className={`pointer-events-none absolute inset-0 transition-opacity duration-150 ${active ? 'opacity-95' : 'opacity-65'}`}>
                <span className="absolute top-0 bottom-0 left-1/3 w-px bg-white/85" />
                <span className="absolute top-0 bottom-0 left-2/3 w-px bg-white/85" />
                <span className="absolute left-0 right-0 top-1/3 h-px bg-white/85" />
                <span className="absolute left-0 right-0 top-2/3 h-px bg-white/85" />
              </div>
              {/* 4 corner L-bracket grips */}
              {corners.map(c => (
                <button
                  key={c.id}
                  type="button"
                  tabIndex={-1}
                  disabled={busy}
                  aria-label={copy.grip[c.id]}
                  data-testid={`produce-crop-grip-${c.id}`}
                  onPointerDown={startResize(c.id)}
                  className={`absolute w-11 h-11 flex border-0 touch-none bg-transparent ${c.pos} ${c.cursor}`}
                >
                  <span aria-hidden="true" className={`block w-5 h-5 border-white drop-shadow-[0_1px_1px_rgba(0,0,0,0.5)] ${c.arm}`} />
                </button>
              ))}
              {/* 4 side edge bar grips (free width/height adjustment like WhatsApp) */}
              {edges.map(edge => (
                <button
                  key={edge.id}
                  type="button"
                  tabIndex={-1}
                  disabled={busy}
                  aria-label={copy.grip[edge.id]}
                  data-testid={`produce-crop-grip-${edge.id}`}
                  onPointerDown={startResize(edge.id)}
                  className={`absolute flex border-0 touch-none bg-transparent ${edge.pos} ${edge.cursor}`}
                >
                  <span aria-hidden="true" className={`block bg-white drop-shadow-[0_1px_1px_rgba(0,0,0,0.5)] ${edge.bar}`} />
                </button>
              ))}
            </div>
          </div>
        ) : (
          <div className="w-6 h-6 rounded-full border-2 border-white/80 border-r-transparent motion-safe:animate-spin" aria-hidden="true" />
        )}
      </div>
      <p id="produce-crop-hint" className="text-[12px] text-center text-on-surface-variant">{copy.hint}</p>
      <div className="flex items-center justify-between max-w-[320px] mx-auto px-4 pt-1">
        <button
          type="button"
          data-testid="produce-crop-cancel"
          aria-label={copy.cancel}
          disabled={busy}
          onClick={onCancel}
          className="w-[52px] h-[52px] rounded-full flex items-center justify-center bg-surface-container-lowest border border-outline-variant text-on-surface active:scale-[0.94] transition-[transform,background-color] duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:opacity-60"
        >
          <X size={22} strokeWidth={2.4} aria-hidden="true" />
        </button>
        <button
          type="button"
          data-testid="produce-crop-rotate"
          aria-label={copy.rotate}
          disabled={!disp || busy}
          onClick={handleRotate}
          className="w-[52px] h-[52px] rounded-full flex items-center justify-center bg-secondary-container border border-outline-variant text-primary active:scale-[0.94] transition-[transform,background-color] duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:opacity-60"
        >
          <RotateCw size={21} strokeWidth={2.2} aria-hidden="true" />
        </button>
        <button
          type="button"
          data-testid="produce-crop-confirm"
          aria-label={copy.done}
          disabled={!disp || busy}
          onClick={() => onConfirm(rect, rotation)}
          className="w-[52px] h-[52px] rounded-full flex items-center justify-center bg-primary text-on-primary border border-primary active:scale-[0.94] transition-[transform,background-color] duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:opacity-60"
        >
          <Check size={24} strokeWidth={2.6} aria-hidden="true" />
        </button>
      </div>
    </section>
  );
}
