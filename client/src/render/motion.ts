import type { FrameRipple } from './frame';

export const REDUCED_MOTION_QUERY = '(prefers-reduced-motion: reduce)';

const reducedMotion = window.matchMedia(REDUCED_MOTION_QUERY);

export const prefersReducedMotion = (): boolean => reducedMotion.matches;

export const NODE_R = 4;

export const START_RING_R = 9;

export const SELECTION_HALO_R = NODE_R + 11;

export const MOTION = {
  grow: 280,
  pop: 220,
  settle: 240,
  ripple: 900,
  labelFade: 300,
  focus: 200,
} as const;

export const MAX_STEP_MS = 64;

const WAITING_SCALE = 0.85;
const SETTLE_GROWTH = 0.15;

const RIPPLE_ALPHA: Record<FrameRipple['tone'], number[]> = {
  broken: [0.55, 0.4, 0.27, 0.15, 0.06, 0],
  redirect: [0.5, 0.36, 0.24, 0.13, 0.05, 0],
};

export const clamp01 = (v: number): number => Math.max(0, Math.min(1, v));

export const moveProgress = (age: number, duration: number): number => (prefersReducedMotion() ? 1 : clamp01(age / duration));

export const easeOutCubic = (p: number): number => 1 - Math.pow(1 - p, 3);

export const easeInOutQuad = (p: number): number => (p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2);

const easeBack = (p: number): number => 1 + 2.70158 * Math.pow(p - 1, 3) + 1.70158 * Math.pow(p - 1, 2);

export const nodeRadius = (appearAge: number, resolvedAge: number | null): number => {
  const pop = easeBack(moveProgress(appearAge, MOTION.pop));
  const settle = resolvedAge === null ? WAITING_SCALE : WAITING_SCALE + SETTLE_GROWTH * easeBack(moveProgress(resolvedAge, MOTION.settle));
  return NODE_R * pop * settle;
};

export const edgeGrow = (age: number): number => easeOutCubic(moveProgress(age, MOTION.grow));

export const labelFade = (age: number): number => clamp01(age / MOTION.labelFade);

export const edgeStop = (length: number): number => Math.max(0.5, 1 - (NODE_R + 3) / length);

export const rippleAt = (x: number, y: number, age: number, tone: FrameRipple['tone']): FrameRipple | null => {
  if (age < 0 || age >= MOTION.ripple || prefersReducedMotion()) return null;
  const p = age / MOTION.ripple;
  const steps = RIPPLE_ALPHA[tone];
  const lastStep = steps.length - 1;
  const i = Math.min(lastStep - 1, Math.floor(p * lastStep));
  const alpha = steps[i] + (steps[i + 1] - steps[i]) * (p * lastStep - i);
  return { x, y, r: NODE_R + 3 + p * 18, tone, alpha };
};
