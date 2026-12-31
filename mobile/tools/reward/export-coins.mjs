// Writes the coin animations as Lottie files: the piggy bank for each top-up size, and the contact that 25 coins open.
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

// ---- Piggy bank: 520 x 640, the slot at 292, the floor at 600.
const W = 520, H = 640, SLOT = [222, 291], FLOOR = 600;
const BODY = 'M72 420C72 336 144 288 244 288C348 288 416 344 420 420C424 506 350 556 246 556C142 556 72 504 72 420Z';
const INK = '#143624', SKIN = [[0, '#FFE7A8'], [.45, '#F8C45C'], [1, '#DB9128']];
const leg = x => [group('Leg', box(x, 516, 60, 80, 22), gradient([x, 516], [x, 596], [[0, '#E9A63C'], [1, '#C67F1F']])), group('Hoof', box(x, 574, 60, 22, 11), fill('#A8661A'))];

function bank(name, count) {
  const first = 9, step = 2.8, flight = 11, hits = Array.from({ length: count }, (_, i) => first + i * step + flight);
  const full = hits.at(-1) + 2, happy = full + 5, end = Math.ceil(happy + 26);
  // It swells a little with every coin, dips as each one lands, then jumps for joy.
  const size = i => 95 + 7 * (i + 1) / count, body = [[0, [0, 0, 100]], [6, [100, 100, 100], 'inOut'], [9, [95, 95, 100], 'linear']];
  hits.forEach((t, i) => body.push([t, [size(i) + 2, size(i) - 3, 100], 'linear'], [t + step / 2, [size(i), size(i), 100], 'linear']));
  body.push([happy, [108, 92, 100]], [happy + 4, [97, 108, 100], 'inOut'], [happy + 11, [108, 94, 100], 'inOut'], [happy + 15, [101, 103, 100], 'inOut'], [happy + 19, [102, 102, 100]]);
  const pig = { parent: 1 };
  const layers = [
    shapes('Shadow', end, [group('Shadow', ellipse(0, 0, 330, 30), gradient([0, 0], [165, 0], [[0, '#06150D', .55], [1, '#06150D', 0]], true))],
      { ks: { p: fixed([246, FLOOR, 0]), s: keys([[0, [0, 0, 100]], [6, [100, 100, 100]], [happy, [108, 100, 100]], [happy + 6, [70, 70, 100], 'in'], [happy + 11, [106, 100, 100]], [happy + 16, [100, 100, 100]]]) } }),
    { ...empty('Pig', end, { ks: { a: fixed([246, FLOOR, 0]), p: moves([[0, [246, FLOOR], 'linear'], [happy + 1, [246, FLOOR]], [happy + 6, [246, FLOOR - 46], 'in'], [happy + 11, [246, FLOOR]]]), s: keys(body) } }), ind: 1 },
    shapes('Tail', end, [group('Tail', path('M0 0C-26 8 -46 -8 -38 -26C-30 -42 -8 -30 -18 -14C-28 0 -56 -4 -60 -22'), stroke('#D58E2B', 12))],
      { ...pig, ks: { p: fixed([84, 412, 0]), r: keys([[0, 0, 'linear'], [happy, 0, 'inOut'], [happy + 4, 22, 'inOut'], [happy + 8, -14, 'inOut'], [happy + 12, 18, 'inOut'], [happy + 17, 0]]) } }),
    shapes('Far legs', end, [...leg(176), ...leg(330)], { ...pig, ks: { p: fixed([-22, -12, 0]) } }),
    shapes('Far ear', end, [group('Ear', path('M330 316C330 276 352 250 384 246C390 280 384 310 362 336Z'), fill('#CB8524'))], pig),
    shapes('Body', end, [
      ...leg(124), ...leg(318),
      group('Snout side', path('M388 372C420 366 452 372 462 384V452C452 466 420 472 388 466Z'), gradient([0, 366], [0, 472], SKIN)),
      group('Body', path(BODY), gradient([190, 340], [420, 560], SKIN, true)),
      group('Under', path('M92 476C130 560 372 560 404 468C392 536 320 556 246 556C166 556 108 530 92 476Z'), fill('#B8741D', .28)),
      group('Gloss', path('M112 372C126 338 154 320 186 312C198 310 200 322 190 327C162 340 146 356 134 382C128 394 108 388 112 372Z'), fill('#FFFFFF', .72)), group('Gloss dot', ellipse(116, 410, 18), fill('#FFFFFF', .6)),
      group('Snout', ellipse(462, 418, 44, 78), gradient([444, 380], [480, 456], [[0, '#FFD98A'], [1, '#EBA63E']])),
      group('Nostrils', [...ellipse(462, 402, 11, 18), ...ellipse(462, 434, 11, 18)], fill('#8A5316')),
      group('Cheek', ellipse(346, 446, 50, 32), fill('#EF7F4D', .5)),
      group('Smile', path('M376 474C386 488 404 490 418 480'), stroke('#8A5316', 7)),
      group('Slot edge', ellipse(SLOT[0], SLOT[1] + 12, 130, 25), fill('#C67F1F')), group('Slot', ellipse(SLOT[0], SLOT[1] + 13, 112, 15), fill('#4A2B07')),
    ], pig),
    comp('Coins', end, 'rain', W, H, { ...pig, masksProperties: mask(`M0 -200H520V${SLOT[1] + 13}H0Z`), hasMask: true }),
    shapes('Eye', Math.ceil(happy), [group('Eye', ellipse(372, 398, 25, 29), fill(INK)), group('Light', ellipse(377, 391, 9), fill('#FFFFFF'))], pig),
    shapes('Happy eye', end, [group('Eye', path('M356 404C362 386 384 386 390 404'), stroke(INK, 9))], { ...pig, ip: Math.ceil(happy) }),
    shapes('Ear', end, [group('Ear', path('M0 0C-20 -34 -14 -72 14 -94C44 -78 60 -44 50 -4C34 10 14 10 0 0Z'), gradient([0, -94], [30, 10], [[0, '#F7C666'], [1, '#D98F2A']])), group('Inside', path('M10 -12C0 -34 4 -56 16 -70C32 -56 40 -34 34 -12C26 -6 18 -6 10 -12Z'), fill('#EF7F4D', .45))],
      { ...pig, ks: { p: fixed([290, 348, 0]), r: keys([[0, 0, 'linear'], [happy, 0, 'inOut'], [happy + 5, -16, 'inOut'], [happy + 11, 12, 'inOut'], [happy + 16, 0]]) } }),
    ...hits.filter((_, i) => i % 2 === 0).map((t, i) => shapes(`Glint ${i + 1}`, Math.ceil(t + 9), [star(26, '#FFF6D2')], { ...pig, ip: Math.floor(t - 3), ks: { p: moves([[t - 3, [SLOT[0] + (i % 2 ? 40 : -40), SLOT[1] - 4]], [t + 8, [SLOT[0] + (i % 2 ? 84 : -84), SLOT[1] - 58 - i * 13 % 30]]]),
      r: keys([[t - 3, 0], [t + 8, 80]]), s: keys([[t - 3, [0, 0, 100]], [t + 2, [100, 100, 100], 'in'], [t + 8, [0, 0, 100]]]) } })),
  ];
  const rain = hits.map((t, i) => {
    const start = t - flight, side = (i % 2 ? 1 : -1) * (46 + i * 37 % 70), steps = Array.from({ length: 9 }, (_, n) => n / 8), scale = 74;
    return { ...image(`Coin ${i + 1}`, Math.ceil(t + 4), 'coin', { ip: Math.floor(start), ks: { a: fixed([COIN / 2, COIN / 2, 0]), o: keys([[start, 0], [start + 2.5, 100]]),
      p: moves([...steps.map(k => [start + k * flight, [SLOT[0] + side * (1 - Math.sin(k * Math.PI / 2)), 56 + (SLOT[1] - 56) * k * k], 'linear']), [t + 3, [SLOT[0], SLOT[1] + 80]]]),
      r: keys([[start, side / 2, 'linear'], [t, 0]]),
      s: keys([...steps, 1.01].map(k => [start + k * flight, [scale * Math.max(.18, Math.abs(Math.cos((1 - Math.min(1, k)) * Math.PI * (1.5 + i % 2)))), scale, 100], 'linear'])) } }), ind: i + 1 };
  });
  save(name, W, H, end, layers, [{ id: 'rain', layers: rain }], { first: hits[0], full, closed: happy });
}
for (const [name, count] of [['bank-25', 7], ['bank-50', 11], ['bank-100', 16], ['bank-200', 22]]) bank(name, count);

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
          ], card),
    shapes('Number', end, [group('Row', box(148, 500, 344, 50, 25), fill('#E9F5C3'))], card),
    // Bars stand in for the details while locked. The app writes the real ones over the open card.
    shapes('Hidden details', end, [group('Bars', [...box(276, 386, 190, 22, 11), ...box(214, 518, 108, 14, 7), ...box(334, 518, 118, 14, 7)], fill('#164A31')), group('Place', box(276, 424, 124, 16, 8), fill('#A9BBA0'))], { ...card, ks: { o: keys([[0, 100], [open, 100], [open + 5, 0]]) } }),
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
