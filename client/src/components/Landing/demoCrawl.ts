import { EMPTY_STATS } from '../../store/filters';

import { CRAWL_LIMITS, SLOW_RESPONSE_MS } from '../../engine/limits';
import { BASE_RINGS, MAX_STRETCH } from '../../graph/layout';
import { bowedLink, pointOnCubic } from '../../render/cubic';
import { labelPlacement, startLabelPlacement } from '../../render/labels';
import { MOTION, clamp01, easeInOutQuad, edgeGrow, edgeStop, labelFade, nodeRadius, rippleAt } from '../../render/motion';

import type { Cubic, FrameEdge, FrameLabel, FrameNode, FramePulse, FrameRipple, GraphFrame } from '../../render/frame';
import type { CrawlStats } from '../../store/filters';

type DemoStatus = 'healthy' | 'broken' | 'redirect';

interface DemoNode {
  x: number;
  y: number;
  status: DemoStatus;
  ms: number;
  responseMs: number;
  children: DemoNode[];
  inEdge: DemoEdge | null;
  appear: number;
  fetch: number;
  resolve: number;
}

interface DemoEdge {
  curve: Cubic;
  stop: number;
  child: DemoNode;
}

interface DemoLabel {
  text: string;
  node: DemoNode;
  angle: number | null;
}

interface DemoCrawl {
  nodes: DemoNode[];
  edges: DemoEdge[];
  labels: DemoLabel[];
  root: DemoNode;
  extent: { width: number; height: number };
  end: number;
  period: number;
  restFrom: number;
  restUntil: number;
}

export interface DemoSnapshot {
  frame: GraphFrame;
  stats: CrawlStats;
  crawling: boolean;
  seconds: number;
  loaderOpacity: number;
}

export const DEMO_HOST = 'example.com';

export const DEMO_VIEW = { width: 1200, height: 640, cx: 600, cy: 320 } as const;

const COMPACT_EXTENT = 480;

const HOLD_MS = 7000;
const FADE_MS = 700;
const LOADER_FADE_MS = 600;

const HUBS: Array<{ key: string; kids: number[]; status?: Record<string, 'b' | 'r'> }> = [
  { key: 'changelog', kids: [2, 0, 1], status: { k0: 'r' } },
  { key: 'api', kids: [1, 2, 1, 0], status: { k3: 'b' } },
  { key: 'pricing', kids: [1, 1], status: { k0: 'r' } },
  { key: 'about', kids: [0, 1, 1] },
  { key: 'docs', kids: [2, 1, 2, 1], status: { k2l1: 'b' } },
  { key: 'blog', kids: [1, 2, 0], status: { k2: 'b' } },
];

const KID_GAP = 14;
const LEAF_GAP = 6;

export const buildDemoCrawl = (compact: boolean): DemoCrawl => {
  const stretch = compact ? 1 : MAX_STRETCH;
  let seed = 20261005;
  const rnd = (): number => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  const randomMs = (): number => Math.round(40 + Math.pow(rnd(), 2.2) * 880);
  const rad = (deg: number): number => (deg * Math.PI) / 180;
  const polar = (deg: number, depth: number): { x: number; y: number } => ({
    x: DEMO_VIEW.cx + Math.cos(rad(deg)) * BASE_RINGS[depth] * stretch,
    y: DEMO_VIEW.cy + Math.sin(rad(deg)) * BASE_RINGS[depth],
  });

  const nodes: DemoNode[] = [];
  const edges: DemoEdge[] = [];
  const add = (x: number, y: number, status: DemoStatus, ms: number): DemoNode => {
    const node: DemoNode = { x, y, status, ms, responseMs: ms * 2, children: [], inEdge: null, appear: 0, fetch: 0, resolve: 0 };
    nodes.push(node);
    return node;
  };
  const link = (a: DemoNode, b: DemoNode): void => {
    const edge: DemoEdge = { curve: bowedLink(a.x, a.y, b.x, b.y), stop: edgeStop(Math.hypot(b.x - a.x, b.y - a.y)), child: b };
    edges.push(edge);
    b.inEdge = edge;
    a.children.push(b);
  };
  const statusOf = (code: 'b' | 'r' | undefined): DemoStatus => (code === 'b' ? 'broken' : code === 'r' ? 'redirect' : 'healthy');

  const root = add(DEMO_VIEW.cx, DEMO_VIEW.cy, 'healthy', 182);
  const labels: DemoLabel[] = [{ text: DEMO_HOST, node: root, angle: null }];

  HUBS.forEach((hub, i) => {
    const hubDeg = i * 60;
    const hp = polar(hubDeg, 1);
    const hubNode = add(hp.x, hp.y, 'healthy', randomMs());
    link(root, hubNode);
    labels.push({ text: `/${hub.key}`, node: hubNode, angle: rad(hubDeg) });

    hub.kids.forEach((leafCount, j) => {
      const kidDeg = hubDeg + (j - (hub.kids.length - 1) / 2) * KID_GAP;
      const kp = polar(kidDeg, 2);
      const kid = add(kp.x, kp.y, statusOf(hub.status?.[`k${j}`]), randomMs());
      link(hubNode, kid);
      if (compact) return;
      for (let k = 0; k < leafCount; k++) {
        const lp = polar(kidDeg + (k - (leafCount - 1) / 2) * LEAF_GAP, 3);
        link(kid, add(lp.x, lp.y, statusOf(hub.status?.[`k${j}l${k}`]), randomMs()));
      }
    });
  });

  root.appear = 150;
  const waiting: Array<{ node: DemoNode; ready: number }> = [{ node: root, ready: root.appear }];
  const lanes: number[] = new Array(CRAWL_LIMITS.maxConcurrent).fill(0);
  while (waiting.length > 0) {
    waiting.sort((a, b) => a.ready - b.ready);
    const next = waiting.shift();
    if (!next) break;
    lanes.sort((a, b) => a - b);
    const node = next.node;
    node.fetch = Math.max(lanes[0], next.ready);
    node.resolve = node.fetch + 260 + node.ms * 0.35;
    lanes[0] = node.resolve;
    node.children.forEach((child, k) => {
      child.appear = node.resolve + 40 + k * 60;
      waiting.push({ node: child, ready: child.appear + MOTION.grow });
    });
  }

  const end = nodes.reduce((latest, node) => Math.max(latest, node.resolve), 0);
  const period = end + HOLD_MS;
  const restFrom = end + Math.max(MOTION.ripple, MOTION.settle, MOTION.labelFade, LOADER_FADE_MS);
  const extent = compact ? { width: COMPACT_EXTENT, height: COMPACT_EXTENT } : { width: DEMO_VIEW.width, height: DEMO_VIEW.height };
  return { nodes, edges, labels, root, extent, end, period, restFrom, restUntil: period - FADE_MS };
};

export const snapshotAt = (crawl: DemoCrawl, t: number, labelSize: number): DemoSnapshot => {
  const edges: FrameEdge[] = [];
  for (const edge of crawl.edges) {
    if (t >= edge.child.appear) edges.push({ curve: edge.curve, stop: edge.stop, grow: edgeGrow(t - edge.child.appear) });
  }

  const nodes: FrameNode[] = [];
  const pulses: FramePulse[] = [];
  const ripples: FrameRipple[] = [];
  const stats: CrawlStats = { ...EMPTY_STATS };

  for (const node of crawl.nodes) {
    if (t < node.appear) continue;
    stats.total += 1;

    if (t < node.resolve) {
      const fetching = t >= node.fetch;
      nodes.push({ x: node.x, y: node.y, r: nodeRadius(t - node.appear, null), glyph: fetching ? 'fetching' : 'queued' });
      if (fetching && node.inEdge) {
        const progress = easeInOutQuad(clamp01((t - node.fetch) / (node.resolve - node.fetch)));
        const [x, y] = pointOnCubic(node.inEdge.curve, progress * node.inEdge.stop);
        pulses.push({ x, y });
      }
      continue;
    }

    if (node.responseMs >= SLOW_RESPONSE_MS) stats.slow += 1;
    if (node.status === 'broken') stats.broken += 1;
    if (node.status === 'redirect') stats.redirects += 1;
    nodes.push({ x: node.x, y: node.y, r: nodeRadius(t - node.appear, t - node.resolve), glyph: node.status });
    if (node.status !== 'healthy') {
      const ripple = rippleAt(node.x, node.y, t - node.resolve, node.status);
      if (ripple) ripples.push(ripple);
    }
  }

  const labels: FrameLabel[] = crawl.labels.map(({ text, node, angle }) => ({
    ...(angle === null ? startLabelPlacement(node.x, node.y, labelSize) : labelPlacement(node.x, node.y, angle, labelSize)),
    text,
    emphasis: angle === null,
    alpha: labelFade(t - node.resolve),
  }));

  const crawling = t < crawl.end;
  const alpha = t > crawl.restUntil ? (crawl.period - t) / FADE_MS : 1;

  return {
    frame: {
      edges,
      nodes,
      pulses,
      ripples,
      labels,
      startRing: { x: crawl.root.x, y: crawl.root.y, alpha: labelFade(t - crawl.root.resolve) },
      selectionRings: [],
      grid: false,
      labelSize,
      alpha,
    },
    stats,
    crawling,
    seconds: crawl.end / 1000,
    loaderOpacity: (crawling ? 1 : 1 - clamp01((t - crawl.end) / LOADER_FADE_MS)) * 0.85,
  };
};
