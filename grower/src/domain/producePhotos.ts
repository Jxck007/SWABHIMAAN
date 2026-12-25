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
