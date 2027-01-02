import type { LottieFile } from '../rewards/coin-lottie';
import type { ThemeColors } from '../ui/tokens';
import type { PaymentView } from './payment-view';

// One drawing for every payment result: a soft disc, a ring that draws itself, then the sign inside it.
type Point = readonly [number, number];
type Line = { points: readonly Point[]; into?: readonly Point[]; out?: readonly Point[] };
const line = (...points: Point[]): Line => ({ points });
const dot = (x: number, y: number): Line => line([x, y], [x, y + 0.01]);

const signs: Record<Exclude<PaymentView, 'processing'>, Line[]> = {
  successful: [line([-16, 1], [-5, 12], [17, -11])],
  cancelled: [line([-14, 0], [14, 0])],
  failed: [line([-12, -12], [12, 12]), line([12, -12], [-12, 12])],
  pending: [line([0, -18], [0, 0], [12, 8])],
  refunded: [
    { points: [[-16, -7], [7, -7], [7, 13], [-6, 13]], out: [[0, 0], [13, 0], [0, 0], [0, 0]], into: [[0, 0], [0, 0], [13, 0], [0, 0]] },
    line([-8, -15], [-16, -7], [-8, 1]),
  ],
  unknown: [
    { points: [[-9, -9], [0, -18], [9, -9], [0, 7]], out: [[0, -5], [5, 0], [0, 7], [0, 0]], into: [[0, 0], [-5, 0], [0, -5], [0, -7]] },
    dot(0, 17),
  ],
  notice: [line([0, -18], [0, 5]), dot(0, 16)],
};

const FPS = 60, RING = 20, SIGN_AT = 14, SIGN = 16, END = 36;
const still = (k: unknown) => ({ a: 0, k });
const ease = { i: { x: [0.3], y: [1] }, o: { x: [0.4], y: [0] } }, steady = { i: { x: [0.833], y: [0.833] }, o: { x: [0.167], y: [0.167] } };
const move = (from: number, to: number, start: number, end: number, curve: object = ease) => ({ a: 1, k: [{ t: start, s: [from], ...curve }, { t: end, s: [to] }] });
const grow = { a: 1, k: [{ t: 0, s: [70, 70], i: { x: [0.3, 0.3], y: [1, 1] }, o: { x: [0.4, 0.4], y: [0, 0] } }, { t: RING, s: [100, 100] }] };
const rgb = (hex: string) => [1, 3, 5].map(at => parseInt(hex.slice(at, at + 2), 16) / 255).concat(1);
const place = { ty: 'tr', p: still([0, 0]), a: still([0, 0]), s: still([100, 100]), r: still(0), o: still(100) };
const circle = (across: number) => ({ ty: 'el', d: 1, p: still([0, 0]), s: still([across, across]) });
const stroke = (color: string, opacity = 100) => ({ ty: 'st', c: still(rgb(color)), o: still(opacity), w: still(5), lc: 2, lj: 2 });
const trim = (end: object) => ({ ty: 'tm', s: still(0), e: end, o: still(0), m: 1 });
const group = (...it: object[]) => ({ ty: 'gr', it });

export function paymentStatusFile(view: PaymentView, colors: ThemeColors): LottieFile {
  const [ink, ring, tint] = view === 'failed' ? [colors.danger, colors.danger, colors.dangerSoft]
    : view === 'pending' || view === 'unknown' ? [colors.pendingText, colors.mango, colors.pendingSurface]
      : view === 'cancelled' || view === 'notice' ? [colors.secondary, colors.secondary, colors.border]
        : [colors.primary, colors.primary, colors.primarySoft];
  const busy = view === 'processing', op = busy ? FPS : END;
  const disc = group(circle(88), { ty: 'fl', c: still(rgb(tint)), o: still(100), r: 1 }, { ...place, s: busy ? still([100, 100]) : grow });
  const shapes = busy
    ? [group(circle(76), trim(still(28)), stroke(ink), { ...place, r: move(0, 360, 0, op, steady) }), group(circle(76), stroke(ink, 16), place), disc]
    : [
      ...signs[view].map(({ points, into, out }, i) => group(
        { ty: 'sh', ks: still({ v: points, i: into ?? points.map(() => [0, 0]), o: out ?? points.map(() => [0, 0]), c: false }) },
        trim(move(0, 100, SIGN_AT + i * 5, SIGN_AT + i * 5 + SIGN)), stroke(ink), { ...place, o: move(0, 100, SIGN_AT + i * 5 - 1, SIGN_AT + i * 5) })),
      group(circle(76), trim(move(0, 100, 0, RING)), stroke(ring), place), disc,
    ];
  const file = {
    v: '5.7.0', nm: view, fr: FPS, ip: 0, op, w: 96, h: 96, ddd: 0, assets: [], markers: [],
    layers: [{ ddd: 0, ind: 1, ty: 4, nm: view, sr: 1, ao: 0, ip: 0, op, st: 0, bm: 0, shapes,
      ks: { o: still(100), r: still(0), p: still([48, 48, 0]), a: still([0, 0, 0]), s: still([100, 100, 100]) } }],
  };
  return file;
}
