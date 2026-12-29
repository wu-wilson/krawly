import { easeOutCubic } from '../render/motion';
import { blendViews } from './viewMath';

import type { ViewTransform } from '../render/frame';

interface ViewMotion {
  current: () => ViewTransform;
  target: () => ViewTransform;
  jumpTo: (view: ViewTransform) => void;
  animateTo: (view: ViewTransform, duration: number, now: number) => void;
  fling: (vx: number, vy: number) => void;
  catchCoasting: () => boolean;
  step: (now: number, stepMs: number) => boolean;
}

interface ViewAnimation {
  from: ViewTransform;
  to: ViewTransform;
  start: number;
  duration: number;
}

const MOMENTUM_LEFT_AFTER_16MS = 0.92;
const MIN_SPEED_PX_PER_MS = 0.01;
const VISIBLE_SPEED_PX_PER_MS = 0.05;

export const createViewMotion = (): ViewMotion => {
  let view: ViewTransform = { k: 1, x: 0, y: 0 };
  let animation: ViewAnimation | null = null;
  let velocity = { x: 0, y: 0 };
  const speed = () => Math.abs(velocity.x) + Math.abs(velocity.y);

  return {
    current: () => view,
    target: () => animation?.to ?? view,
    jumpTo: (next) => {
      view = next;
      animation = null;
      velocity = { x: 0, y: 0 };
    },
    animateTo: (to, duration, now) => {
      velocity = { x: 0, y: 0 };
      animation = { from: view, to, start: now, duration };
    },
    fling: (vx, vy) => {
      animation = null;
      velocity = { x: vx, y: vy };
    },
    catchCoasting: () => {
      const caught = speed() > VISIBLE_SPEED_PX_PER_MS;
      velocity = { x: 0, y: 0 };
      return caught;
    },
    step: (now, stepMs) => {
      if (animation) {
        const p = Math.min(1, (now - animation.start) / animation.duration);
        view = blendViews(animation.from, animation.to, easeOutCubic(p));
        if (p >= 1) {
          view = animation.to;
          animation = null;
        }
      }
      const coasting = speed() > MIN_SPEED_PX_PER_MS;
      if (coasting) {
        view = { ...view, x: view.x + velocity.x * stepMs, y: view.y + velocity.y * stepMs };
        const decay = Math.pow(MOMENTUM_LEFT_AFTER_16MS, stepMs / 16);
        velocity = { x: velocity.x * decay, y: velocity.y * decay };
      }
      return animation !== null || coasting;
    },
  };
};
