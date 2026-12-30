// Small helpers for writing Lottie files by hand: colours, SVG paths, shapes, keyframes and layers.
export const FPS = 30;
const rgb = hex => [1, 3, 5].map(i => +(parseInt(hex.slice(i, i + 2), 16) / 255).toFixed(3));
const n1 = v => +v.toFixed(1), round = v => (Array.isArray(v) ? v.map(n1) : +v.toFixed(2));
const fixed = k => ({ a: 0, k });

const EASE = { linear: [0, 0, 1, 1], out: [0.2, 0.7, 0.3, 1], in: [0.6, 0, 0.9, 0.5], inOut: [0.4, 0, 0.3, 1] };
/** keys: [frame, value, ease to the next key] */
export function keys(list) {
  return { a: 1, k: list.map(([t, v, ease = 'out'], i) => {
    const s = round(Array.isArray(v) ? v : [v]);
    if (i === list.length - 1) return { t: n1(t), s };
    const [ox, oy, ix, iy] = EASE[ease], each = x => s.map(() => x);
    return { t: n1(t), s, o: { x: each(ox), y: each(oy) }, i: { x: each(ix), y: each(iy) } };
  }) };
}
/** Position keys hold one easing for both axes. */
export function moves(list) {
  const out = keys(list.map(([t, v, e]) => [t, [...v, 0], e]));
  for (const k of out.k) if (k.o) { k.o = { x: k.o.x[0], y: k.o.y[0] }; k.i = { x: k.i.x[0], y: k.i.y[0] }; k.to = [0, 0, 0]; k.ti = [0, 0, 0]; }
  return out;
}
export function path(d) {
  const items = [], t = d.match(/[a-zA-Z]|-?\d*\.?\d+/g);
  let i = 0, cmd = '', x = 0, y = 0, now;
  const num = () => +t[i++], point = (px, py) => { now.v.push([px, py]); now.i.push([0, 0]); now.o.push([0, 0]); x = px; y = py; };
  while (i < t.length) {
    if (/[a-zA-Z]/.test(t[i])) cmd = t[i++];
    const rel = cmd === cmd.toLowerCase(), bx = rel ? x : 0, by = rel ? y : 0, C = cmd.toUpperCase();
    if (C === 'M') { now = { v: [], i: [], o: [], c: false }; items.push(now); point(bx + num(), by + num()); cmd = rel ? 'l' : 'L'; }
    else if (C === 'L') point(bx + num(), by + num());
    else if (C === 'H') point(bx + num(), y);
    else if (C === 'V') point(x, by + num());
    else if (C === 'C') {
      const a = [bx + num(), by + num()], b = [bx + num(), by + num()], p = [bx + num(), by + num()], last = now.v.length - 1;
      now.o[last] = [a[0] - x, a[1] - y]; point(...p); now.i[last + 1] = [b[0] - p[0], b[1] - p[1]];
    } else if (C === 'Z') now.c = true;
    else throw Error('Unknown path command ' + cmd);
  }
  for (const s of items) for (const key of ['v', 'i', 'o']) s[key] = s[key].map(p => p.map(v => +v.toFixed(2)));
  return items.map(k => ({ ty: 'sh', ks: fixed(k) }));
}
export const ellipse = (x, y, w, h = w) => [{ ty: 'el', p: fixed([x, y]), s: fixed([w, h]), d: 1 }];
export const box = (x, y, w, h, r) => [{ ty: 'rc', p: fixed([x + w / 2, y + h / 2]), s: fixed([w, h]), r: fixed(r), d: 1 }];
export const fill = (hex, o = 1) => ({ ty: 'fl', c: fixed([...rgb(hex), 1]), o: fixed(o * 100), r: 1 });
export const stroke = (hex, w, o = 1) => ({ ty: 'st', c: fixed([...rgb(hex), 1]), o: fixed(o * 100), w: fixed(w), lc: 2, lj: 2 });
/** stops: [offset, hex, opacity] */
const ramp = stops => ({ p: stops.length, k: fixed([...stops.flatMap(([at, hex]) => [at, ...rgb(hex)]), ...(stops.some(s => s[2] !== undefined) ? stops.flatMap(([at, , o = 1]) => [at, o]) : [])]) });
export const gradient = (s, e, stops, radial = false) => ({ ty: 'gf', o: fixed(100), r: 1, s: fixed(s), e: fixed(e), t: radial ? 2 : 1, g: ramp(stops) });
export const gradientStroke = (s, e, stops, w) => ({ ty: 'gs', o: fixed(100), s: fixed(s), e: fixed(e), t: 1, g: ramp(stops), w: fixed(w), lc: 2, lj: 2 });
export const group = (nm, shapes, paint) => ({ ty: 'gr', nm, it: [...shapes, ...[paint].flat(), { ty: 'tr', p: fixed([0, 0]), a: fixed([0, 0]), s: fixed([100, 100]), r: fixed(0), o: fixed(100) }] });

const still = { o: fixed(100), r: fixed(0), p: fixed([0, 0, 0]), a: fixed([0, 0, 0]), s: fixed([100, 100, 100]) };
const base = (ty, nm, end, { ks, ...rest } = {}) => ({ ddd: 0, ty, nm, sr: 1, ao: 0, ip: 0, op: end, st: 0, bm: 0, ks: { ...still, ...ks }, ...rest });
/** Groups are listed back to front, the way they are painted. */
export const shapes = (nm, end, groups, options) => base(4, nm, end, { ...options, shapes: [...groups].reverse() });
export const image = (nm, end, refId, options) => base(2, nm, end, { ...options, refId });
export const empty = (nm, end, options) => base(3, nm, end, options);
export const comp = (nm, end, refId, w, h, options) => base(0, nm, end, { ...options, refId, w, h });
export const mask = d => [{ inv: false, mode: 'a', pt: path(d)[0].ks, o: fixed(100), x: fixed(0), nm: 'Mask' }];
export { fixed };
/** Layers are listed back to front; Lottie wants the front one first. */
export const stack = layers => layers.reverse();
export const star = (r, hex) => group('Star', path(`M0 ${-r}C${r * .12} ${-r * .22} ${r * .22} ${-r * .12} ${r} 0C${r * .22} ${r * .12} ${r * .12} ${r * .22} 0 ${r}C${-r * .12} ${r * .22} ${-r * .22} ${r * .12} ${-r} 0C${-r * .22} ${-r * .12} ${-r * .12} ${-r * .22} 0 ${-r}Z`), fill(hex));
