/** A deliberately local, session-only avatar. Files are decoded and re-encoded
 * rather than copied verbatim, stripping source metadata and bounding memory.
 * No network request, file URI, localStorage or AsyncStorage is used. */
export const sampleAvatar='sample-orchard';
export const avatarAccept='image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp';
export const maxAvatarSourceBytes=6*1024*1024;
export const maxAvatarPixels=24_000_000;
export const avatarEdge=256;
export function detectAvatarType(bytes:Uint8Array):string|null {
  if(bytes.length>=3&&bytes[0]===255&&bytes[1]===216&&bytes[2]===255)return 'image/jpeg';
  if(bytes.length>=8&&[137,80,78,71,13,10,26,10].every((v,i)=>bytes[i]===v))return 'image/png';
  if(bytes.length>=12&&String.fromCharCode(...bytes.slice(0,4))==='RIFF'&&String.fromCharCode(...bytes.slice(8,12))==='WEBP')return 'image/webp';
  return null;
}
export function isSessionAvatar(value:unknown):value is string {
  return value===sampleAvatar||(typeof value==='string'&&value.length<=280000&&/^data:image\/jpeg;base64,[A-Za-z0-9+/]+={0,2}$/.test(value));
}
export type AvatarRotation = 0 | 90 | 180 | 270;
export type AvatarCrop={zoom:number;x:number;y:number;rotation?:AvatarRotation};
export const defaultAvatarCrop:AvatarCrop={zoom:1,x:.5,y:.5,rotation:0};
export function rotatedDimensions(width:number,height:number,rotation:AvatarRotation=0){
  return rotation===90||rotation===270?{width:height,height:width}:{width,height};
}
export function normalizeRotation(value:number):AvatarRotation{
  const r=((value%360)+360)%360;
  return (r===90||r===180||r===270?r:0) as AvatarRotation;
}
export function avatarCropRect(width:number,height:number,crop:AvatarCrop){
  if(!Number.isFinite(width)||!Number.isFinite(height)||width<=0||height<=0||width*height>maxAvatarPixels)throw new Error('dimensions');
  const clamp=(value:number,min:number,max:number,fallback:number)=>Number.isFinite(value)?Math.min(max,Math.max(min,value)):fallback;
  const edge=Math.min(width,height)/clamp(crop.zoom,1,3,1);
  return {x:(width-edge)*clamp(crop.x,0,1,.5),y:(height-edge)*clamp(crop.y,0,1,.5),edge};
}
export async function loadAvatar(file:File):Promise<HTMLImageElement>{
  if(file.size<=0||file.size>maxAvatarSourceBytes)throw new Error('size');
  const detected=detectAvatarType(new Uint8Array(await file.slice(0,12).arrayBuffer()));
  if(!detected||(file.type&&file.type!==detected))throw new Error('type');
  const url=URL.createObjectURL(file),image=new Image();
  try{
    await new Promise<void>((resolve,reject)=>{image.onload=()=>resolve();image.onerror=()=>reject(new Error('decode'));image.src=url;});
    avatarCropRect(image.naturalWidth,image.naturalHeight,defaultAvatarCrop);
    return image;
  }finally{image.onload=null;image.onerror=null;URL.revokeObjectURL(url);}
}
export function renderRotatedSource(image:HTMLImageElement,rotation:AvatarRotation=0):HTMLCanvasElement{
  const r=normalizeRotation(rotation);
  const {width,height}=rotatedDimensions(image.naturalWidth,image.naturalHeight,r);
  const surface=document.createElement('canvas');
  surface.width=width;surface.height=height;
  const ctx=surface.getContext('2d');if(!ctx)throw new Error('decode');
  ctx.translate(width/2,height/2);
  ctx.rotate((r*Math.PI)/180);
  ctx.drawImage(image,-image.naturalWidth/2,-image.naturalHeight/2);
  return surface;
}
export function drawAvatar(canvas:HTMLCanvasElement,image:HTMLImageElement,crop:AvatarCrop){
  const r=normalizeRotation(crop.rotation??0);
  const src=r?renderRotatedSource(image,r):null;
  const dims=rotatedDimensions(image.naturalWidth,image.naturalHeight,r);
  const {x,y,edge}=avatarCropRect(dims.width,dims.height,crop);
  canvas.width=canvas.height=avatarEdge;
  const ctx=canvas.getContext('2d');if(!ctx)throw new Error('decode');
  ctx.fillStyle='#ffffff';ctx.fillRect(0,0,avatarEdge,avatarEdge);
  ctx.drawImage(src??image,x,y,edge,edge,0,0,avatarEdge,avatarEdge);
  if(src){src.width=src.height=1;}
}
export function encodeAvatar(image:HTMLImageElement,crop:AvatarCrop):string {
  const canvas=document.createElement('canvas');
  try{
    drawAvatar(canvas,image,crop);
    const value=canvas.toDataURL('image/jpeg',.84);
    if(!isSessionAvatar(value))throw new Error('encode');
    return value;
  }finally{canvas.width=canvas.height=1;}
}
export async function prepareAvatar(file:File):Promise<string>{
  return encodeAvatar(await loadAvatar(file),defaultAvatarCrop);
}
