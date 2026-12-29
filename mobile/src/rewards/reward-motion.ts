export const REWARD_PLAYBACK_RATE = 1.15;
export const rewardDuration = (ms: number) => Math.round(ms / REWARD_PLAYBACK_RATE);

// GiftBox.tsx's owner-supplied reveal curves, retained for the native-compatible renderer.
export function rise(k: number) {
  const v = Math.min(1, Math.max(0, k));
  const base = v * v * v * (v * (v * 6 - 15) + 10);
  const settle = v > 0.62 ? 0.045 * Math.sin(Math.PI * Math.min(1, (v - 0.62) / 0.38)) : 0;
  return base + settle;
}

export function smooth(k: number) {
  const v = Math.min(1, Math.max(0, k));
  return v * v * (3 - 2 * v);
}

// Voucher stays small until above the closed box; the lid moves away first.
export const REWARD_OPEN_MS = 1450;
export const REWARD_BOX_FADE_START = 0.62;
export const REWARD_BOX_GONE = 0.76;

// One-time presentation budgets, not entitlement expiry or payment timing.
export const REWARD_READY_BUDGET_MS = 6000;
export const REWARD_OPEN_BUDGET_MS = 4800;
export const REWARD_SHADER_BUDGET_MS = 2200;

/** Shared readable ticket envelope. Leave room for its action even if short. */
export function rewardCardFrame(width:number,height:number,centerY=height/2) {
  const cardWidth=Math.max(1,Math.min(276,width-52,Math.max(48,(height-132)*1.6)));
  const cardHeight=cardWidth/1.6;
  return {left:(width-cardWidth)/2,top:Math.max(12,Math.min(centerY-cardHeight/2,height-cardHeight-76)),
    width:cardWidth,height:cardHeight};
}
