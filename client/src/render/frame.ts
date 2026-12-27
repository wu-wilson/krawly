export type Cubic = [x0: number, y0: number, x1: number, y1: number, x2: number, y2: number, x3: number, y3: number];

export type NodeGlyph = 'healthy' | 'broken' | 'redirect' | 'queued' | 'fetching' | 'skipped';

export interface FrameNode {
  x: number;
  y: number;
  r: number;
  labelClearance?: number;
  glyph: NodeGlyph;
  alpha?: number;
}

export interface FrameEdge {
  curve: Cubic;
  childEdgeAt: number;
  grow: number;
  alpha?: number;
  trail?: number;
}

export interface FramePulse {
  x: number;
  y: number;
  alpha?: number;
}

export interface FrameRipple {
  x: number;
  y: number;
  r: number;
  tone: 'broken' | 'redirect';
  alpha: number;
}

export interface FrameLabel {
  x: number;
  y: number;
  text: string;
  anchor: 'start' | 'end';
  isStartLabel?: boolean;
  hovered?: boolean;
  alpha: number;
  overPageAlpha?: number;
}

export interface FrameRing {
  x: number;
  y: number;
  alpha: number;
}

export interface GraphFrame {
  edges: FrameEdge[];
  nodes: FrameNode[];
  pulses: FramePulse[];
  ripples: FrameRipple[];
  labels: FrameLabel[];
  startRing: FrameRing | null;
  selectionRings: FrameRing[];
  grid: boolean;
  labelSize: number;
  alpha: number;
}

export interface ViewTransform {
  k: number;
  x: number;
  y: number;
}
