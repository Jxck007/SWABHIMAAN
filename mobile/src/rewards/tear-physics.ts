/**
 * Perforated stub that tears off by hand, fibre by fibre, and drops away.
 * The motion model is adapted from React Bits "Tear Ticket" (see
 * engine/LICENSE.react-bits.md) for native views: no DOM, no SVG. Everything
 * here is pure and runs on the UI thread, so the finger never waits for JS.
 */
export type TearPhase = 'idle' | 'held' | 'free' | 'drop' | 'return' | 'gone';
export type TearPointer = { down: boolean; x: number; y: number; vx: number; vy: number };
export type TearGeometry = { width: number; height: number; perforation: number; fibres: number[]; stretch: number };
export type TearState = {
  phase: TearPhase; torn: boolean; sign: number; hinge: number;
  theta: number; thetaV: number; x: number; y: number; vx: number; vy: number; spin: number;
  startX: number; startY: number; grabX: number; grabY: number; angle: number;
  /** Seconds since each fibre broke, or -1 while it still holds. */
  broken: number[]; span: number[]; age: number; fade: number; bodyX: number; bodyV: number;
};

const TEAR_ANGLE = Math.PI / 6;
const RESISTANCE = 0.45;
const GRAVITY = 2400;
/** The approved ticket plate is 536 x 294 with its perforation at x = 400.5; its paper is 1070 x 581 once cut out. */
export const TICKET_RATIO = 1070 / 581;
const PERFORATION = 400.5 / 536;

export function tearGeometry(width: number): TearGeometry {
  const height = width / TICKET_RATIO, scale = width / 640;
  const fibres = [24];
  for (let y = 46; y < 312; y += 22) fibres.push(y);
  fibres.push(324);
  return { width, height, perforation: width * PERFORATION, fibres: fibres.map(y => y * scale), stretch: height * 0.12 };
}
export function initialTear(geo: TearGeometry): TearState {
  const count = geo.fibres.length;
  return { phase: 'idle', torn: false, sign: 1, hinge: geo.height, theta: 0, thetaV: 0, x: 0, y: 0, vx: 0, vy: 0, spin: 0,
    startX: 0, startY: 0, grabX: 0, grabY: 0, angle: 0, broken: Array.from({ length: count }, () => -1),
    span: Array.from({ length: count }, () => 0), age: 0, fade: 1, bodyX: 0, bodyV: 0 };
}
function clamp(v: number, lo: number, hi: number) { 'worklet'; return Math.min(hi, Math.max(lo, v)); }
function ease(dt: number, tau: number) { 'worklet'; return 1 - Math.exp(-dt / tau); }

/** Where a point of the resting stub is now. */
export function stubPoint(s: TearState, geo: TearGeometry, x: number, y: number, extra = 0) {
  'worklet';
  const a = (s.theta + extra) * s.sign, dx = x - geo.perforation, dy = y - s.hinge;
  return { x: geo.perforation + dx * Math.cos(a) - dy * Math.sin(a) + s.x, y: s.hinge + dx * Math.sin(a) + dy * Math.cos(a) + s.y };
}

/** A calm pull for people who would rather not, or cannot, drag. */
export function guidedPointer(seconds: number, geo: TearGeometry): TearPointer {
  'worklet';
  const k = clamp(seconds / 0.62, 0, 1), e = k * k * (3 - 2 * k);
  return { down: k < 1, x: geo.width * 0.9 + geo.width * 0.42 * e, y: geo.height * 0.14 + geo.height * 0.5 * e, vx: 260, vy: 120 };
}

export function stepTear(prev: TearState, pointer: TearPointer, geo: TearGeometry, elapsed: number): TearState {
  'worklet';
  const settled = Math.abs(prev.bodyX) < 0.02 && Math.abs(prev.bodyV) < 0.5;
  if (prev.phase === 'gone' && settled) return prev;
  if (prev.phase === 'idle' && !pointer.down && settled) return prev;
  const dt = clamp(elapsed, 0.001, 0.034);
  const s: TearState = { ...prev, broken: prev.broken.map(t => (t < 0 ? t : t + dt)), span: prev.span.slice() };

  if (pointer.down && (s.phase === 'idle' || s.phase === 'return')) {
    if (s.theta < 0.01) {
      // Peel away from the end that is further from the finger.
      const upper = pointer.y < geo.height / 2;
      s.sign = upper ? 1 : -1;
      s.hinge = upper ? geo.height : 0;
    }
    const a = -s.theta * s.sign, ux = pointer.x - s.x - geo.perforation, uy = pointer.y - s.y - s.hinge;
    s.grabX = geo.perforation + ux * Math.cos(a) - uy * Math.sin(a);
    s.grabY = s.hinge + ux * Math.sin(a) + uy * Math.cos(a);
    s.angle = Math.atan2(s.grabY - s.hinge, s.grabX - geo.perforation) - (s.theta * s.sign) / 0.92;
    s.startX = pointer.x; s.startY = pointer.y; s.phase = 'held'; s.thetaV = 0;
  }
  if (!pointer.down && s.phase === 'held') s.phase = 'return';
  if (!pointer.down && s.phase === 'free') {
    s.vx = clamp(pointer.vx, -1600, 1600); s.vy = clamp(pointer.vy, -1600, 1200);
    s.spin = clamp(s.vx * 0.004, -6, 6) + 1.2 * s.sign; s.age = 0; s.phase = 'drop';
  }

  if (s.phase === 'held') {
    const intact = s.broken.filter(t => t < 0).length;
    const follow = 0.92 * (1 - RESISTANCE * (intact / s.broken.length));
    const raw = Math.atan2(pointer.y - s.hinge, pointer.x - geo.perforation) - s.angle;
    const want = clamp(Math.atan2(Math.sin(raw), Math.cos(raw)) * s.sign * follow, 0, TEAR_ANGLE + 0.1);
    s.theta += (want - s.theta) * ease(dt, 0.035);
    s.x += (clamp((pointer.x - s.startX) * 0.05, -2, 4) - s.x) * ease(dt, 0.05);
    s.y += (clamp((pointer.y - s.startY) * 0.05, -3, 3) - s.y) * ease(dt, 0.05);
    const slack = Math.sqrt(s.x * s.x + s.y * s.y);
    let left = 0;
    for (let i = 0; i < geo.fibres.length; i += 1) {
      if (s.broken[i] >= 0) continue;
      const gap = 2 * Math.abs(geo.fibres[i] - s.hinge) * Math.sin(s.theta / 2) + slack;
      if (gap > geo.stretch || s.theta >= TEAR_ANGLE) {
        s.broken[i] = 0; s.span[i] = gap; s.bodyV -= 560 / geo.fibres.length;
      } else left += 1;
    }
    if (left === 0) { s.phase = 'free'; s.torn = true; s.bodyV -= 150; }
  } else if (s.phase === 'free') {
    const a = s.theta * s.sign, gx = s.grabX - geo.perforation, gy = s.grabY - s.hinge;
    s.x += (pointer.x - geo.perforation - (gx * Math.cos(a) - gy * Math.sin(a)) - s.x) * ease(dt, 0.045);
    s.y += (pointer.y - s.hinge - (gx * Math.sin(a) + gy * Math.cos(a)) - s.y) * ease(dt, 0.045);
    s.theta += (TEAR_ANGLE * 0.55 - s.theta) * ease(dt, 0.12);
  } else if (s.phase === 'drop') {
    s.age += dt; s.vy += GRAVITY * dt; s.x += s.vx * dt; s.y += s.vy * dt; s.theta += s.spin * dt * s.sign;
    if (s.age > 0.16) s.fade = clamp(1 - (s.age - 0.16) / 0.42, 0, 1);
    if (s.fade <= 0) s.phase = 'gone';
  } else if (s.phase === 'return') {
    s.thetaV += (-300 * s.theta - 24 * s.thetaV) * dt;
    s.theta += s.thetaV * dt; s.x -= s.x * ease(dt, 0.07); s.y -= s.y * ease(dt, 0.07);
    if (Math.abs(s.theta) < 0.0008 && Math.abs(s.thetaV) < 0.01 && Math.abs(s.x) + Math.abs(s.y) < 0.05) {
      // Let go early: the ticket heals and nothing has been used.
      s.phase = 'idle'; s.theta = 0; s.thetaV = 0; s.x = 0; s.y = 0; s.broken = s.broken.map(() => -1);
    }
  }
  s.bodyV += (-520 * s.bodyX - 30 * s.bodyV) * dt;
  s.bodyX += s.bodyV * dt;
  if (Math.abs(s.bodyX) < 0.02 && Math.abs(s.bodyV) < 0.5) { s.bodyX = 0; s.bodyV = 0; }
  return s;
}
