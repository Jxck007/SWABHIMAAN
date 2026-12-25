import { colors } from './tokens';

// CSS animations start on the first painted pending frame and run only while
// this component is mounted. Native uses the same geometry via Reanimated.
const css=`
@keyframes sw-bouncy-loader {
  0%,100%{transform:translateY(0) scale(1);opacity:.65}
  22%{transform:translateY(-90%) scale(.94,1.02);opacity:1}
  48%{transform:translateY(0) scale(1);opacity:.9}
  62%{transform:translateY(0) scale(1.27,.70);opacity:.72}
  80%{transform:translateY(-35%) scale(.98,1);opacity:.9}
}
@keyframes sw-treadmill-loader {
  0%{transform:translateX(-110%);opacity:0}
  12%{opacity:.85}
  88%{opacity:.85}
  100%{transform:translateX(335%);opacity:0}
}
.sw-bouncy-dot{animation:sw-bouncy-loader 1.75s ease-in-out infinite;transform-origin:center bottom}
.sw-treadmill-bar{animation:sw-treadmill-loader 1.25s linear infinite}
@media(prefers-reduced-motion:reduce){.sw-bouncy-dot,.sw-treadmill-bar{animation:none!important;opacity:.8!important;transform:none!important}.sw-treadmill-bar:not(:nth-of-type(2)){visibility:hidden}.sw-treadmill-bar:nth-of-type(2){left:34%!important}}
`;
export function LoadingMotion({variant='bouncy',size=28,color=colors.primary,testID='loading-motion'}:{variant?:'bouncy'|'treadmill';size?:number;color?:string;testID?:string}) {
 const bouncy=variant==='bouncy';
 return <div data-testid={testID} aria-hidden="true" style={{position:'relative',display:'flex',flexShrink:0,alignItems:'center',justifyContent:'space-around',width:size,height:bouncy?size*.6:size*.3,pointerEvents:'none',overflow:bouncy?'visible':'hidden'}}>
   <style>{css}</style>
   {[0,1,2].map(index=><span key={index} data-testid={bouncy?'loading-motion-dot':'loading-motion-bar'} className={bouncy?'sw-bouncy-dot':'sw-treadmill-bar'} style={{display:'block',position:bouncy?'relative':'absolute',left:bouncy?undefined:0,width:size*(bouncy?.2:.32),height:size*(bouncy?.2:.17),borderRadius:size*(bouncy?.09:.07),backgroundColor:color,transform:bouncy?`translateY(-${index*size*.07}px)`:`translateX(${index*size*.27}px)`,animationDelay:`-${index*(bouncy?.23:.416)}s`}}/>)}
 </div>;
}
