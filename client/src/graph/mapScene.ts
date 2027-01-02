import { isBeingChecked } from '../engine/limits';
import { bowedLink, pointOnCubic } from '../render/cubic';
import { labelPlacement, startLabelPlacement } from '../render/labels';
import {
  MOTION,
  clamp01,
  easeInOutQuad,
  easeOutCubic,
  edgeGrow,
  edgeStop,
  labelFade,
  moveProgress,
  nodeRadius,
  prefersReducedMotion,
  rippleAt,
} from '../render/motion';
import { layoutRadialTree } from './layout';

import type { CrawlNode, NodeStatus } from '../engine/types';
import type { Cubic, FrameEdge, FrameLabel, FrameNode, FramePulse, FrameRing, FrameRipple, GraphFrame, NodeGlyph } from '../render/frame';
import type { MapLayout } from './layout';

export interface SceneFocus {
  selectedId: string | null;
  hoveredId: string | null;
  matching: Set<string> | null;
  labelFor: (node: CrawlNode) => string;
  labelSize: number;
}

interface Ease {
  from: number;
  to: number;
  start: number;
}

const FOCUS_CHANNELS = ['dim', 'hover', 'trail', 'ring', 'firstRingLabel'] as const;

type FocusChannel = (typeof FOCUS_CHANNELS)[number];

interface NodeMotion {
  node: CrawlNode;
  placed: boolean;
  fromX: number;
  fromY: number;
  toX: number;
  toY: number;
  angle: number;
  moveStart: number;
  appearAt: number;
  fetchStart: number | null;
  firstSettledAt: number | null;
  lastSettledAt: number | null;
  focus: Record<FocusChannel, Ease> | null;
}

interface MapScene {
  sync: (nodes: Map<string, CrawlNode>, now: number) => boolean;
  relayout: (stretchX: number, now: number) => void;
  frame: (now: number, focus: SceneFocus) => GraphFrame;
  isAnimating: (now: number) => boolean;
  bounds: () => MapLayout['bounds'];
  restingPositionOf: (id: string) => { x: number; y: number } | null;
  hitTest: (x: number, y: number, radius: number, now: number) => string | null;
}

const MOVE_MS = 450;
const FOCUS_MS = 200;
const PULSE_MS = 900;
const STAGGER_MS = 18;
const MAX_STAGGER_MS = 420;
const MAX_FIRST_RING_LABELS = 12;
const DIM_FILTERED = 0.16;
const DIM_UNSELECTED = 0.42;
const EMPTY_BOUNDS: MapLayout['bounds'] = { minX: 0, maxX: 0, minY: 0, maxY: 0 };

const GLYPHS: Record<NodeStatus, NodeGlyph> = {
  queued: 'queued',
  pending: 'fetching',
  healthy: 'healthy',
  broken: 'broken',
  redirect: 'redirect',
  blocked: 'skipped',
  skipped: 'skipped',
};

const isUnresolved = (status: NodeStatus): boolean => status === 'queued' || status === 'pending';

const hasFetchPulse = (node: CrawlNode): boolean => isBeingChecked(node) && node.parentId !== null && !prefersReducedMotion();

const justSettled = (before: CrawlNode, after: CrawlNode): boolean =>
  (isUnresolved(before.status) && !isUnresolved(after.status)) || (before.recheck === 'checking' && after.recheck === 'answered');

const easedValue = (ease: Ease, now: number): number =>
  ease.from + (ease.to - ease.from) * easeOutCubic(clamp01((now - ease.start) / FOCUS_MS));

const easeToward = (ease: Ease, target: number, now: number): void => {
  if (ease.to === target) return;
  ease.from = easedValue(ease, now);
  ease.to = target;
  ease.start = now;
};

const settledFocus = (targets: Record<FocusChannel, number>): Record<FocusChannel, Ease> => {
  const still = (value: number): Ease => ({ from: value, to: value, start: -Infinity });
  return {
    dim: still(targets.dim),
    hover: still(targets.hover),
    trail: still(targets.trail),
    ring: still(targets.ring),
    firstRingLabel: still(targets.firstRingLabel),
  };
};

export const createMapScene = (): MapScene => {
  const motions = new Map<string, NodeMotion>();
  let bounds = EMPTY_BOUNDS;
  let firstRingCount = 0;

  const current = (m: NodeMotion, now: number): { x: number; y: number } => {
    const p = easeOutCubic(moveProgress(now - m.moveStart, MOVE_MS));
    return { x: m.fromX + (m.toX - m.fromX) * p, y: m.fromY + (m.toY - m.fromY) * p };
  };

  const sync = (nodes: Map<string, CrawlNode>, now: number): boolean => {
    let added = 0;
    for (const node of nodes.values()) {
      const existing = motions.get(node.id);
      if (!existing) {
        const appearAt = now + Math.min(added * STAGGER_MS, MAX_STAGGER_MS);
        const firstSettledAt = isUnresolved(node.status) ? null : appearAt;
        motions.set(node.id, {
          node,
          placed: false,
          fromX: 0,
          fromY: 0,
          toX: 0,
          toY: 0,
          angle: 0,
          moveStart: now,
          appearAt,
          fetchStart: isBeingChecked(node) ? now : null,
          firstSettledAt,
          lastSettledAt: firstSettledAt,
          focus: null,
        });
        added += 1;
        continue;
      }
      if (isBeingChecked(node) && !isBeingChecked(existing.node)) existing.fetchStart = now;
      if (justSettled(existing.node, node)) {
        existing.lastSettledAt = Math.max(now, existing.appearAt);
        existing.firstSettledAt ??= existing.lastSettledAt;
      }
      existing.node = node;
    }
    return added > 0;
  };

  const relayout = (stretchX: number, now: number): void => {
    const layout = layoutRadialTree(Array.from(motions.values(), (m) => m.node), stretchX);
    bounds = layout.bounds;
    firstRingCount = 0;
    for (const [id, point] of layout.points) {
      const m = motions.get(id);
      if (!m) continue;
      if (m.node.depth === 1) firstRingCount += 1;
      const from = m.placed ? current(m, now) : point;
      m.placed = true;
      m.fromX = from.x;
      m.fromY = from.y;
      m.toX = point.x;
      m.toY = point.y;
      m.angle = point.angle;
      m.moveStart = now;
    }
  };

  const frame = (now: number, focus: SceneFocus): GraphFrame => {
    const trail = new Set<string>();
    let cursor = focus.selectedId;
    while (cursor && motions.has(cursor)) {
      trail.add(cursor);
      cursor = motions.get(cursor)?.node.parentId ?? null;
    }
    const dimOf = (id: string): number =>
      (focus.matching && !focus.matching.has(id) ? DIM_FILTERED : 1) * (trail.size > 0 && !trail.has(id) ? DIM_UNSELECTED : 1);

    const edges: FrameEdge[] = [];
    const nodes: FrameNode[] = [];
    const pulses: FramePulse[] = [];
    const ripples: FrameRipple[] = [];
    const labels: FrameLabel[] = [];
    const selectionRings: FrameRing[] = [];
    let startRing: FrameRing | null = null;
    const pagesStillSliding = Array.from(motions.values()).some((m) => isUnresolved(m.node.status));

    for (const m of motions.values()) {
      if (now < m.appearAt) continue;
      const { node } = m;
      const at = current(m, now);
      const parent = node.parentId ? motions.get(node.parentId) : undefined;

      const targets: Record<FocusChannel, number> = {
        dim: dimOf(node.id),
        hover: node.id === focus.hoveredId ? 1 : 0,
        trail: parent && trail.has(node.id) && trail.has(parent.node.id) ? 1 : 0,
        ring: node.id === focus.selectedId ? 1 : 0,
        firstRingLabel: node.depth === 1 && firstRingCount <= MAX_FIRST_RING_LABELS ? 1 : 0,
      };
      if (!m.focus) m.focus = settledFocus(targets);
      for (const channel of FOCUS_CHANNELS) easeToward(m.focus[channel], targets[channel], now);
      const alpha = easedValue(m.focus.dim, now);
      const hover = easedValue(m.focus.hover, now);

      let curve: Cubic | null = null;
      let childEdgeAt = 1;
      if (parent && now >= parent.appearAt) {
        const from = current(parent, now);
        curve = bowedLink(from.x, from.y, at.x, at.y);
        childEdgeAt = edgeStop(Math.hypot(at.x - from.x, at.y - from.y));
        edges.push({ curve, childEdgeAt, grow: edgeGrow(now - m.appearAt), alpha, trail: easedValue(m.focus.trail, now) });
      }

      const sinceFirstSettled = m.firstSettledAt === null ? null : now - m.firstSettledAt;
      const sinceLastSettled = m.lastSettledAt === null ? null : now - m.lastSettledAt;
      nodes.push({
        x: at.x,
        y: at.y,
        r: nodeRadius(now - m.appearAt, sinceLastSettled),
        labelClearance: nodeRadius(now - m.appearAt, sinceFirstSettled),
        glyph: isBeingChecked(node) ? 'fetching' : GLYPHS[node.status],
        alpha,
      });

      if (hasFetchPulse(node) && curve && m.fetchStart !== null) {
        const [x, y] = pointOnCubic(curve, easeInOutQuad(((now - m.fetchStart) % PULSE_MS) / PULSE_MS) * childEdgeAt);
        pulses.push({ x, y, alpha });
      }

      if ((node.status === 'broken' || node.status === 'redirect') && sinceLastSettled !== null) {
        const ripple = rippleAt(at.x, at.y, sinceLastSettled, node.status);
        if (ripple) ripples.push({ ...ripple, alpha: ripple.alpha * alpha });
      }

      const labelAlpha = sinceFirstSettled === null ? 0 : labelFade(sinceFirstSettled);
      if (node.parentId === null) {
        startRing = { x: at.x, y: at.y, alpha: labelAlpha * alpha };
        labels.push({
          ...startLabelPlacement(at.x, at.y, focus.labelSize),
          text: focus.labelFor(node),
          isStartLabel: true,
          hovered: node.id === focus.hoveredId,
          alpha: labelAlpha * Math.max(alpha, hover),
          overPageAlpha: labelAlpha * Math.max(pagesStillSliding ? alpha : 0, hover),
        });
      } else {
        const firstRingAlpha = labelAlpha * alpha * easedValue(m.focus.firstRingLabel, now);
        if (firstRingAlpha > 0 || hover > 0) {
          labels.push({
            ...labelPlacement(at.x, at.y, m.angle, focus.labelSize),
            text: focus.labelFor(node),
            hovered: node.id === focus.hoveredId,
            alpha: Math.max(firstRingAlpha, hover),
            overPageAlpha: Math.max(pagesStillSliding ? firstRingAlpha : 0, hover),
          });
        }
      }

      const ring = easedValue(m.focus.ring, now);
      if (ring > 0) selectionRings.push({ x: at.x, y: at.y, alpha: ring });
    }

    return { edges, nodes, pulses, ripples, labels, startRing, selectionRings, grid: true, labelSize: focus.labelSize, alpha: 1 };
  };

  const isAnimating = (now: number): boolean => {
    for (const m of motions.values()) {
      if (hasFetchPulse(m.node)) return true;
      if (now - m.moveStart < MOVE_MS || now < m.appearAt + Math.max(MOTION.grow, MOTION.pop)) return true;
      if (m.lastSettledAt !== null) {
        const ripples = m.node.status === 'broken' || m.node.status === 'redirect';
        if (now - m.lastSettledAt < (ripples ? MOTION.ripple : Math.max(MOTION.settle, MOTION.labelFade))) return true;
      }
      const eases = m.focus;
      if (eases && FOCUS_CHANNELS.some((channel) => now - eases[channel].start < FOCUS_MS)) return true;
    }
    return false;
  };

  const restingPositionOf = (id: string): { x: number; y: number } | null => {
    const m = motions.get(id);
    return m ? { x: m.toX, y: m.toY } : null;
  };

  const hitTest = (x: number, y: number, radius: number, now: number): string | null => {
    let best: string | null = null;
    let bestDist = radius;
    for (const m of motions.values()) {
      if (now < m.appearAt) continue;
      const at = current(m, now);
      const dist = Math.hypot(at.x - x, at.y - y);
      if (dist <= bestDist) {
        best = m.node.id;
        bestDist = dist;
      }
    }
    return best;
  };

  return { sync, relayout, frame, isAnimating, bounds: () => bounds, restingPositionOf, hitTest };
};
