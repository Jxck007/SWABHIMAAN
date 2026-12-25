import type { Locale } from '../onboarding/copy';
import { art, bundle } from './native-scene.generated.ts';

const CSP="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data:";
export function nativeRewardHtml(locale:Locale) {
  const assets = JSON.stringify({gift:art.gift,sprite:art.sprite,voucher:art[locale]});
  const script = bundle.replaceAll('</script','<\\/script');
  return `<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"><meta http-equiv="Content-Security-Policy" content="${CSP}"><style>html,body,#gift-root{margin:0;inset:0;position:absolute;background:transparent;overflow:hidden}</style></head><body><div id="gift-root"></div><script>window.rewardAssets=${assets};</script><script>${script}</script></body></html>`;
}
