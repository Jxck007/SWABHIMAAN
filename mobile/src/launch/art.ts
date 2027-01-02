// The approved launch animations are drawn for ivory. In dark mode the deep-forest lettering turns sage and the
// ivory exit fade turns into the dark canvas, so the logo sits on the screen with no light box around it.
import { darkColors } from '../ui/tokens';

const swaps: Record<string, string> = {
  '#123e27': darkColors.primary, '#14532d': darkColors.primary, '#236c40': darkColors.primary, '#fff9ea': darkColors.canvas,
};
const hex = (rgb: number[]) => '#' + rgb.slice(0, 3).map(v => Math.round(v * 255).toString(16).padStart(2, '0')).join('');
const unit = (colour: string) => [1, 3, 5].map(at => parseInt(colour.slice(at, at + 2), 16) / 255);

function recolour(node: any): any {
  if (Array.isArray(node)) return node.map(recolour);
  if (!node || typeof node !== 'object') return node;
  const out: any = {};
  for (const key of Object.keys(node)) out[key] = recolour(node[key]);
  if ((out.ty === 'fl' || out.ty === 'st') && typeof out.c?.k?.[0] === 'number') {
    const next = swaps[hex(out.c.k)];
    if (next) out.c.k = [...unit(next), ...out.c.k.slice(3)];
  }
  if (typeof out.sc === 'string' && swaps[out.sc.toLowerCase()]) out.sc = swaps[out.sc.toLowerCase()];
  return out;
}

/** A private copy every time: both players change the data they are given. */
export function launchArt<T>(source: T, dark: boolean): T {
  return dark ? recolour(source) : JSON.parse(JSON.stringify(source));
}
