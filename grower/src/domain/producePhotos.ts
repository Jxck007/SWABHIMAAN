/** The static review keeps real produce images in local tab-session storage only. */
export const reviewProducePhotosSessionOnly=false;
export const MAX_PRODUCE_PHOTOS = 3;
export const MAX_SOURCE_BYTES = 10 * 1024 * 1024;
export const MAX_ENCODED_BYTES = 256 * 1024;
export const MAX_PHOTO_EDGE = 1280;
const MAX_PIXELS = 24_000_000;
export const PRODUCE_IMAGE_ACCEPT = 'image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp';
export type PhotoFailure = 'type'|'size'|'decode'|'dimensions'|'compress'|'limit'|'duplicate';
export class ProducePhotoError extends Error {
  readonly reason: PhotoFailure;
  constructor(reason: PhotoFailure) { super(reason);this.reason=reason; }
}
export function detectProduceImageType(bytes: Uint8Array): string | null {
  if(bytes.length>=3 && bytes[0]===255 && bytes[1]===216 && bytes[2]===255)return 'image/jpeg';
  if(bytes.length>=8 && [137,80,78,71,13,10,26,10].every((value,index)=>bytes[index]===value))return 'image/png';
  if(bytes.length>=12 && String.fromCharCode(...bytes.slice(0,4))==='RIFF' &&
    String.fromCharCode(...bytes.slice(8,12))==='WEBP')return 'image/webp';
  return null;
}
export function fitProducePhoto(width:number,height:number,maxEdge=MAX_PHOTO_EDGE) {
  if(!Number.isSafeInteger(width)||!Number.isSafeInteger(height)||width<=0||height<=0||width*height>MAX_PIXELS)
    throw new ProducePhotoError('dimensions');
  const scale=Math.min(1,maxEdge/Math.max(width,height));
  return {width:Math.max(1,Math.round(width*scale)),height:Math.max(1,Math.round(height*scale))};
}
async function readDataUrl(blob:Blob):Promise<string> {
  return new Promise((resolve,reject)=>{
    const reader=new FileReader();
    reader.onload=()=>typeof reader.result==='string'?resolve(reader.result):reject(new ProducePhotoError('compress'));
    reader.onerror=()=>reject(new ProducePhotoError('compress'));
    reader.readAsDataURL(blob);
  });
}
function encode(canvas:HTMLCanvasElement,quality:number):Promise<Blob> {
  return new Promise((resolve,reject)=>{
    canvas.toBlob(blob=>blob&&blob.type==='image/jpeg'?resolve(blob):reject(new ProducePhotoError('compress')),'image/jpeg',quality);
  });
}
/** Read only the selected file. Decode & re-encode locally: preserve aspect
 * ratio, bound transfer/storage size and remove source EXIF metadata. No network. */
export async function prepareProducePhoto(file:File):Promise<string> {
  if(file.size<=0)throw new ProducePhotoError('decode');
  if(file.size>MAX_SOURCE_BYTES)throw new ProducePhotoError('size');
  const detected=detectProduceImageType(new Uint8Array(await file.slice(0,12).arrayBuffer()));
  if(!detected||(file.type&&file.type!==detected))throw new ProducePhotoError('type');
  const url=URL.createObjectURL(file),img=new Image();
  try{
    await new Promise<void>((resolve,reject)=>{
      img.onload=()=>resolve();img.onerror=()=>reject(new ProducePhotoError('decode'));img.src=url;
    });
    fitProducePhoto(img.naturalWidth,img.naturalHeight);
    const canvas=document.createElement('canvas');
    try{
      for(const edge of [MAX_PHOTO_EDGE,1024,800,640]){
        const size=fitProducePhoto(img.naturalWidth,img.naturalHeight,edge);
        canvas.width=size.width;canvas.height=size.height;
        const ctx=canvas.getContext('2d');
        if(!ctx)throw new ProducePhotoError('compress');
        ctx.fillStyle='#ffffff';ctx.fillRect(0,0,size.width,size.height);
        ctx.drawImage(img,0,0,size.width,size.height);
        for(const quality of [.84,.72,.6]){
          const encoded=await encode(canvas,quality);
          if(encoded.size<=MAX_ENCODED_BYTES)return await readDataUrl(encoded);
        }
      }
      throw new ProducePhotoError('compress');
    }finally{canvas.width=1;canvas.height=1;}
  }finally{img.onload=null;img.onerror=null;URL.revokeObjectURL(url);}
}

/** A normalized interactive square crop: pan values are 0–100, zoom 1–3.
 * Returned source rectangle is shared by preview and JPEG encoding. */
export function produceCropRect(width:number,height:number,zoom:number,x:number,y:number) {
  fitProducePhoto(width,height);
  if (![zoom,x,y].every(Number.isFinite)) throw new ProducePhotoError('dimensions');
  const side=Math.min(width,height)/Math.min(3,Math.max(1,zoom));
  return {sx:(width-side)*Math.min(100,Math.max(0,x))/100,sy:(height-side)*Math.min(100,Math.max(0,y))/100,side};
}
export type FreeCropRect = { x: number; y: number; w: number; h: number };
export type ProduceRotation = 0 | 90 | 180 | 270;
export function normalizeProduceRotation(value: number): ProduceRotation {
  const r = ((value % 360) + 360) % 360;
  return (r === 90 || r === 180 || r === 270 ? r : 0) as ProduceRotation;
}
/** Normalized free-aspect crop rectangle (x,y,w,h in 0..1). Defaults to the full photo. */
export function freeCropPixels(width: number, height: number, rect: FreeCropRect) {
  fitProducePhoto(width, height);
  if (![rect.x, rect.y, rect.w, rect.h].every(Number.isFinite)) throw new ProducePhotoError('dimensions');
  const w = Math.min(1, Math.max(0.08, rect.w));
  const h = Math.min(1, Math.max(0.08, rect.h));
  const x = Math.min(1 - w, Math.max(0, rect.x));
  const y = Math.min(1 - h, Math.max(0, rect.y));
  const sw = Math.max(1, Math.round(width * w));
  const sh = Math.max(1, Math.round(height * h));
  const sx = Math.min(width - sw, Math.max(0, Math.round(width * x)));
  const sy = Math.min(height - sh, Math.max(0, Math.round(height * y)));
  return { sx, sy, sw, sh };
}
export async function cropPreparedProducePhotoRect(src: string, rect: FreeCropRect, rotation: ProduceRotation = 0): Promise<string> {
  if (!/^data:image\/jpeg;base64,[A-Za-z0-9+/]+={0,2}$/.test(src) || src.length > Math.ceil(MAX_ENCODED_BYTES / 3) * 4 + 32) throw new ProducePhotoError('type');
  const img = new Image();
  await new Promise<void>((resolve, reject) => { img.onload = () => resolve(); img.onerror = () => reject(new ProducePhotoError('decode')); img.src = src; });
  const r = normalizeProduceRotation(rotation);
  const rotated = document.createElement('canvas');
  const canvas = document.createElement('canvas');
  try {
    const rw = r === 90 || r === 270 ? img.naturalHeight : img.naturalWidth;
    const rh = r === 90 || r === 270 ? img.naturalWidth : img.naturalHeight;
    let source: CanvasImageSource = img;
    if (r !== 0) {
      rotated.width = rw;
      rotated.height = rh;
      const rctx = rotated.getContext('2d');
      if (!rctx) throw new ProducePhotoError('compress');
      rctx.translate(rw / 2, rh / 2);
      rctx.rotate((r * Math.PI) / 180);
      rctx.drawImage(img, -img.naturalWidth / 2, -img.naturalHeight / 2);
      source = rotated;
    }
    const { sx, sy, sw, sh } = freeCropPixels(rw, rh, rect);
    for (const edge of [MAX_PHOTO_EDGE, 1024, 800, 640]) {
      const out = fitProducePhoto(sw, sh, edge);
      canvas.width = out.width; canvas.height = out.height;
      const ctx = canvas.getContext('2d'); if (!ctx) throw new ProducePhotoError('compress');
      ctx.drawImage(source, sx, sy, sw, sh, 0, 0, canvas.width, canvas.height);
      for (const quality of [.84, .72, .6]) { const encoded = await encode(canvas, quality); if (encoded.size <= MAX_ENCODED_BYTES) return await readDataUrl(encoded); }
    }
    throw new ProducePhotoError('compress');
  } finally { rotated.width = rotated.height = 1; canvas.width = canvas.height = 1; img.onload = null; img.onerror = null; }
}
export async function cropPreparedProducePhoto(src:string,zoom:number,x:number,y:number):Promise<string>{
  if(!/^data:image\/jpeg;base64,[A-Za-z0-9+/]+={0,2}$/.test(src)||src.length>Math.ceil(MAX_ENCODED_BYTES/3)*4+32) throw new ProducePhotoError('type');
  const img=new Image();
  await new Promise<void>((resolve,reject)=>{img.onload=()=>resolve();img.onerror=()=>reject(new ProducePhotoError('decode'));img.src=src;});
  const {sx,sy,side}=produceCropRect(img.naturalWidth,img.naturalHeight,zoom,x,y);
  const canvas=document.createElement('canvas');
  try {
    for(const edge of [MAX_PHOTO_EDGE,1024,800,640]){
      canvas.width=canvas.height=Math.max(1,Math.min(edge,Math.floor(side)));
      const ctx=canvas.getContext('2d');if(!ctx)throw new ProducePhotoError('compress');
      ctx.drawImage(img,sx,sy,side,side,0,0,canvas.width,canvas.height);
      for(const quality of [.84,.72,.6]){const encoded=await encode(canvas,quality);if(encoded.size<=MAX_ENCODED_BYTES)return await readDataUrl(encoded);}
    }
    throw new ProducePhotoError('compress');
  }finally{canvas.width=canvas.height=1;img.onload=null;img.onerror=null;}
}
