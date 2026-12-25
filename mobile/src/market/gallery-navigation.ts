/** Ignore a vertical scroll and an incidental tap; navigate on a deliberate horizontal swipe. */
export function gallerySwipeDirection(dx:number,dy:number): -1|0|1 {
  return Math.abs(dx) >= 28 && Math.abs(dx) >= Math.abs(dy)*1.25 ? (dx<0?1:-1) : 0;
}
export function galleryIndex(current:number,count:number,direction:number):number {
  if(count<=1)return 0;
  return (Math.min(Math.max(current,0),count-1)+direction+count)%count;
}
