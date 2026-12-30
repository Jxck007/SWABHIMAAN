// Writes the coin animations as Lottie files: the jar for each top-up size, and the contact that 25 coins open.
// Usage: node tools/reward/export-coins.mjs
import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { box, comp, ellipse, empty, fill, fixed, FPS, gradient, gradientStroke, group, image, keys, mask, moves, path, shapes, stack, star, stroke } from './lottie-kit.mjs';

const OUT = 'assets/rewards/lottie';
mkdirSync(OUT, { recursive: true });
const COIN = 120;
const png = execFileSync(process.env.PYTHON ?? 'python3', ['-c', `import sys,io;from PIL import Image
i=Image.open(sys.argv[1]).convert('RGBA').resize((${COIN},${COIN}),Image.LANCZOS).quantize(128,method=Image.Quantize.FASTOCTREE)
b=io.BytesIO();i.save(b,'PNG',optimize=True);sys.stdout.buffer.write(b.getvalue())`, 'assets/billing/wallet-coin-crown-octagon.png']);
const coinAsset = { id: 'coin', w: COIN, h: COIN, u: '', e: 1, p: 'data:image/png;base64,' + png.toString('base64') };
const GOLD = [[0, '#A86F1C'], [.16, '#F1C766'], [.32, '#FFF0BE'], [.5, '#E0A640'], [.72, '#FFDF93'], [1, '#94601A']];
const save = (name, w, h, end, layers, assets, markers) => {
  const file = JSON.stringify({ v: '5.9.6', fr: FPS, ip: 0, op: end, w, h, nm: name, ddd: 0, assets: [coinAsset, ...assets], layers: stack(layers).map((l, i) => ({ ...l, ind: l.ind ?? i + 100 })),
    markers: Object.entries(markers).map(([cm, tm]) => ({ cm, tm: Math.round(tm), dr: 0 })) });
  writeFileSync(`${OUT}/${name}.json`, file);
  console.log(name, Math.round(file.length / 1024) + ' KB', JSON.stringify(markers), end);
};

// ---- Jar: 520 x 780, mouth at 262, floor at 752.
const W = 520, H = 780, CX = 260, MOUTH = 262, FLOOR = 750, WALL = 194, NECK = 112;
const GLASS = 'M148 262V292C148 322 66 326 66 408V672C66 724 96 752 148 752H372C424 752 454 724 454 672V408C454 326 372 322 372 292V262Z';
const R = 35, SHOWN = 43, EDGE = 41; // collision and drawn radius (coins overlap a little), and the room kept from the glass

/** Real little physics, run once here and saved as keyframes, so the pile lands and settles by itself. */
function drop(count) {
  let seed = 11; const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const SUB = 12, dt = 1 / FPS / SUB, first = 11, step = 1.9;
  const coins = Array.from({ length: count }, (_, i) => ({ x: CX + (i % 2 ? 1 : -1) * (8 + random() * 44), y: 50, vx: 0, vy: 260, a: random() * 60 - 30, start: first + i * step, hit: 0, track: [] }));
  const room = y => y < 296 ? NECK : y < 408 ? NECK + (WALL - NECK) * Math.sin((y - 296) / 112 * Math.PI / 2) : WALL;
  let frame = 0;
  const last = first + count * step + 40;
  for (; frame <= last; frame++) {
    for (const c of coins) if (frame >= c.start - 1) c.track.push([frame, c.x, c.y, c.a]);
    for (let s = 0; s < SUB; s++) {
      const live = coins.filter(c => frame + s / SUB >= c.start);
      for (const c of live) { c.px = c.x; c.py = c.y; c.vy += 2900 * dt; c.x += c.vx * dt; c.y += c.vy * dt; c.touch = false; }
      for (let pass = 0; pass < 8; pass++) {
        for (let i = 0; i < live.length; i++) for (let j = i + 1; j < live.length; j++) {
          const a = live[i], b = live[j], dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 1;
          if (d >= R * 2 || a.y < MOUTH + 50 || b.y < MOUTH + 50) continue;
          const push = (R * 2 - d) / 2; a.x -= dx / d * push; a.y -= dy / d * push; b.x += dx / d * push; b.y += dy / d * push;
          a.touch = b.touch = true;
        }
        for (const c of live) {
          const max = room(c.y) - EDGE; if (Math.abs(c.x - CX) > max) c.x = CX + Math.sign(c.x - CX) * max;
          if (c.y > MOUTH + 50) c.inside = true; if (c.inside && c.y < MOUTH + 46) c.y = MOUTH + 46;
          const corner = 62, ox = Math.abs(c.x - CX) - (WALL - corner), oy = c.y - (FLOOR - corner), d = Math.hypot(ox, oy);
          if (ox > 0 && oy > 0 && d > corner - EDGE) { const k = (corner - EDGE) / d; c.x = CX + Math.sign(c.x - CX) * (WALL - corner + ox * k); c.y = FLOOR - corner + oy * k; c.touch = true; }
          if (c.y > FLOOR - EDGE) { c.y = FLOOR - EDGE; c.touch = true; }
        }
      }
      for (const c of live) {
        // Contacts lose energy, so coins thud and settle instead of jittering.
        const drag = c.touch ? .955 : .999, limit = v => Math.max(-1500, Math.min(1500, v));
        c.vx = Math.max(-420, Math.min(420, (c.x - c.px) / dt * drag)); c.vy = limit((c.y - c.py) / dt * drag);
        if (c.touch && !c.hit) c.hit = frame;
        c.a += (c.x - c.px) / R * 57.3 * .8;
      }
    }
  }
  return coins;
}
/** Keeps only the keyframes that matter. */
function thin(list, error) {
  const keep = new Set([0, list.length - 1]);
  const split = (a, b) => {
    let worst = 0, at = 0;
    for (let i = a + 1; i < b; i++) {
      const k = (list[i][0] - list[a][0]) / (list[b][0] - list[a][0]);
      const off = Math.max(...list[i].slice(1).map((v, n) => Math.abs(v - (list[a][n + 1] + (list[b][n + 1] - list[a][n + 1]) * k))));
      if (off > worst) { worst = off; at = i; }
    }
    if (worst > error) { keep.add(at); split(a, at); split(at, b); }
  };
  split(0, list.length - 1);
  return [...keep].sort((a, b) => a - b).map(i => list[i]);
}

function jar(name, count) {
  const coins = drop(count), full = Math.max(...coins.map(c => c.hit)) + 6, closed = full + 12, end = Math.ceil(closed + 14);
  if (coins.some(c => !c.hit || c.track.at(-1)[2] < MOUTH + 46)) throw Error(name + ': a coin missed the jar');
  const root = { parent: 1 };
  const pop = shift => ({ ks: { p: fixed([CX, FLOOR + 2, 0]), a: fixed([CX, FLOOR + 2, 0]), s: keys([
    [0, [0, 0, 100]], [8, [106, 106, 100], 'inOut'], [12, [100, 100, 100], 'linear'], [closed - 1, [100, 100, 100]], [closed + 2, [104, 95, 100], 'inOut'], [closed + 6, [98.5, 102, 100], 'inOut'], [closed + 10, [100, 100, 100]]]) }, ...shift });
  const layers = [
    { ...empty('Jar', end, pop()), ind: 1 },
    shapes('Glass back', end, [
      group('Shadow', ellipse(CX, 754, 340, 26), gradient([CX, 754], [CX + 170, 754], [[0, '#06150D', .5], [1, '#06150D', 0]], true)),
      group('Inside', path(GLASS), gradient([CX, 262], [CX, 752], [[0, '#F7FBEA', .34], [.4, '#FFF3CC', .62], [1, '#FFD67A', .92]])),
      group('Mouth', ellipse(CX, MOUTH, 224, 36), fill('#FFFFFF', .16)),
      group('Back rim', path('M148 262C148 236 372 236 372 262'), stroke('#FFFFFF', 5, .7)),
    ], root),
    ...coins.map((c, i) => {
      const land = Math.max(c.hit, c.start + 6), track = thin(c.track, 1.8), size = SHOWN * 2 / COIN * 100, lean = 100 - (i * 7 % 4) * 5;
      const spin = []; for (let f = c.start; f < land; f += 1.5) spin.push([f, [size * Math.max(.16, Math.abs(Math.cos((land - f) / 7 * Math.PI))), size, 100], 'linear']);
      return image(`Coin ${i + 1}`, end, 'coin', { ...root, ip: Math.floor(c.start), ks: { a: fixed([COIN / 2, COIN / 2, 0]), o: keys([[c.start, 0], [c.start + 3, 100]]),
        p: moves(track.map(([f, x, y]) => [f, [x, y], 'linear'])), r: keys(track.map(([f, , , a]) => [f, a, 'linear'])), s: keys([...spin, [land, [size * lean / 100, size, 100]]]) } });
    }),
    ...coins.filter((_, i) => i % 3 === 0).map((c, i) => { const [, x, y] = c.track.at(-1);
      return shapes(`Glint ${i + 1}`, Math.ceil(c.hit + 13), [star(34, '#FFF6D2')], { ...root, ip: c.hit, ks: { p: fixed([x + 14, y - 24, 0]), r: keys([[c.hit, 0], [c.hit + 12, 60]]), s: keys([[c.hit, [0, 0, 100]], [c.hit + 5, [100, 100, 100], 'in'], [c.hit + 12, [0, 0, 100]]]) } }); }),
    shapes('Glass front', end, [
      group('Edges', path(GLASS), gradient([66, 0], [454, 0], [[0, '#FFFFFF', .62], [.1, '#FFFFFF', .1], [.5, '#FFFFFF', 0], [.9, '#FFFFFF', .08], [1, '#FFFFFF', .5]])),
      group('Outline', path(GLASS.replace('Z', '')), stroke('#FFFFFF', 6, .88)),
      group('Light', path('M92 430C92 392 104 372 122 360C132 354 136 362 130 372C118 390 116 404 116 432V600C116 616 92 616 92 600Z'), gradient([0, 360], [0, 616], [[0, '#FFFFFF', .95], [1, '#FFFFFF', .3]])),
      group('Light dot', ellipse(104, 640, 24), fill('#FFFFFF', .6)),
      group('Side light', path('M430 430V610'), stroke('#FFFFFF', 7, .5)),
      group('Floor light', path('M160 734H352'), stroke('#FFFFFF', 6, .55)),
      group('Thread', path('M148 280C148 304 372 304 372 280'), stroke('#FFFFFF', 4, .45)),
      group('Rim', path('M148 262C148 288 372 288 372 262'), stroke('#FFFFFF', 7, .95)),
    ], root),
    comp('Shine', end, 'shine', W, H, { ...root, masksProperties: mask(GLASS), hasMask: true }),
    shapes('Lid', end, lid(), { ...root, ip: Math.floor(full), ks: { a: fixed([CX, 250, 0]), o: keys([[full, 0], [full + 3, 100]]),
      p: moves([[full, [CX, 90], 'in'], [closed, [CX, 250]]]), r: keys([[full, -10, 'in'], [closed, 0]]) } }),
  ];
  const shine = { id: 'shine', layers: [{ ...shapes('Sweep', end, [group('Band', path('M0 200H70L10 800H-60Z'), fill('#FFFDF0', .5)), group('Band 2', path('M92 200H112L52 800H32Z'), fill('#FFFDF0', .35))],
    { ip: Math.floor(closed), ks: { p: moves([[closed, [-60, 0], 'inOut'], [closed + 13, [560, 0]]]) } }), ind: 1 }] };
  save(name, W, H, end, layers, [shine], { first: Math.min(...coins.map(c => c.hit)), full, closed });
}
/** A plain gold screw cap: flat top, ribbed side. */
function lid() {
  const ribs = Array.from({ length: 19 }, (_, i) => { const a = (i + 1) / 20 * Math.PI, x = CX - Math.cos(a) * 128, sag = Math.sin(a) * 21; return `M${x} ${220 + sag}V${268 + sag}`; }).join('');
  return [
    group('Side', path('M132 206V270C132 300 388 300 388 270V206Z'), gradient([132, 0], [388, 0], GOLD)),
    group('Ribs', path(ribs), stroke('#7A4C10', 3, .38)),
    group('Lower edge', path('M132 270C132 300 388 300 388 270'), stroke('#7A4C10', 4, .5)),
    group('Top', ellipse(CX, 206, 256, 46), gradient([160, 190], [360, 224], [[0, '#FFF4CE'], [.5, '#F0C25E'], [1, '#C98B2A']])),
    group('Top ring', ellipse(CX, 206, 212, 34), stroke('#8E5C17', 3, .4)),
    group('Top edge', path('M132 206C132 236 388 236 388 206'), stroke('#FFF8DF', 3, .9)),
  ];
}
for (const [name, count] of [['jar-25', 10], ['jar-50', 16], ['jar-100', 23], ['jar-200', 28]]) jar(name, count);

// ---- Contact card opened by 25 coins: 640 x 900, the card in the middle.
{
  const w = 640, h = 900, cx = 320, cy = 450, first = 9, step = 2.4, flight = 16, count = 10;
  const paid = first + (count - 1) * step + flight, open = paid + 5, gone = open + 18, end = Math.ceil(gone + 18), lockY = 470;
  const person = [group('Circle', ellipse(196, 418, 112), gradient([140, 362], [252, 474], [[0, '#2E8157'], [1, '#164A31']])), group('Head', ellipse(196, 402, 38), fill('#FFF9EA')), group('Shoulders', path('M158 452C158 424 234 424 234 452C224 464 210 470 196 470C182 470 168 464 158 452Z'), fill('#FFF9EA'))];
  const card = { parent: 1 };
  const taps = Array.from({ length: 6 }, (_, i) => first + flight + i * step * 1.6);
  const beat = [[0, [0, 0, 100]], [8, [106, 106, 100], 'inOut'], [12, [100, 100, 100], 'linear'], ...taps.flatMap(t => [[t, [100, 100, 100]], [t + 1.6, [107, 107, 100], 'inOut']]), [paid + 1, [100, 100, 100]], [open, [118, 118, 100], 'inOut'], [open + 8, [112, 112, 100], 'in'], [gone, [0, 0, 100]]];
  const BODY = [ // drawn round 0,0
    group('Edge', box(-74, -30, 148, 118, 28), gradient([0, -30], [0, 88], [[0, '#FFEDB5'], [.5, '#E7AE48'], [1, '#A06818']])),
    group('Face', box(-64, -20, 128, 98, 20), gradient([-64, 0], [64, 0], [[0, '#F6CF77'], [.35, '#FFE6A6'], [1, '#D99A33']])),
    group('Hole', [...ellipse(0, 18, 32)], fill('#164A31')), group('Slot', path('M-7 24H7L11 56H-11Z'), fill('#164A31')),
    group('Light', path('M-48 2C-48 -8 -42 -10 -34 -10H-4'), stroke('#FFFFFF', 6, .8))];
  const layers = [
    { ...empty('Card', end, { ks: { p: fixed([cx, cy, 0]), a: fixed([cx, cy, 0]), s: keys([[0, [0, 0, 100]], [8, [104, 104, 100], 'inOut'], [12, [100, 100, 100], 'linear'], [open, [100, 100, 100]], [open + 5, [108, 108, 100], 'inOut'], [open + 12, [100, 100, 100]]]) } }), ind: 1 },
    shapes('Contact', end, [
      group('Shadow', box(112, 338, 416, 252, 38), fill('#06150D', .32)),
      group('Paper', box(112, 324, 416, 252, 38), gradient([112, 324], [528, 576], [[0, '#FFFFFF'], [1, '#FFF3D2']])),
      group('Border', box(115, 327, 410, 246, 35), gradientStroke([112, 324], [528, 576], [[0, '#F8D98A'], [.5, '#D79A35'], [1, '#FFE9A8']], 5)),
      ...person,
      group('Name', box(276, 386, 190, 22, 11), fill('#164A31')), group('Place', box(276, 424, 124, 16, 8), fill('#A9BBA0')),
    ], card),
    shapes('Number', end, [group('Row', box(148, 500, 344, 50, 25), fill('#E9F5C3')), group('Digits', [...box(214, 518, 108, 14, 7), ...box(334, 518, 118, 14, 7)], fill('#164A31'))], card),
    shapes('Shade', end, [group('Shade', box(112, 324, 416, 252, 38), fill('#10301F'))], { ...card, ks: { o: keys([[0, 58], [open, 58, 'inOut'], [open + 12, 0]]) } }),
    comp('Shine', end, 'shine', w, h, { ...card, masksProperties: mask('M150 324H490C511 324 528 341 528 362V538C528 559 511 576 490 576H150C129 576 112 559 112 538V362C112 341 129 324 150 324Z'), hasMask: true }),
    shapes('Call', end, [group('Ring', ellipse(0, 0, 86), fill('#FFFFFF')), group('Button', ellipse(0, 0, 74), gradient([0, -37], [0, 37], [[0, '#D9F36B'], [1, '#B4D638']])),
      { ...group('Phone', path('M6.62 10.79c1.44 2.83 3.76 5.14 6.59 6.59l2.2-2.2c.27-.27.67-.36 1.02-.24 1.12.37 2.33.57 3.57.57.55 0 1 .45 1 1V20c0 .55-.45 1-1 1-9.39 0-17-7.61-17-17 0-.55.45-1 1-1h3.5c.55 0 1 .45 1 1 0 1.25.2 2.45.57 3.57.11.35.03.74-.25 1.02l-2.2 2.2Z'), fill('#164A31')) }],
      { ...card, ip: Math.floor(gone - 5), ks: { p: fixed([172, 525, 0]), s: keys([[gone - 5, [0, 0, 100]], [gone + 2, [118, 118, 100], 'inOut'], [gone + 6, [100, 100, 100]]]), r: keys([[gone + 2, 0, 'inOut'], [gone + 5, -12, 'inOut'], [gone + 8, 12, 'inOut'], [gone + 11, -6, 'inOut'], [gone + 14, 0]]) } }),
    { ...empty('Lock', end, { ks: { p: moves([[0, [cx, lockY], 'linear'], [open + 6, [cx, lockY], 'in'], [gone, [cx, lockY + 40]]]), s: keys(beat), r: keys([[paid, 0, 'inOut'], [paid + 2, -7, 'inOut'], [paid + 4, 7, 'inOut'], [open, 0]]) } }), ind: 2 },
    shapes('Shackle', end, [group('Dark', path('M-44 0V-52C-44 -108 44 -108 44 -52V44'), stroke('#8A5815', 27)), group('Gold', path('M-44 0V-52C-44 -108 44 -108 44 -52V44'), gradientStroke([-58, 0], [58, 0], GOLD, 21))],
      { parent: 2, ks: { a: fixed([44, 34, 0]), p: moves([[open, [44, 18], 'out'], [open + 4, [44, -6]]]), r: keys([[open + 1, 0, 'out'], [open + 6, 22]]) } }),
    shapes('Lock body', end, BODY, { parent: 2 }),
    ...Array.from({ length: count }, (_, i) => {
      const t = first + i * step, side = i % 2 ? 1 : -1, bow = side * (70 + (i * 41) % 90), size = 62;
      const at = Array.from({ length: 9 }, (_, n) => { const k = n / 8, e = k * k * (3 - 2 * k); return [t + k * flight, [cx + side * 30 * (1 - k) + Math.sin(k * Math.PI) * bow, 860 + (lockY + 18 - 860) * e], 'linear']; });
      return image(`Coin ${i + 1}`, Math.ceil(t + flight), 'coin', { ip: Math.floor(t), ks: { a: fixed([COIN / 2, COIN / 2, 0]), p: moves(at), o: keys([[t, 0], [t + 3, 100]]),
        s: keys(Array.from({ length: 13 }, (_, n) => { const k = n / 12, z = size * (1 - Math.max(0, k - .7) * 2.2); return [t + k * flight, [z * Math.max(.2, Math.abs(Math.cos(k * Math.PI * 3))), z, 100], 'linear']; })) } });
    }),
  ];
  // The phone icon is drawn on a 24 px grid; centre and enlarge it.
  const phone = layers.find(l => l.nm === 'Call').shapes.find(s => s.nm === 'Phone').it.at(-1); phone.a = fixed([12, 12]); phone.s = fixed([175, 175]);
  const shine = { id: 'shine', layers: [{ ...shapes('Sweep', end, [group('Band', path('M0 300H80L20 600H-60Z'), fill('#FFFFFF', .7))], { ip: Math.floor(open + 6), ks: { p: moves([[open + 6, [40, 0], 'inOut'], [end, [680, 0]]]) } }), ind: 1 }] };
  save('contact-unlock', w, h, end, layers, [shine], { paid, open });
}
