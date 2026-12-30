import type { Locale } from '../onboarding/copy';

/** Use the measured available width, not the screen's nominal width. */
export function walletTilesStack(contentWidth:number,fontScale:number,locale:Locale) {
  return contentWidth<320||fontScale>1.22||(locale!=='en'&&contentWidth<390);
}
