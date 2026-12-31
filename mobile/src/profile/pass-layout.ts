import type { Entitlements } from '../billing/entitlements';
import type { Locale } from '../onboarding/copy';

export type WalletSectionTarget='membership'|'wallet'|'pass';

/** Use the measured available width, not the screen's nominal width. */
export function walletTilesStack(contentWidth:number,fontScale:number,locale:Locale,count=2) {
  return count!==2||contentWidth<320||fontScale>1.22||(locale!=='en'&&contentWidth<390);
}

/**
 * The benefit that pays for the next contact is the large card; everything else that is
 * held becomes a small tile. With nothing to spend there is no large card, only an action.
 */
export function arrangeBenefits(value:Entitlements,wallet:'on'|'off'){
  const primary=({membership:'membership',ticket:'pass',coins:'wallet',verify:null,plans:null} as const)[value.way];
  const held:WalletSectionTarget[]=[];
  // With no benefit left, the plan action already shows an ended membership.
  if(value.status!=='none'&&value.way!=='plans')held.push('membership');
  if(wallet==='on')held.push('wallet');
  if(value.pass==='ready'||value.pass==='saved')held.push('pass');
  return {primary,tiles:held.filter(item=>item!==primary)};
}
