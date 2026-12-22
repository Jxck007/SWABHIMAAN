import type { createGiftScene } from './giftScene';

export const ENTRANCE_SECONDS = 3.30;
type Frame = { x: number; y: number; size: number };
type Size = { width: number; height: number };
const unit = (t: number) => Math.min(1, Math.max(0, t));
const smooth = (t: number) => { const v = unit(t); return v * v * (3 - 2 * v); };
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const easeTravel = (v: number) => {
  const t = unit(v);
  return t*t*(3-2*t);
};

export const HINT_WAIT = 2.45;
export const HINT_SECONDS = 0.62;
/** A single small hop: gentle ease out and in with no rebound. */
export function sampleIdleHint(seconds: number) {
  const p = unit((seconds-HINT_WAIT)/HINT_SECONDS);
  return p <= 0 || p >= 1 ? 0 : 0.12 * Math.sin(Math.PI*p) ** 2;
}

export const SHAKE_FIRST_WAIT = 1.05;
export const SHAKE_PERIOD = 2.8;
export const SHAKE_DURATION = 0.72;
/** Periodic gentle gift-box wiggle inviting the user to tap. */
export function sampleIdleShake(seconds: number) {
  if (seconds < SHAKE_FIRST_WAIT) {
    return { x: 0, roll: 0, pitch: 0, lidY: 0, lidTilt: 0 };
  }
  const cycle = (seconds - SHAKE_FIRST_WAIT) % SHAKE_PERIOD;
  if (cycle > SHAKE_DURATION) {
    return { x: 0, roll: 0, pitch: 0, lidY: 0, lidTilt: 0 };
  }
  const p = cycle / SHAKE_DURATION;
  const envelope = Math.sin(Math.PI * p) ** 1.3;
  const wave = Math.sin(p * Math.PI * 5);
  return {
    x: 0.032 * envelope * wave,
    roll: 0.078 * envelope * wave,
    pitch: 0.024 * envelope * Math.sin(p * Math.PI * 4),
    lidY: 0.026 * envelope * Math.abs(wave),
    lidTilt: 0.048 * envelope * wave,
  };
}

export function sampleEntrance(seconds: number, final: Frame, viewport: Size) {
  const t = unit(seconds / ENTRANCE_SECONDS);
  const travel = easeTravel((t - 0.055) / 0.945);
  const bank = Math.sin(Math.PI * travel);
  const size = final.size * mix(0.44, 1, travel);
  const cx = final.x + final.size/2;
  const cy = final.y + final.size/2;
  // Start on the center ray. A shallow arc and the existing yaw sell the approach,
  // rather than sending the gift in from an edge of the screen.
  // Single, one-sided arc. The endpoints remain centred; no S-shaped reversal.
  const side = 4 * travel * (1 - travel);
  const x = cx + side * Math.min(final.size * 0.032, viewport.width * 0.03);
  const y = cy - side * (0.72 + 0.56 * travel) * final.size * 0.086;
  return { t, frame:{x:x-size/2,y:y-size/2,size},
    yaw: -0.89*(1-travel), bank: -0.105*(1-travel)+0.035*bank,
    pitch: 0.074*(1-travel)-0.036*bank, bowRoll: 0.067*bank, bowNod: -0.058*bank };
}

export function createEntrance(gift: ReturnType<typeof createGiftScene>) {
  const { camera, root, bowSpin, sparks, shadow, floor, aura } = gift;
  const ribbonAtRest = bowSpin.rotation.clone();
  function reset() { bowSpin.rotation.copy(ribbonAtRest); }
  function render(seconds: number, final: Frame, viewport: Size) {
    const pose = sampleEntrance(seconds, final, viewport);
    const { x, y, size } = pose.frame;
    camera.aspect = 1;
    camera.setViewOffset(size,size,-x,-y,viewport.width,viewport.height);
    camera.updateProjectionMatrix();
    const scale = (size * gift.getRenderer().getPixelRatio()) / (2 * Math.tan(camera.fov * Math.PI / 360));
    sparks.material.uniforms.uScale.value = scale;

    // Rebuild from the same neutral pose every sample, rather than accumulating transforms.
    gift.idle(0,1);
    root.rotation.y += pose.yaw;
    gift.gift.rotation.z += pose.bank;
    gift.gift.rotation.x += pose.pitch;
    bowSpin.rotation.copy(ribbonAtRest);
    bowSpin.rotation.z = ribbonAtRest.z + pose.bowRoll;
    bowSpin.rotation.x = ribbonAtRest.x + pose.bowNod;

    const grounded = mix(0.48, 1, smooth(pose.t));
    shadow.scale.multiplyScalar(mix(1.22,1,pose.t));
    shadow.material.opacity *= grounded;
    floor.material.uniforms.uOpacity.value *= grounded;
    aura.material.uniforms.uOpacity.value *= mix(0.56,1,pose.t);
    gift.render();
  }
  return {render,reset};
}
