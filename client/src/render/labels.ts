import { NODE_R, START_RING_R } from './motion';

import type { FrameLabel } from './frame';

const GAP_REFERENCE_LABEL_SIZE = 11;

const START_LABEL_GAP = { x: 17, y: 20 } as const;

export const labelPlacement = (x: number, y: number, angle: number, size: number): Pick<FrameLabel, 'x' | 'y' | 'anchor'> => {
  const scale = size / GAP_REFERENCE_LABEL_SIZE;
  const east = Math.cos(angle) >= 0;
  const level = Math.abs(Math.sin(angle)) >= 0.5;
  return {
    x: x + (east ? -1 : 1) * (NODE_R + (level ? 8 : 4) * scale),
    y: y + (level ? 4 : -10) * scale,
    anchor: east ? 'end' : 'start',
  };
};

export const startLabelPlacement = (x: number, y: number, size: number): Pick<FrameLabel, 'x' | 'y' | 'anchor'> => {
  const scale = size / GAP_REFERENCE_LABEL_SIZE;
  return { x: x + START_RING_R + START_LABEL_GAP.x * scale, y: y + START_LABEL_GAP.y * scale, anchor: 'start' };
};
