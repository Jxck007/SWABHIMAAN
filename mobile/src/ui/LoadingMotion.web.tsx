import type { CSSProperties } from 'react';
import { colors } from './tokens';

// Exact LDRS Bouncy geometry and keyframes, scoped to this component.
// Upstream source: GriffinJohnston/ldrs, v1.1.9 Bouncy.scss (blob da4c776).
// MIT license: see ./LICENSE.ldrs.
const css=`
.sw-bouncy-loader{flex-shrink:0;display:inline-flex;align-items:center;justify-content:center;height:calc(var(--uib-size)*.6);width:var(--uib-size);pointer-events:none}
.sw-bouncy-inner{display:flex;align-items:flex-end;padding-bottom:20%;justify-content:space-between;width:var(--uib-size);height:calc(var(--uib-size)*.6);box-sizing:content-box}
.sw-bouncy-dot{flex-shrink:0;width:calc(var(--uib-size)*.2);height:calc(var(--uib-size)*.2);animation:sw-bouncy-jump var(--uib-speed) ease-in-out infinite}
.sw-bouncy-cube{display:block;height:100%;width:100%;border-radius:25%;background-color:var(--uib-color);transform-origin:center bottom;animation:sw-bouncy-morph var(--uib-speed) ease-in-out infinite;transition:background-color .3s ease}
.sw-bouncy-dot:nth-child(2),.sw-bouncy-dot:nth-child(2) .sw-bouncy-cube{animation-delay:calc(var(--uib-speed)*-.36)}
.sw-bouncy-dot:nth-child(3),.sw-bouncy-dot:nth-child(3) .sw-bouncy-cube{animation-delay:calc(var(--uib-speed)*-.2)}
@keyframes sw-bouncy-jump{
  0%{transform:translateY(0px)}
  28%{transform:translateY(0px);animation-timing-function:ease-out}
  50%{transform:translateY(-200%);animation-timing-function:ease-in}
  74%{transform:translateY(0px);animation-timing-function:ease-in}
}
@keyframes sw-bouncy-morph{
  0%,10%{transform:scaleY(1)}
  20%,25%{transform:scaleY(.6) scaleX(1.3);animation-timing-function:ease-in-out}
  30%{transform:scaleY(1.15) scaleX(.9);animation-timing-function:ease-in-out}
  40%,72%,87%,100%{transform:scaleY(1)}
  77%{transform:scaleY(.8) scaleX(1.2)}
}
@media(prefers-reduced-motion:reduce){.sw-bouncy-dot,.sw-bouncy-cube{animation:none!important;transform:none!important;transition:none!important}}
`;
export function LoadingMotion({size=45,color=colors.primary,testID='loading-motion'}:{variant?:'bouncy'|'treadmill';size?:number;color?:string;testID?:string}) {
 return <div data-testid={testID} className="sw-bouncy-loader" aria-hidden="true" style={{'--uib-size':size+'px','--uib-speed':'1.75s','--uib-color':color} as CSSProperties}>
   <style>{css}</style>
   <div className="sw-bouncy-inner">{[0,1,2].map(index=><div key={index} data-testid="loading-motion-dot" className="sw-bouncy-dot"><div data-testid="loading-motion-cube" className="sw-bouncy-cube"/></div>)}</div>
 </div>;
}
