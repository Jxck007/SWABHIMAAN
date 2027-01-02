import { View } from 'react-native';

type IconName='crown'|'coin'|'ticket'|'phone'|'chevron-right'|'shopping-bag'|'file-text'|'check-square'|'credit-card'|'package'|'bookmark'|'bookmark-check'|'close'|'home'|'store'|'gavel'|'reply'|'circle-check'|'globe'|'bell'|'shield'|'info'|'sliders'|'clock'|'plus-circle'|'chevron-down';
type Line=[number,number,number,number];
type Rect=[number,number,number,number,number];
const drawings:Record<IconName,{lines:Line[];rects?:Rect[]}>={
  crown:{lines:[[4,18,3,7],[3,7,8,11],[8,11,12,5],[12,5,16,11],[16,11,21,7],[21,7,20,18],[20,18,4,18],[5,21,19,21]]},
  coin:{rects:[[3,3,18,18,9],[8,8,8,8,4]],lines:[]},
  home:{lines:[[3,10,12,3],[12,3,21,10],[4,10,4,21],[4,21,20,21],[20,21,20,10],[9,21,9,14],[9,14,15,14],[15,14,15,21]]},
  store:{lines:[[3,4,21,4],[3,4,3,9],[21,4,21,9],[3,9,5,12],[21,9,19,12],[5,12,19,12],[5,12,5,21],[19,12,19,21],[5,21,19,21],[9,21,9,15],[9,15,15,15],[15,15,15,21]]},
  gavel:{lines:[[7,3,14,10],[14,10,11,13],[11,13,4,6],[4,6,7,3],[14,11,21,18],[21,18,18,21],[18,21,11,14],[3,21,11,21]]},
  reply:{lines:[[9,9,4,13],[4,13,9,17],[4,13,15,13],[15,13,19,11],[19,11,20,7]]},
  'circle-check':{rects:[[2,2,20,20,10]],lines:[[7,12,10,15],[10,15,17,8]]},
  'chevron-down':{lines:[[5,9,12,16],[12,16,19,9]]},
  'chevron-right':{lines:[[9,5,16,12],[16,12,9,19]]},
  'shopping-bag':{rects:[[4,6,16,15,2]],lines:[[8,9,8,5],[8,5,10,3],[10,3,14,3],[14,3,16,5],[16,5,16,9]]},
  'file-text':{rects:[[5,3,14,18,2]],lines:[[9,9,15,9],[9,13,15,13],[9,17,13,17]]},
  'check-square':{rects:[[3,3,18,18,2]],lines:[[7,12,10,15],[10,15,17,8]]},
  'credit-card':{rects:[[2,5,20,14,2]],lines:[[3,10,21,10],[6,15,10,15]]},
  bookmark:{lines:[[6,3,18,3],[18,3,18,21],[18,21,12,16],[12,16,6,21],[6,21,6,3]]},
  'bookmark-check':{lines:[[6,3,18,3],[18,3,18,21],[18,21,12,16],[12,16,6,21],[6,21,6,3],[9,9,11,11],[11,11,15,7]]},
  globe:{rects:[[2,2,20,20,10],[8,2,8,20,4]],lines:[[3,9,21,9],[3,15,21,15]]},
  bell:{lines:[[4,17,20,17],[4,17,6,14],[20,17,18,14],[6,14,6,9],[18,14,18,9],[6,9,9,5],[18,9,15,5],[9,5,15,5],[12,5,12,2.5],[10,21,14,21]]},
  shield:{lines:[[12,2,20,5],[20,5,20,12],[20,12,12,22],[12,22,4,12],[4,12,4,5],[4,5,12,2],[9,11,11,13.5],[11,13.5,15,8.5]]},
  info:{rects:[[2,2,20,20,10]],lines:[[12,11,12,17],[12,7,12,7.4]]},
  sliders:{rects:[[7,4,5,5,2.5],[13,15,5,5,2.5]],lines:[[3,6.5,7,6.5],[12,6.5,21,6.5],[3,17.5,13,17.5],[18,17.5,21,17.5]]},
  'plus-circle':{rects:[[2,2,20,20,10]],lines:[[12,7,12,17],[7,12,17,12]]},
  ticket:{rects:[[2,6,20,12,2.5]],lines:[[15,7,15,9],[15,11,15,13],[15,15,15,17]]},
  phone:{rects:[[6,2,12,20,2.5]],lines:[[11,18.5,13,18.5]]},
  clock:{rects:[[2,2,20,20,10]],lines:[[12,6,12,12],[12,12,16,14]]},
  close:{lines:[[6,6,18,18],[18,6,6,18]]},
  package:{lines:[[12,2,22,7],[22,7,22,17],[22,17,12,22],[12,22,2,17],[2,17,2,7],[2,7,12,2],[2,7,12,12],[12,12,22,7],[12,12,12,22],[7,4.5,17,9.5]]},
};

/** A tiny, dependency-free line icon drawn with React Native geometry.
 * The hosted static build does not load the private-use Feather icon font. */
export function MarketLineIcon({name,size,color}:{name:IconName;size:number;color:string}){
  const d=drawings[name],scale=size/24,stroke=Math.max(1.5,1.9*scale);
  return <View testID={'market-icon-'+name} pointerEvents="none" aria-hidden accessible={false} accessibilityElementsHidden
    importantForAccessibility="no-hide-descendants" style={{width:size,height:size,position:'relative',flexShrink:0}}>
    {d.rects?.map(([x,y,w,h,r],i)=><View key={'r'+i} style={{position:'absolute',left:x*scale,top:y*scale,width:w*scale,height:h*scale,
      borderWidth:stroke,borderRadius:r*scale,borderColor:color}}/>)}
    {d.lines.map(([x1,y1,x2,y2],i)=>{
      const distance=Math.hypot(x2-x1,y2-y1)*scale,angle=Math.atan2(y2-y1,x2-x1)*180/Math.PI;
      return <View key={'l'+i} style={{position:'absolute',left:(x1+x2)*scale/2-distance/2,top:(y1+y2)*scale/2-stroke/2,width:distance,height:stroke,
        borderRadius:stroke/2,backgroundColor:color,transform:[{rotate:angle+'deg'}]}}/>;
    })}
  </View>;
}
